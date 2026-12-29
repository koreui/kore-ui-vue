<script setup lang="ts">
import { computed, onBeforeUnmount, onDeactivated, shallowRef, useTemplateRef, watch } from 'vue';
import type { HeatmapFigure } from '../../charts/figures';
import type { ChartState, ChartTipContent } from '../../composables/chart-view';
import { useColumnTicks } from '../../composables/chart-ticks';
import { useKoreConfig } from '../../config';
import { quietFocus } from '../../utils/quiet-focus';
import ChartTip from './ChartTip.vue';

const props = defineProps<{ figure: HeatmapFigure; name: string; label: string; state: ChartState; hasTip: boolean; hasLegend: boolean; isSelectable: boolean }>();
const emit = defineEmits<{ select: [index: number]; busy: [isBusy: boolean] }>();
defineSlots<{ tooltip?(props: ChartTipContent): unknown }>();

const { messages } = useKoreConfig();
const lane = useTemplateRef('lane');
const box = useTemplateRef('box');
const colTicks = useColumnTicks(lane, () => props.figure.colTicks);
const byCross = computed(() => new Map(props.figure.cells.map((cell) => [`${cell.col}\n${cell.row}`, cell])));
const active = computed(() => props.figure.cells.find((cell) => cell.index === props.state.active.value) ?? null);
/** Solo cuelga el tooltip si la celda se señala aquí, y no desde otro gráfico. */
const isPointed = shallowRef(false);
const isByKeyboard = shallowRef(false);
const content = computed<ChartTipContent | null>(() =>
    active.value && {
        index: active.value.index,
        label: `${active.value.col} · ${active.value.row}`,
        series: [{ key: 'value', name: props.name, color: active.value.shade ? `var(--kore-seq-${active.value.shade})` : 'var(--kore-muted)', value: active.value.value, label: active.value.label }],
    },
);

function point(index: number | null, byKeyboard = false): void {
    if ((props.state.active.value ?? null) !== index) props.state.active.value = index;
    if (isPointed.value !== (index !== null)) emit('busy', index !== null);
    isPointed.value = index !== null;
    isByKeyboard.value = byKeyboard;
}
const leave = (): void => {
    if (isPointed.value) point(null);
};

const onOutside = (event: Event): void => {
    if (!box.value?.contains(event.target as Node)) leave();
};
watch(isPointed, (isOpen) => document[isOpen ? 'addEventListener' : 'removeEventListener']('pointerdown', onOutside, true));
function stop(): void {
    leave();
    document.removeEventListener('pointerdown', onOutside, true);
}
onBeforeUnmount(stop);
onDeactivated(stop);

/** Un solo oyente para todas: una matriz de 365 × 7 son 2.555 celdas. */
const cellAt = (event: Event): number | null => {
    const index = (event.target as Element).closest<HTMLElement>('[data-cell]')?.dataset.cell;
    return index === undefined ? null : Number(index);
};
function onMove(event: PointerEvent): void {
    const index = cellAt(event);
    if (index === null) leave();
    else if (!isPointed.value || index !== active.value?.index) point(index);
}

function onKeydown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape') {
        if (!isPointed.value) return;
        event.preventDefault();
        return leave();
    }
    if ((event.key === 'Enter' || event.key === ' ') && props.isSelectable && active.value) {
        event.preventDefault();
        return emit('select', active.value.index);
    }
    const step = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[event.key];
    if (!step) return;
    event.preventDefault();
    const { cols, rows, cells } = props.figure;
    if (!active.value) return point(cells[0]!.index, true);
    let [col, row] = [cols.indexOf(active.value.col), rows.indexOf(active.value.row)];
    // Los cruces sin fila en los datos no tienen celda: se pasa por encima.
    for (;;) {
        col += step[0]!;
        row += step[1]!;
        if (col < 0 || row < 0 || col >= cols.length || row >= rows.length) return;
        const cell = byCross.value.get(`${cols[col]}\n${rows[row]}`);
        if (cell) return point(cell.index, true);
    }
}
</script>

<template>
    <div class="kore-chart-heatmap" dir="ltr">
        <div class="kore-chart-heatmap-frame">
            <!-- Las etiquetas van sueltas y no dan ancho: lo da una copia sin alto, que no se ve. -->
            <div class="kore-chart-heatmap-rows" aria-hidden="true">
                <span v-for="row in figure.rows" :key="row" class="invisible block h-0 max-w-32 truncate text-xs">{{ row }}</span>
                <span v-for="(tick, i) in figure.rowTicks" :key="i" class="kore-chart-tick max-w-full truncate" :style="{ '--pos': tick.pos }">{{ tick.label }}</span>
            </div>
            <div
                ref="box"
                class="kore-chart-heatmap-plot kore-focus rounded-kore-sm data-kore-pointer:outline-none"
                :class="isSelectable && 'cursor-pointer'"
                tabindex="0"
                role="group"
                v-bind="quietFocus"
                :aria-label="`${label}. ${messages.vue.chart_explore}`"
                @pointermove="onMove"
                @pointerdown="onMove"
                @pointercancel="leave"
                @pointerleave="$event.pointerType !== 'touch' && leave()"
                @click="isSelectable && cellAt($event) !== null && $emit('select', cellAt($event)!)"
                @keydown="onKeydown"
                @blur="leave"
            >
                <div
                    v-for="cell in figure.cells"
                    :key="cell.index"
                    class="kore-chart-heatmap-cell"
                    :class="active === cell && 'z-1 outline-2 outline-kore-fg'"
                    :data-cell="cell.index"
                    :data-bucket="cell.shade ?? undefined"
                    :style="{ left: `${cell.x}%`, top: `${cell.y}%`, width: `${figure.width}%`, height: `${figure.height}%` }"
                />
                <ChartTip v-if="hasTip && isPointed && content && active" :content :left="`${active.x + figure.width / 2}%`" :top="`${active.y}%`"><slot name="tooltip" v-bind="content" /></ChartTip>
            </div>
            <div ref="lane" class="kore-chart-heatmap-cols" aria-hidden="true">
                <span data-ch class="invisible absolute w-[10ch] text-xs" />
                <span v-for="(tick, i) in colTicks" :key="i" class="kore-chart-tick" :style="{ '--pos': tick.pos, '--kroom': tick.room }">{{ tick.label }}</span>
            </div>
        </div>
        <div v-if="hasLegend" class="kore-chart-heatmap-legend" aria-hidden="true">
            <span>{{ figure.min }}</span>
            <span class="kore-chart-heatmap-legend-scale"><span v-for="shade in figure.shades" :key="shade" :data-bucket="shade" /></span>
            <span>{{ figure.max }}</span>
        </div>
        <p class="sr-only" aria-live="polite">{{ isByKeyboard && content ? `${content.label}, ${content.series[0]!.label}` : '' }}</p>
    </div>
</template>
