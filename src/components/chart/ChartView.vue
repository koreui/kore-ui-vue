<!-- El gráfico ya leído del slot. Aparte de `KoreChart` para que señalar un dato no vuelva a leerlo. -->
<script setup lang="ts">
import { computed, shallowRef, useSlots } from 'vue';
import { donutFigure, funnelStages, gaugeFigure, heatmapFigure } from '../../charts/figures';
import { createChartFormat, decimalsFor } from '../../charts/format';
import type { KoreChartField } from '../../charts/marks';
import { linePath } from '../../charts/path';
import { buildPlot, readRows, type PlotInput } from '../../charts/plot';
import type { ChartSpec, Mark } from '../../charts/spec';
import { useChartStream, useChartZoom, type ChartState, type ChartTipContent } from '../../composables/chart-view';
import { useKoreConfig } from '../../config';
import KoreEmptyState from '../KoreEmptyState.vue';
import ChartDonut from './ChartDonut.vue';
import ChartFunnel from './ChartFunnel.vue';
import ChartGauge from './ChartGauge.vue';
import ChartHeatmap from './ChartHeatmap.vue';
import ChartLegend from './ChartLegend.vue';
import ChartPlot from './ChartPlot.vue';
import ChartTable from './ChartTable.vue';
import ChartZoom from './ChartZoom.vue';

const props = defineProps<{
    spec: ChartSpec;
    data: readonly unknown[];
    x?: KoreChartField;
    height?: string | number;
    aspect?: string | number;
    title?: string;
    ariaLabel?: string;
    hasGrid: boolean;
    isHorizontal: boolean;
    state: ChartState;
    isSelectable: boolean;
}>();
const emit = defineEmits<{ select: [index: number, indexes: number[], series: string | null] }>();
defineSlots<{
    title?(): unknown;
    empty?(props: { isZoomed: boolean }): unknown;
    tooltip?(props: ChartTipContent): unknown;
    center?(props: { value: number; label: string }): unknown;
}>();

const { chart, messages } = useKoreConfig();
const slots = useSlots();
const name = computed(() => props.ariaLabel ?? props.title ?? messages.vue.chart_data);

const plain = createChartFormat('number', chart.locale, chart.currency);
const percentages = createChartFormat('percent', chart.locale, chart.currency);
const percent = (value: number): string => percentages.value(value, decimalsFor([value], 1));
const format = computed(() => createChartFormat(props.spec.axisY.format ?? 'number', chart.locale, chart.currency));

/** La única marca de un gráfico sin ejes. */
const alone = computed(() => props.spec.marks.find((mark) => mark.show && ['donut', 'funnel', 'gauge', 'heatmap'].includes(mark.type)));
const only = <T extends Mark['type']>(type: T): (Mark & { type: T }) | undefined => (alone.value?.type === type ? (alone.value as Mark & { type: T }) : undefined);
const figureInput = (mark: Mark) => ({ data: props.data, x: props.x, y: mark.y, format: format.value, locale: chart.locale, timezone: chart.timezone });
const donut = computed(() => {
    const mark = only('donut');
    return mark && { mark, figure: donutFigure(figureInput(mark), mark, messages.vue.chart_others) };
});
const funnel = computed(() => {
    const mark = only('funnel');
    return mark && { mark, stages: funnelStages(figureInput(mark)) };
});
const gauge = computed(() => {
    const mark = only('gauge');
    return mark && { mark, figure: gaugeFigure(figureInput(mark), mark) };
});
const heatmap = computed(() => {
    const mark = only('heatmap');
    return mark && { mark, figure: heatmapFigure(figureInput(mark), mark) };
});

const zoom = useChartZoom(props.state.window, () => props.data.length);
const canZoom = computed(() => props.spec.zoom !== null && !alone.value && !props.isHorizontal);
const hidden = computed(() => new Set(props.state.hidden.value));
/** En uno bajito, los números del eje se pisarían. Solo se sabe si el alto está en `px` o `rem`. */
const ticks = computed(() => {
    const [, size, unit] = /^([\d.]+)(px|rem)$/.exec(props.aspect === undefined ? (typeof props.height === 'number' ? `${props.height}px` : (props.height ?? chart.height).trim()) : '') ?? [];
    return size ? Math.max(2, Math.min(chart.ticks, Math.floor((Number(size) * (unit === 'rem' ? 16 : 1) - 40) / 28))) : chart.ticks;
});
const input = computed((): PlotInput => ({
    data: props.data, x: props.x, spec: props.spec, hidden: hidden.value, isHorizontal: props.isHorizontal, format: format.value,
    xFormat: props.spec.axisX.format ? createChartFormat(props.spec.axisX.format, chart.locale, chart.currency) : plain,
    xText: typeof props.spec.axisX.format === 'function' ? props.spec.axisX.format : undefined,
    locale: chart.locale, timezone: chart.timezone,
    settings: { ticks: ticks.value, xTicks: chart.xTicks, maxXLabels: chart.maxXLabels, barPadding: chart.barPadding },
}));
const rows = computed(() => (alone.value ? null : readRows(input.value)));
/** También sin controles de zoom: así un gráfico puede seguir a otro. */
const isWindowed = computed(() => !alone.value && !props.isHorizontal && zoom.isZoomed.value);
const plot = computed(() => {
    if (!rows.value) return null;
    const own = { ...input.value, ...(isWindowed.value && { window: zoom.view.value }) };
    if (!isAllOff.value) return buildPlot(own, rows.value);
    // Con todas apagadas, los ejes de siempre y nada dentro.
    const whole = { ...own, hidden: new Set<string>() };
    return { ...buildPlot(whole, readRows(whole)), series: [], layers: [] };
});
/** El de abajo enseña siempre el periodo entero, también lo que se sale de un eje fijado a mano. */
const overview = computed(() =>
    canZoom.value && props.spec.zoom!.slider !== false
        ? buildPlot({ ...input.value, spec: { ...props.spec, references: [], axisY: { ...props.spec.axisY, min: undefined, max: undefined } } }, rows.value!).series.map(({ key, color, points, line }) => ({ key, color, d: line || linePath(points) }))
        : [],
);

const legendMarks = computed(() => (alone.value ? [] : props.spec.marks.filter((mark) => mark.show)));
/** Apagadas no es lo mismo que sin datos: los ejes se quedan, y la página no se mueve. */
const isAllOff = computed(() => props.data.length > 0 && legendMarks.value.length > 0 && legendMarks.value.every((mark) => hidden.value.has(mark.key)));
const isEmpty = computed(() =>
    donut.value ? donut.value.figure.slices.length === 0
    : funnel.value ? funnel.value.stages.length === 0
    : gauge.value ? !gauge.value.figure
    : heatmap.value ? !heatmap.value.figure
    : plot.value!.isEmpty && !isAllOff.value,
);
const legendAt = computed(() => (props.spec.legend && legendMarks.value.length ? (props.spec.legend.position ?? 'top') : null));

function toggle(key: string): void {
    const next = new Set(hidden.value);
    if (!next.delete(key)) next.add(key);
    props.state.hidden.value = [...next];
}

const isPointing = shallowRef(false);
const isSliding = shallowRef(false);
useChartStream(() => props.spec.stream, () => isPointing.value || isSliding.value || (props.state.active.value ?? null) !== null, () => canZoom.value && zoom.isZoomed.value);
/** El trazo salta de golpe: ningún motor lo anima bien. Lo que se moviera despacio a su lado se despegaría de él. */
const isGliding = computed(() => Boolean(props.spec.stream) && props.spec.stream!.transition !== false && Boolean(plot.value) && !plot.value!.layers.some((layer) => layer.isTrace));

/** Acaban en un atributo `style` que escribe el servidor: solo pasa lo que es una medida. */
const SIZE = /^(\d*\.?\d+(px|r?em|ch|%|[sdl]?v[hwbi]|v(min|max)|cq[whib])|(calc|min|max|clamp|var)\([^;{}]*\))$/;
const ratio = computed(() => (props.aspect !== undefined && /^\d+(\.\d+)?(\s*\/\s*\d+(\.\d+)?)?$/.test(String(props.aspect).trim()) ? String(props.aspect).trim() : null));
const height = computed(() => {
    const given = typeof props.height === 'number' ? `${props.height}px` : props.height?.trim();
    return given && SIZE.test(given) ? given : chart.height;
});
const style = computed(() => ({
    ...(ratio.value ? { '--kore-chart-aspect': ratio.value } : { '--kore-chart-height': height.value }),
    // Sin el eje, su columna no reserva sitio.
    '--kore-chart-gutter-y': `${!plot.value || isEmpty.value || props.spec.axisY.show === false ? 0 : plot.value.gutter}ch`,
}));

const heatmapRow = (at: number) => {
    const { cols, rows, cells } = heatmap.value!.figure!;
    const row = rows[at]!;
    const found = new Map(cells.filter((cell) => cell.row === row).map((cell) => [cell.col, cell.label]));
    return { label: row, cells: cols.map((col) => found.get(col) ?? '—') };
};
const pick = (rows: number[], series: string | null = alone.value?.key ?? null): void => emit('select', rows[0]!, rows, series);
</script>

<template>
    <div
        class="kore-chart"
        :class="ratio && 'kore-chart-aspect'"
        role="figure"
        :aria-label="name"
        :style
        :data-kore-chart-empty="isEmpty || undefined"
        :data-kore-chart-orientation="plot?.isHorizontal ? 'horizontal' : undefined"
        :data-kore-chart-stream="isGliding || undefined"
    >
        <div v-if="title || $slots.title" class="kore-chart-title text-sm font-medium text-kore-fg"><slot name="title">{{ title }}</slot></div>
        <ChartLegend v-if="legendAt === 'top'" :marks="legendMarks" :hidden @toggle="toggle" />

        <slot v-if="isEmpty" name="empty" :is-zoomed="isWindowed">
            <KoreEmptyState title-as="p" :icon="chart.emptyIcon" :title="isWindowed ? messages.vue.chart_empty_range : messages.vue.chart_empty" />
        </slot>
        <ChartDonut
            v-else-if="donut"
            :figure="donut.figure"
            :total="donut.figure.totalLabel"
            :name="donut.mark.label"
            :percent
            :is-highlighted="donut.mark.highlight ?? chart.highlight"
            :has-legend="!spec.isLegendOff"
            :is-selectable
            @select="pick"
        >
            <template v-if="slots.center" #center="scope"><slot name="center" v-bind="scope" /></template>
        </ChartDonut>
        <ChartFunnel v-else-if="funnel" :name="funnel.mark.label" :stages="funnel.stages" :percent :is-highlighted="funnel.mark.highlight ?? chart.highlight" :is-selectable @select="pick([$event])" />
        <ChartGauge v-else-if="gauge" :figure="gauge.figure!" :name="gauge.mark.label ?? gauge.mark.caption ?? name" :caption="gauge.mark.caption">
            <template v-if="slots.center" #center="scope"><slot name="center" v-bind="scope" /></template>
        </ChartGauge>
        <ChartHeatmap
            v-else-if="heatmap"
            :figure="heatmap.figure!"
            :name="heatmap.mark.name"
            :label="name"
            :state
            :has-tip="!spec.isTooltipOff"
            :has-legend="!spec.isLegendOff"
            :is-selectable
            @select="pick([$event])"
            @busy="isPointing = $event"
        >
            <template #tooltip="scope"><slot name="tooltip" v-bind="scope" /></template>
        </ChartHeatmap>
        <ChartPlot v-else :plot="plot!" :spec :state :zoom :label="name" :has-grid :is-live="Boolean(spec.stream)" :is-selectable @select="(index, series) => pick([index], series)" @busy="isPointing = $event">
            <template #tooltip="scope"><slot name="tooltip" v-bind="scope" /></template>
        </ChartPlot>

        <!-- También sin datos en el tramo: si no, no habría forma de volver. -->
        <ChartZoom v-if="canZoom && data.length > 2" :zoom :rows="data.length" :has-slider="spec.zoom!.slider !== false" :traces="overview" @busy="isSliding = $event" />
        <ChartLegend v-if="legendAt === 'bottom'" class="mt-2" :marks="legendMarks" :hidden @toggle="toggle" />

        <!-- El donut y el embudo ya llevan sus datos escritos, y el medidor es un número. -->
        <ChartTable v-if="heatmap?.figure" :label="name" :corner="messages.vue.chart_category" :headers="heatmap.figure.cols" :total="heatmap.figure.rows.length" :row="heatmapRow" />
        <ChartTable
            v-else-if="plot && !isEmpty"
            :label="name"
            :corner="messages.vue.chart_category"
            :headers="plot.series.map((serie) => serie.name)"
            :total="plot.rows"
            :row="(i) => ({ label: plot!.label(i), cells: plot!.series.map((serie) => serie.label(i)) })"
        />
    </div>
</template>
