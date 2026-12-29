<script setup lang="ts" generic="M = boolean">
import { computed, getCurrentInstance, shallowRef, useTemplateRef, type PropType, type Ref } from 'vue';
import { isOn, repaint, useChoice, type KoreChoiceProps } from '../composables/choice';
import { useDomValue } from '../composables/dom-value';
import { toFormValue, type KoreSelectValue } from '../composables/select-options';
import type { KoreIconSource } from '../config';
import ChoiceLayout from './choice/ChoiceLayout.vue';
import KoreIcon from './KoreIcon.vue';
import KoreSpinner from './KoreSpinner.vue';

const props = withDefaults(
    defineProps<
        KoreChoiceProps & {
            /** Texto dentro de la pista. */
            onLabel?: string;
            offLabel?: string;
            /** Icono dentro del botón deslizante. */
            onIcon?: KoreIconSource;
            offIcon?: KoreIconSource;
            /** Lo que guarda el v-model encendido y apagado, si no es `true` y `false`. */
            trueValue?: M;
            falseValue?: M;
            loading?: boolean;
            /**
             * Se llama antes de cambiar. Mientras dura, el interruptor espera con un
             * giro; si devuelve `false` o falla, se queda como estaba.
             */
            beforeChange?: (value: M) => unknown;
        }
    >(),
    { showError: true, animated: true },
);

defineOptions({ inheritAttrs: false });

const slots = defineSlots<{
    /** La etiqueta, si lleva algo más que texto. */
    default?(): unknown;
    description?(): unknown;
}>();

const emit = defineEmits<{ changeError: [error: unknown] }>();

// `type: null`: declarada booleana, Vue convertiría una cadena vacía en `true`.
const typedModel = defineModel({ type: null as unknown as PropType<M | null>, default: undefined });
const model = typedModel as unknown as Ref<unknown>;

const { fieldId, size, errorMessage, describedBy, motion, disabled, readonly, invalid, block } = useChoice(props);
const input = useTemplateRef('input');
const waiting = shallowRef(false);

const TRACK = { sm: 'h-5 w-9', md: 'h-6 w-11', lg: 'h-7 w-14' };
const THUMB = { sm: 'size-3.5', md: 'size-4.5', lg: 'size-5.5' };
const THUMB_ON = {
    sm: 'peer-checked:translate-x-4 rtl:peer-checked:-translate-x-4',
    md: 'peer-checked:translate-x-5 rtl:peer-checked:-translate-x-5',
    lg: 'peer-checked:translate-x-7 rtl:peer-checked:-translate-x-7',
};
const THUMB_ICON = { sm: 'size-2.5', md: 'size-3', lg: 'size-3.5' };
const ON_OFF = { sm: 'text-[9px]', md: 'text-[10px]', lg: 'text-xs' };

const checked = computed(() => isOn(model.value, props.trueValue, props.falseValue));
const busy = computed(() => props.loading || waiting.value);
const icon = computed(() => (checked.value ? props.onIcon : props.offIcon));
const valueOf = (on: boolean): unknown =>
    on ? (props.trueValue ?? true) : (props.falseValue ?? (props.trueValue === undefined ? false : null));

function paint(): void {
    if (input.value) input.value.checked = checked.value;
}

function onClick(event: Event): void {
    // Bloqueado y no deshabilitado: así no pierde el foco mientras espera.
    if (busy.value) event.preventDefault();
    else block(event);
}

/** Un reinicio mientras se espera a `beforeChange` manda sobre su respuesta. */
let turn = 0;
const instance = getCurrentInstance();

async function onChange(event: Event): Promise<void> {
    const value = valueOf((event.target as HTMLInputElement).checked);
    if (props.beforeChange) {
        paint();
        const mine = ++turn;
        waiting.value = true;
        try {
            if ((await props.beforeChange(value as M)) === false || mine !== turn) return;
        } catch (error) {
            // Sin nadie que lo recoja, que al menos se sepa por qué no ha cambiado.
            if (!instance?.vnode.props?.onChangeError) console.error('[kore-ui] KoreToggle no ha cambiado:', error);
            emit('changeError', error);
            return;
        } finally {
            waiting.value = false;
        }
    }
    model.value = value;
    await repaint(paint, null);
}

const initial = model.value;
const vDomValue = useDomValue<HTMLInputElement>({
    state: () => String(checked.value),
    read: (el) => String(el.checked),
    adopt: (el) => el.checked !== checked.value && (model.value = valueOf(el.checked)),
    restore() {
        turn++;
        model.value = initial;
        void repaint(paint, null);
    },
});

defineExpose({ focus: () => input.value?.focus(), input });
</script>

<template>
    <ChoiceLayout
        class="kore-toggle"
        :field-id
        :label
        :description
        :label-position
        :size
        :disabled
        :required
        :error-message
        wide
        :data-kore-motion="motion"
    >
        <!-- `p-px` centra el botón: le sobran 2px a lo alto y a lo ancho de la pista. -->
        <label
            class="forced-color-adjust-none group relative inline-flex shrink-0 rounded-full border-2 border-transparent p-px bg-kore-input hover:bg-kore-input-hover has-[:checked]:bg-kore-primary has-[:checked]:hover:bg-kore-primary-hover kore-transition-base kore-focus-within"
            :class="[
                TRACK[size],
                invalid && 'ring-1 ring-kore-destructive',
                disabled ? 'opacity-50 cursor-not-allowed' : busy ? 'cursor-progress' : 'cursor-pointer',
            ]"
        >
            <!-- Sin `aria-checked`: en una casilla nativa el estado lo da `checked`. -->
            <input
                v-bind="$attrs"
                v-dom-value
                :id="fieldId"
                ref="input"
                type="checkbox"
                role="switch"
                :name
                :value="toFormValue((trueValue ?? true) as KoreSelectValue)"
                :checked
                :disabled
                :required
                :aria-busy="busy ? 'true' : undefined"
                :aria-readonly="readonly ? 'true' : undefined"
                :aria-invalid="invalid ? 'true' : ($attrs['aria-invalid'] as 'true' | undefined)"
                :aria-describedby="describedBy"
                class="sr-only peer"
                @click="onClick"
                @change="onChange"
            />

            <!-- Ocultos: dentro de la <label> entrarían en el nombre del control, que cambiaría con el estado. -->
            <span v-if="onLabel" aria-hidden="true" class="absolute inset-0 hidden peer-checked:flex items-center font-medium text-kore-primary-fg" :class="ON_OFF[size]"><span class="ml-1.5">{{ onLabel }}</span></span>
            <span v-if="offLabel" aria-hidden="true" class="absolute inset-0 flex peer-checked:hidden items-center justify-end font-medium text-kore-fg" :class="ON_OFF[size]"><span class="mr-1">{{ offLabel }}</span></span>

            <!-- Blanco en los dos temas, como el original: destaca sobre la pista encendida y apagada. -->
            <span aria-hidden="true" class="pointer-events-none relative inline-flex items-center justify-center rounded-full bg-white text-black/60 shadow-kore-sm translate-x-0 kore-transition-base" :class="[THUMB[size], THUMB_ON[size]]">
                <KoreSpinner v-if="busy" :class="THUMB_ICON[size]" />
                <KoreIcon v-else-if="icon" :name="icon" :class="THUMB_ICON[size]" />
            </span>
        </label>
        <template v-if="slots.default" #label><slot /></template>
        <template v-if="slots.description" #description><slot name="description" /></template>
    </ChoiceLayout>
</template>
