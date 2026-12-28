<!-- Etiqueta flotante alrededor de cualquier campo de la librería, o de un control propio. -->
<script setup lang="ts">
import { computed, onMounted, onUpdated, shallowRef, useId, useTemplateRef, type VNode } from 'vue';

const props = withDefaults(
    defineProps<{
        label?: string;
        /** `over` sube al borde, `in` encoge dentro del campo, `on` está siempre en el borde. */
        variant?: 'over' | 'in' | 'on';
        required?: boolean;
        animated?: boolean;
    }>(),
    { variant: 'over', animated: true },
);

const slots = defineSlots<{ default?(): VNode[] }>();

const CONTROL = 'input:not([type="hidden"], [data-kore-sentinel]), textarea, select, button[role="combobox"], button[aria-haspopup]';
/** Siempre enseñan algo, aunque estén vacíos: `dd/mm/aaaa`, un color. */
const NEVER_EMPTY = ['date', 'time', 'datetime-local', 'month', 'week', 'color', 'range', 'file'];

const id = `kore-float-${useId()}`;
const root = useTemplateRef('root');
const controlId = shallowRef<string>();
const focused = shallowRef(false);
/** `null` hasta montar: en el servidor no hay control al que preguntar. */
const filled = shallowRef<boolean | null>(null);
const place = shallowRef<{ left: string; top?: string }>();

let lastId = 0;

function isFilled(control: HTMLElement): boolean {
    if (control instanceof HTMLInputElement) return NEVER_EMPTY.includes(control.type) || control.value !== '';
    if (control instanceof HTMLTextAreaElement || control instanceof HTMLSelectElement) return control.value !== '';
    return !root.value?.querySelector('[data-kore-placeholder]');
}

function refresh(): void {
    const box = root.value;
    const control = box?.querySelector<HTMLElement>(CONTROL);
    if (!box || !control) return;
    control.id ||= `${id}-${++lastId}`;
    controlId.value = control.id;
    filled.value = isFilled(control);

    // Un icono a la izquierda empuja el texto, y un aviso debajo cambia el alto del envoltorio.
    const style = getComputedStyle(control);
    const outer = box.getBoundingClientRect();
    const inner = control.getBoundingClientRect();
    if (!inner.height) return;
    const left = `${Math.round(inner.left - outer.left + (parseFloat(style.paddingLeft) || 0))}px`;
    const line = control instanceof HTMLTextAreaElement ? parseFloat(style.paddingTop) + parseFloat(style.lineHeight) / 2 : inner.height / 2;
    const top = `${Math.round(inner.top - outer.top + (Number.isFinite(line) ? line : inner.height / 2))}px`;
    if (left !== place.value?.left || top !== place.value.top) place.value = { left, top };
}

onMounted(refresh);
// El v-model del campo se lee al pintar este slot: si cambia desde fuera, se pasa por aquí.
onUpdated(refresh);

/** Antes de montar, por el v-model del campo: sin esto la etiqueta taparía el valor hasta hidratar. */
function guess(): boolean {
    const value = slots.default?.().find((node) => node.props && 'modelValue' in node.props)?.props?.modelValue as unknown;
    return Array.isArray(value) ? value.length > 0 : value !== undefined && value !== null && value !== '';
}

const isActive = (): boolean => focused.value || (filled.value ?? guess());

const RESTING = {
    in: 'top-2.5 left-3 text-sm',
    on: '-top-2.5 left-2 text-xs bg-kore-field px-1 rounded-kore-sm',
    over: 'top-5 left-3 -translate-y-1/2 text-sm',
};
const ACTIVE = {
    in: 'top-1 left-3 text-[10px]',
    on: '-top-2.5 left-2 text-xs bg-kore-field px-1 rounded-kore-sm',
    over: '-top-2.5 left-2 text-xs bg-kore-field px-1 rounded-kore-sm',
};

const position = computed(() => (active: boolean) => {
    if (!place.value || props.variant === 'on') return undefined;
    if (props.variant === 'in') return { left: place.value.left };
    return active ? undefined : place.value;
});

function onFocusout(event: FocusEvent): void {
    focused.value = Boolean(root.value?.contains(event.relatedTarget as Node | null));
    refresh();
}
</script>

<template>
    <div
        :id
        ref="root"
        class="kore-float-label relative"
        :class="[
            variant === 'in' && '[&_:is(input,textarea,select,button[aria-haspopup])]:pt-5 [&_:is(input,textarea,select,button[aria-haspopup])]:pb-1',
            // En reposo la etiqueta ocupa el sitio del texto de ayuda.
            variant !== 'on' && !isActive() && '[&_[data-kore-placeholder]]:opacity-0 [&_:is(input,textarea)]:placeholder:text-transparent',
        ]"
        :data-kore-motion="animated ? undefined : 'off'"
        @focusin="((focused = true), refresh())"
        @focusout="onFocusout"
        @input="refresh"
        @change="refresh"
    >
        <slot />
        <label
            v-if="label"
            :for="controlId"
            class="absolute z-[1] pointer-events-none origin-top-left transition-all kore-duration-base"
            :class="[isActive() ? ACTIVE[variant] : RESTING[variant], isActive() ? 'text-kore-primary-text' : 'text-kore-muted-fg']"
            :style="position(isActive())"
        >
            {{ label }}<span v-if="required" class="text-kore-destructive-text ml-0.5" aria-hidden="true">*</span>
        </label>
    </div>
</template>
