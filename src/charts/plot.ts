/**
 * De lo que se pide a dónde va cada cosa, en % del área de dibujo. Portado de
 * kore-ui/src/Charts/{Plot,ChartFrame}.php. Sin DOM: el servidor pinta lo mismo que el navegador.
 */
import { decimalsFor, textWidth, type ChartFormat } from './format';
import type { KoreChartField, MarkType } from './marks';
import { areaPath, bandPath, linePath, round, type Point } from './path';
import { seriesColor } from './palette';
import { bandScale, domainOf, FULL, keyOf, linearScale, timeScale, type Window, type XScale, type XTick } from './scales';
import type { ChartSpec, Mark } from './spec';
import { ticks, tickStep } from './ticks';
import { grainOf, duration, looksLikeDate, rowLabel, toInstant } from './time';

export interface Bar {
    row: number;
    x: number;
    y: number;
    w: number;
    h: number;
    isNegative: boolean;
    /** La punta de la columna, que es la única que se redondea. */
    isCap: boolean;
    /** En una cascada, el color dice si sube, si baja o si es un total. */
    variant?: 'up' | 'down' | 'total';
}

export interface Dot {
    row: number;
    x: number;
    y: number;
    /** Píxeles de diámetro. */
    size: number;
}

export interface Serie {
    key: string;
    name: string;
    type: MarkType;
    color: string;
    values: (number | null)[];
    /** Dónde está el valor de cada fila: ahí se posa el tooltip. */
    points: (Point | null)[];
    line: string;
    area: string;
    isStacked: boolean;
    bars: Bar[];
    dots: Dot[];
    connectors: { x: number; y: number; w: number }[];
    label: (row: number) => string;
}

export interface Reference {
    axis: 'x' | 'y';
    pos: number;
    size: number;
    label?: string;
    color: string;
}

export interface Plot {
    series: Serie[];
    /** Un tramo por cada grupo seguido de marcas del mismo medio: el orden en que se escriben es el orden en que se pintan. */
    layers: { isTrace: boolean; series: Serie[] }[];
    /** De cada fila pintada, su sitio en `data`: con fechas o números se ordenan. */
    order: number[];
    rows: number;
    x: XScale;
    label: (row: number) => string;
    /** Lo que distingue a una fila de otra: dos lecturas del mismo segundo se llaman igual. */
    id: (row: number) => string;
    xTicks: XTick[];
    /** Los del dato. En horizontal van tumbados debajo. */
    valueTicks: XTick[];
    /** Una por categoría, en horizontal. */
    bandTicks: { label: string; pos: number }[];
    /** El ancho de la columna de etiquetas de la izquierda, en `ch`. */
    gutter: number;
    references: Reference[];
    /** Si algo de la fila cae en el tramo que se ve: a una barra la puede cortar el borde. */
    isSeen: (row: number) => boolean;
    isHorizontal: boolean;
    isEmpty: boolean;
}

export interface PlotInput {
    data: readonly unknown[];
    x?: KoreChartField;
    spec: ChartSpec;
    /** Las series que se han apagado en la leyenda. */
    hidden?: ReadonlySet<string>;
    isHorizontal?: boolean;
    window?: Window;
    format: ChartFormat;
    xFormat: ChartFormat;
    /** El `format` del eje X si es una función: vale también para fechas y categorías. */
    xText?: (value: any) => string;
    locale: string;
    timezone: string;
    settings: { ticks: number; xTicks: number; maxXLabels: number; barPadding: number };
}

export function fieldOf(row: unknown, field: KoreChartField | undefined, index: number): unknown {
    if (field === undefined) return index;
    if (typeof field === 'function') return field(row, index);
    if (row === null || typeof row !== 'object') return undefined;
    if (field in row) return (row as Record<string, unknown>)[field];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return field.split('.').reduce<any>((at, key) => at?.[key], row);
}

/** Un decimal de Eloquent llega como texto: «12.50». */
export function toNumber(value: unknown): number | null {
    const number = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
    return Number.isFinite(number) ? number : null;
}

export const valuesOf = (data: readonly unknown[], field: KoreChartField): (number | null)[] => data.map((row, i) => toNumber(fieldOf(row, field, i)));

function warn(message: string): void {
    if (process.env.NODE_ENV !== 'production') console.warn(`[kore-ui] KoreChart: ${message}`);
}

/** Con `auto`, solo las fechas escritas enteras son un eje de tiempo. */
function kindOf(input: PlotInput, raw: readonly unknown[]): XScale['kind'] {
    const wanted = input.spec.axisX.scale ?? 'auto';
    const present = raw.filter((value) => value !== null && value !== undefined && value !== '');
    if (present.length === 0 || input.isHorizontal) return 'band';
    if (wanted === 'band') return 'band';
    if (wanted === 'time') {
        if (present.every((value) => toInstant(value, 'UTC') !== null)) return 'time';
        warn('has pedido un eje de fechas, pero la columna de «x» no las trae. Pasa fechas ISO (2026-03-05) u objetos Date, no textos ya formateados.');
        return 'band';
    }
    if (wanted === 'linear') return present.some((value) => toNumber(value) !== null) ? 'linear' : 'band';
    // `0000-00-00` tiene la forma de una fecha y no lo es.
    if (present.every(looksLikeDate) && present.some((value) => toInstant(value, 'UTC') !== null)) return 'time';
    // Una nube de puntos sin eje numérico no dice nada.
    return input.spec.marks.some((mark) => mark.type === 'scatter') && present.every((value) => toNumber(value) !== null) ? 'linear' : 'band';
}

/** Un salto mueve el acumulado; un total lo fija, y si viene vacío se queda con el que hay. */
const levelAfter = (level: number, value: number | null, isTotal: boolean): number => (isTotal ? value || level : level + (value ?? 0));

/** Las filas ya leídas y en orden. Aparte de la geometría: con 50.000 fechas es casi todo el coste, y ampliar no lo cambia. */
export type PlotRows = ReturnType<typeof readRows>;

export function readRows(input: Omit<PlotInput, 'window'>) {
    const { spec, data, hidden } = input;
    const marks = spec.marks.filter((mark) => mark.show && !hidden?.has(mark.key));
    const zone = spec.axisX.timezone ?? input.timezone;

    // En un eje de fechas o de números las filas se ordenan: el trazo une los puntos como vienen, y sin ordenar iría y volvería.
    const raw = data.map((row, i) => fieldOf(row, input.x, i));
    const kind = kindOf(input, raw);
    const read = kind === 'time' ? (value: unknown) => toInstant(value, zone) : toNumber;
    const places = kind === 'band' ? null : raw.map(read);
    const order = data.map((_, i) => i);
    if (places) order.sort((a, b) => (places[a] ?? Infinity) - (places[b] ?? Infinity) || a - b);
    const xs = places && order.map((i) => places[i]!);
    const values = marks.map((mark) => {
        const all = valuesOf(data, mark.y);
        return order.map((i) => all[i]!);
    });
    /** Tumbado no hay eje de fechas, pero siguen siendo fechas. */
    const isDated = input.isHorizontal === true && spec.axisX.scale !== 'band' && raw.every((value) => value === null || value === undefined || value === '' || looksLikeDate(value));
    const texts = kind !== 'band' ? [] : raw.map((value) => {
        if (input.xText) return String(input.xText(value));
        const at = isDated || value instanceof Date ? toInstant(value, zone) : null;
        return at === null ? String(value ?? '') : rowLabel(at, input.locale, zone);
    });
    return { marks, zone, raw, kind, read, order, xs, grain: kind === 'time' ? grainOf(xs!, zone) : null, values, texts };
}

export function buildPlot(input: PlotInput, rows: PlotRows = readRows(input)): Plot {
    const { spec, data, isHorizontal = false, window = FULL, format, settings } = input;
    const { marks, zone, raw, kind, read, order, xs, grain, values, texts } = rows;
    const has = (...types: MarkType[]): boolean => marks.some((mark) => types.includes(mark.type));

    const hasBands = has('bar', 'waterfall');
    const padding = hasBands ? Math.max(0, Math.min(0.95, settings.barPadding)) : 0;
    const x =
        kind === 'time' ? timeScale(xs!, read, { padding, hasBands, window, zone, grain, locale: input.locale, text: input.xText })
        : kind === 'linear' ? linearScale(xs!, read, { padding, hasBands, window, format: input.xFormat })
        : bandScale(texts, raw.map(keyOf), { padding, isPoint: !hasBands && !isHorizontal, window });
    const isSeen = (row: number): boolean => {
        const pos = x.at(row);
        const reach = hasBands ? x.bandwidth / 2 - 0.1 : 0.01;
        return pos !== null && pos >= -reach && pos <= 100 + reach;
    };
    const label = (row: number): string =>
        kind === 'time' ? (xs![row] == null ? '' : (input.xText?.(xs![row]!) ?? rowLabel(xs![row]!, input.locale, zone)))
        : kind === 'linear' ? input.xFormat.value(xs![row] ?? null, decimalsFor([xs![row] ?? null], 4))
        : (texts[row] ?? '');

    /** Lo que se apila: positivos hacia un lado y negativos hacia el otro, o se taparían. */
    const stacks = new Map<string, { up: number[]; down: number[] }>();
    const spans = marks.map((mark, m): ([from: number, to: number] | null)[] => {
        if (mark.type === 'waterfall') {
            const total = mark.total;
            let level = 0;
            return values[m]!.map((value, row) => {
                const isTotal = total !== undefined && isTrue(fieldOf(data[order[row]!], total, order[row]!));
                const from = isTotal ? 0 : level;
                level = levelAfter(level, value, isTotal);
                return [from, level];
            });
        }
        const name = mark.type === 'bar' || mark.type === 'area' ? mark.stack : undefined;
        if (name === undefined) return values[m]!.map((value) => (value === null ? null : [0, value]));
        const key = `${mark.type}:${name}`;
        const stack = stacks.get(key) ?? { up: [], down: [] };
        stacks.set(key, stack);
        return values[m]!.map((value, row) => {
            if (value === null) return null;
            const side = value < 0 && mark.type === 'bar' ? stack.down : stack.up;
            const from = side[row] ?? 0;
            side[row] = from + value;
            return [from, side[row]!];
        });
    });

    // Al ampliar, el eje del dato se ajusta a lo que se ve. Lo de fuera se sigue dibujando: el trazo sale por el borde.
    const includeZero = has('bar', 'area', 'waterfall');
    const count = isHorizontal ? Math.min(spec.axisY.ticks ?? settings.ticks, 4) : (spec.axisY.ticks ?? settings.ticks);
    const heights = spec.references.flatMap((reference) => [reference.y, reference.y === undefined ? undefined : reference.to].map(toNumber));
    const domain = domainOf([...spans.map((list) => list.flatMap((span, row) => (span && isSeen(row) ? span.slice(includeZero ? 0 : 1) : []))), ...(marks.length ? [heights] : [])], {
        includeZero, count, min: toNumber(spec.axisY.min), max: toNumber(spec.axisY.max),
    });
    const isEmpty = marks.length === 0 || !values.some((list) => list.some((value, row) => value !== null && isSeen(row)));
    const valueAt = (value: number): number => ((value - domain.min) / (domain.max - domain.min)) * 100;
    const yAt = (value: number): number => 100 - valueAt(value);
    const zero = yAt(Math.max(domain.min, Math.min(0, domain.max)));

    // Cada pila ocupa un sitio en la banda, y cada barra suelta, también.
    const groups = [...new Set(marks.flatMap((mark, m) => (mark.type === 'bar' ? [groupOf(mark, m)] : [])))];
    const caps = new Map<string, Bar>();

    const series = marks.map((mark, m): Serie => {
        const own = values[m]!;
        const isTrace = mark.type === 'line' || mark.type === 'area';
        const isStacked = mark.type === 'area' && mark.stack !== undefined;
        const points = spans[m]!.map((span, row): Point | null => {
            const at = x.at(row);
            if (span === null || at === null) return null;
            return isHorizontal ? [round(valueAt(span[1])), round(at)] : [round(at), round(yAt(span[1]))];
        });
        const trace = isTrace ? breakOnGaps(points, mark.maxGap, x) : [];
        const curve = isTrace ? mark.curve : undefined;
        const decimals = format.decimals(own);
        const bars: Bar[] = [];

        if (mark.type === 'bar') {
            const group = groupOf(mark, m);
            const width = x.bandwidth / groups.length;
            spans[m]!.forEach((span, row) => {
                const center = x.at(row);
                if (span === null || center === null) return;
                const start = round(center - x.bandwidth / 2 + groups.indexOf(group) * width);
                if (start > 100 || start + width < 0) return;
                const ends = span.map((value) => (isHorizontal ? valueAt(value) : yAt(value)));
                const [near, size] = [round(Math.min(...ends)), round(Math.abs(ends[1]! - ends[0]!))];
                const thick = round(Math.max(width, 0.01));
                const value = own[row]!;
                const bar: Bar = { row, isNegative: value < 0, isCap: false, ...(isHorizontal ? { x: near, w: size, y: start, h: thick } : { x: start, w: thick, y: near, h: size }) };
                bars.push(bar);
                // La punta es el último tramo que se ve: un cero dejaría cuadrado al de debajo.
                if (value !== 0) caps.set(`${group}|${row}|${mark.stack !== undefined && value < 0}`, bar);
            });
        } else if (mark.type === 'waterfall') {
            spans[m]!.forEach((span, row) => {
                const center = x.at(row);
                if (span === null || center === null) return;
                const isTotal = mark.total !== undefined && isTrue(fieldOf(data[order[row]!], mark.total, order[row]!));
                bars.push({
                    row, x: round(center - x.bandwidth / 2), w: round(Math.max(x.bandwidth, 0.01)),
                    y: round(yAt(Math.max(...span))),
                    // Una etapa sin cambio sigue siendo una etapa: se le da un mínimo para que se vea.
                    h: round(Math.max(Math.abs(yAt(span[0]) - yAt(span[1])), 0.4)),
                    isNegative: false, isCap: true, variant: isTotal ? 'total' : span[1] >= span[0] ? 'up' : 'down',
                });
            });
        }

        const shown = mark.type === 'waterfall' ? own.map((value, row) => (bars.find((bar) => bar.row === row)?.variant === 'total' ? spans[m]![row]![1] : value)) : own;
        return {
            key: mark.key, name: mark.name, type: mark.type, color: mark.cssColor, values: shown, points, isStacked, bars,
            line: linePath(trace, curve),
            area: mark.type !== 'area' ? '' : isStacked ? bandPath(trace, matchGaps(trace, spans[m]!, x, yAt), curve) : areaPath(trace, zero, curve),
            dots: mark.type === 'scatter' ? dotsOf(points, mark.size === undefined ? null : order.map((i) => toNumber(fieldOf(data[i], mark.size, i))))
                : mark.type === 'line' && mark.dots ? dotsOf(points, null, 6) : [],
            connectors: mark.type === 'waterfall' && mark.connectors !== false ? bars.slice(1).map((bar, i) => ({
                x: round(bars[i]!.x + bars[i]!.w), w: round(Math.max(0, bar.x - bars[i]!.x - bars[i]!.w)), y: round(yAt(spans[m]![bars[i]!.row]![1])),
            })) : [],
            label: (row) => format.value(shown[row] ?? null, decimals),
        };
    });
    for (const bar of caps.values()) bar.isCap = true;

    const step = tickStep(domain.min, domain.max, count);
    const valueTicks = ticks(domain.min, domain.max, count).map((value) => {
        const text = format.tick(value, step);
        return { label: text, context: null, pos: round(isHorizontal ? valueAt(value) : yAt(value)), width: textWidth(text), room: 100 };
    });
    valueTicks.forEach((tick, i, all) => {
        const gaps = [all[i - 1], all[i + 1]].flatMap((near) => (near ? [Math.abs(near.pos - tick.pos)] : []));
        if (gaps.length) tick.room = round(Math.min(...gaps) * 0.9);
    });
    const bandTicks = isHorizontal ? order.map((_, row) => ({ label: label(row), pos: round(x.at(row) ?? 0) })) : [];
    const longest = (texts: { label: string }[]): number => texts.reduce((max, { label: text }) => Math.max(max, textWidth(text)), 0);

    return {
        series, order, x, label, valueTicks, bandTicks, isSeen, isHorizontal, isEmpty,
        rows: order.length,
        id: (row) => (xs ? String(xs[row]) : keyOf(raw[row])),
        layers: series.reduce<Plot['layers']>((layers, serie) => {
            const isTrace = serie.type === 'line' || serie.type === 'area';
            if (layers.at(-1)?.isTrace === isTrace) layers.at(-1)!.series.push(serie);
            else layers.push({ isTrace, series: [serie] });
            return layers;
        }, []),
        xTicks: isHorizontal ? [] : x.ticks(kind === 'band' ? (spec.axisX.maxLabels ?? settings.maxXLabels) : (spec.axisX.ticks ?? settings.xTicks)),
        // Con categorías a la izquierda, entre 4 y 22: más ancho se comería el gráfico.
        gutter: round(isHorizontal ? Math.max(4, Math.min(22, longest(bandTicks))) : Math.max(2, longest(valueTicks))),
        references: spec.references.flatMap(({ x: at, y, to, label: name, color }): Reference[] => {
            const isLevel = y !== undefined;
            const place = (value: unknown): number | null => {
                if (!isLevel) return x.locate(value);
                const number = toNumber(value);
                return number === null ? null : isHorizontal ? valueAt(number) : yAt(number);
            };
            const from = place(isLevel ? y : at);
            if (from === null) return [];
            const end = to === undefined ? from : (place(to) ?? from);
            // En horizontal los dos ejes se cambian el sitio.
            return [{ axis: isLevel !== isHorizontal ? 'y' : 'x', pos: round(Math.min(from, end)), size: round(Math.abs(end - from)), label: name, color: color ? seriesColor(0, color) : 'var(--kore-muted-fg)' }];
        }),
    };
}

/** `0`, `'0'` y `'false'` llegan así de más de un servidor. */
const isTrue = (value: unknown): boolean => Boolean(value) && value !== '0' && value !== 'false';

const groupOf = (mark: Mark, index: number): string => (mark.type === 'bar' && mark.stack !== undefined ? `stack:${mark.stack}` : `bar:${index}`);

/** Un `null` ya parte el trazo; una fila que falta, no: la línea cruzaría un rato del que no hay datos. */
function breakOnGaps(points: readonly (Point | null)[], maxGap: string | number | undefined, x: XScale): (Point | null)[] {
    if (maxGap === undefined || points.length === 0) return [...points];
    const limit = duration(maxGap);
    if (limit === null || x.span === null) {
        warn(limit === null ? `«${maxGap}» no es una distancia. Escribe «30s», «5m», «2h», «7d» o un número.` : 'max-gap solo sirve en un eje de fechas o de números: entre dos categorías no hay distancia que medir.');
        return [...points];
    }
    const threshold = (limit / x.span) * 100;
    let previous: Point | null = null;
    return points.flatMap((point) => {
        const isFar = point !== null && previous !== null && point[0] - previous[0] > threshold + 0.01;
        if (point) previous = point;
        return isFar ? [null, point] : [point];
    });
}

/** El borde de abajo de un área apilada, con los mismos huecos que el de arriba. */
function matchGaps(trace: readonly (Point | null)[], spans: readonly ([number, number] | null)[], x: XScale, yAt: (value: number) => number): (Point | null)[] {
    const base = spans.flatMap((span, row): Point[] => {
        const at = x.at(row);
        return span === null || at === null ? [] : [[round(at), round(yAt(span[0]))]];
    });
    let next = 0;
    return trace.map((point) => (point ? base[next++]! : null));
}

function dotsOf(points: readonly (Point | null)[], sizes: readonly (number | null)[] | null, plain = 10): Dot[] {
    const biggest = sizes ? sizes.reduce<number>((max, size) => Math.max(max, size ?? 0), 0) : 0;
    return points.flatMap((point, row): Dot[] => {
        if (!point || point[0] < -0.01 || point[0] > 100.01) return [];
        // Por el área y no por el diámetro: el doble de valor se vería cuatro veces mayor.
        const size = sizes && biggest > 0 ? Math.max(6, Math.sqrt(Math.max(0, sizes[row] ?? 0) / biggest) * 40) : plain;
        return [{ row, x: point[0], y: point[1], size: round(size, 1) }];
    });
}

/** Lo más estrecho que se puede ampliar: dos separaciones. Con menos no queda nada que dibujar. */
export const minWindow = (rows: number): number => (rows < 3 ? 100 : round(Math.min(100, Math.max(0.2, 200 / (rows - 1)))));

/** Una ventana que sirve: dentro de los bordes, del derecho y sin pasar de estrecha. `null` es todo. */
export function clampWindow(given: Window | null | undefined, rows: number): Window | null {
    if (!Array.isArray(given) || given.length !== 2 || !given.every((edge) => Number.isFinite(Number(edge)))) return null;
    let [from, to] = [Math.min(...given.map(Number)), Math.max(...given.map(Number))];
    const floor = minWindow(rows);
    if (to - from < floor) [from, to] = [(from + to - floor) / 2, (from + to + floor) / 2];
    // Si se sale, se corre entera: recortarla la encogería.
    if (from < 0) [from, to] = [0, Math.min(100, to - from)];
    if (to > 100) [from, to] = [Math.max(0, from - (to - 100)), 100];
    return from <= 0.01 && to >= 99.99 ? null : [round(from), round(to)];
}
