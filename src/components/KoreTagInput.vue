<script setup lang="ts">
import { X } from '@lucide/vue';
import { onBeforeUnmount, computed, nextTick, shallowRef, useAttrs, useId, useTemplateRef, watch } from 'vue';
import { useField, withError, type KoreFieldProps } from '../composables/field';
import { useRequired } from '../composables/required';
import { useSelectForm } from '../composables/select-form';
import { useKoreConfig } from '../config';
import { replaceText } from '../utils/text';
import HiddenValues from './form/HiddenValues.vue';
import RequiredInput from './form/RequiredInput.vue';
import KoreField from './KoreField.vue';

const props = withDefaults(
    defineProps<
        KoreFieldProps & {
            /** El carácter que cierra una etiqueta, además de Intro. Al pegar, también el salto de línea. */
            separator?: string | readonly string[];
            max?: number;
            allowDuplicate?: boolean;
            /** Lo que quede escrito se añade al salir del campo. */
            addOnBlur?: boolean;
            placeholder?: string;
            clearable?: boolean;
            /** Propuestas mientras se escribe. No limitan lo que se puede añadir. */
            suggestions?: readonly string[];
            /** Cambia el texto antes de añadirlo: `(t) => t.toLowerCase()`. */
            transform?: (text: string) => string;
            /** Devuelve `false`, o el motivo, para no admitir una etiqueta. */
            validate?: (tag: string) => boolean | string;
        }
    >(),
    { separator: ',', addOnBlur: true, showError: true, animated: true },
);

defineOptions({ inheritAttrs: false });

defineSlots<{ tag?(props: { tag: string; index: number }): unknown }>();

const model = defineModel<readonly string[] | null>();
const emit = defineEmits<{ add: [tag: string]; remove: [tag: string] }>();

const { messages } = useKoreConfig();
const attrs = useAttrs();
const listId = useId();
/** `required`: el control no lo valida el navegador. */
const guard = useRequired({
    required: () => Boolean(props.required && !locked.value),
    empty: () => !tags.value.length,
    shows: () => props.showError !== false,
    focus: () => input.value?.focus(),
});
const { fieldId, size, errorMessage, hasError, describedBy, motion } = useField(withError(props, () => guard.missing.value));
const root = useTemplateRef('root');
const input = useTemplateRef('input');

const CONTROL = {
    sm: 'text-xs pointer-coarse:text-base py-0.5 px-2 min-h-(--kore-control-sm)',
    md: 'text-sm pointer-coarse:text-base py-1 px-2.5 min-h-(--kore-control-md)',
    lg: 'text-base py-1.5 px-3 min-h-(--kore-control-lg)',
};
const CHIP = { sm: 'text-xs px-1.5 py-0.5', md: 'text-xs px-2 py-0.5', lg: 'text-sm px-2.5 py-1' };
const ICON = { sm: 'size-3', md: 'size-3.5', lg: 'size-4' };

const tags = computed(() => (Array.isArray(model.value) ? (model.value as string[]) : []));
const locked = computed(() => Boolean(props.disabled || props.readonly));

const text = shallowRef('');
/** Por qué no se ha añadido lo último. */
const rejection = shallowRef('');
/** Lo que oye un lector de pantalla: añadir y quitar no mueven el foco. */
const announcement = shallowRef('');

// ── Añadir ──────────────────────────────────────────────────────────────────

const separators = computed(() => [props.separator].flat().filter(Boolean));

function split(value: string): string[] {
    return separators.value.reduce((parts, separator) => parts.flatMap((part) => part.split(separator)), value.split(/\r?\n/));
}

function problem(tag: string, list: string[]): string {
    if (props.max !== undefined && list.length >= props.max) return replaceText(messages.vue.max_reached, { max: props.max });
    if (!props.allowDuplicate && list.includes(tag)) return replaceText(messages.vue.tag_duplicate, { tag });
    const verdict = props.validate?.(tag) ?? true;
    return verdict === true ? '' : verdict || replaceText(messages.vue.tag_invalid, { tag });
}

/** Devuelve lo que no se ha podido añadir. */
// Al irse el aviso no puede volver a leerse lo que se añadió antes.
watch(rejection, (text) => text && (announcement.value = ''));

function add(parts: string[]): string[] {
    const list = [...tags.value];
    const added: string[] = [];
    const rejected: string[] = [];
    rejection.value = '';
    for (const part of parts) {
        const tag = (props.transform?.(part.trim()) ?? part).trim();
        if (!tag) continue;
        const reason = problem(tag, list);
        if (reason) {
            rejection.value ||= reason;
            rejected.push(part.trim());
            continue;
        }
        list.push(tag);
        added.push(tag);
    }
    if (added.length === 0) return rejected;
    model.value = list;
    announcement.value = replaceText(messages.vue.tag_added, { tag: added.join(', ') });
    added.forEach((tag) => emit('add', tag));
    return rejected;
}

/** Lo rechazado se queda escrito, para corregirlo. */
function addText(value = text.value): void {
    if (locked.value) return;
    text.value = add(split(value)).join(separators.value[0] ?? ' ');
}

function onInput(event: Event): void {
    text.value = (event.target as HTMLInputElement).value;
    // Lleno, el aviso no se va al seguir escribiendo.
    rejection.value = text.value && props.max !== undefined && tags.value.length >= props.max ? replaceText(messages.vue.max_reached, { max: props.max }) : '';
    const { isComposing, inputType } = event as InputEvent;
    if (isComposing) return;
    // Elegir una propuesta no pasa por el teclado.
    const picked = inputType === undefined || inputType === 'insertReplacementText';
    // Los teclados de móvil no dicen qué tecla se ha pulsado: el separador se busca en el texto.
    if (separators.value.some((separator) => text.value.includes(separator)) || (picked && props.suggestions?.includes(text.value))) addText();
    void repaint();
}

async function repaint(): Promise<void> {
    await nextTick();
    if (input.value && input.value.value !== text.value) input.value.value = text.value;
}

function onPaste(event: ClipboardEvent): void {
    const pasted = event.clipboardData?.getData('text') ?? '';
    const several = split(pasted).length > 1;
    // Un trozo pegado en medio de lo que se escribe es texto, no una etiqueta.
    if (locked.value || !pasted || (text.value && !several)) return;
    event.preventDefault();
    const { selectionStart, selectionEnd } = event.target as HTMLInputElement;
    addText(text.value.slice(0, selectionStart ?? undefined) + pasted + text.value.slice(selectionEnd ?? text.value.length));
}

function onKeydown(event: KeyboardEvent): void {
    if (event.isComposing || event.keyCode === 229) return;
    const el = event.target as HTMLInputElement;
    if (event.key === 'Enter') {
        // No envía el formulario: aquí Intro es «otra etiqueta».
        event.preventDefault();
        addText();
    } else if (event.key === 'Backspace' && text.value === '' && !event.repeat) {
        remove(tags.value.length - 1);
    } else if (event.key === 'ArrowLeft' && el.selectionStart === 0 && el.selectionEnd === 0) {
        focusTag(tags.value.length - 1);
    }
}

/**
 * Al salir pulsando otra cosa se espera a soltar: la etiqueta nueva puede ocupar
 * otra línea, y el botón pulsado se movería de debajo del ratón antes del clic.
 * Con eventos de ratón y no de puntero: con el dedo, el foco se va en el `mousedown`, tras el `pointerup`.
 */
let pressed = false;
let waiting = false;
const onPress = (): void => void (pressed = true);

function onRelease(): void {
    pressed = false;
    if (!waiting) return;
    stopWatching();
    addText();
}

/** En iOS, tocar «Enviar» no saca el foco del campo: sin esto, lo escrito no llegaría. */
function onSubmit(event: Event): void {
    if (props.addOnBlur && event.target === input.value?.form) addText();
}

function stopWatching(): void {
    pressed = waiting = false;
    document.removeEventListener('submit', onSubmit, true);
    document.removeEventListener('mousedown', onPress, true);
    document.removeEventListener('mouseup', onRelease, true);
    document.removeEventListener('dragend', onRelease, true);
}

function onFocus(): void {
    stopWatching();
    document.addEventListener('submit', onSubmit, true);
    document.addEventListener('mousedown', onPress, true);
    document.addEventListener('mouseup', onRelease, true);
    document.addEventListener('dragend', onRelease, true);
}

function onBlur(event: FocusEvent): void {
    waiting = pressed && props.addOnBlur;
    if (waiting) return;
    stopWatching();
    if (props.addOnBlur && !root.value?.contains(event.relatedTarget as Node | null)) addText();
}

onBeforeUnmount(stopWatching);

// ── Quitar ──────────────────────────────────────────────────────────────────

function remove(index: number): void {
    const tag = tags.value[index];
    if (tag === undefined || locked.value) return;
    model.value = tags.value.filter((_, i) => i !== index);
    rejection.value = '';
    announcement.value = replaceText(messages.vue.tag_removed, { tag });
    emit('remove', tag);
}

function clear(): void {
    text.value = rejection.value = '';
    model.value = [];
    input.value?.focus();
}

/** Más allá de la última etiqueta está el texto. */
function focusTag(index: number): void {
    const buttons = root.value?.querySelectorAll<HTMLElement>('[data-kore-tag] button') ?? [];
    if (index >= buttons.length) input.value?.focus();
    else buttons[Math.max(0, index)]?.focus();
}

function onTagKeydown(event: KeyboardEvent, index: number): void {
    if (event.key === 'ArrowLeft') focusTag(index - 1);
    else if (event.key === 'ArrowRight') focusTag(index + 1);
    else if (event.key === 'Backspace' || event.key === 'Delete') removeFocused(index);
    else return;
    event.preventDefault();
}

/** El botón pulsado desaparece: el foco pasa al que ocupa su sitio. */
function removeFocused(index: number): void {
    remove(index);
    void nextTick(() => focusTag(index));
}

// ── Formulario ──────────────────────────────────────────────────────────────

const initial = model.value;

function restore(): void {
    text.value = rejection.value = '';
    model.value = initial;
}

useSelectForm({
    root,
    values: () => (props.name ? tags.value : []),
    multiple: () => true,
    // Un reinicio parcial con menos inputs que etiquetas iniciales las escribe a medias.
    onWrite: (values) => (values.every((value) => initial?.includes(value)) ? restore() : (model.value = values)),
    onReset: restore,
});

defineExpose({ focus: () => input.value?.focus(), clear });
</script>

<template>
    <KoreField :label :hint :error-message :field-id :required :data-kore-motion="motion">
        <div
            ref="root"
            data-kore-box
            class="relative flex flex-wrap items-center gap-1.5 kore-control"
            :class="[CONTROL[size], hasError && 'kore-invalid', locked ? '' : 'cursor-text']"
            :data-disabled="disabled ? '' : undefined"
            @click.self="input?.focus()"
        >
            <HiddenValues :name :values="tags" list :disabled :form="(attrs.form as string | undefined)" />
            <RequiredInput :guard :form="(attrs.form as string | undefined)" />

            <!-- Siempre: al aparecer junto al botón de limpiar, Vue movería el `<input>` y perdería el foco. -->
            <ul role="list" class="contents">
                <li
                    v-for="(tag, index) in tags"
                    :key="index"
                    data-kore-tag
                    class="inline-flex max-w-full items-center gap-1 rounded-kore-sm bg-kore-primary/10 text-kore-primary-text"
                    :class="CHIP[size]"
                >
                    <span class="truncate"><slot name="tag" :tag :index>{{ tag }}</slot></span>
                    <!-- Fuera del tabulador: se llega con la flecha izquierda desde el texto. -->
                    <button
                        v-if="!locked"
                        type="button"
                        tabindex="-1"
                        :aria-label="`${messages.form.remove_tag}: ${tag}`"
                        class="relative after:absolute after:-inset-1.5 rounded-kore-sm opacity-60 hover:opacity-100 focus-visible:opacity-100 kore-transition kore-focus pointer-coarse:-m-1.5 pointer-coarse:p-1.5"
                        @click="removeFocused(index)"
                        @keydown="onTagKeydown($event, index)"
                    >
                        <X :class="ICON[size]" aria-hidden="true" />
                    </button>
                </li>
            </ul>

            <input
                autocomplete="off"
                enterkeyhint="done"
                v-bind="$attrs"
                :id="fieldId"
                ref="input"
                type="text"
                :value="text"
                :placeholder
                :list="suggestions?.length && !locked ? listId : undefined"
                :disabled
                :readonly
                :aria-required="required || undefined"
                :aria-invalid="hasError ? 'true' : ($attrs['aria-invalid'] as 'true' | undefined)"
                :aria-describedby="describedBy"
                class="min-w-[80px] flex-1 border-0 bg-transparent p-0 text-kore-fg outline-none [&::-webkit-calendar-picker-indicator]:hidden! placeholder:text-kore-muted-fg disabled:cursor-not-allowed"
                @input="onInput"
                @compositionend="onInput"
                @paste="onPaste"
                @keydown="onKeydown"
                @focus="onFocus"
                @blur="onBlur"
            />
            <datalist v-if="suggestions?.length" :id="listId">
                <option v-for="suggestion in suggestions.filter((s) => allowDuplicate || !tags.includes(s))" :key="suggestion" :value="suggestion" />
            </datalist>

            <button
                v-if="clearable && !locked && tags.length"
                type="button"
                :aria-label="messages.form.clear"
                class="relative after:absolute after:-inset-1.5 ml-auto shrink-0 rounded-kore-sm text-kore-muted-fg hover:text-kore-fg kore-transition kore-focus"
                @click="clear"
            >
                <X :class="ICON[size]" aria-hidden="true" />
            </button>
        </div>

        <p role="status" :class="rejection ? 'mt-1 text-xs text-kore-muted-fg' : 'sr-only'">{{ rejection || announcement }}</p>
    </KoreField>
</template>
