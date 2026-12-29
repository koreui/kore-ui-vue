<script setup lang="ts">
import { X } from '@lucide/vue';
import { computed, useAttrs, useTemplateRef } from 'vue';
import { CONTROL_ICON_SIZE, CONTROL_SIZE, READONLY, useField, type KoreFieldProps } from '../composables/field';
import { useTextValue } from '../composables/text-value';
import { useLiveSlots } from '../composables/live-slots';
import { useKoreConfig, type KoreIconSource } from '../config';
import CharCounter from './form/CharCounter.vue';
import KoreField from './KoreField.vue';
import KoreIcon from './KoreIcon.vue';
import KoreSpinner from './KoreSpinner.vue';

const props = withDefaults(
    defineProps<
        KoreFieldProps & {
            type?: string;
            icon?: KoreIconSource;
            iconRight?: KoreIconSource;
            prefix?: string;
            suffix?: string;
            clearable?: boolean;
            /** Giro a la derecha: una comprobación en curso, por ejemplo. */
            loading?: boolean;
            /** Contador de caracteres. Con `maxlength`, «12 de 80». */
            counter?: boolean;
            /** Milisegundos sin teclear antes de actualizar el v-model. Intro y salir del campo no esperan. */
            debounce?: number;
        }
    >(),
    { type: 'text', showError: true, animated: true },
);

// Los atributos (placeholder, autocomplete, class…) van al <input>, como en Blade.
defineOptions({ inheritAttrs: false });

const [model, modifiers] = defineModel<string | number | null, 'trim' | 'number'>();

const slots = defineSlots<{
    prefix?(): unknown;
    suffix?(): unknown;
    /** Dentro del campo, a la derecha: un botón propio. */
    end?(): unknown;
    /** Bajo el campo, antes del error o la ayuda. */
    below?(): unknown;
}>();
const emit = defineEmits<{ clear: [] }>();

const config = useKoreConfig();
const attrs = useAttrs();
const { fieldId, size, errorMessage, hasError, describedBy, motion } = useField(props);
const input = useTemplateRef('input');

const PADDING_LEFT = { sm: 'pl-8', md: 'pl-10', lg: 'pl-11' };
const PADDING_RIGHT = { sm: 'pr-8', md: 'pr-10', lg: 'pr-11' };
const PADDING_RIGHT_TWO = { sm: 'pr-12', md: 'pr-14', lg: 'pr-16' };
const ADDON = { sm: 'px-2 text-xs', md: 'px-3 text-sm', lg: 'px-3.5 text-base' };

const { text, onInput, onChange, write, flush, vDomValue } = useTextValue<HTMLInputElement>(model, {
    ...modifiers,
    debounce: () => props.debounce,
});

const maxlength = computed(() => Number(attrs.maxlength) || null);
// Con límite se cuenta como `maxlength`, donde un emoji son dos.
const count = computed(() => (maxlength.value ? text.value.length : [...text.value].length));

const has = useLiveSlots(slots);
// Con prefijo o sufijo, el campo es el GRUPO: él lleva borde, sombra y halo de
// foco, y el <input> de dentro va desnudo.
const grouped = computed(() => Boolean(props.prefix || props.suffix || has.prefix || has.suffix));
const rightItems = computed(
    () => [props.clearable, props.iconRight || props.loading, has.end].filter(Boolean).length,
);
const canClear = computed(
    () => props.clearable && !props.disabled && !props.readonly && text.value !== '',
);

/** Pulsar el prefijo o el sufijo escribe en el campo, salvo sobre lo que ya se pulsa. */
function focusFrom(event: MouseEvent): void {
    const control = (event.target as Element).closest('button, a, input, select, textarea, label, [tabindex]');
    // Más arriba puede haber otro, como el contenido de un `KoreShell`.
    if (control && (event.currentTarget as Element).contains(control)) return;
    event.preventDefault();
    input.value?.focus();
}

function clear(): void {
    write('');
    emit('clear');
    input.value?.focus();
}

defineExpose({ focus: () => input.value?.focus(), select: () => input.value?.select(), flush, input });
</script>

<template>
    <KoreField :label :hint :error-message :field-id :required :data-kore-motion="motion">
        <div
            :class="grouped && ['flex items-stretch overflow-hidden kore-control', hasError && 'kore-invalid', readonly && READONLY]"
            :data-disabled="grouped && disabled ? '' : undefined"
        >
            <span v-if="prefix || $slots.prefix" @mousedown="focusFrom" :class="ADDON[size]" class="flex items-center shrink-0 bg-kore-muted/60 text-kore-muted-fg border-r border-kore-input select-none whitespace-nowrap"><slot name="prefix">{{ prefix }}</slot></span>

            <div class="relative" :class="grouped && 'flex-1 min-w-0'">
                <div v-if="icon" class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                    <KoreIcon :name="icon" :class="CONTROL_ICON_SIZE[size]" class="text-kore-muted-fg" />
                </div>

                <input
                    v-bind="$attrs"
                    v-dom-value
                    :id="fieldId"
                    ref="input"
                    :value="text"
                    :type
                    :name
                    :disabled
                    :readonly
                    :required
                    :aria-busy="loading ? 'true' : ($attrs['aria-busy'] as 'true' | undefined)"
                    :aria-invalid="hasError ? 'true' : ($attrs['aria-invalid'] as 'true' | undefined)"
                    :aria-describedby="describedBy"
                    class="block w-full"
                    :class="[
                        grouped
                            ? 'bg-transparent text-kore-fg placeholder:text-kore-muted-fg border-0 outline-none disabled:cursor-not-allowed'
                            : ['kore-control', readonly && READONLY],
                        CONTROL_SIZE[size],
                        // Con el relleno de un texto, la muestra se queda en una línea.
                        type === 'color' && 'h-9.5 cursor-pointer p-1',
                        icon && PADDING_LEFT[size],
                        clearable && '[&::-webkit-search-cancel-button]:hidden',
                        rightItems > 0 && (rightItems > 1 ? PADDING_RIGHT_TWO[size] : PADDING_RIGHT[size]),
                    ]"
                    @input="onInput"
                    @compositionend="onInput"
                    @change="onChange"
                    @keydown.enter="flush"
                />

                <div v-if="rightItems" class="absolute inset-y-0 right-0 flex items-center pr-3 gap-1">
                    <button
                        v-if="clearable"
                        v-show="canClear"
                        type="button"
                        :aria-label="config.messages.form.clear"
                        class="relative after:absolute after:-inset-y-1.5 after:-left-1.5 after:-right-0.5 text-kore-muted-fg hover:text-kore-fg kore-transition kore-focus rounded-kore-sm"
                        @click="clear"
                    >
                        <X :class="CONTROL_ICON_SIZE[size]" aria-hidden="true" />
                    </button>
                    <KoreSpinner v-if="loading" :class="CONTROL_ICON_SIZE[size]" class="text-kore-muted-fg" />
                    <KoreIcon v-else-if="iconRight" :name="iconRight" :class="CONTROL_ICON_SIZE[size]" class="text-kore-muted-fg pointer-events-none" />
                    <slot name="end" />
                </div>
            </div>

            <span v-if="suffix || $slots.suffix" @mousedown="focusFrom" :class="ADDON[size]" class="flex items-center shrink-0 bg-kore-muted/60 text-kore-muted-fg border-l border-kore-input select-none whitespace-nowrap"><slot name="suffix">{{ suffix }}</slot></span>
        </div>

        <p v-if="counter" class="mt-1 text-right leading-none"><CharCounter :count :max="maxlength" /></p>
        <slot name="below" />
    </KoreField>
</template>
