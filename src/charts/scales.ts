/** Del dato al espacio del gráfico, siempre de 0 a 100. Portado de kore-ui/src/Charts/{Scales,Domain.php}. */
import { textWidth, type ChartFormat } from './format';
import { round } from './path';
import { nice, ticks, tickStep } from './ticks';
import { floorTime, tickLabel, timeTicks, type Grain } from './time';

export interface XTick {
    label: string;
    /** La segunda línea de un eje de fechas: el mes, el día o el año. */
    context: string | null;
    pos: number;
    /** Lo que mide, en `ch`. */
    width: number;
    /** El sitio que tiene hasta su vecina, en % del área. */
    room: number;
}

export interface XScale {
    kind: 'band' | 'time' | 'linear';
    /** Dónde cae una fila. `null` si no tiene X: es un hueco, no un punto en el origen. */
    at: (row: number) => number | null;
    /** Dónde cae un valor cualquiera del eje. */
    locate: (value: unknown) => number | null;
    bandwidth: number;
    /** Lo que mide lo que se ve, en las unidades del eje. `null` con categorías: entre dos no hay distancia. */
    span: number | null;
    ticks: (count: number) => XTick[];
}

export type Window = readonly [from: number, to: number];
export const FULL: Window = [0, 100];

const linear = (value: number, [from, to]: readonly [number, number], [start, end]: readonly [number, number]): number =>
    start + ((value - from) / (to - from || 1)) * (end - start);

/** Lo que pueden medir dos vecinas sin tocarse. Las de los bordes se corren hacia dentro, y les queda menos. */
const between = (a: { pos: number }, b: { pos: number }): number => Math.min(b.pos - a.pos, b.pos / 1.5, (100 - a.pos) / 1.5);

/** Cada etiqueta tiene hasta su vecina más cercana, con un poco de aire. */
function withRoom(list: Omit<XTick, 'room'>[]): XTick[] {
    return list.map((tick, i) => {
        const [before, after] = [list[i - 1], list[i + 1]];
        const gaps = [...(before ? [between(before, tick)] : []), ...(after ? [between(tick, after)] : [])];
        return { ...tick, room: gaps.length ? round(Math.min(...gaps) * 0.9) : 100 };
    });
}

const tick = (label: string, pos: number, context: string | null = null): Omit<XTick, 'room'> => ({
    label, context, pos: round(pos), width: Math.max(2, textWidth(label), context === null ? 0 : textWidth(context)),
});

/** Un `Date` como texto lleva la zona de cada máquina. */
export const keyOf = (value: unknown): string => (value instanceof Date ? `@${value.getTime()}` : String(value ?? ''));

/** Categorías. Con barras, cada fila es una banda; sin ellas, los puntos se reparten de borde a borde. `keys` es lo que traían los datos. */
export function bandScale(labels: readonly string[], keys: readonly string[], { padding, isPoint, window }: { padding: number; isPoint: boolean; window: Window }): XScale {
    const zoom = 100 / (window[1] - window[0]);
    const count = Math.max(1, labels.length);
    const spread = (pos: number): number => (pos - window[0]) * zoom;
    const at = (row: number): number => spread(isPoint ? (count === 1 ? 50 : (row / (count - 1)) * 100) : ((row + 0.5) / count) * 100);
    return {
        kind: 'band',
        at,
        locate: (value) => {
            const row = keys.indexOf(keyOf(value));
            return row === -1 ? null : at(row);
        },
        bandwidth: (100 / count) * (1 - padding) * zoom,
        span: null,
        ticks(max) {
            const seen = labels.map((label, row) => tick(label, at(row))).filter(({ pos }) => pos >= -0.01 && pos <= 100.01);
            const stride = Math.max(1, Math.ceil(seen.length / Math.max(1, max)));
            return withRoom(seen.filter((_, i) => i % stride === 0));
        },
    };
}

interface ContinuousOptions {
    padding: number;
    /** Las barras necesitan media banda a cada lado, o la primera y la última se saldrían. */
    hasBands: boolean;
    window: Window;
    label: (values: number[], domain: readonly [number, number], count: number) => Omit<XTick, 'room'>[];
}

function continuousScale(kind: 'time' | 'linear', values: readonly (number | null)[], read: (value: unknown) => number | null, options: ContinuousOptions, pick: (from: number, to: number, count: number) => number[]): XScale {
    const sorted = values.filter((value): value is number => value !== null).sort((a, b) => a - b);
    const [min, max] = [sorted[0]!, sorted.at(-1)!];
    // El hueco MÍNIMO, no el medio: con el medio, dos lecturas muy juntas darían barras montadas.
    let gap = Infinity;
    for (let i = 1; i < sorted.length; i++) {
        const delta = sorted[i]! - sorted[i - 1]!;
        if (delta > 0 && delta < gap) gap = delta;
    }
    const isFlat = min === max;
    const half = isFlat ? (kind === 'time' ? 43_200_000 : Math.abs(min) * 0.1 || 0.5) : options.hasBands ? gap / 2 : 0;
    const whole = [min - half, max + half] as const;
    const domain = options.window.map((pos) => linear(pos, FULL, whole)) as unknown as readonly [number, number];
    const place = (value: number): number => linear(value, domain, FULL);
    const width = isFlat ? 40 : Math.abs(place(gap) - place(0));
    return {
        kind,
        at: (row) => (values[row] === null || values[row] === undefined ? null : place(values[row])),
        locate(value) {
            const known = read(value);
            return known === null ? null : place(known);
        },
        bandwidth: Math.max(0.01, width * (1 - options.padding)),
        span: domain[1] - domain[0],
        ticks(count) {
            const chosen = isFlat ? [min] : pick(domain[0], domain[1], count);
            return withRoom(options.label(chosen, domain, count).map((item, i) => ({ ...item, pos: round(place(chosen[i]!)) })));
        },
    };
}

export function timeScale(values: readonly (number | null)[], read: (value: unknown) => number | null, options: Omit<ContinuousOptions, 'label'> & { locale: string; zone: string; grain: Grain | null; text?: (value: number) => string }): XScale {
    return continuousScale('time', values, read, {
        ...options,
        label: (at) => at.map((value, i) => {
            if (options.text) return tick(options.text(value), 0);
            const { label, context } = tickLabel(value, i === 0 ? null : at[i - 1]!, options.locale, options.zone);
            return tick(label, 0, context);
        }),
    }, (from, to, count) => {
        const found = timeTicks(from, to, count, options.zone, options.grain);
        // En medio segundo no cae ninguna frontera, y el eje no diría ni qué día es.
        return found.length ? found : [options.grain ? floorTime(from, options.grain, options.zone) : from];
    });
}

export function linearScale(values: readonly (number | null)[], read: (value: unknown) => number | null, options: Omit<ContinuousOptions, 'label'> & { format: ChartFormat }): XScale {
    return continuousScale('linear', values, read, {
        ...options,
        label: (at, domain, count) => {
            const step = tickStep(domain[0], domain[1], count);
            return at.map((value) => tick(options.format.tick(value, step), 0));
        },
    }, ticks);
}

export interface Domain {
    min: number;
    max: number;
    isEmpty: boolean;
}

/** De qué valor a qué valor va el eje del dato. `includeZero` lo exige lo que se lee por su longitud: una barra, un área. */
export function domainOf(series: Iterable<readonly (number | null)[]>, { includeZero, min, max, count }: { includeZero: boolean; min?: number | null; max?: number | null; count: number }): Domain {
    let [low, high] = [Infinity, -Infinity];
    for (const values of series) {
        for (const value of values) {
            if (value === null || !Number.isFinite(value)) continue;
            if (value < low) low = value;
            if (value > high) high = value;
        }
    }
    if (low > high) return { min: 0, max: 1, isEmpty: true };

    low = min ?? (includeZero ? Math.min(low, 0) : low);
    high = max ?? (includeZero ? Math.max(high, 0) : high);
    // Todo el dato queda al otro lado del límite que se ha fijado.
    if (low > high) [low, high] = min != null ? [low, low] : [high, high];
    // 0,3 y 0,1 + 0,2 son el mismo número: la diferencia es de la coma flotante.
    if (high - low <= Math.max(Math.abs(low), Math.abs(high)) * 1e-12) {
        // Un dominio plano no se puede escalar: se abre un margen sin inventar negativos.
        const margin = Math.abs(low) * 0.1;
        [low, high] = low === 0 ? [0, 1] : low > 0 ? [Math.max(0, low - margin), high + margin] : [low - margin, Math.min(0, high + margin)];
    }
    const [niceLow, niceHigh] = nice(low, high, count);
    // Lo que se fija a mano es un contrato: no se redondea.
    const bottom = min ?? niceLow;
    const top = max ?? niceHigh;
    return { min: bottom, max: top > bottom ? top : bottom + 1, isEmpty: false };
}
