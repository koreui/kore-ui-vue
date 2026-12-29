<script setup lang="ts">
import { nextTick, onBeforeUnmount, onDeactivated, onMounted, onUpdated, ref, useId, useTemplateRef, watch } from 'vue';
import { useKoreConfig } from '../config';
import { startFloating, type FloatingHandle, type KorePlacement } from '../utils/floating';
import { vShown } from '../composables/shown';

const props = withDefaults(
    defineProps<{
        /** Vacío, no hay tooltip. */
        text?: string | null;
        position?: KorePlacement;
        /** Milisegundos hasta que aparece. */
        delay?: number;
        animated?: boolean;
    }>(),
    { animated: true },
);

const { ui } = useKoreConfig();
const id = useId();
const wrapper = useTemplateRef('wrapper');
const panel = useTemplateRef('panel');
const show = ref(false);
const mounted = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;
let holdTimer: ReturnType<typeof setTimeout> | undefined;
/** El dedo ha hecho salir el texto: al levantarlo no se pulsa lo de dentro. */
let isHeld = false;
let pressedAt: { x: number; y: number } | null = null;
let floating: FloatingHandle | null = null;
let described: Element | null = null;

const tokensOf = (el: Element): string[] => (el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((token) => token && token !== id);

function undescribe(): void {
    if (!described) return;
    const rest = tokensOf(described).join(' ');
    if (rest) described.setAttribute('aria-describedby', rest);
    else described.removeAttribute('aria-describedby');
    described = null;
}

/** El texto se une al control de dentro: un envoltorio sin rol no se anuncia nunca. */
function describe(): void {
    const root = wrapper.value;
    const control = root?.querySelector('button, a[href], input:not([type="hidden"], [aria-hidden="true"], [data-kore-sentinel]), select, textarea, [tabindex]:not([tabindex="-1"])') ?? root?.firstElementChild;
    if (described && (described !== control || !props.text)) undescribe();
    if (!control || !props.text) return;
    described = control;
    const value = [...tokensOf(control), id].join(' ');
    if (control.getAttribute('aria-describedby') !== value) control.setAttribute('aria-describedby', value);
}

function open(_event?: Event, delay = props.delay ?? ui.tooltip.delay): void {
    clearTimeout(timer);
    describe();
    if (show.value || !props.text) return;
    timer = setTimeout(async () => {
        mounted.value = true;
        show.value = true;
        document.addEventListener('keydown', onKeydown, true);
        await nextTick();
        if (!show.value || !wrapper.value || !panel.value) return;
        floating = startFloating(wrapper.value, panel.value, { placement: props.position ?? ui.tooltip.position, offset: 8, onClose: close });
    }, delay);
}

/** Un clic también da el foco, y ahí el tooltip ya no aporta nada. */
function onFocusin(event: FocusEvent): void {
    if ((event.target as Element).matches(':focus-visible')) open();
}

function close(): void {
    clearTimeout(timer);
    clearTimeout(holdTimer);
    if (!show.value) return;
    show.value = false;
    document.removeEventListener('keydown', onKeydown, true);
    floating?.stop();
    floating = null;
}

/** Con el dedo no hay «pasar por encima»: sale al mantenerlo, y se queda un momento al soltar. */
function onPointerdown(event: PointerEvent): void {
    close();
    isHeld = false;
    pressedAt = null;
    if (event.pointerType !== 'touch' || !props.text) return;
    pressedAt = { x: event.clientX, y: event.clientY };
    holdTimer = setTimeout(() => {
        isHeld = true;
        open(undefined, 0);
    }, 500);
}

function onPointermove(event: PointerEvent): void {
    if (pressedAt && !isHeld && Math.hypot(event.clientX - pressedAt.x, event.clientY - pressedAt.y) > 10) release();
}

function release(): void {
    pressedAt = null;
    clearTimeout(holdTimer);
    if (isHeld) holdTimer = setTimeout(close, 1500);
}

function onClick(event: MouseEvent): void {
    if (!isHeld) return close();
    isHeld = false;
    event.preventDefault();
    event.stopPropagation();
}

/** El menú del navegador taparía el texto. En un enlace es suyo. */
function onContextmenu(event: Event): void {
    if ((pressedAt || isHeld) && !(event.target as Element).closest('a')) event.preventDefault();
}

/**
 * Se quita sin mover el foco ni el ratón. La tecla solo se da por atendida con el foco
 * aquí: si no, pasar el ratón por un botón dejaría sin Escape al modal que lo contiene.
 */
function onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    if (wrapper.value?.contains(document.activeElement)) event.preventDefault();
    close();
}

/** El control de dentro puede cambiar sin que esto se repinte: un campo reescribe su `aria-describedby`, o un botón desaparece. */
function check(): void {
    // Lo que se quita no avisa de que el ratón o el foco se han ido.
    if (described && !described.isConnected) close();
    describe();
}

let observer: MutationObserver | undefined;
onMounted(() => {
    describe();
    observer = new MutationObserver(check);
    observer.observe(wrapper.value!, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-describedby'] });
});
onUpdated(check);
watch(() => props.text, (text) => (text ? describe() : (close(), undescribe())), { flush: 'post' });
onDeactivated(close);
onBeforeUnmount(() => {
    observer?.disconnect();
    close();
    undescribe();
});
</script>

<template>
    <div
        class="relative inline-flex pointer-coarse:select-none"
        :data-kore-motion="animated ? undefined : 'off'"
        @mouseenter="open"
        @mouseleave="close"
        @focusin="onFocusin"
        @focusout="close"
        @pointerdown="onPointerdown"
        @pointermove="onPointermove"
        @pointerup="release"
        @pointercancel="release"
        @contextmenu="onContextmenu"
        @click.capture="onClick"
    >
        <div ref="wrapper" class="inline-flex"><slot /></div>
        <span v-if="text" :id class="sr-only">{{ text }}</span>

        <Teleport v-if="mounted" to="body">
            <!-- Decorativo: el texto ya lo lee el de arriba. -->
            <div v-shown="show" ref="panel" aria-hidden="true" class="kore-fade pointer-events-none fixed z-[10050] w-max max-w-xs">
                <div class="rounded-kore-md bg-kore-fg px-2.5 py-1.5 text-xs font-medium break-words text-kore-bg shadow-kore-md">{{ text }}</div>
            </div>
        </Teleport>
    </div>
</template>
