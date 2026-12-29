/** Las figuras sin ejes: donut, embudo, medidor y mapa de calor. Portado de kore-ui/src/Charts/Plot.php. */
import type { ChartFormat } from './format';
import type { KoreChartDonutProps, KoreChartField, KoreChartGaugeProps, KoreChartHeatmapProps } from './marks';
import { arcPath, arcTick, donutSlices, round } from './path';
import { bucketOf, RAMP_STEPS, seriesColor, shadeOf, SLOTS, slotColor } from './palette';
import { fieldOf, valuesOf } from './plot';
import { rowLabel } from './time';

export interface FigureInput {
    data: readonly unknown[];
    x?: KoreChartField;
    y: KoreChartField;
    format: ChartFormat;
    locale: string;
    timezone: string;
}

/** Un `Date` como texto lleva la zona de cada máquina: el servidor escribiría otra cosa que el navegador. */
const textsOf = ({ data, locale, timezone }: FigureInput, field: KoreChartField | undefined): string[] =>
    data.map((row, i) => {
        const value = fieldOf(row, field, i);
        return value instanceof Date && !Number.isNaN(value.getTime()) ? rowLabel(value.getTime(), locale, timezone) : String(value ?? '');
    });
const labelsOf = (input: FigureInput): string[] => textsOf(input, input.x);

export interface DonutFigure {
    slices: { path: string; label: string; value: string; percent: number; color: string; /** Las filas que junta. */ rows: number[] }[];
    total: number;
    totalLabel: string;
}

export function donutFigure(input: FigureInput, { inner = 0.6, pad = 1, max = SLOTS }: Pick<KoreChartDonutProps, 'inner' | 'pad' | 'max'>, others: string): DonutFigure {
    const labels = labelsOf(input);
    const values = valuesOf(input.data, input.y);
    const decimals = input.format.decimals(values);
    const total = values.reduce<number>((sum, value) => sum + Math.max(0, value ?? 0), 0);
    let parts = values.map((value, row) => ({ value, label: labels[row]!, rows: [row] }));

    const limit = Math.max(2, Math.min(SLOTS, Math.floor(max)));
    const seen = parts.filter((part) => (part.value ?? 0) > 0);
    if (seen.length > limit) {
        // Se quedan las mayores, en el orden en que venían. No hay más colores que se distingan.
        const kept = new Set([...seen].sort((a, b) => b.value! - a.value!).slice(0, limit - 1));
        const rest = seen.filter((part) => !kept.has(part));
        parts = [...seen.filter((part) => kept.has(part)), { value: rest.reduce((sum, part) => sum + part.value!, 0), label: others, rows: rest.flatMap((part) => part.rows) }];
    }
    return {
        total,
        totalLabel: input.format.value(total, decimals),
        slices: donutSlices(parts.map((part) => part.value), inner, pad).map(({ path, index, fraction }, i) => ({
            path, label: parts[index]!.label, value: input.format.value(parts[index]!.value, decimals), percent: round(fraction * 100, 1), color: slotColor(i + 1), rows: parts[index]!.rows,
        })),
    };
}

export interface FunnelStage {
    label: string;
    value: string;
    /** Lo que queda de la primera etapa. */
    percent: number;
    /** Lo que se pierde respecto a la anterior. */
    drop: number | null;
    top: number;
    height: number;
    clip: string;
    color: string;
}

/** El orden de las filas es el del embudo: no se reordenan. */
export function funnelStages(input: FigureInput): FunnelStage[] {
    const labels = labelsOf(input);
    const values = valuesOf(input.data, input.y).map((value) => Math.max(0, value ?? 0));
    const max = values.reduce((a, b) => Math.max(a, b), 0);
    if (max <= 0) return [];

    const count = values.length;
    const gap = count > 1 ? Math.min(1.5, 40 / count) : 0;
    const decimals = input.format.decimals(values);
    const width = (i: number): number => ((values[i] ?? values[i - 1]!) / max) * 50;
    return values.map((value, i) => ({
        label: labels[i]!,
        value: input.format.value(value, decimals),
        percent: values[0]! > 0 ? round((value / values[0]!) * 100, 1) : 0,
        drop: i > 0 && values[i - 1]! > 0 ? round(((values[i - 1]! - value) / values[i - 1]!) * 100, 1) : null,
        top: round((i * 100) / count + gap / 2),
        height: round(100 / count - gap),
        // Se estrecha hasta la etapa siguiente; la última es un rectángulo.
        clip: `polygon(${round(50 - width(i))}% 0, ${round(50 + width(i))}% 0, ${round(50 + width(i + 1))}% 100%, ${round(50 - width(i + 1))}% 100%)`,
        color: `var(--kore-ord-${count > 1 ? Math.floor((i / (count - 1)) * (RAMP_STEPS - 1)) + 1 : 1})`,
    }));
}

export interface GaugeFigure {
    value: number;
    label: string;
    track: string;
    arc: string;
    ticks: ReturnType<typeof arcTick>[];
    color: string;
}

/** Un número: el de la primera fila que lo tenga. `null` si ninguna lo tiene. */
export function gaugeFigure(input: FigureInput, props: Pick<KoreChartGaugeProps, 'min' | 'max' | 'sweep' | 'thresholds'>): GaugeFigure | null {
    const value = valuesOf(input.data, input.y).find((known) => known !== null);
    if (value === undefined || value === null) return null;

    const min = props.min ?? 0;
    const max = (props.max ?? 100) > min ? (props.max ?? 100) : min + 1;
    const sweep = (Math.max(10, Math.min(350, props.sweep ?? 270)) * Math.PI) / 180;
    // Simétrico respecto a las 12: el hueco queda abajo.
    const start = -Math.PI / 2 - sweep / 2;
    const angle = (at: number): number => start + Math.max(0, Math.min(1, (at - min) / (max - min))) * sweep;
    const bands = Object.entries(props.thresholds ?? {}).map(([to, color]) => [Number(to), color] as const).sort(([a], [b]) => a - b);
    // Lo que se pasa de la última banda se queda en ella.
    const band = bands.find(([to]) => value <= to) ?? bands.at(-1);
    return {
        value,
        label: input.format.value(value, input.format.decimals([value])),
        track: arcPath(start, start + sweep, 40),
        arc: arcPath(start, angle(value), 40),
        ticks: bands.filter(([to]) => to > min && to < max).map(([to]) => arcTick(angle(to), 40, 6)),
        color: seriesColor(1, band?.[1]),
    };
}

export interface HeatmapCell {
    x: number;
    y: number;
    col: string;
    row: string;
    /** El tono, de 1 a 7. `null` si no hay dato: no es un cero. */
    shade: number | null;
    value: number | null;
    label: string;
    index: number;
}

export interface HeatmapFigure {
    cols: string[];
    rows: string[];
    cells: HeatmapCell[];
    width: number;
    height: number;
    colTicks: { label: string; pos: number; room: number }[];
    rowTicks: { label: string; pos: number }[];
    shades: number[];
    min: string;
    max: string;
}

/** El orden de columnas y filas es el de los datos. */
export function heatmapFigure(input: FigureInput, props: Pick<KoreChartHeatmapProps, 'row' | 'buckets'>): HeatmapFigure | null {
    const colOf = labelsOf(input);
    const rowOf = textsOf(input, props.row);
    const values = valuesOf(input.data, input.y);
    const known = values.filter((value): value is number => value !== null);
    if (known.length === 0) return null;

    const [cols, rows] = [[...new Set(colOf)], [...new Set(rowOf)]];
    const [colAt, rowAt] = [cols, rows].map((list) => new Map(list.map((name, i) => [name, i]))) as [Map<string, number>, Map<string, number>];
    const [min, max] = [known.reduce((a, b) => Math.min(a, b)), known.reduce((a, b) => Math.max(a, b))];
    const [width, height] = [100 / cols.length, 100 / rows.length];
    const steps = Math.max(3, Math.min(RAMP_STEPS, Math.floor(props.buckets ?? 5)));
    const decimals = input.format.decimals(values);
    // 24 horas en un móvil se pisan: como mucho, trece etiquetas.
    const stride = Math.ceil(cols.length / 13);
    return {
        cols, rows,
        width: round(width, 3),
        height: round(height, 3),
        cells: values.map((value, index) => ({
            x: round(colAt.get(colOf[index]!)! * width, 3),
            y: round(rowAt.get(rowOf[index]!)! * height, 3),
            col: colOf[index]!, row: rowOf[index]!, index, value,
            shade: value === null ? null : shadeOf(bucketOf(value, min, max, steps), steps),
            label: input.format.value(value, decimals),
        })),
        colTicks: cols.flatMap((label, i) => (i % stride === 0 ? [{ label, pos: round((i + 0.5) * width), room: round(stride * width * 0.9) }] : [])),
        rowTicks: rows.map((label, i) => ({ label, pos: round((i + 0.5) * height) })),
        shades: Array.from({ length: steps }, (_, i) => shadeOf(i + 1, steps)),
        min: input.format.value(min, decimals),
        max: input.format.value(max, decimals),
    };
}
