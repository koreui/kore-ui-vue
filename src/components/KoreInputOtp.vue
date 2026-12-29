<!--
    Un solo `<input>` transparente sobre las casillas dibujadas. Con una casilla por
    cifra, el código que propone el móvil acaba entero en la primera, y un lector de
    pantalla anuncia seis campos.
-->
<script setup lang="ts">
import { computed, nextTick, shallowRef, useTemplateRef, watch } from 'vue';
import { useDomValue } from '../composables/dom-value';
import { useField, type KoreFieldProps } from '../composables/field';
import { useKoreConfig } from '../config';
import KoreField from './KoreField.vue';

const props = withDefaults(
    defineProps<
        KoreFieldProps & {
            length?: number;
            /** Solo cifras, con el teclado numérico del móvil. */
            numeric?: boolean;
            uppercase?: boolean;
            /** Oculta lo escrito. */
            masked?: boolean;
            /** Un guion detrás de esa casilla, o de esas. */
            separatorAfter?: number | readonly number[];
        }
    >(),
    { length: 6, showError: true, animated: true },
);

defineOptions({ inheritAttrs: false });

const model = defineModel<string | null>();
const emit = defineEmits<{ complete: [code: string] }>();

const { messages } = useKoreConfig();
const { fieldId, size, errorMessage, hasError, describedBy, motion } = useField(props);
const input = useTemplateRef('input');
const boxes = useTemplateRef('boxes');

const BOX = { sm: 'size-8 text-sm', md: 'size-10 text-base', lg: 'size-12 text-lg' };

function clean(text: string): string {
    // Un código pegado suele traer espacios o guiones, y un teclado japonés, cifras anchas.
    const plain = text.normalize('NFKC').replace(/[\s\p{Pd}]/gu, '');
    const allowed = props.numeric ? plain.replace(/\D/g, '') : plain;
    return props.uppercase ? allowed.toUpperCase() : allowed;
}

const fit = (value: unknown): string => clean(String(value ?? '')).slice(0, props.length);

const code = shallowRef(fit(model.value));
/** Lo que un teclado predictivo tiene a medias: se ve, pero aún puede cambiarlo. */
const composing = shallowRef<string | null>(null);
const drawn = computed(() => (composing.value === null ? code.value : fit(composing.value)));
const focused = shallowRef(false);
/** La casilla en la que se escribe. */
const active = shallowRef(0);

watch([model, () => props.length, () => props.uppercase, () => props.numeric], () => {
    if (model.value === code.value && fit(model.value) === code.value) return;
    code.value = fit(model.value);
    if (focused.value) void nextTick(() => place(code.value.length));
});

const separators = computed(() => new Set([props.separatorAfter ?? []].flat()));

/** Deja seleccionado el carácter de esa casilla: lo siguiente que se teclee lo sustituye. */
function place(at: number): void {
    active.value = Math.max(0, Math.min(at, code.value.length, props.length - 1));
    input.value?.setSelectionRange(active.value, active.value + 1);
}

function write(value: string): void {
    if (value === code.value) return;
    code.value = value;
    model.value = value;
    if (value.length === props.length) emit('complete', value);
}

function onInput(event: Event): void {
    const el = event.target as HTMLInputElement;
    const { isComposing, inputType, data } = event as InputEvent;
    if (isComposing) {
        composing.value = el.value;
        active.value = Math.min(drawn.value.length, props.length - 1);
        // Con el código completo no se espera: ese teclado no confirma hasta salir del campo.
        if (drawn.value.length === props.length) write(drawn.value);
        return;
    }
    composing.value = null;
    // La sugerencia del teclado escribe el código entero sin pasar por «pegar».
    const suggested = clean(data ?? '');
    if (suggested.length >= props.length) {
        write(suggested.slice(0, props.length));
        el.value = code.value;
        place(props.length);
        return;
    }
    const cursor = el.selectionStart ?? el.value.length;
    const before = clean(el.value.slice(0, cursor));
    const after = clean(el.value.slice(cursor));
    write((before + after).slice(0, props.length));
    el.value = code.value;
    // Al borrar en medio, el siguiente retroceso borra la casilla anterior.
    place(before.length - (inputType === 'deleteContentBackward' && after ? 1 : 0));
}

/** Un código entero sustituye al que hubiera, esté donde esté el cursor. */
function onPaste(event: ClipboardEvent): void {
    const text = clean(event.clipboardData?.getData('text') ?? '');
    if (props.readonly || text.length < props.length) return;
    event.preventDefault();
    write(text.slice(0, props.length));
    void nextTick(() => place(props.length));
}

function onKeydown(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const to = { ArrowLeft: active.value - 1, ArrowRight: active.value + 1, Home: 0, End: code.value.length }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    place(to);
}

function onFocus(): void {
    focused.value = true;
    void nextTick(() => place(code.value.length));
}

function onBlur(): void {
    focused.value = false;
    composing.value = null;
}

function onClick(event: MouseEvent): void {
    const digits = [...(boxes.value?.querySelectorAll('[data-kore-digit]') ?? [])];
    // Un clic del teclado o de un lector de pantalla no tiene posición.
    if (event.detail === 0) return;
    const at = digits.findIndex((digit) => event.clientX <= digit.getBoundingClientRect().right);
    place(at === -1 ? props.length : at);
}

const initial = model.value;
const vDomValue = useDomValue<HTMLInputElement>({
    state: () => composing.value ?? code.value,
    read: (el) => el.value,
    adopt: (el) => write(fit(el.value)),
    restore(el) {
        model.value = initial;
        code.value = fit(initial);
        el.value = code.value;
    },
});

defineExpose({
    focus: () => input.value?.focus(),
    /** Vacía las casillas y vuelve a la primera: para un código incorrecto. */
    clear() {
        write('');
        input.value?.focus();
        void nextTick(() => place(0));
    },
});
</script>

<template>
    <KoreField :label :hint :error-message :field-id :required :data-kore-motion="motion">
        <div ref="boxes" class="group relative flex w-fit max-w-full items-center gap-2">
            <template v-for="i in length" :key="i">
                <span
                    data-kore-digit
                    aria-hidden="true"
                    class="flex min-w-0 items-center justify-center kore-control font-medium"
                    :class="[
                        BOX[size],
                        hasError ? 'kore-invalid' : !disabled && 'group-hover:border-kore-input-hover',
                        // El contorno transparente es para el modo de contraste alto, que no pinta sombras.
                        focused && active === i - 1 && ['outline-2 outline-transparent', hasError
                            ? 'shadow-[0_0_0_3px_var(--kore-ring-halo-destructive)]!'
                            : 'border-kore-ring! shadow-[0_0_0_3px_var(--kore-ring-halo)]!'],
                    ]"
                    :data-disabled="disabled ? '' : undefined"
                >
                    <template v-if="drawn[i - 1]">{{ masked ? '•' : drawn[i - 1] }}</template>
                    <span v-else-if="focused && !readonly && active === i - 1" class="h-[1.1em] w-px animate-pulse bg-kore-fg" />
                </span>
                <span v-if="separators.has(i) && i < length" aria-hidden="true" class="select-none text-lg font-medium text-kore-muted-fg">–</span>
            </template>

            <!-- 16px: por debajo, Safari de iOS amplía la página al enfocar. -->
            <input
                autocomplete="one-time-code"
                autocapitalize="off"
                spellcheck="false"
                :aria-label="label ? undefined : messages.vue.code"
                v-bind="$attrs"
                :id="fieldId"
                ref="input"
                v-dom-value
                :type="masked ? 'password' : 'text'"
                :inputmode="numeric ? 'numeric' : 'text'"
                :name
                :value="composing ?? code"
                :disabled
                :readonly
                :required
                :minlength="length"
                :aria-invalid="hasError ? 'true' : ($attrs['aria-invalid'] as 'true' | undefined)"
                :aria-describedby="describedBy"
                class="absolute inset-0 size-full cursor-text text-base opacity-0 disabled:cursor-not-allowed"
                @focus="onFocus"
                @blur="onBlur"
                @click="onClick"
                @input="onInput"
                @compositionend="onInput"
                @paste="onPaste"
                @keydown="onKeydown"
            />
        </div>
    </KoreField>
</template>
