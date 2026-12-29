<script setup lang="ts">
import { X } from '@lucide/vue';
import { computed, nextTick, shallowRef, useTemplateRef, watch } from 'vue';
import { useDomValue } from '../composables/dom-value';
import { CONTROL_ICON_SIZE, CONTROL_SIZE, useField, type KoreFieldProps } from '../composables/field';
import { useKoreConfig, type KoreIconSource } from '../config';
import { applyMask, compileMask, editMask, isComplete, maskPlaceholder, type Filled, type KoreMaskTokens } from '../utils/mask';
import KoreField from './KoreField.vue';
import KoreIcon from './KoreIcon.vue';

const props = withDefaults(
    defineProps<
        KoreFieldProps & {
            /** `#` cifra, `A` letra, `!` letra en mayúscula, `*` cualquiera. Con varias, se usa la que encaje. */
            mask: string | readonly string[];
            /** Más caracteres con significado, o los de siempre con otro. */
            tokens?: KoreMaskTokens;
            /** El v-model lleva los literales: `(55) 1234-5678` en vez de `5512345678`. */
            emitFormatted?: boolean;
            slotChar?: string;
            /** Vacía el campo al salir si está a medias. */
            autoClear?: boolean;
            placeholder?: string;
            icon?: KoreIconSource;
            iconRight?: KoreIconSource;
            clearable?: boolean;
        }
    >(),
    { emitFormatted: undefined, autoClear: undefined, showError: true, animated: true },
);

defineOptions({ inheritAttrs: false });

const model = defineModel<string | null>();
const emit = defineEmits<{
    /** La máscara se ha llenado. */
    complete: [value: string];
    clear: [];
}>();

const config = useKoreConfig();
const { fieldId, size, errorMessage, hasError, describedBy, motion } = useField(props);
const input = useTemplateRef('input');

const PADDING_LEFT = { sm: 'pl-8', md: 'pl-10', lg: 'pl-11' };
const PADDING_RIGHT = { sm: 'pr-8', md: 'pr-10', lg: 'pr-11' };
const PADDING_RIGHT_TWO = { sm: 'pr-12', md: 'pr-14', lg: 'pr-16' };

const defaults = config.form.maskable;
const masks = computed(() => (typeof props.mask === 'string' ? [props.mask] : props.mask).map((mask) => compileMask(mask, props.tokens)));
const valueOf = (value: Filled): string => ((props.emitFormatted ?? defaults.emitFormatted) ? value.text : value.raw);

const filled = shallowRef(applyMask(masks.value, String(model.value ?? '')));

watch([model, masks], ([value], [, before]) => {
    // El eco de lo tecleado: volver a leerlo no aporta nada.
    if (masks.value === before && value === valueOf(filled.value)) return;
    filled.value = applyMask(masks.value, String(value ?? ''));
});

const placeholder = computed(() => props.placeholder ?? maskPlaceholder(masks.value[0] ?? compileMask(''), props.slotChar ?? defaults.slotChar));
const onlyDigits = computed(() => {
    const letters = 'abcXYZ-';
    return masks.value.every((mask) => mask.slots.every((slot) => slot.literal !== null || ![...letters].some(slot.accepts)));
});

function write(next: Filled): void {
    const before = valueOf(filled.value);
    filled.value = next;
    const value = valueOf(next);
    if (value === before) return;
    model.value = value;
    if (isComplete(next)) emit('complete', value);
}

function onInput(event: Event): void {
    const el = event.target as HTMLInputElement;
    const { isComposing, inputType } = event as InputEvent;
    if (isComposing) return;
    const { filled: next, cursor } = editMask(masks.value, filled.value, el.value, el.selectionStart ?? el.value.length, inputType === 'deleteContentForward');
    write(next);
    // Si lo tecleado no encaja, el valor no cambia y Vue no repinta.
    el.value = next.text;
    el.setSelectionRange(cursor, cursor);
}

function onBlur(): void {
    const { raw } = filled.value;
    if (raw && !isComplete(filled.value) && (props.autoClear ?? defaults.autoClear)) write(applyMask(masks.value, ''));
}

function clear(): void {
    write(applyMask(masks.value, ''));
    emit('clear');
    input.value?.focus();
}

const canClear = computed(() => props.clearable && !props.disabled && !props.readonly && filled.value.text !== '');
const rightItems = computed(() => [props.clearable, props.iconRight].filter(Boolean).length);

const initial = model.value;
const vDomValue = useDomValue<HTMLInputElement>({
    state: () => valueOf(filled.value),
    read: (el) => el.value,
    adopt: (el) => write(applyMask(masks.value, el.value)),
    restore() {
        model.value = initial;
        filled.value = applyMask(masks.value, String(initial ?? ''));
        // El reinicio del navegador vacía el campo visible aunque el valor no cambie.
        void nextTick(() => input.value && (input.value.value = filled.value.text));
    },
});

defineExpose({ focus: () => input.value?.focus(), select: () => input.value?.select(), input });
</script>

<template>
    <KoreField :label :hint :error-message :field-id :required :data-kore-motion="motion">
        <div class="relative">
            <input v-dom-value type="hidden" :name :value="valueOf(filled)" :disabled :form="($attrs.form as string | undefined)" />

            <div v-if="icon" class="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
                <KoreIcon :name="icon" :class="CONTROL_ICON_SIZE[size]" class="text-kore-muted-fg" />
            </div>

            <input
                autocomplete="off"
                :inputmode="onlyDigits ? 'numeric' : undefined"
                v-bind="$attrs"
                :id="fieldId"
                ref="input"
                type="text"
                :value="filled.text"
                :placeholder
                :disabled
                :readonly
                :required
                :aria-invalid="hasError ? 'true' : ($attrs['aria-invalid'] as 'true' | undefined)"
                :aria-describedby="describedBy"
                class="block w-full kore-control"
                :class="[
                    CONTROL_SIZE[size],
                    icon && PADDING_LEFT[size],
                    rightItems > 0 && (rightItems > 1 ? PADDING_RIGHT_TWO[size] : PADDING_RIGHT[size]),
                ]"
                @input="onInput"
                @compositionend="onInput"
                @blur="onBlur"
            />

            <div v-if="rightItems" class="absolute inset-y-0 right-0 flex items-center pr-3 gap-1">
                <button
                    v-if="clearable"
                    v-show="canClear"
                    type="button"
                    :aria-label="config.messages.form.clear"
                    class="relative after:absolute after:-inset-1.5 text-kore-muted-fg hover:text-kore-fg kore-transition kore-focus rounded-kore-sm"
                    @click="clear"
                >
                    <X :class="CONTROL_ICON_SIZE[size]" aria-hidden="true" />
                </button>
                <KoreIcon v-if="iconRight" :name="iconRight" :class="CONTROL_ICON_SIZE[size]" class="text-kore-muted-fg pointer-events-none" />
            </div>
        </div>
    </KoreField>
</template>
