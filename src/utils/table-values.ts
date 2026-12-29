/** Cómo se escribe el valor de una celda, y el CSV. */
import type { KoreConfig } from '../config';
import { localeTag } from './text';
import type { KoreColumn, KoreNumberFormat } from './table-types';

export const valueAt = (row: unknown, key: string): any => key.split('.').reduce<any>((at, k) => at?.[k], row);

export function formatNumber(value: unknown, format: KoreNumberFormat, locale: string): string {
    const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
    if (typeof number !== 'number' || !Number.isFinite(number)) return value == null ? '' : String(value);
    const digits = format.decimals === undefined ? {} : { minimumFractionDigits: format.decimals, maximumFractionDigits: format.decimals };
    const text = new Intl.NumberFormat(localeTag(format.locale ?? locale), { ...digits, ...(format.currency ? { style: 'currency', currency: format.currency } : {}) }).format(number);
    return `${format.prefix ?? ''}${text}${format.suffix ?? ''}`;
}

/** Una dirección que viene de los datos no puede ejecutar código. El navegador se salta los caracteres de control. */
/** `javascript:` en un enlace que puede venir de los datos. `data:` se deja: es como se descarga un archivo hecho en el navegador. */
export const linkHref = <T extends string | null | undefined>(url: T): T | undefined =>
    (url && /^(?:javascript|vbscript):/i.test(url.replace(/[\u0000-\u0020]/g, '')) ? undefined : url);

export function safeHref(url: string | null | undefined): string | undefined {
    return url && !/^(?:javascript|vbscript|data):/i.test(url.replace(/[\u0000-\u0020]/g, '')) ? url : undefined;
}

/** Con su zona es un instante; sin ella, un día y una hora de calendario que no se mueven. */
export function parseDate(value: unknown): { date: Date; isInstant: boolean } | null {
    if (value instanceof Date || typeof value === 'number') {
        const date = new Date(value);
        return Number.isNaN(date.getTime()) ? null : { date, isInstant: true };
    }
    if (typeof value !== 'string') return null;
    // Rust escribe la zona detrás del desfase: `-06:00[America/Mexico_City]`.
    const text = value.trim().replace(/\[[^\]]*\]$/, '').replace(' ', 'T');
    const [, year, month, day] = text.match(/^(\d{4})-(\d{2})-(\d{2})/) ?? [];
    // El navegador haría del 30 de febrero el 2 de marzo.
    if (!day || Number(day) > new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate()) return null;
    const isInstant = /T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(text);
    const date = new Date(isInstant ? text : `${text.includes('T') ? text : `${text}T00:00`}Z`);
    return Number.isNaN(date.getTime()) ? null : { date, isInstant };
}

export function formatDate(value: unknown, options: Intl.DateTimeFormatOptions, locale: string, timezone: string): string | null {
    const parsed = parseDate(value);
    return parsed && new Intl.DateTimeFormat(localeTag(locale), { ...options, timeZone: parsed.isInstant ? timezone : 'UTC' }).format(parsed.date);
}

/** El de fábrica. Con el año entero: el 26 puede ser 1926 o 2026. */
export const SHORT_DATE: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' };

const days = new Map<string, Intl.DateTimeFormat>();

/** El día de calendario, `2026-01-31`, en la zona en la que se enseña. */
export function dayIn(value: unknown, timezone: string): string | null {
    const parsed = parseDate(value);
    if (!parsed) return null;
    if (!parsed.isInstant) return parsed.date.toISOString().slice(0, 10);
    let format = days.get(timezone);
    if (!format) days.set(timezone, (format = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' })));
    return format.format(parsed.date);
}

const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [['year', 31_536_000], ['month', 2_592_000], ['week', 604_800], ['day', 86_400], ['hour', 3600], ['minute', 60], ['second', 1]];

export function formatRelative(value: unknown, locale: string, now: number): string | null {
    const parsed = parseDate(value);
    if (!parsed) return null;
    // Una fecha de calendario se compara con el reloj de quien la lee.
    const at = parsed.isInstant ? now : now - new Date(now).getTimezoneOffset() * 60_000;
    let seconds = (parsed.date.getTime() - at) / 1000;
    const isDay = typeof value === 'string' && value.trim().length === 10;
    // Un día empieza a medianoche: hoy a las diez, hoy ya ha «pasado».
    if (isDay) seconds = (Math.ceil(seconds / 86_400) || 0) * 86_400;
    const [unit, size] = STEPS.find(([name, s]) => Math.abs(seconds) >= s || (isDay && name === 'day')) ?? STEPS.at(-1)!;
    return new Intl.RelativeTimeFormat(localeTag(locale), { numeric: 'auto' }).format(Math.round(seconds / size), unit);
}

/** El texto de una celda, el mismo en la tabla, en el CSV y en lo que se copia. */
export function cellText(column: KoreColumn, row: unknown, config: KoreConfig): string {
    const value = valueAt(row, column.key);
    if (column.format) return column.format(value, row) ?? '';
    if (value === null || value === undefined || value === '') return column.empty ?? '';
    const { locale } = config.form.number;
    switch (column.type) {
        case 'number':
            return formatNumber(value, column, locale);
        case 'date':
            return formatDate(value, column.dateFormat ?? SHORT_DATE, column.locale ?? locale, column.timezone ?? config.chart.timezone) ?? String(value);
        case 'badge':
            return column.labels?.[String(value)] ?? String(value);
        case 'boolean':
            return value ? (column.trueLabel ?? config.messages.ui.yes) : (column.falseLabel ?? config.messages.ui.no);
        default:
            if (typeof value === 'boolean') return value ? config.messages.ui.yes : config.messages.ui.no;
            return Array.isArray(value) ? value.join(', ') : typeof value === 'object' ? JSON.stringify(value) : String(value);
    }
}

/**
 * Excel ejecuta lo que empieza por `=`, `+`, `-` o `@`: un nombre puesto por un usuario
 * no puede llegar como fórmula. Un número negativo sí es un número.
 */
function csvCell(text: string, isNumber = false): string {
    const isPlain = /^[+-]/.test(text) && (isNumber || /^[+-]?\d+(?:[.,]\d+)*$/.test(text));
    const safe = /^[=+\-@\t\r]/.test(text) && !isPlain ? `'${text}` : text;
    return /[",;\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

export function toCsv(columns: readonly KoreColumn[], rows: readonly unknown[], config: KoreConfig): string {
    const shown = columns.filter(({ type }) => type !== 'actions');
    const isNumber = (c: KoreColumn, row: unknown): boolean => c.type === 'number' && !c.format && Number.isFinite(Number(valueAt(row, c.key)));
    const lines = [shown.map((c) => csvCell(c.label ?? c.key)), ...rows.map((row) => shown.map((c) => csvCell(cellText(c, row, config), isNumber(c, row))))];
    // La marca del principio es para que Excel lea bien los acentos.
    return `\uFEFF${lines.map((line) => line.join(',')).join('\r\n')}`;
}
