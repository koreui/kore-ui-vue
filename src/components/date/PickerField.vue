<!-- El campo de una fecha, una hora o un color: etiqueta, disparador (o texto que se escribe), envío en formularios y panel. -->
<script setup lang="ts">
import { X } from '@lucide/vue';
import { computed, nextTick, onBeforeUnmount, shallowRef, useAttrs, useId, useTemplateRef, watch, type Component } from 'vue';
import { CONTROL_ICON_SIZE, CONTROL_SIZE, READONLY, useField, withError, type KoreFieldProps } from '../../composables/field';
import { usePopover } from '../../composables/popover';
import { useRequired } from '../../composables/required';
import { useSelectOnFocus } from '../../composables/select-on-focus';
import { useSelectForm } from '../../composables/select-form';
import { vShown } from '../../composables/shown';
import { useKoreConfig } from '../../config';
import HiddenValues from '../form/HiddenValues.vue';
import RequiredInput from '../form/RequiredInput.vue';
import KoreField from '../KoreField.vue';

export interface TypedValue {
    /** El valor actual, o `''`. */
    value: string;
    /** Cómo se enseña mientras se escribe. */
    edit: string;
    pattern: string;
    /** De lo escrito al valor; `null` si no vale. */
    parse: (text: string) => string | null;
}

const props = withDefaults(
    defineProps<
        KoreFieldProps & {
            placeholder?: string;
            clearable?: boolean;
            /** Lo elegido, como se lee. */
            text: string;
            /** Lo que se envía en un formulario. */
            values: string[];
            /** El campo guarda una lista: los inputs ocultos van como `nombre[]`. */
            list?: boolean;
            icon?: Component;
            /** Una flecha: gira con el panel abierto. */
            iconTurns?: boolean;
            panelLabel: string;
            inline?: boolean;
            /** El panel mide como poco lo que el campo. */
            wide?: boolean;
            /** Con él, el campo se puede escribir. */
            typed?: TypedValue;
            /** Atiende Escape antes de cerrar; `true` si había algo que deshacer dentro. */
            escape?: () => boolean;
        }
    >(),
    { showError: true, animated: true },
);

defineOptions({ inheritAttrs: false });

const emit = defineEmits<{
    clear: [];
    typed: [value: string];
    /** Lo que se va escribiendo ya es una fecha: el calendario puede ir hacia allí. */
    peek: [value: string];
    shown: [];
    /** Hay que llevar el foco dentro del panel. */
    enter: [];
    hidden: [];
    /** Otro ha escrito en los inputs ocultos del formulario. */
    written: [values: string[]];
    reset: [];
}>();

const config = useKoreConfig();
const attrs = useAttrs();
/** Lo escrito no se entiende o no se admite: se queda a la vista, marcado, hasta que se corrija. */
const rejected = shallowRef(false);
/** `required`: el control no lo valida el navegador. */
const guard = useRequired({
    required: () => Boolean(props.required && !props.disabled && !props.readonly && !rejected.value),
    empty: () => !props.values.some(Boolean),
    shows: () => props.showError !== false,
    focus: () => (control.value ?? root.value?.querySelector<HTMLElement>('[tabindex="0"]') ?? root.value?.querySelector<HTMLElement>('button:enabled'))?.focus(),
});
const { fieldId, size, errorMessage, hasError, describedBy, motion } = useField(
    withError(props, () => (rejected.value ? config.messages.vue.typed_invalid : guard.missing.value)),
);

const root = useTemplateRef('root');
const control = useTemplateRef('control');
const panel = useTemplateRef('panel');
const panelId = useId();

const locked = computed(() => Boolean(props.disabled || props.readonly));
const hasValue = computed(() => props.text !== '');
const canClear = computed(() => Boolean(props.clearable) && !locked.value && hasValue.value);

// ── Panel ───────────────────────────────────────────────────────────────────

/** Al escribir, el foco se queda en el texto y el calendario solo acompaña. */
let focusInside = true;

const { open, mounted, show, hide: hidePanel, onTab, z } = usePopover({
    anchor: control,
    root,
    panel,
    trigger: control,
    onShown: () => emit('shown'),
    enter: () => focusInside && emit('enter'),
    onHidden: () => emit('hidden'),
    onEscape: () => props.escape?.() ?? false,
    floating: () => ({ minWidth: props.wide }),
});

/** Tras elegir con el dedo, enfocar un campo de texto abriría el teclado. */
function hide(returnFocus = panel.value?.contains(document.activeElement) ?? false): void {
    const keyboard = props.typed && window.matchMedia?.('(pointer: coarse)').matches;
    // Se ha elegido en el panel: lo escrito ya no cuenta.
    if (returnFocus) forget();
    hidePanel(returnFocus && !keyboard);
}

function openPanel(focus = true): void {
    if (locked.value || props.inline) return;
    if (open.value) {
        if (focus) emit('enter');
        return;
    }
    focusInside = focus;
    void show();
}

const toggle = (): void => (open.value ? hide() : openPanel());

watch(locked, (value) => {
    if (!value) return;
    forget();
    hide();
});

function onControlKeydown(event: KeyboardEvent): void {
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === 'ArrowDown') {
        event.preventDefault();
        openPanel();
    } else if (event.key === 'Tab') {
        hide();
    } else if (event.key === 'Enter' && props.typed) {
        onEnter(event);
    }
}

function clear(): void {
    forget();
    emit('clear');
    control.value?.focus();
}

// ── Escribir ────────────────────────────────────────────────────────────────

const draft = shallowRef<string | null>(null);
const shownText = computed(() => draft.value ?? props.text);
const input = computed(() => (props.typed ? (control.value as HTMLInputElement | null) : null));

watch(
    () => props.typed?.edit,
    (edit) => {
        rejected.value = false;
        if (draft.value !== null) draft.value = document.activeElement === control.value ? (edit ?? '') : null;
    },
);

// Que no se envíe el valor de antes con otro a la vista.
watch(rejected, (is) => input.value?.setCustomValidity(is ? config.messages.vue.typed_invalid : ''), { flush: 'sync' });

function forget(): void {
    draft.value = null;
    rejected.value = false;
}

const selection = useSelectOnFocus();

function onFocus(event: Event): void {
    if (locked.value) return;
    stopWaiting();
    document.addEventListener('mousedown', onPress, true);
    if (!rejected.value) draft.value = props.typed!.edit;
    selection.onFocus(event);
}

/** Devuelve si lo escrito vale. */
function read(): boolean {
    const { typed } = props;
    if (!typed || draft.value === null || draft.value === typed.edit) return true;
    if (draft.value.trim() === '') {
        if (typed.value) emit('clear');
        return true;
    }
    const value = typed.parse(draft.value);
    if (value === null) return false;
    if (value !== typed.value) emit('typed', value);
    return true;
}

/** El valor no cambia hasta salir o pulsar Intro: camino de «31/02» se pasa por el 3 de febrero, y de «14:30», por la 1. */
function onInput(event: Event): void {
    draft.value = (event.target as HTMLInputElement).value;
    rejected.value = false;
    const value = (event as InputEvent).isComposing ? null : props.typed?.parse(draft.value);
    if (value) emit('peek', value);
}

/** Con el ratón apretado, el aviso movería lo que se está pulsando y el clic se perdería: espera a que se suelte. */
let isPressed = false;
const onPress = (): void => {
    isPressed = true;
    document.addEventListener('mouseup', onRelease, true);
    document.addEventListener('dragend', onRelease, true);
};
function onRelease(): void {
    const isLeft = document.activeElement !== control.value;
    isPressed = false;
    document.removeEventListener('mouseup', onRelease, true);
    document.removeEventListener('dragend', onRelease, true);
    if (isLeft) leave();
}
function stopWaiting(): void {
    isPressed = false;
    document.removeEventListener('mousedown', onPress, true);
    document.removeEventListener('mouseup', onRelease, true);
    document.removeEventListener('dragend', onRelease, true);
}
onBeforeUnmount(stopWaiting);

function onBlur(): void {
    if (isPressed && !locked.value && !read()) return;
    leave();
}

function leave(): void {
    stopWaiting();
    // Sin sitio donde decir que no vale, se queda el valor de antes.
    if (!locked.value && !read() && props.showError !== false) return void (rejected.value = true);
    forget();
    // Lo escrito puede leerse de otra forma: si el valor es el mismo, Vue no repinta.
    void nextTick(() => input.value && (input.value.value = shownText.value));
}

/** Toma lo escrito. Si no vale no se envía el formulario: el panel sigue ahí para corregirlo. */
function onEnter(event: KeyboardEvent): void {
    const valid = read();
    if (open.value || !valid) event.preventDefault();
    rejected.value = !valid;
    if (!valid) return;
    hide();
    void nextTick(() => draft.value !== null && (draft.value = props.typed!.edit));
}

/** Con el dedo saldrían a la vez el calendario y el teclado: ahí se abre con el icono. */
let touching = false;

function onPointerdown(event: PointerEvent): void {
    touching = event.pointerType === 'touch';
}

function onInputClick(): void {
    if (!touching) openPanel(false);
}

// ── Formulario ──────────────────────────────────────────────────────────────

useSelectForm({
    root,
    values: () => (props.name ? props.values : []),
    multiple: () => Boolean(props.list),
    onWrite: (values) => emit('written', values),
    onReset() {
        forget();
        emit('reset');
    },
});

const split = computed(() => {
    const entries = Object.entries(attrs).filter(([name]) => name !== 'aria-describedby');
    return {
        aria: Object.fromEntries(entries.filter(([name]) => name.startsWith('aria-'))),
        rest: Object.fromEntries(entries.filter(([name]) => !name.startsWith('aria-'))),
    };
});

const controlAttrs = computed(() => ({
    id: fieldId.value,
    role: 'combobox',
    'aria-haspopup': 'dialog' as const,
    'aria-expanded': open.value,
    'aria-controls': mounted.value ? panelId : undefined,
    'aria-required': props.required || undefined,
    'aria-readonly': props.readonly || undefined,
    'aria-invalid': hasError.value || undefined,
    'aria-describedby': describedBy.value,
    ...split.value.aria,
}));

/** El hueco de los iconos, que van encima: un botón no puede ir dentro de otro. */
const PADDING = { sm: 'pr-7', md: 'pr-9', lg: 'pr-10' };
const PADDING_CLEAR = { sm: 'pr-12', md: 'pr-14', lg: 'pr-16' };
/** Con el foco dentro del panel, el campo sigue marcado como activo. */
const OPEN = 'border-kore-ring! shadow-[0_0_0_3px_var(--kore-ring-halo)]!';
const ICONS = { sm: 'right-2.5', md: 'right-3', lg: 'right-3.5' };

defineExpose({ open, show: openPanel, hide, focus: () => control.value?.focus() });
</script>

<template>
    <KoreField :label :hint :error-message :field-id :required :labelable="!inline" :data-kore-motion="motion">
        <div v-bind="split.rest" ref="root" class="relative">
            <HiddenValues :name :values :list :disabled :form="(attrs.form as string | undefined)" />
            <RequiredInput :guard :form="(attrs.form as string | undefined)" />

            <!-- Sin control al que apuntar: el grupo toma su nombre de la etiqueta. -->
            <div
                v-if="inline"
                :id="fieldId"
                role="group"
                :aria-labelledby="label ? `${fieldId}-label` : undefined"
                :aria-label="label ? undefined : panelLabel"
                :aria-describedby="describedBy"
                v-bind="split.aria"
                class="rounded-kore-lg border border-kore-border p-3 text-kore-fg"
                :class="[wide ? 'bg-kore-surface' : 'bg-kore-bg', hasError && 'border-kore-destructive!', disabled && 'opacity-60']"
            >
                <slot name="panel" />
            </div>

            <template v-else>
                <input
                    v-if="typed"
                    v-bind="controlAttrs"
                    ref="control"
                    type="text"
                    autocomplete="off"
                    :value="shownText"
                    :placeholder="placeholder ?? typed.pattern"
                    :disabled
                    :readonly
                    class="block w-full kore-control"
                    :class="[CONTROL_SIZE[size], canClear ? PADDING_CLEAR[size] : PADDING[size], open && !hasError && OPEN, readonly && READONLY]"
                    @focus="onFocus"
                    @blur="onBlur"
                    @mouseup="selection.onMouseup"
                    @input="onInput"
                    @compositionend="onInput"
                    @pointerdown="onPointerdown"
                    @click="onInputClick"
                    @keydown="onControlKeydown"
                />
                <button
                    v-else
                    v-bind="controlAttrs"
                    ref="control"
                    type="button"
                    :disabled
                    class="block w-full kore-control text-left"
                    :class="[
                        CONTROL_SIZE[size],
                        canClear ? PADDING_CLEAR[size] : PADDING[size],
                        open && !hasError && OPEN,
                        disabled ? 'cursor-not-allowed' : readonly ? ['cursor-default', READONLY] : 'cursor-pointer',
                    ]"
                    @click="toggle"
                    @keydown="onControlKeydown"
                >
                    <span class="flex items-center gap-2">
                        <slot name="leading" />
                        <span :data-kore-placeholder="hasValue ? undefined : ''" class="block truncate" :class="!hasValue && 'text-kore-muted-fg'">{{ text || placeholder || '\u00a0' }}</span>
                    </span>
                </button>

                <div class="absolute inset-y-0 flex items-center gap-1.5 text-kore-muted-fg pointer-events-none" :class="[ICONS[size], disabled && 'opacity-50']">
                    <button
                        v-if="canClear"
                        type="button"
                        :aria-label="config.messages.form.clear"
                        class="relative after:absolute after:-inset-1.5 pointer-events-auto hover:text-kore-fg kore-transition kore-focus rounded-kore-sm"
                        @click="clear"
                    >
                        <X :class="CONTROL_ICON_SIZE[size]" aria-hidden="true" />
                    </button>
                    <!-- Con el teclado se abre desde el texto, con la flecha abajo. -->
                    <button
                        v-if="typed && !locked"
                        type="button"
                        tabindex="-1"
                        :aria-label="panelLabel"
                        class="pointer-events-auto hover:text-kore-fg kore-transition rounded-kore-sm pointer-coarse:p-1.5 pointer-coarse:-m-1.5"
                        @click="toggle"
                    >
                        <component :is="icon" :class="CONTROL_ICON_SIZE[size]" aria-hidden="true" />
                    </button>
                    <component :is="icon" v-else :class="[CONTROL_ICON_SIZE[size], iconTurns && ['kore-transition', open && 'rotate-180']]" aria-hidden="true" />
                </div>

                <Teleport v-if="mounted" to="body">
                    <div
                        v-shown="open"
                        :id="panelId"
                        ref="panel"
                        data-kore-layer
                        role="dialog"
                        :aria-label="panelLabel"
                        class="kore-pop fixed z-[9999] kore-panel in-data-kore-pointer:**:outline-none! p-3 max-w-[calc(100vw-1rem)] max-h-[calc(100dvh-1rem)] overflow-auto"
                        :style="{ zIndex: z }"
                        @mousedown.stop
                        @keydown.tab="onTab"
                    >
                        <slot name="panel" />
                    </div>
                </Teleport>
            </template>
        </div>
    </KoreField>
</template>
