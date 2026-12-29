<!-- Etiqueta flotante alrededor de cualquier campo de la librería, o de un control propio. -->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, onUpdated, shallowRef, useId, useTemplateRef, type VNode } from 'vue';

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

const CONTROL = 'input:not([type="hidden"], [data-kore-sentinel], [data-kore-required]), textarea, select, button[role="combobox"], button[aria-haspopup]';
/** Siempre enseñan algo, aunque estén vacíos: `dd/mm/aaaa`, un color. */
const NEVER_EMPTY = ['date', 'time', 'datetime-local', 'month', 'week', 'color', 'range', 'file'];
/** Etiquetas elegidas, la muestra de un color y las casillas de un código. */
const CONTENT = '[data-kore-tag], [data-kore-color], [data-kore-digit]';

const id = `kore-float-${useId()}`;
const root = useTemplateRef('root');
const controlId = shallowRef<string>();
const focused = shallowRef(false);
/** `null` hasta montar: en el servidor no hay control al que preguntar. */
const filled = shallowRef<boolean | null>(null);
/** Las casillas de un código no tienen sitio dentro para la etiqueta: con `in` va al borde. */
const boxed = shallowRef(false);
const place = shallowRef<{ left: string; top?: string }>();

let lastId = 0;

function isFilled(control: HTMLElement): boolean {
    if (root.value?.querySelector(CONTENT)) return true;
    if (control instanceof HTMLInputElement) return NEVER_EMPTY.includes(control.type) || control.value !== '';
    if (control instanceof HTMLTextAreaElement) return control.value !== '';
    // Lo que cuenta es si enseña un texto: la opción vacía puede decir «Elige».
    if (control instanceof HTMLSelectElement) return control.multiple || Boolean(control.selectedOptions[0]?.text.trim());
    return !root.value?.querySelector('[data-kore-placeholder]');
}

function refresh(): void {
    const box = root.value;
    const control = box?.querySelector<HTMLElement>(CONTROL);
    if (!box || !control) return;
    control.id ||= `${id}-${++lastId}`;
    controlId.value = control.id;
    filled.value = isFilled(control);
    boxed.value = Boolean(box.querySelector('[data-kore-digit]'));
    watchWrites(control);

    // El botón de un select múltiple cubre la caja, que es la que tiene el relleno.
    const frame = (control instanceof HTMLButtonElement && control.closest<HTMLElement>('[data-kore-box]')) || control;
    // Un icono a la izquierda empuja el texto, y un aviso debajo cambia el alto del envoltorio.
    const style = getComputedStyle(frame);
    const outer = box.getBoundingClientRect();
    const inner = frame.getBoundingClientRect();
    if (!inner.height) return;
    const left = `${Math.round(inner.left - outer.left + (parseFloat(style.paddingLeft) || 0))}px`;
    const line = control instanceof HTMLTextAreaElement ? parseFloat(style.paddingTop) + parseFloat(style.lineHeight) / 2 : inner.height / 2;
    const top = `${Math.round(inner.top - outer.top + (Number.isFinite(line) ? line : inner.height / 2))}px`;
    if (left !== place.value?.left || top !== place.value.top) place.value = { left, top };
}

let watched: HTMLElement | null = null;

/** Asignar `value` por código no avisa de ninguna forma: se pone un setter en el propio control. */
function watchWrites(control: HTMLElement): void {
    if (control === watched) return;
    watched = control;
    // Vue elige la opción de un `<select>` con `selectedIndex`.
    for (const property of control instanceof HTMLSelectElement ? ['value', 'selectedIndex'] : ['value']) {
        const before = Object.getOwnPropertyDescriptor(control, property)
            ?? Object.getOwnPropertyDescriptor(Object.getPrototypeOf(control) as object, property);
        if (!before?.get || !before.set) continue;
        Object.defineProperty(control, property, {
            configurable: true,
            enumerable: before.enumerable,
            get: () => before.get!.call(control) as unknown,
            set(value: unknown) {
                before.set!.call(control, value);
                queueMicrotask(refresh);
            },
        });
    }
}

/** El navegador vacía los campos después de avisar, y los de la librería vuelven a su valor un poco más tarde. */
function onReset(event: Event): void {
    if (event.target === (watched as HTMLInputElement | null)?.form) setTimeout(refresh);
}

const observers: { disconnect(): void }[] = [];
/** Hasta que está en su sitio no se mueve: con SSR, al cargar se la vería deslizarse. */
const settled = shallowRef(false);
let frame = 0;

onMounted(() => {
    refresh();
    // Dos cuadros: en el primero el navegador aún no ha calculado la posición nueva.
    frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => (settled.value = true))));
    // Un campo que cambia por dentro no repinta este slot, y uno cargado aparte llega más tarde.
    const changes = new MutationObserver(refresh);
    changes.observe(root.value!, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-kore-placeholder', 'type'] });
    observers.push(changes);
    // Montado oculto no hay nada que medir.
    if (typeof ResizeObserver !== 'undefined') {
        const size = new ResizeObserver(refresh);
        size.observe(root.value!);
        observers.push(size);
    }
    document.addEventListener('reset', onReset);
});
// El v-model del campo se lee al pintar este slot: si cambia desde fuera, se pasa por aquí.
onUpdated(refresh);
onBeforeUnmount(() => {
    cancelAnimationFrame(frame);
    observers.forEach((o) => o.disconnect());
    document.removeEventListener('reset', onReset);
});

/** Antes de montar, por el v-model del campo: sin esto la etiqueta taparía el valor hasta hidratar. */
function guess(): boolean {
    const field = slots.default?.().find((node) => node.props && 'modelValue' in node.props);
    if (['KoreInputOtp', 'KoreColorPicker'].includes((field?.type as { __name?: string } | undefined)?.__name ?? '')) return true;
    const value = field?.props?.modelValue as unknown;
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

const shape = computed(() => (props.variant === 'in' && boxed.value ? 'over' : props.variant));

const position = computed(() => (active: boolean) => {
    if (!place.value || shape.value === 'on') return undefined;
    if (shape.value === 'in') return { left: place.value.left };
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
            shape === 'in' && '[&_:is([data-kore-box],:is(input,textarea,select,button[aria-haspopup]):not([data-kore-box]_*))]:pt-5 [&_:is([data-kore-box],:is(input,textarea,select,button[aria-haspopup]):not([data-kore-box]_*))]:pb-1',
            // En reposo la etiqueta ocupa el sitio del texto de ayuda.
            shape !== 'on' && !isActive() && '[&_[data-kore-placeholder]]:opacity-0 [&_:is(input,textarea)]:placeholder:text-transparent',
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
            class="absolute z-[1] pointer-events-none origin-top-left"
            :class="[settled && 'transition-all kore-duration-base', isActive() ? ACTIVE[shape] : RESTING[shape], isActive() ? 'text-kore-primary-text' : 'text-kore-muted-fg']"
            :style="position(isActive())"
        >
            {{ label }}<span v-if="required" class="text-kore-destructive-text ml-0.5" aria-hidden="true">*</span>
        </label>
    </div>
</template>
