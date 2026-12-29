<!-- Un gráfico con ejes: las etiquetas, el dibujo y lo que pasa al señalarlo. -->
<script setup lang="ts">
import { computed, onBeforeUnmount, onDeactivated, shallowRef, useTemplateRef, watch } from 'vue';
import type { Plot, Serie } from '../../charts/plot';
import { round } from '../../charts/path';
import type { ChartSpec } from '../../charts/spec';
import type { ChartState, ChartTipContent, ChartZoom } from '../../composables/chart-view';
import { usePlotTicks } from '../../composables/chart-ticks';
import { useKoreConfig } from '../../config';
import { quietFocus } from '../../utils/quiet-focus';
import ChartMarks from './ChartMarks.vue';
import ChartTip from './ChartTip.vue';

const props = defineProps<{
    plot: Plot;
    spec: ChartSpec;
    state: ChartState;
    zoom: ChartZoom;
    label: string;
    hasGrid: boolean;
    isLive: boolean;
    isSelectable: boolean;
}>();
const emit = defineEmits<{ select: [index: number, series: string | null]; busy: [isBusy: boolean] }>();
defineSlots<{ tooltip?(props: ChartTipContent): unknown }>();

const { chart, messages } = useKoreConfig();
const box = useTemplateRef('box');
const hasTip = computed(() => props.spec.tooltip !== null);
const canZoom = computed(() => props.spec.zoom !== null && !props.plot.isHorizontal);
const hasScatter = computed(() => props.plot.series.some((serie) => serie.type === 'scatter'));

/** Las filas que se ven, de menor a mayor posición. Una barra cortada por el borde también se ve. */
const spots = computed(() => {
    const seen: { row: number; pos: number }[] = [];
    for (let row = 0; row < props.plot.rows; row++) {
        const pos = props.plot.x.at(row);
        if (pos !== null && props.plot.isSeen(row)) seen.push({ row, pos: Math.max(0, Math.min(100, pos)) });
    }
    return seen;
});

/** La señalada, también cuando lo hace otro gráfico con el mismo `v-model:active`. */
const active = computed(() => {
    const index = props.state.active.value;
    if (index === null || index === undefined) return null;
    const row = props.plot.order[index] === index ? index : props.plot.order.indexOf(index);
    return spots.value.find((spot) => spot.row === row) ?? null;
});
/** En una cascada, cada barra lleva el suyo. Los mismos que en el tema. */
const VARIANT = { up: 'var(--kore-success)', down: 'var(--kore-destructive)', total: 'var(--kore-muted-fg)' };
const colorAt = (serie: Serie, row: number): string => {
    const variant = serie.type === 'waterfall' ? serie.bars.find((bar) => bar.row === row)?.variant : undefined;
    return variant ? VARIANT[variant] : serie.color;
};
const content = computed<ChartTipContent | null>(() => {
    const row = active.value?.row;
    if (row === undefined) return null;
    return {
        index: props.plot.order[row]!,
        label: props.plot.label(row),
        series: props.plot.series.map((serie) => ({ key: serie.key, name: serie.name, color: colorAt(serie, row), value: serie.values[row] ?? null, label: serie.label(row) })),
    };
});
/** Un punto más grande sobre cada línea, donde está el dato señalado. */
const marks = computed(() =>
    active.value === null ? [] : props.plot.series.flatMap(({ key, color, type, points }) => {
        const point = type === 'line' || type === 'area' || (type === 'scatter' && !hasTip.value) ? points[active.value!.row] : null;
        // Con el eje fijado a mano, el dato puede quedar fuera del dibujo.
        return point && point.every((at) => at >= -0.01 && at <= 100.01) ? [{ key, style: { '--kore-series': color, '--kx': point[0], '--ky': point[1], width: '8px', height: '8px' } }] : [];
    }),
);

/** Dónde cuelga el tooltip. Solo si se señala aquí. */
const tip = shallowRef<{ left: string; top: string } | null>(null);
const isByKeyboard = shallowRef(false);

function point(row: number | null, place: { left: string; top: string } | null, byKeyboard = false): void {
    const index = row === null ? null : props.plot.order[row]!;
    if ((props.state.active.value ?? null) !== index) props.state.active.value = index;
    tip.value = index === null ? null : place;
    isByKeyboard.value = byKeyboard && index !== null;
}
const leave = (): void => {
    if (tip.value) point(null, null);
};

/** Búsqueda binaria: con 10.000 puntos son 14 comparaciones por movimiento. */
function nearest(pos: number): { row: number; pos: number } | undefined {
    const list = spots.value;
    let [low, high] = [0, list.length - 1];
    while (high - low > 1) {
        const middle = (low + high) >> 1;
        if (list[middle]!.pos > pos) high = middle;
        else low = middle;
    }
    const [a, b] = [list[low], list[high]];
    return a && b && Math.abs(b.pos - pos) < Math.abs(a.pos - pos) ? b : a;
}

/** El dato más cercano y dónde cuelga su tooltip. En % y no en píxeles: un antepasado puede estar escalado. */
function locate(event: MouseEvent): { row: number; place: { left: string; top: string } } | null {
    const rect = box.value!.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const [x, y] = [event.clientX - rect.left, event.clientY - rect.top];

    if (hasScatter.value) {
        // En una nube, el más cercano lo es en las dos direcciones.
        let best: { row: number; left: string; top: string; far: number } | null = null;
        for (const serie of props.plot.series) {
            for (const dot of serie.dots) {
                const far = ((dot.x / 100) * rect.width - x) ** 2 + ((dot.y / 100) * rect.height - y) ** 2;
                if (!best || far < best.far) best = { row: dot.row, left: `${dot.x}%`, top: `${dot.y}%`, far };
            }
        }
        return best && { row: best.row, place: { left: best.left, top: best.top } };
    }
    const isHorizontal = props.plot.isHorizontal;
    const [across, down] = [(x / rect.width) * 100, (y / rect.height) * 100];
    const spot = nearest(isHorizontal ? down : across);
    // Se engancha al dato en su eje, y en el otro sigue al ratón: dentro de una banda no tiembla.
    return spot ? { row: spot.row, place: isHorizontal ? { left: `${across}%`, top: `${spot.pos}%` } : { left: `${spot.pos}%`, top: `${down}%` } } : null;
}
function showAt(event: PointerEvent): void {
    const found = hasTip.value && props.plot.series.length > 0 && locate(event);
    if (found) point(found.row, found.place);
}

/** El rectángulo que se está arrastrando para ampliar, en % de lo que se ve. */
const brush = shallowRef<{ from: number; to: number } | null>(null);
let origin: { x: number; pos: number } | null = null;
let wasDragged = false;
const posOf = (event: MouseEvent): number => {
    const rect = box.value!.getBoundingClientRect();
    return Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100));
};

function onDown(event: PointerEvent): void {
    wasDragged = false;
    const isTouch = event.pointerType === 'touch';
    if (isTouch) showAt(event);
    // Con el dedo se recorren los datos, y para ampliar están los controles.
    if (canZoom.value && event.button === 0 && event.isPrimary && !(isTouch && hasTip.value)) origin = { x: event.clientX, pos: posOf(event) };
}

/** Safari selecciona el texto de alrededor aunque el arrastre empiece donde no se puede seleccionar. Sin lo de fábrica, el foco se da a mano. */
function onMousedown(event: MouseEvent): void {
    if (!canZoom.value) return;
    event.preventDefault();
    box.value!.focus({ preventScroll: true });
}

function onMove(event: PointerEvent): void {
    // Se soltó fuera, y aquí no llegó.
    if (origin && !(event.buttons & 1)) cancelBrush();
    if (!origin) return showAt(event);
    if (!brush.value && Math.abs(event.clientX - origin.x) < 4) return;
    if (!brush.value) {
        box.value!.setPointerCapture(event.pointerId);
        leave();
    }
    wasDragged = true;
    const pos = posOf(event);
    brush.value = { from: Math.min(origin.pos, pos), to: Math.max(origin.pos, pos) };
}

function onUp(): void {
    const done = brush.value;
    origin = null;
    brush.value = null;
    // Menos de un 1 % es un clic al que se le ha ido la mano.
    if (!done || done.to - done.from <= 1) return;
    const [from, to] = props.zoom.view.value;
    const scale = (to - from) / 100;
    props.zoom.commit([from + done.from * scale, from + done.to * scale]);
}
function cancelBrush(): void {
    origin = null;
    brush.value = null;
}

function onLeave(event: PointerEvent): void {
    // Al levantar el dedo se queda, para poder leerlo. Se quita al tocar fuera.
    if (event.pointerType !== 'touch') leave();
}
const onOutside = (event: PointerEvent): void => {
    if (!box.value?.contains(event.target as Node)) leave();
};

function onWheel(event: WheelEvent): void {
    if (!canZoom.value || props.spec.zoom?.wheel === false || !(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    props.zoom.zoomBy(Math.exp(Math.max(-60, Math.min(60, event.deltaY)) * 0.01), posOf(event));
}

function onClick(event: MouseEvent): void {
    if (wasDragged || !props.isSelectable) return;
    const mark = (event.target as Element).closest<HTMLElement>('[data-row]');
    const row = mark ? Number(mark.dataset.row) : locate(event)?.row;
    if (row !== undefined) emit('select', props.plot.order[row]!, mark?.dataset.koreSerie ?? null);
}

function onKeydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape') {
        if (!tip.value && !brush.value) return;
        event.preventDefault();
        cancelBrush();
        return leave();
    }
    if ((event.key === 'Enter' || event.key === ' ') && props.isSelectable && active.value) {
        event.preventDefault();
        return emit('select', content.value!.index, null);
    }
    const list = spots.value;
    const [forward, back] = props.plot.isHorizontal ? ['ArrowDown', 'ArrowUp'] : ['ArrowRight', 'ArrowLeft'];
    const at = active.value ? list.indexOf(active.value) : -1;
    const next =
        event.key === forward ? Math.min(at + 1, list.length - 1)
        : event.key === back ? (at === -1 ? list.length - 1 : Math.max(at - 1, 0))
        : event.key === 'Home' ? 0
        : event.key === 'End' ? list.length - 1
        : null;
    if (next === null || !list[next] || !props.plot.series.length) return;
    event.preventDefault();
    const { row, pos } = list[next];
    const tops = props.plot.series.flatMap(({ points }) => (points[row] ? [points[row]] : []));
    point(row, props.plot.isHorizontal ? { left: `${Math.max(0, ...tops.map(([x]) => x))}%`, top: `${pos}%` } : { left: `${pos}%`, top: `${Math.max(0, Math.min(100, ...tops.map(([, y]) => y)))}%` }, true);
}
const onBlur = (): void => {
    if (isByKeyboard.value) leave();
};

watch(() => tip.value !== null, (isOpen) => {
    document[isOpen ? 'addEventListener' : 'removeEventListener']('pointerdown', onOutside as EventListener, true);
});
watch(() => tip.value !== null || brush.value !== null, (isBusy) => emit('busy', isBusy));
function stop(): void {
    cancelBrush();
    leave();
    // Los vigilantes de arriba ya no se enteran, y los datos en directo seguirían parados.
    document.removeEventListener('pointerdown', onOutside as EventListener, true);
    emit('busy', false);
}
onBeforeUnmount(stop);
onDeactivated(stop);

const showsX = computed(() => props.spec.axisX.show !== false);
const showsY = computed(() => props.spec.axisY.show !== false);
const lane = useTemplateRef('lane');
const bottomTicks = usePlotTicks(lane, () => props.plot, () => props.spec.axisX.ticks ?? chart.xTicks);
const leftTicks = computed(() => (props.plot.isHorizontal ? props.plot.bandTicks : props.plot.valueTicks));
/**
 * Se recorta por donde el eje no llega a los datos: los lados al ampliar, y arriba y abajo con los límites fijados a mano.
 * Al ampliar, el trazo hacia un pico de fuera sube más allá del dibujo: se le deja el sitio de su grosor, o el de media burbuja.
 */
const clip = computed(() => {
    const isBound = props.spec.axisY.min !== undefined || props.spec.axisY.max !== undefined;
    const isZoomed = props.zoom.isZoomed.value && !props.plot.isHorizontal;
    if (!isBound && !isZoomed) return undefined;
    const [value, band] = [isBound ? '-1px' : hasScatter.value ? '-20px' : '-4px', isZoomed ? '0' : '-100%'];
    return `inset(${props.plot.isHorizontal ? `${band} ${value}` : `${value} ${band}`})`;
});
const spoken = computed(() => (isByKeyboard.value && content.value ? [content.value.label, ...content.value.series.map(({ name, label }) => `${name}: ${label}`)].join(', ') : ''));
</script>

<template>
    <!-- Un eje se lee de izquierda a derecha también en árabe. -->
    <div class="kore-chart-frame" dir="ltr">
        <div v-if="showsY" class="kore-chart-gutter-y" aria-hidden="true">
            <span v-for="(tick, i) in leftTicks" :key="i" class="kore-chart-tick" :style="{ '--ky': tick.pos }">{{ tick.label }}</span>
        </div>
        <!-- Sin relleno, borde ni margen: el 0–100 del dibujo es exactamente el de esta caja. -->
        <div
            ref="box"
            class="kore-chart-plot"
            :class="[(hasTip || isSelectable) && 'kore-focus rounded-kore-sm data-kore-pointer:outline-none', isSelectable && 'cursor-pointer', (hasTip || canZoom) && (plot.isHorizontal ? 'touch-pan-x' : 'touch-pan-y'), canZoom && 'select-none']"
            :tabindex="hasTip || isSelectable ? 0 : undefined"
            :role="hasTip || isSelectable ? 'group' : undefined"
            :aria-label="hasTip || isSelectable ? `${label}. ${messages.vue.chart_explore}` : undefined"
            v-bind="quietFocus"
            @pointerdown="onDown"
            @mousedown="onMousedown"
            @pointermove="onMove"
            @pointerup="onUp"
            @pointercancel="cancelBrush(), leave()"
            @pointerleave="onLeave"
            @lostpointercapture.self="cancelBrush"
            @click="onClick"
            @dblclick="canZoom && zoom.reset()"
            @wheel="onWheel"
            @keydown="onKeydown"
            @blur="onBlur"
        >
            <ChartMarks :plot :has-grid :clip :is-live />
            <template v-if="active">
                <div
                    v-if="(spec.tooltip ? spec.tooltip.crosshair !== false : isByKeyboard) && !hasScatter"
                    class="kore-chart-crosshair"
                    aria-hidden="true"
                    :style="plot.isHorizontal ? { left: 0, right: 0, top: `${active.pos}%`, bottom: 'auto', width: 'auto', height: '1px' } : { '--kx': round(active.pos) }"
                />
                <div v-for="mark in marks" :key="mark.key" class="kore-chart-dot pointer-events-none ring-2 ring-kore-surface" aria-hidden="true" :style="mark.style" />
            </template>
            <div v-if="brush" class="kore-chart-brush" aria-hidden="true" :style="{ '--kx': brush.from, '--kw': brush.to - brush.from }" />
            <ChartTip v-if="hasTip && tip && content" :content :left="tip.left" :top="tip.top"><slot name="tooltip" v-bind="content" /></ChartTip>
        </div>
        <div v-if="showsX" ref="lane" class="kore-chart-gutter-x" aria-hidden="true">
            <!-- Diez cifras, para saber cuánto mide una. -->
            <span data-ch class="invisible absolute w-[10ch] text-xs" />
            <span v-for="(tick, i) in bottomTicks" :key="i" class="kore-chart-tick" :style="{ '--kx': tick.pos, '--ktw': tick.width, '--kroom': tick.room }"
                >{{ tick.label }}<span v-if="tick.context" class="kore-chart-tick-context">{{ tick.context }}</span></span
            >
        </div>
    </div>
    <p v-if="hasTip || isSelectable" class="sr-only" aria-live="polite">{{ spoken }}</p>
</template>
