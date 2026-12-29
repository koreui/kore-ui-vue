<script lang="ts">
/** Cuántas a la vez: un número, o uno por ancho de pantalla (`{ base: 1, md: 2, lg: 3 }`). */
export type KoreCarouselVisible = number | { base?: number; sm?: number; md?: number; lg?: number; xl?: number };

const WIDTHS = { xl: '80rem', lg: '64rem', md: '48rem', sm: '40rem' } as const;
/** Desde aquí un gesto es un arrastre y no una pulsación. */
const THRESHOLD = 6;
/** Donde se escribe o se arrastra otra cosa, el gesto es suyo. */
const OWN_GESTURE = 'input, textarea, select, [contenteditable], [role=slider], [role=separator], [data-kore-grip], [data-kore-sort-key]';
</script>

<script setup lang="ts">
import { ChevronLeft, ChevronRight, Pause, Play } from '@lucide/vue';
import { computed, onActivated, onBeforeUnmount, onDeactivated, onMounted, ref, shallowRef, useSlots, useTemplateRef, watch, type VNode } from 'vue';
import { useHover } from '../composables/hover';
import { useKoreConfig } from '../config';
import { slotItems } from '../utils/slot-items';
import KoreCarouselSlide from './KoreCarouselSlide.vue';

const props = withDefaults(
    defineProps<{
        autoplay?: boolean;
        /** Milisegundos entre una y otra. */
        interval?: number;
        loop?: boolean;
        pauseOnHover?: boolean;
        showIndicators?: boolean;
        showNavigation?: boolean;
        numVisible?: KoreCarouselVisible;
        /** Píxeles entre diapositivas. */
        gap?: number;
        ariaLabel?: string;
        animated?: boolean;
    }>(),
    { autoplay: undefined, loop: undefined, pauseOnHover: undefined, showIndicators: undefined, showNavigation: undefined, animated: true },
);

/** La primera diapositiva que se ve, desde cero. */
const model = defineModel<number>({ default: 0 });

defineSlots<{ default?(): unknown; header?(): unknown; footer?(): unknown }>();

const { messages, ui } = useKoreConfig();
const slots = useSlots();
const root = useTemplateRef('root');

const options = computed(() => ({
    autoplay: props.autoplay ?? ui.carousel.autoplay,
    interval: props.interval ?? ui.carousel.interval,
    loop: props.loop ?? ui.carousel.loop,
    pauseOnHover: props.pauseOnHover ?? ui.carousel.pauseOnHover,
    showIndicators: props.showIndicators ?? ui.carousel.showIndicators,
    showNavigation: props.showNavigation ?? ui.carousel.showNavigation,
    gap: props.gap ?? ui.carousel.gap,
}));

/** El tamaño de pantalla que se cumple. En el servidor no se sabe: se pinta `base`. */
const screen = shallowRef<keyof typeof WIDTHS | 'base'>('base');
const visible = computed(() => {
    const wanted = props.numVisible ?? ui.carousel.numVisible;
    if (typeof wanted === 'number') return Math.max(1, Math.floor(wanted));
    const order = ['xl', 'lg', 'md', 'sm', 'base'] as const;
    const found = order.slice(order.indexOf(screen.value)).find((name) => wanted[name] !== undefined);
    return Math.max(1, Math.floor((found && wanted[found]) || 1));
});

let total = 0;
const lastIndex = (): number => Math.max(0, total - visible.value);
const clamp = (index: number): number => Math.min(Math.max(Math.trunc(index) || 0, 0), lastIndex());

/** La diapositiva con el foco dentro sigue activa aunque salga de la vista: apagarla tiraría el foco. */
const focused = shallowRef<string | null>(null);

/** Se llama al pintar: ahí es donde el slot dice cuántas hay. */
function collect() {
    const { items, nodes } = slotItems(slots.default?.() as VNode[] | undefined, KoreCarouselSlide);
    const slides = nodes.filter((node) => node.type === KoreCarouselSlide);
    total = slides.length;
    const index = clamp(model.value);
    return {
        index,
        slides: slides.map((node, i) => ({
            node,
            key: items[i]!.key,
            /** El que haya puesto quien lo usa: la clave no va al HTML. */
            id: items[i]!.props.id as string | undefined,
            label: (items[i]!.props['aria-label'] ?? items[i]!.props.ariaLabel ?? `${i + 1} / ${total}`) as string,
            isOut: (i < index || i >= index + visible.value) && focused.value !== items[i]!.key,
        })),
        pages: Math.ceil(total / visible.value),
        // Hacia arriba: la última página puede empezar antes de su múltiplo.
        page: Math.ceil(index / visible.value),
        isFirst: index === 0,
        isLast: index === lastIndex(),
    };
}

function goTo(index: number): void {
    model.value = clamp(index);
}

function next(): void {
    const at = clamp(model.value);
    if (at < lastIndex()) goTo(at + visible.value);
    else if (options.value.loop) goTo(0);
}

function prev(): void {
    const at = clamp(model.value);
    if (at > 0) goTo(at - visible.value);
    else if (options.value.loop) goTo(lastIndex());
}

defineExpose({ next, prev, goTo });

const isRtl = (): boolean => getComputedStyle(root.value!).direction === 'rtl';

function onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    // Lo de dentro que ya usa las flechas (un campo, unas pestañas) manda.
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if ((event.target as HTMLElement).closest('input, textarea, select, [contenteditable]')) return;
    event.preventDefault();
    if ((event.key === 'ArrowRight') !== isRtl()) next();
    else prev();
}

/** La diapositiva de este carrusel, y no la de uno que lleve dentro. */
function slideOf(element: Element): string | null {
    let slide = element.closest<HTMLElement>('[data-kore-slide]');
    for (let outer = slide; outer && root.value?.contains(outer); outer = outer.parentElement!.closest('[data-kore-slide]')) slide = outer;
    return slide && root.value?.contains(slide) ? slide.dataset.koreSlide! : null;
}

function onFocusin(event: FocusEvent): void {
    const target = event.target as Element;
    focused.value = slideOf(target);
    // En el botón de parar y reanudar no cuenta: si no, pulsarlo no reanudaría nada.
    hasFocus.value = !target.closest('[data-kore-carousel-toggle]');
    observer?.observe(root.value!, { childList: true, subtree: true });
}
function onFocusout(event: FocusEvent): void {
    if (!root.value?.contains(event.relatedTarget as Node | null)) forgetFocus();
}
function forgetFocus(): void {
    observer?.disconnect();
    focused.value = null;
    hasFocus.value = false;
}
/** Safari y Firefox no avisan si se quita de la página lo que tenía el foco. */
let observer: MutationObserver | undefined;
onMounted(() => {
    observer = new MutationObserver(() => root.value?.contains(document.activeElement) || forgetFocus());
});

// --- Avance solo -------------------------------------------------------------

/** Lo ha parado el usuario: manda sobre todo lo demás. */
const isStopped = ref(false);
const isHovered = useHover(root);
const hasFocus = ref(false);
const isAway = ref(true);

const isRunning = computed(() =>
    options.value.autoplay && !isStopped.value && !isAway.value && !hasFocus.value && !drag.value && !(isHovered.value && options.value.pauseOnHover));

let timer: ReturnType<typeof setTimeout> | undefined;

const onVisibility = (): void => void (isAway.value = document.hidden);
const queries: { name: keyof typeof WIDTHS; query: MediaQueryList }[] = [];
const onScreen = (): void => void (screen.value = queries.find(({ query }) => query.matches)?.name ?? 'base');

function wake(): void {
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);
}
function sleep(): void {
    isAway.value = true;
    isHovered.value = false;
    forgetFocus();
    document.removeEventListener('visibilitychange', onVisibility);
}

onMounted(() => {
    // Quien pide menos movimiento lo arranca si quiere.
    isStopped.value = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    for (const name of ['xl', 'lg', 'md', 'sm'] as const) {
        const query = window.matchMedia?.(`(min-width: ${WIDTHS[name]})`);
        if (!query) continue;
        queries.push({ name, query });
        query.addEventListener('change', onScreen);
    }
    onScreen();
    wake();
});
onActivated(wake);
onDeactivated(() => {
    sleep();
    release();
});
onBeforeUnmount(() => {
    sleep();
    release();
    clearTimeout(timer);
    queries.forEach(({ query }) => query.removeEventListener('change', onScreen));
});

// --- Arrastre ----------------------------------------------------------------

const drag = shallowRef<{ offset: number } | null>(null);
let start: { pointer: number; x: number; y: number; track: HTMLElement } | null = null;
let hasDragged = false;

function onPointerdown(event: PointerEvent): void {
    hasDragged = false;
    if (event.button !== 0 || start || lastIndex() === 0) return;
    const track = event.currentTarget as HTMLElement;
    const target = event.target as HTMLElement;
    if (target.closest(OWN_GESTURE) || target.closest('[data-kore-carousel]') !== track) return;
    start = { pointer: event.pointerId, x: event.clientX, y: event.clientY, track };
    // En la ventana: hasta que es un arrastre no se captura, y se puede soltar fuera.
    window.addEventListener('pointerup', onPointerup);
    window.addEventListener('pointercancel', onPointerup);
}

function onPointermove(event: PointerEvent): void {
    if (event.pointerId !== start?.pointer) return;
    // Se soltó encima de un iframe, que no lo cuenta.
    if (event.pointerType === 'mouse' && event.buttons === 0) return release();
    const offset = event.clientX - start.x;
    if (!drag.value) {
        if (Math.abs(offset) < THRESHOLD || Math.abs(offset) < Math.abs(event.clientY - start.y)) return;
        hasDragged = true;
        getSelection()?.removeAllRanges();
        start.track.setPointerCapture?.(event.pointerId);
    }
    drag.value = { offset };
}

function release(): void {
    start = null;
    drag.value = null;
    window.removeEventListener('pointerup', onPointerup);
    window.removeEventListener('pointercancel', onPointerup);
}

function onPointerup(event: PointerEvent): void {
    if (event.pointerId !== start?.pointer) return;
    const offset = drag.value?.offset ?? 0;
    const width = start.track.offsetWidth;
    release();
    // El clic llega justo después de soltar, o no llega.
    if (hasDragged) setTimeout(() => (hasDragged = false));
    if (event.type !== 'pointerup' || Math.abs(offset) < width * 0.2) return;
    if (offset < 0 !== isRtl()) next();
    else prev();
}

/** Soltar un arrastre encima de un enlace no lo abre. */
function onClick(event: MouseEvent): void {
    if (!hasDragged) return;
    hasDragged = false;
    event.preventDefault();
    event.stopPropagation();
}

// La cuenta vuelve a empezar con cada cambio: una diapositiva elegida a mano dura lo mismo que las demás.
watch([isRunning, model, () => options.value.interval], () => {
    clearTimeout(timer);
    if (isRunning.value) timer = setTimeout(advance, options.value.interval);
});
function advance(): void {
    const before = model.value;
    next();
    if (model.value === before && options.value.loop) timer = setTimeout(advance, options.value.interval);
}

const ARROW =
    'absolute top-1/2 z-10 inline-flex size-9 -translate-y-1/2 items-center justify-center rounded-full border border-kore-border bg-kore-surface/80 text-kore-surface-fg shadow-kore-sm backdrop-blur-sm kore-transition kore-focus hover:bg-kore-surface aria-disabled:cursor-default aria-disabled:opacity-40 pointer-coarse:size-11';
</script>

<template>
    <div
        ref="root"
        role="region"
        :aria-roledescription="messages.ui.carousel_role"
        :aria-label="ariaLabel ?? messages.ui.carousel"
        class="w-full"
        :data-kore-motion="animated ? undefined : 'off'"
        @keydown="onKeydown"
        @focusin="onFocusin"
        @focusout="onFocusout"
        @pointerenter="isHovered = $event.pointerType === 'mouse'"
        @pointerleave="isHovered = false"
    >
        <div v-if="$slots.header" class="mb-3"><slot name="header" /></div>

        <template v-for="found in [collect()]" :key="0">
            <div class="relative">
                <!-- Mientras avanza solo no se anuncia: el lector no pararía de hablar. -->
                <div
                    :data-kore-carousel="found.pages > 1 ? '' : undefined"
                    class="touch-pan-y overflow-clip contain-inline-size"
                    :class="drag && 'cursor-grabbing select-none'"
                    :aria-live="isRunning ? 'off' : 'polite'"
                    @pointerdown="onPointerdown"
                    @pointermove="onPointermove"
                    @click.capture="onClick"
                    @dragstart.prevent
                >
                    <div
                        class="flex [--kore-carousel-way:-1] rtl:[--kore-carousel-way:1]"
                        :class="!drag && 'transition-transform kore-duration-slow'"
                        :style="{
                            gap: `${options.gap}px`,
                            transform: `translateX(calc(var(--kore-carousel-way) * ${found.index} * (100% + ${options.gap}px) / ${visible} + ${drag?.offset ?? 0}px))`,
                        }"
                    >
                        <component
                            :is="slide.node"
                            v-for="slide in found.slides"
                            :key="slide.key"
                            :id="slide.id"
                            :data-kore-slide="slide.key"
                            :aria-label="slide.label"
                            :inert="slide.isOut || undefined"
                            :style="{ width: `calc((100% - ${options.gap * (visible - 1)}px) / ${visible})` }"
                        />
                    </div>
                </div>

                <template v-if="options.showNavigation && found.pages > 1">
                    <button type="button" :class="ARROW" class="start-2" :aria-label="messages.ui.carousel_previous" :aria-disabled="(!options.loop && found.isFirst) || undefined" @click="prev">
                        <ChevronLeft class="size-5 rtl:rotate-180" aria-hidden="true" />
                    </button>
                    <button type="button" :class="ARROW" class="end-2" :aria-label="messages.ui.carousel_next" :aria-disabled="(!options.loop && found.isLast) || undefined" @click="next">
                        <ChevronRight class="size-5 rtl:rotate-180" aria-hidden="true" />
                    </button>
                </template>
            </div>

            <div v-if="found.pages > 1 && (options.showIndicators || options.autoplay)" class="mt-4 flex flex-wrap items-center justify-center gap-1.5">
                <button
                    v-if="options.autoplay"
                    type="button"
                    data-kore-carousel-toggle
                    class="me-1.5 inline-flex size-6 items-center justify-center rounded-full text-kore-muted-fg kore-transition kore-focus hover:bg-kore-muted hover:text-kore-fg pointer-coarse:size-9"
                    :aria-label="isStopped ? messages.ui.carousel_play : messages.ui.carousel_pause"
                    @click="isStopped = !isStopped"
                >
                    <component :is="isStopped ? Play : Pause" class="size-3.5" aria-hidden="true" />
                </button>
                <template v-if="options.showIndicators">
                    <!-- El punto mide 8 px; la zona que se pulsa, 24. -->
                    <button
                        v-for="i in found.pages"
                        :key="i"
                        type="button"
                        class="group inline-flex h-6 min-w-4 items-center justify-center rounded-full kore-focus pointer-coarse:min-w-6"
                        :aria-current="found.page === i - 1 ? 'true' : undefined"
                        :aria-label="`${messages.ui.carousel_go_to} ${i}`"
                        @click="goTo((i - 1) * visible)"
                    >
                        <span class="h-2 rounded-full kore-transition-base" :class="found.page === i - 1 ? 'w-6 bg-kore-primary' : 'w-2 bg-kore-border group-hover:bg-kore-muted-fg'" />
                    </button>
                </template>
            </div>
        </template>

        <div v-if="$slots.footer" class="mt-3"><slot name="footer" /></div>
    </div>
</template>
