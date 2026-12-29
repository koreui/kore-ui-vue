<script lang="ts">
export interface KoreChartSelection<T> {
    row: T;
    /** Su sitio en `data`. */
    index: number;
    /** Todas las filas: más de una en la porción «Otros» de un donut. */
    indexes: number[];
    /** La serie, si se ha pulsado justo encima de su marca. */
    series: string | null;
}
</script>

<script setup lang="ts" generic="T">
import { getCurrentInstance, useSlots } from 'vue';
import type { KoreChartFormat } from '../charts/format';
import type { KoreChartField, KoreChartMark } from '../charts/marks';
import { readSpec, type ChartSpec } from '../charts/spec';
import type { ChartState, ChartTipContent, KoreChartWindow } from '../composables/chart-view';
import { useKoreConfig } from '../config';
import { equalPlain } from '../utils/plain';
import ChartView from './chart/ChartView.vue';
import KoreSkeletonChart from './KoreSkeletonChart.vue';

const props = withDefaults(
    defineProps<{
        /** Una fila por punto, tal como la manda el servidor. */
        data?: readonly T[] | null;
        /** La columna del eje X, o de los nombres. Sin ella, el número de fila. */
        x?: KoreChartField<T>;
        /** Las marcas como lista, en vez de en el slot, o además de ellas. */
        marks?: readonly KoreChartMark[];
        title?: string;
        /** Una medida CSS, o píxeles. */
        height?: string | number;
        /** La proporción, en vez del alto: `16 / 9`. */
        aspect?: string | number;
        /** `horizontal` tumba las barras: caben los nombres largos. */
        orientation?: 'vertical' | 'horizontal';
        grid?: boolean;
        /** Lo mismo que poner `KoreChartLegend` en el slot. */
        legend?: boolean | 'top' | 'bottom';
        /** Lo mismo que poner `KoreChartTooltip`. */
        tooltip?: boolean;
        /** Lo mismo que poner `KoreChartZoom`. */
        zoom?: boolean;
        /** Cómo se escriben los valores. */
        format?: KoreChartFormat;
        /** La silueta, mientras llegan los datos. Un número elige cuántas barras. */
        skeleton?: boolean | number;
        /** El nombre para los lectores de pantalla. De fábrica, el título. */
        ariaLabel?: string;
    }>(),
    { orientation: 'vertical', grid: true },
);

/** El índice en `data` del dato señalado. Compartido entre dos gráficos, los sincroniza. */
const active = defineModel<number | null>('active');
/** Las series apagadas en la leyenda, por su `id` o su columna. */
const hidden = defineModel<string[]>('hidden');
/** El tramo que se ve, en % del total: `[25, 50]`. `null` es todo. */
const window = defineModel<KoreChartWindow | null>('window');
const emit = defineEmits<{ select: [selection: KoreChartSelection<T>] }>();
defineSlots<{
    default?(): unknown;
    title?(): unknown;
    empty?(props: { isZoomed: boolean }): unknown;
    tooltip?(props: ChartTipContent & { row: T }): unknown;
    /** El hueco de un donut o de un medidor. */
    center?(props: { value: number; label: string }): unknown;
}>();

const { chart } = useKoreConfig();
const slots = useSlots();
const instance = getCurrentInstance();
const state: ChartState = { active, hidden: hidden as ChartState['hidden'], window };

let spec: ChartSpec | undefined;
/** Se llama al pintar: ahí es donde el slot dice qué marcas hay. Si dice lo mismo, es el mismo: si no, se releerían todas las filas. */
function read(): ChartSpec {
    const next = readSpec(slots.default?.(), props, props.orientation === 'horizontal');
    return spec && equalPlain(spec, next) ? spec : (spec = next);
}
const cssHeight = (): string => (typeof props.height === 'number' ? `${props.height}px` : (props.height ?? chart.height));
</script>

<template>
    <KoreSkeletonChart v-if="skeleton || skeleton === 0" :bars="typeof skeleton === 'number' && skeleton > 0 ? skeleton : Math.min(data?.length || 7, 12)" :height="cssHeight()" />
    <ChartView
        v-else
        :spec="read()"
        :data="data ?? []"
        :x
        :height
        :aspect
        :title
        :aria-label
        :has-grid="grid"
        :is-horizontal="orientation === 'horizontal'"
        :state
        :is-selectable="Boolean(instance?.vnode.props?.onSelect)"
        @select="(index, indexes, series) => emit('select', { row: data![index]!, index, indexes, series })"
    >
        <template v-if="$slots.title" #title><slot name="title" /></template>
        <template v-if="$slots.empty" #empty="scope"><slot name="empty" v-bind="scope" /></template>
        <template v-if="$slots.tooltip" #tooltip="scope"><slot name="tooltip" v-bind="scope" :row="data![scope.index]!" /></template>
        <template v-if="$slots.center" #center="scope"><slot name="center" v-bind="scope" /></template>
    </ChartView>
</template>
