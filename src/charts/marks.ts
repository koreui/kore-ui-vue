/** Lo que se le pide a un gráfico: sus marcas, y de dónde sale cada valor. */
import type { FunctionalComponent } from 'vue';
import type { KoreChartFormat } from './format';
import type { KoreChartColor } from './palette';
import type { KoreChartCurve } from './path';

/** Una columna de la fila (`ventas`, `cliente.nombre`), o una función que la calcula. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type KoreChartField<T = any> = string | ((row: T, index: number) => unknown);

interface MarkProps {
    /** De dónde sale el valor. */
    y: KoreChartField;
    /** El nombre en la leyenda, el tooltip y la tabla. */
    label?: string;
    /** `false` la quita, pero le guarda su color: con `v-if`, las siguientes cambiarían el suyo. */
    show?: boolean;
}

interface SeriesProps extends MarkProps {
    /** Con lo que se nombra en `v-model:hidden`. De fábrica, la columna. */
    id?: string;
    color?: KoreChartColor;
}

interface TraceProps extends SeriesProps {
    curve?: KoreChartCurve;
    /** La distancia a partir de la cual el trazo se parte: «30s», «5m», «2h», «7d», o un número en las unidades del eje. Solo en un eje de fechas o de números. */
    maxGap?: string | number;
}

export interface KoreChartLineProps extends TraceProps {
    /** Un punto en cada dato. Es un elemento por fila: con miles, pesa. */
    dots?: boolean;
}
export interface KoreChartAreaProps extends TraceProps {
    /** Las áreas con el mismo nombre se apilan. */
    stack?: string;
}
export interface KoreChartBarProps extends SeriesProps {
    /** Las barras con el mismo nombre se apilan. */
    stack?: string;
}
export interface KoreChartScatterProps extends SeriesProps {
    /** De dónde sale el tamaño de cada punto: el área es proporcional al valor. */
    size?: KoreChartField;
}
export interface KoreChartWaterfallProps extends MarkProps {
    /** La columna que dice qué filas son un total: van del cero al acumulado, y no lo mueven. */
    total?: KoreChartField;
    connectors?: boolean;
}
export interface KoreChartDonutProps extends MarkProps {
    /** Del 0, una tarta, al 0,95. */
    inner?: number;
    /** Grados entre porciones. */
    pad?: number;
    /** Al pasar por una porción se atenúan las demás. */
    highlight?: boolean;
    /** Cuántas porciones se pintan. Las que sobran se juntan en «Otros». */
    max?: number;
}
export interface KoreChartFunnelProps extends MarkProps {
    highlight?: boolean;
}
export interface KoreChartGaugeProps extends MarkProps {
    min?: number;
    max?: number;
    /** Los grados que abarca. 270 es un velocímetro, y 180, un semicírculo. */
    sweep?: number;
    /** Hasta dónde llega cada color: `{ 60: 'success', 85: 'warning', 100: 'destructive' }`. */
    thresholds?: Record<number, KoreChartColor>;
    /** El texto bajo el número. */
    caption?: string;
}
export interface KoreChartHeatmapProps extends MarkProps {
    /** La columna que da la fila de cada celda. La otra coordenada es la `x` del gráfico. */
    row: KoreChartField;
    /** Cuántos tonos, de 3 a 7. */
    buckets?: number;
}

/** Las marcas también se pueden dar como lista, en `marks`. */
export type KoreChartMark =
    | ({ type: 'line' } & KoreChartLineProps)
    | ({ type: 'area' } & KoreChartAreaProps)
    | ({ type: 'bar' } & KoreChartBarProps)
    | ({ type: 'scatter' } & KoreChartScatterProps)
    | ({ type: 'waterfall' } & KoreChartWaterfallProps)
    | ({ type: 'donut' } & KoreChartDonutProps)
    | ({ type: 'funnel' } & KoreChartFunnelProps)
    | ({ type: 'gauge' } & KoreChartGaugeProps)
    | ({ type: 'heatmap' } & KoreChartHeatmapProps);

export interface KoreChartAxisXProps {
    show?: boolean;
    /** Con fechas, `auto` es `time`. Los números hay que pedirlos: unos años (2024, 2025) son categorías. */
    scale?: 'auto' | 'band' | 'time' | 'linear';
    /** En qué zona se leen las fechas: `America/Mexico_City`. */
    timezone?: string;
    /** Cuántas marcas buscar en un eje de fechas o de números. Es una pista. */
    ticks?: number;
    /** Cuántas etiquetas como mucho en un eje de categorías. */
    maxLabels?: number;
    /** Cómo se escriben los números de este eje. Una función vale también para categorías y fechas (llegan en milisegundos). */
    format?: Exclude<KoreChartFormat, (value: number) => string> | ((value: any) => string);
}
export interface KoreChartAxisYProps {
    show?: boolean;
    /** Cuántas marcas buscar. Es una pista. */
    ticks?: number;
    format?: KoreChartFormat;
    /** Fija el principio del eje. No se redondea, y lo que se salga se recorta. */
    min?: number;
    max?: number;
}
export interface KoreChartLegendProps {
    show?: boolean;
    position?: 'top' | 'bottom';
}
export interface KoreChartTooltipProps {
    show?: boolean;
    /** La línea que marca la fila. */
    crosshair?: boolean;
}
export interface KoreChartZoomProps {
    show?: boolean;
    /** El gráfico pequeño de debajo, con todo el periodo. */
    slider?: boolean;
    /** Ampliar con Ctrl o ⌘ y la rueda, o con dos dedos en el panel táctil. */
    wheel?: boolean;
}
export interface KoreChartReferenceProps {
    show?: boolean;
    /** Una línea a esa altura. */
    y?: number;
    /** Una línea en ese punto del eje X: una categoría, una fecha o un número. */
    x?: string | number | Date;
    /** Hasta dónde: en vez de una línea, una franja. */
    to?: string | number | Date;
    label?: string;
    color?: KoreChartColor;
}
export interface KoreChartStreamProps {
    show?: boolean;
    /** «5s», «500ms» o milisegundos. */
    every?: string | number;
    /** Trae los datos nuevos. Si devuelve una promesa, se espera a que acabe antes de volver a pedir. */
    load(): unknown;
    /** Barras y puntos se deslizan a su sitio. Con una línea o un área no se anima nada: el trazo no puede, y se despegarían de él. */
    transition?: boolean;
}

export type MarkType = KoreChartMark['type'];
type SettingType = 'axisX' | 'axisY' | 'legend' | 'tooltip' | 'zoom' | 'stream' | 'reference';

/** Qué es cada componente. Lo lee `KoreChart` de su slot: ninguno llega a pintarse. */
export const KINDS = new Map<unknown, MarkType | SettingType>();

function piece<P extends object>(kind: MarkType | SettingType, name: string): FunctionalComponent<P> {
    const component: FunctionalComponent<P> = () => {
        if (process.env.NODE_ENV !== 'production') {
            console.warn(`[kore-ui] ${name} tiene que estar directamente en el slot de su KoreChart, no dentro de otro componente. Para repartirlas, usa la prop marks.`);
        }
        return null;
    };
    component.displayName = name;
    KINDS.set(component, kind);
    return component;
}

export const KoreChartLine = /*#__PURE__*/ piece<KoreChartLineProps>('line', 'KoreChartLine');
export const KoreChartArea = /*#__PURE__*/ piece<KoreChartAreaProps>('area', 'KoreChartArea');
export const KoreChartBar = /*#__PURE__*/ piece<KoreChartBarProps>('bar', 'KoreChartBar');
export const KoreChartScatter = /*#__PURE__*/ piece<KoreChartScatterProps>('scatter', 'KoreChartScatter');
export const KoreChartWaterfall = /*#__PURE__*/ piece<KoreChartWaterfallProps>('waterfall', 'KoreChartWaterfall');
export const KoreChartDonut = /*#__PURE__*/ piece<KoreChartDonutProps>('donut', 'KoreChartDonut');
export const KoreChartFunnel = /*#__PURE__*/ piece<KoreChartFunnelProps>('funnel', 'KoreChartFunnel');
export const KoreChartGauge = /*#__PURE__*/ piece<KoreChartGaugeProps>('gauge', 'KoreChartGauge');
export const KoreChartHeatmap = /*#__PURE__*/ piece<KoreChartHeatmapProps>('heatmap', 'KoreChartHeatmap');
export const KoreChartAxisX = /*#__PURE__*/ piece<KoreChartAxisXProps>('axisX', 'KoreChartAxisX');
export const KoreChartAxisY = /*#__PURE__*/ piece<KoreChartAxisYProps>('axisY', 'KoreChartAxisY');
export const KoreChartLegend = /*#__PURE__*/ piece<KoreChartLegendProps>('legend', 'KoreChartLegend');
export const KoreChartTooltip = /*#__PURE__*/ piece<KoreChartTooltipProps>('tooltip', 'KoreChartTooltip');
export const KoreChartZoom = /*#__PURE__*/ piece<KoreChartZoomProps>('zoom', 'KoreChartZoom');
export const KoreChartReference = /*#__PURE__*/ piece<KoreChartReferenceProps>('reference', 'KoreChartReference');
export const KoreChartStream = /*#__PURE__*/ piece<KoreChartStreamProps>('stream', 'KoreChartStream');
