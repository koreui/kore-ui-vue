<script setup lang="ts" generic="V = KoreSelectValue">
import { computed, onBeforeUnmount, onMounted, useTemplateRef, type PropType } from 'vue';
import { CHOICE_MARK, RADIO_GROUP, repaint, sameValue, useChoice, type KoreChoiceProps } from '../composables/choice';
import { useDomValue } from '../composables/dom-value';
import { toFormValue, type KoreSelectValue } from '../composables/select-options';
import ChoiceLayout from './choice/ChoiceLayout.vue';

const props = withDefaults(defineProps<KoreChoiceProps & { value: V }>(), { showError: true, animated: true });

defineOptions({ inheritAttrs: false });

const slots = defineSlots<{
    /** La etiqueta, si lleva algo más que texto. */
    default?(): unknown;
    description?(): unknown;
}>();

const model = defineModel({ type: null as unknown as PropType<NoInfer<V> | null>, default: undefined });

const { group, fieldId, size, errorMessage, describedBy, motion, disabled, readonly, invalid, block } = useChoice(props, RADIO_GROUP);
const input = useTemplateRef('input');

const checked = computed(() =>
    group ? group.has(props.value) : model.value !== undefined && sameValue(model.value, props.value),
);

function write(value: V | null): void {
    if (group) group.choose(value, value !== null);
    else model.value = value as NoInfer<V> | null;
}

function paint(): void {
    if (input.value) input.value.checked = checked.value;
}

function onChange(): void {
    write(props.value);
    void repaint(paint, group);
}

onMounted(() => group?.paint.add(paint));
onBeforeUnmount(() => group?.paint.delete(paint));

const initial = model.value;
const vDomValue = useDomValue<HTMLInputElement>({
    state: () => String(checked.value),
    read: (el) => String(el.checked),
    adopt(el) {
        if (el.checked) write(props.value);
        // Se quedó sin marcar: solo es «ninguno» si no se ha marcado otro del mismo nombre.
        else if (checked.value && !anotherChecked(el)) write(null);
    },
    restore() {
        if (group) group.reset();
        else model.value = initial;
        void repaint(paint, group);
    },
});

const anotherChecked = (el: HTMLInputElement): boolean =>
    Array.from(el.form?.elements ?? []).some(
        (other) => other instanceof HTMLInputElement && other.type === 'radio' && other.name === el.name && other.checked,
    );

defineExpose({ focus: () => input.value?.focus(), input });
</script>

<template>
    <ChoiceLayout
        class="kore-radio"
        :field-id
        :label
        :description
        :label-position
        :size
        :disabled
        :error-message
        :variant="group?.variant.value"
        :data-kore-motion="motion"
    >
        <input
            v-bind="$attrs"
            v-dom-value
            :id="fieldId"
            ref="input"
            type="radio"
            :name="name ?? group?.name.value"
            :value="toFormValue(value as KoreSelectValue)"
            :checked
            :disabled
            :required="required || group?.required.value"
            :aria-invalid="invalid ? 'true' : ($attrs['aria-invalid'] as 'true' | undefined)"
            :aria-describedby="describedBy"
            :aria-disabled="readonly && !checked ? 'true' : undefined"
            class="mt-0.5 kore-radiomark"
            :class="CHOICE_MARK[size]"
            @click="block"
            @change="onChange"
        />
        <template v-if="slots.default" #label><slot /></template>
        <template v-if="slots.description" #description><slot name="description" /></template>
    </ChoiceLayout>
</template>
