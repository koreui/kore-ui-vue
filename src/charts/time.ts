/**
 * El calendario de un eje de fechas: a qué hora de qué zona cae un instante, y dónde van sus
 * ticks. Portado de kore-ui/src/Charts/Time. Un instante es siempre un número: milisegundos.
 *
 * Elección del intervalo derivada de d3-time (src/ticks.js, src/interval.js).
 * Copyright 2010-2024 Mike Bostock. Licencia ISC.
 * https://github.com/d3/d3-time/blob/main/LICENSE
 */
import { localeTag } from '../utils/text';
import { tickStep } from './ticks';

export type TimeUnit = 'second' | 'minute' | 'hour' | 'day' | 'week' | 'month' | 'year';

const DAY = 86_400_000;
/** Duración nominal. Sirve para elegir el intervalo, nunca para avanzar: un día puede medir 23 horas. */
const LENGTH: Record<TimeUnit, number> = { second: 1000, minute: 60_000, hour: 3_600_000, day: DAY, week: 7 * DAY, month: 30 * DAY, year: 365 * DAY };

/** No hay «cada 4 horas» ni «cada 10 minutos»: al día siguiente el eje empezaría descuadrado. */
const STEPS: readonly [TimeUnit, number][] = [
    ['second', 1], ['second', 5], ['second', 15], ['second', 30],
    ['minute', 1], ['minute', 5], ['minute', 15], ['minute', 30],
    ['hour', 1], ['hour', 3], ['hour', 6], ['hour', 12],
    ['day', 1], ['day', 2], ['week', 1], ['month', 1], ['month', 3], ['year', 1],
];

const clocks = new Map<string, Intl.DateTimeFormat | null>();

function clockOf(zone: string): Intl.DateTimeFormat | null {
    let clock = clocks.get(zone);
    if (clock === undefined) {
        try {
            clock = new Intl.DateTimeFormat('en-US', {
                timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric', era: 'short',
            });
        } catch {
            clock = null;
            if (process.env.NODE_ENV !== 'production') console.warn(`[kore-ui] «${zone}» no es una zona horaria. El gráfico usa UTC.`);
        }
        clocks.set(zone, clock);
    }
    return clock;
}

/** Cuánto va por delante de UTC esa zona en ese instante. */
function offsetAt(at: number, zone: string): number {
    const clock = zone === 'UTC' ? null : clockOf(zone);
    if (!clock) return 0;
    const part: Record<string, string> = {};
    for (const { type, value } of clock.formatToParts(at)) part[type] = value;
    const year = part.era === 'BC' ? 1 - Number(part.year) : Number(part.year);
    return utc(year, Number(part.month) - 1, Number(part.day), Number(part.hour), Number(part.minute), Number(part.second)) - Math.floor(at / 1000) * 1000;
}

/** `Date.UTC` toma los años 0–99 por 1900–1999. */
function utc(year: number, month: number, day: number, hour = 0, minute = 0, second = 0, ms = 0): number {
    const date = new Date(0);
    date.setUTCFullYear(year, month, day);
    return date.setUTCHours(hour, minute, second, ms);
}

/** La hora de pared, como si fuera UTC: se lee con los métodos `getUTC*`. */
const wallAt = (at: number, zone: string): number => at + offsetAt(at, zone);

/** De hora de pared a instante. Una hora repetida es la primera; una que no existe se corre hacia delante. */
function instantOf(wall: number, zone: string): number {
    if (zone === 'UTC') return wall;
    const before = wall - offsetAt(wall - DAY, zone);
    if (wallAt(before, zone) === wall) return before;
    const after = wall - offsetAt(wall + DAY, zone);
    return wallAt(after, zone) === wall ? after : before;
}

export function floorTime(at: number, unit: TimeUnit, zone: string): number {
    const offset = offsetAt(at, zone);
    const wall = at + offset;
    if (unit === 'second' || unit === 'minute' || unit === 'hour') return Math.floor(wall / LENGTH[unit]) * LENGTH[unit] - offset;

    const date = new Date(wall);
    const [year, month] = [date.getUTCFullYear(), date.getUTCMonth()];
    const today = Math.floor(wall / DAY) * DAY;
    // La semana empieza en lunes (ISO), no en domingo.
    return instantOf(unit === 'day' ? today : unit === 'week' ? today - ((date.getUTCDay() + 6) % 7) * DAY : unit === 'month' ? utc(year, month, 1) : utc(year, 0, 1), zone);
}

/** Avanza por el calendario: del día 29 al 30 aunque ese día mida 23 horas. */
function shiftTime(at: number, unit: TimeUnit, step: number, zone: string): number {
    if (unit === 'second' || unit === 'minute' || unit === 'hour') return at + step * LENGTH[unit];
    const wall = wallAt(at, zone);
    if (unit === 'day' || unit === 'week') return instantOf(wall + step * LENGTH[unit], zone);
    const date = new Date(wall);
    return instantOf(utc(date.getUTCFullYear() + (unit === 'year' ? step : 0), date.getUTCMonth() + (unit === 'month' ? step : 0), 1), zone);
}

/** El número de esa unidad desde un origen fijo: ancla «cada 2 días» al calendario y no al principio del eje. */
function fieldOf(at: number, unit: TimeUnit, zone: string): number {
    const wall = wallAt(at, zone);
    if (unit === 'week') return Math.floor((wall / DAY + 3) / 7);
    if (unit !== 'month' && unit !== 'year') return Math.floor(wall / LENGTH[unit]);
    const date = new Date(wall);
    return unit === 'year' ? date.getUTCFullYear() : date.getUTCFullYear() * 12 + date.getUTCMonth();
}

/** Lo más grueso en lo que caen todas las fechas. */
export type Grain = 'day' | 'month' | 'year';

/** Con un dato por día, un tick a las 12:00 señalaría un sitio donde no hay nada. `null` si traen hora. */
export function grainOf(values: readonly (number | null)[], zone: string): Grain | null {
    let grain: Grain = 'year';
    for (const at of values) {
        if (at === null) continue;
        while (floorTime(at, grain, zone) !== at) {
            if (grain === 'day') return null;
            grain = grain === 'year' ? 'month' : 'day';
        }
    }
    return grain;
}

/** Con qué unidad hay que recorrer el rango para que salgan unos `count` ticks. */
export function timeStep(start: number, stop: number, count: number): { unit: TimeUnit; step: number } {
    const target = Math.abs(stop - start) / Math.max(1, count);
    const next = STEPS.findIndex(([unit, step]) => LENGTH[unit] * step > target);
    // Por encima del año, 1/2/5 × 10ⁿ: de ahí salen los ejes por décadas y por siglos.
    if (next === -1) return { unit: 'year', step: Math.max(1, Math.round(tickStep(start / LENGTH.year, stop / LENGTH.year, count))) };
    if (next === 0) return { unit: 'second', step: 1 };
    const length = ([unit, step]: readonly [TimeUnit, number]): number => LENGTH[unit] * step;
    const [low, high] = [STEPS[next - 1]!, STEPS[next]!];
    const [unit, step] = target / length(low) < length(high) / target ? low : high;
    return { unit, step };
}

/** Las fronteras del calendario que caen dentro del rango. */
export function timeTicks(start: number, stop: number, count: number, zone = 'UTC', grain: Grain | null = null): number[] {
    if (count <= 0 || stop < start) return [];
    if (start === stop) return [start];

    const wanted = timeStep(start, stop, count);
    const { unit, step } = grain && LENGTH[wanted.unit] < LENGTH[grain] ? { unit: grain, step: 1 } : wanted;
    const isAligned = (at: number): boolean => fieldOf(at, unit, zone) % step === 0;
    const forward = (at: number, by: number): number => floorTime(shiftTime(at, unit, by, zone), unit, zone);

    let at = floorTime(start, unit, zone);
    if (at < start) at = forward(at, 1);
    for (let i = 0; i < step && !isAligned(at); i++) at = forward(at, 1);

    const out: number[] = [];
    while (at <= stop) {
        out.push(at);
        let next = forward(at, step);
        // Con el cambio de hora por medio, «seis horas después» de las 00:00 son las 07:00.
        if (unit === 'hour' && !isAligned(next)) next = [next - LENGTH.hour, next + LENGTH.hour].find((near) => near > at && isAligned(near)) ?? next;
        if (next <= at) break;
        at = next;
    }
    return out;
}

const ISO = /^(\d{4})-(\d{2})(?:-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:[.,](\d{1,9}))?)?\s*(Z|[+-]\d{2}(?::?\d{2})?)?)?)?$/i;

/** Una fecha escrita entera. Un mes suelto (`2026-03`) puede ser una categoría, y no cuenta. */
export const looksLikeDate = (value: unknown): boolean => value instanceof Date || (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value) && ISO.test(value));

/** Lo que manda un servidor como fecha. Sin zona escrita, es la hora de pared de la zona del gráfico. */
export function toInstant(value: unknown, zone: string): number | null {
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.getTime();
    if (typeof value === 'number') return Math.abs(value) <= 8.64e15 ? value : null;
    const match = typeof value === 'string' ? ISO.exec(value.trim()) : null;
    if (!match) return null;
    const [, year, month, day = '1', hour = '0', minute = '0', second = '0', fraction = '0', written] = match;
    const ms = Math.floor(Number(`0.${fraction}`) * 1000);
    const wall = utc(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second), ms);
    if (new Date(wall).getUTCMonth() !== Number(month) - 1) return null;
    if (!written) return instantOf(wall, zone);
    if (/z/i.test(written)) return wall;
    const [hours, minutes] = [Number(written.slice(1, 3)), Number(written.slice(3).replace(':', '') || 0)];
    return wall - (written.startsWith('-') ? -1 : 1) * (hours * 60 + minutes) * 60_000;
}

const writers = new Map<string, Intl.DateTimeFormat>();

function write(at: number, locale: string, zone: string, options: Intl.DateTimeFormatOptions): string {
    const key = `${locale}|${JSON.stringify(options)}`;
    let writer = writers.get(key);
    if (!writer) writers.set(key, (writer = new Intl.DateTimeFormat(localeTag(locale), { ...options, timeZone: 'UTC' })));
    return writer.format(wallAt(at, zone));
}

const two = (n: number): string => String(n).padStart(2, '0');

function hourOf(at: number, zone: string, withSeconds: boolean): string {
    const date = new Date(wallAt(at, zone));
    return `${two(date.getUTCHours())}:${two(date.getUTCMinutes())}${withSeconds ? `:${two(date.getUTCSeconds())}` : ''}`;
}

/** La unidad más fina que distingue a una fecha: el día 1 se llama «feb», y el resto, «14». */
function granularity(at: number, zone: string): 'second' | 'minute' | 'hour' | 'day' | 'month' | 'year' {
    if (floorTime(at, 'minute', zone) !== at) return 'second';
    if (floorTime(at, 'hour', zone) !== at) return 'minute';
    if (floorTime(at, 'day', zone) !== at) return 'hour';
    if (floorTime(at, 'month', zone) !== at) return 'day';
    return floorTime(at, 'year', zone) !== at ? 'month' : 'year';
}

/**
 * La etiqueta de un tick y, si toca, una segunda línea que dice de qué mes, día o año se habla.
 * La llevan el primero y los que cambian: sin ella, un eje del 10 al 20 no nombra su mes.
 */
export function tickLabel(at: number, previous: number | null, locale: string, zone: string): { label: string; context: string | null } {
    const size = granularity(at, zone);
    const label =
        size === 'year' ? String(new Date(wallAt(at, zone)).getUTCFullYear())
        : size === 'month' ? write(at, locale, zone, { month: 'short' })
        : size === 'day' ? String(new Date(wallAt(at, zone)).getUTCDate())
        : hourOf(at, zone, size === 'second');
    if (size === 'year') return { label, context: null };

    const above = size === 'month' ? 'year' : size === 'day' ? 'month' : 'day';
    if (previous !== null && floorTime(previous, above, zone) === floorTime(at, above, zone)) return { label, context: null };
    const context = above === 'year' ? { year: 'numeric' as const } : above === 'month' ? { month: 'short' as const, year: 'numeric' as const } : { day: 'numeric' as const, month: 'short' as const };
    return { label, context: write(at, locale, zone, context) };
}

/** La fecha entera, para el tooltip y la tabla: ahí «14» no dice nada. Con segundos si los hay, o dos filas se llamarían igual. */
export function rowLabel(at: number, locale: string, zone: string): string {
    const date = write(at, locale, zone, { day: 'numeric', month: 'short', year: 'numeric' });
    if (floorTime(at, 'day', zone) === at) return date;
    return `${date}, ${hourOf(at, zone, floorTime(at, 'minute', zone) !== at)}`;
}

const UNITS: Record<string, number> = { ms: 1, s: 1000, m: 60_000, h: 3_600_000, d: DAY, w: 7 * DAY };

/** «30s», «5m», «2h», «7d» en milisegundos. Un número se deja como está. */
export function duration(value: string | number): number | null {
    const match = /^\s*(\d+(?:\.\d+)?)\s*(ms|[smhdw])?\s*$/i.exec(String(value));
    return match ? Number(match[1]) * (UNITS[match[2]?.toLowerCase() ?? 'ms'] ?? 1) : null;
}
