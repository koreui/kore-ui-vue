<script setup lang="ts" generic="M = boolean">
import { computed, onBeforeUnmount, onMounted, useTemplateRef, watch, type PropType, type Ref } from 'vue';
import { CHECKBOX_GROUP, CHOICE_MARK, isOn, repaint, sameValue, toggleValue, useChoice, type KoreChoiceProps } from '../composables/choice';
import { useDomValue } from '../composables/dom-value';
import { toFormValue, type KoreSelectValue } from '../composables/select-options';
import ChoiceLayout from './choice/ChoiceLayout.vue';

const props = withDefaults(
    defineProps<
        KoreChoiceProps & {
            /** Con un v-model de lista, o dentro de un grupo: el valor que añade o quita. */
            value?: M extends readonly (infer I)[] ? I : unknown;
            /** Lo que guarda el v-model marcada y sin marcar, si no es `true` y `false`. */
            trueValue?: M;
            falseValue?: M;
            /** Tercer estado, para «seleccionar todo». Solo se ve: no cambia el valor. */
            indeterminate?: boolean;
        }
    >(),
    { showError: true, animated: true },
);

defineOptions({ inheritAttrs: false });

const slots = defineSlots<{
    /** La etiqueta, si lleva algo más que texto: un enlace a las condiciones, por ejemplo. */
    default?(): unknown;
    description?(): unknown;
}>();

// `type: null`: declarada booleana, Vue convertiría una cadena vacía en `true`.
const typedModel = defineModel({ type: null as unknown as PropType<M | null>, default: undefined });
const model = typedModel as unknown as Ref<unknown>;

const { group, fieldId, size, errorMessage, describedBy, motion, disabled, readonly, invalid, block } = useChoice(
    props,
    // Sin `value` no puede ser una opción del grupo que la rodea.
    props.value === undefined ? undefined : CHECKBOX_GROUP,
);
const input = useTemplateRef('input');

const initial = model.value;

const checked = computed(() => {
    if (group) return group.has(props.value);
    if (Array.isArray(model.value)) return model.value.some((v) => sameValue(v, props.value));
    return isOn(model.value, props.trueValue, props.falseValue);
});
const full = computed(() => Boolean(group?.full.value) && !checked.value);
const formValue = computed(() => toFormValue((props.value ?? props.trueValue ?? true) as KoreSelectValue));

function write(on: boolean): void {
    if (group) group.choose(props.value, on);
    else if (Array.isArray(model.value)) model.value = toggleValue(model.value, props.value, on, Array.isArray(initial) ? initial : []);
    else model.value = on ? (props.trueValue ?? true) : (props.falseValue ?? (props.trueValue === undefined ? false : null));
}

/** Pulsada, enseña lo que ha quedado aunque quien la usa deje `indeterminate` puesto. */
let isAnswered = false;
const isMixed = (): boolean => Boolean(props.indeterminate) && !isAnswered;

function paint(): void {
    if (!input.value) return;
    input.value.checked = checked.value;
    input.value.indeterminate = isMixed();
}

function onChange(event: Event): void {
    const before = checked.value;
    write((event.target as HTMLInputElement).checked);
    void repaint(() => {
        isAnswered ||= checked.value !== before;
        paint();
    }, group);
}

// `indeterminate` no es un atributo de HTML: solo existe en el DOM.
watch(() => props.indeterminate, () => {
    isAnswered = false;
    paint();
}, { flush: 'post' });

onMounted(() => {
    paint();
    group?.paint.add(paint);
});
onBeforeUnmount(() => group?.paint.delete(paint));

const vDomValue = useDomValue<HTMLInputElement>({
    state: () => String(checked.value),
    read: (el) => String(el.checked),
    adopt(el) {
        // Las que el máximo tiene deshabilitadas no se reinician con las demás: se recupera el grupo entero.
        if (group?.full.value) group.reset();
        else if (el.checked !== checked.value) write(el.checked);
    },
    restore() {
        if (group) group.reset();
        else model.value = initial;
        isAnswered = false;
        void repaint(paint, group);
    },
});

defineExpose({ focus: () => input.value?.focus(), input });
</script>

<template>
    <ChoiceLayout
        class="kore-checkbox"
        :field-id
        :label
        :description
        :label-position
        :size
        :disabled="disabled || full"
        :required
        :error-message
        :variant="group?.variant.value"
        :data-kore-motion="motion"
    >
        <input
            v-bind="$attrs"
            v-dom-value
            :id="fieldId"
            ref="input"
            type="checkbox"
            :name="name ?? group?.name.value"
            :value="formValue"
            :checked
            :disabled="disabled || full"
            :required
            :aria-readonly="readonly ? 'true' : undefined"
            :aria-invalid="invalid ? 'true' : ($attrs['aria-invalid'] as 'true' | undefined)"
            :aria-describedby="describedBy"
            class="mt-0.5 kore-checkmark"
            :class="CHOICE_MARK[size]"
            @click="block"
            @change="onChange"
        />
        <template v-if="slots.default" #label><slot /></template>
        <template v-if="slots.description" #description><slot name="description" /></template>
    </ChoiceLayout>
</template>
