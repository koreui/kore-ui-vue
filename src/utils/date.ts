/**
 * Fechas de calendario como texto ISO: `2026-03-05`, `2026-03` o `2026`. Sin DOM ni Vue.
 *
 * Un día no es un instante: con `Date` en hora local, un cambio de horario mueve
 * las cuentas y otra zona cambia el día. Aquí `Date` solo hace aritmética, en UTC,
 * y el orden alfabético del texto es el cronológico.
 */

import { latinDigits } from './number';

export type DateUnit = 'date' | 'month' | 'year';

export const UNIT_LENGTH: Record<DateUnit, number> = { date: 10, month: 7, year: 4 };

export interface DateParts {
    unit: string;
    /** `HH:mm`, si el valor la trae. */
    time: string | null;
}

const pad = (value: number | string, length = 2): string => String(value).padStart(length, '0');

function toDate(value: string): Date {
    const [year, month = 1, day = 1] = value.split('-').map(Number);
    const date = new Date(0);
    // `Date.UTC` convierte los años 0–99 en 1900–1999.
    date.setUTCFullYear(year!, month - 1, day);
    return date;
}

const toIso = (date: Date): string => `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;

const exists = (iso: string): boolean => toIso(toDate(iso)) === iso;

/** El día de hoy donde está el usuario. */
export function localToday(now = new Date()): string {
    return `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Igual en el servidor y en el navegador, para que el primer pintado coincida. */
export const utcToday = (): string => toIso(new Date());

/**
 * Lee lo que manda un servidor: `2026-03-05`, `2026-03-05 14:30`, `2026-03-05T14:30:00Z`.
 * La hora se toma tal cual: no se convierte de zona. `null` si no es una fecha que exista.
 */
export function parseDate(value: unknown, unit: DateUnit = 'date'): DateParts | null {
    const match = /^(\d{4})(?:-(\d{2})(?:-(\d{2})(?:[T ](\d{2}:\d{2})\S*)?)?)?$/.exec(String(value ?? '').trim());
    if (!match) return null;
    const [, year, month, day, time] = match;
    if ((unit !== 'year' && !month) || (unit === 'date' && !day)) return null;
    if (!exists(`${year}-${month ?? '01'}-${day ?? '01'}`)) return null;
    return { unit: match[0].slice(0, UNIT_LENGTH[unit]), time: time && isTime(time) ? time : null };
}

export const isTime = (time: string): boolean => /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

export function addDays(day: string, amount: number): string {
    const date = toDate(day);
    date.setUTCDate(date.getUTCDate() + amount);
    return toIso(date);
}

/** Conserva la precisión del texto. El 31 de enero más un mes es el último de febrero. */
export function addMonths(value: string, amount: number): string {
    const [year, month = 1, day = 1] = value.split('-').map(Number);
    const total = year! * 12 + month - 1 + amount;
    const first = `${pad(Math.floor(total / 12), 4)}-${pad((((total % 12) + 12) % 12) + 1)}`;
    const last = daysInMonth(first);
    return `${first}-${pad(Math.min(day, last))}`.slice(0, value.length);
}

export function daysInMonth(month: string): number {
    const date = toDate(month.slice(0, 7));
    date.setUTCMonth(date.getUTCMonth() + 1, 0);
    return date.getUTCDate();
}

/** Suma días, meses o años según lo que sea el texto. */
export function addUnits(value: string, amount: number): string {
    if (value.length === UNIT_LENGTH.date) return addDays(value, amount);
    return addMonths(value, value.length === UNIT_LENGTH.month ? amount : amount * 12);
}

/** 0 es domingo. */
export const weekdayOf = (day: string): number => toDate(day).getUTCDay();

export function daysBetween(from: string, to: string): number {
    return Math.round((toDate(to).getTime() - toDate(from).getTime()) / 86_400_000);
}

/** Semana ISO 8601: la que contiene el jueves. */
export function weekNumber(day: string): number {
    const thursday = addDays(day, 4 - (weekdayOf(day) || 7));
    return Math.floor(daysBetween(`${thursday.slice(0, 4)}-01-01`, thursday) / 7) + 1;
}

/** Seis semanas siempre: si la altura cambiara de un mes a otro, las flechas se moverían bajo el ratón. */
export function monthGrid(month: string, startOfWeek = 1): string[][] {
    const first = `${month.slice(0, 7)}-01`;
    const start = addDays(first, -((weekdayOf(first) - startOfWeek + 7) % 7));
    return Array.from({ length: 6 }, (_, week) => Array.from({ length: 7 }, (_, day) => addDays(start, week * 7 + day)));
}

// ── Lo que se puede elegir ──────────────────────────────────────────────────

/** Un día suelto o un tramo `[desde, hasta]`, ambos incluidos. */
export type DisabledDates = readonly (string | readonly [string, string])[] | ((date: string) => boolean);

export interface DateRules {
    min?: string;
    max?: string;
    disabledDates?: DisabledDates;
    /** 0 es domingo. */
    disabledWeekdays?: readonly number[];
    weekdaysOnly?: boolean;
    weekendsOnly?: boolean;
}

export function isOutside(value: string, rules: Pick<DateRules, 'min' | 'max'>): boolean {
    const { length } = value;
    // `''` y `undefined` son «sin límite».
    return Boolean((rules.min && value < rules.min.slice(0, length)) || (rules.max && value > rules.max.slice(0, length)));
}

export function isDateDisabled(value: string, rules: DateRules): boolean {
    if (isOutside(value, rules)) return true;

    if (value.length === UNIT_LENGTH.date) {
        const weekday = weekdayOf(value);
        const weekend = weekday === 0 || weekday === 6;
        if (rules.disabledWeekdays?.includes(weekday)) return true;
        if ((rules.weekdaysOnly && weekend) || (rules.weekendsOnly && !weekend)) return true;
    }

    const { disabledDates } = rules;
    if (typeof disabledDates === 'function') return disabledDates(value);
    // Un mes se apaga si el tramo lo cubre entero: un festivo suelto no lo quita.
    return Boolean(
        disabledDates?.some((entry) => {
            const [from, to] = typeof entry === 'string' ? [entry, entry] : entry;
            return firstDay(from) <= firstDay(value) && lastDay(to) >= lastDay(value);
        }),
    );
}

/** El primer y el último día de una fecha, un mes o un año. Recorta la hora que mande un servidor. */
const firstDay = (value: string): string => (value.length === UNIT_LENGTH.year ? `${value}-01-01` : value.length === UNIT_LENGTH.month ? `${value}-01` : value.slice(0, UNIT_LENGTH.date));
const lastDay = (value: string): string => (value.length === UNIT_LENGTH.year ? `${value}-12-31` : value.length === UNIT_LENGTH.month ? `${value}-${daysInMonth(value)}` : value.slice(0, UNIT_LENGTH.date));

// ── Escribir y leer como lo hace la gente ───────────────────────────────────

const STYLES: Record<DateUnit, Record<'long' | 'short', Intl.DateTimeFormatOptions>> = {
    date: { long: { year: 'numeric', month: 'long', day: 'numeric' }, short: { year: 'numeric', month: 'short', day: 'numeric' } },
    month: { long: { year: 'numeric', month: 'long' }, short: { year: 'numeric', month: 'short' } },
    year: { long: { year: 'numeric' }, short: { year: 'numeric' } },
};

export const unitOf = (value: string): DateUnit =>
    value.length === UNIT_LENGTH.date ? 'date' : value.length === UNIT_LENGTH.month ? 'month' : 'year';

export function formatDate(value: string, locale: string, style: 'long' | 'short' | Intl.DateTimeFormatOptions = 'long'): string {
    const options = typeof style === 'string' ? STYLES[unitOf(value)][style] : style;
    // Node y los navegadores no usan los mismos espacios raros, y la hidratación fallaría.
    return formatter(locale, options).format(toDate(value)).replace(/[\u00a0\u202f]/g, ' ');
}

/** Crear un formato cuesta mucho más que usarlo, y un mes pinta 42 días. Son inmutables: compartirlos en SSR no filtra nada. */
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
    const key = locale + JSON.stringify(options);
    let found = formatters.get(key);
    if (!found) formatters.set(key, (found = new Intl.DateTimeFormat(locale, { ...options, ...CIVIL })));
    return found;
}

/** La rejilla es la del calendario gregoriano: en persa o tailandés, el título saldría con el año de otro. */
const CIVIL = { calendar: 'gregory', timeZone: 'UTC' } as const;

type Part = 'day' | 'month' | 'year';

/** En qué orden escribe la fecha cada país: `05/03/2026` o `03/05/2026`. */
export function dateOrder(locale: string): Part[] {
    return new Intl.DateTimeFormat(locale, { day: '2-digit', month: '2-digit', year: 'numeric', ...CIVIL })
        .formatToParts(0)
        .map((part) => part.type)
        .filter((type): type is Part => type === 'day' || type === 'month' || type === 'year');
}

function partsFor(unit: DateUnit, locale: string): Part[] {
    if (unit === 'year') return ['year'];
    return dateOrder(locale).filter((part) => unit === 'date' || part !== 'day');
}

/** La fecha en cifras, tal como se vuelve a leer con `readTypedDate()`. */
export function editDate(value: string, locale: string): string {
    const [year, month, day] = value.split('-');
    const values: Record<Part, string> = { year: year!, month: month ?? '', day: day ?? '' };
    return partsFor(unitOf(value), locale).map((part) => values[part]).join('/');
}

/** `dd/mm/aaaa`, con las letras de cada idioma. */
export function datePattern(unit: DateUnit, locale: string, letters: Record<Part, string>): string {
    return partsFor(unit, locale).map((part) => letters[part]).join('/');
}

/**
 * Una fecha escrita a mano: ISO, o en el orden del país con `/`, `-`, `.`, espacios
 * o sin nada (`05032026`). Un día que no existe (31/02) se descarta en vez de pasar
 * al mes siguiente.
 */
export function readTypedDate(text: string, unit: DateUnit, locale: string): string | null {
    // Con texto de derecha a izquierda, al copiar vienen marcas de dirección.
    const clean = latinDigits(text).replace(/[\u200e\u200f\u061c]/g, '').trim();
    const iso = parseDate(clean, unit);
    if (iso && clean.length === UNIT_LENGTH[unit]) return iso.unit;

    const order = partsFor(unit, locale);
    let pieces = clean.split(/[/.\-\s]+/).filter(Boolean);
    if (pieces.length === 1 && order.length > 1 && /^\d+$/.test(clean)) {
        const widths: number[] = order.map((part) => (part === 'year' ? 4 : 2));
        if (clean.length !== widths.reduce((a, b) => a + b)) return null;
        let at = 0;
        pieces = widths.map((width) => clean.slice(at, (at += width)));
    }
    if (pieces.length !== order.length || pieces.some((piece) => !/^\d+$/.test(piece))) return null;

    // `2026-3-5`: el año delante manda sobre el orden del país.
    const actual: Part[] = pieces[0]!.length === 4 ? [...order].sort((a, b) => ISO_ORDER[a] - ISO_ORDER[b]) : order;
    const found: Record<Part, string> = { year: '', month: '01', day: '01' };
    actual.forEach((part, i) => (found[part] = pieces[i]!));
    // «26» es 2026 y «85», 1985: el corte de siempre, en el 69.
    if (found.year.length === 2) found.year = `${Number(found.year) < 69 ? '20' : '19'}${found.year}`;
    if (found.year.length !== 4) return null;
    return parseDate(`${found.year}-${pad(found.month)}-${pad(found.day)}`)?.unit.slice(0, UNIT_LENGTH[unit]) ?? null;
}

const ISO_ORDER: Record<Part, number> = { year: 0, month: 1, day: 2 };
