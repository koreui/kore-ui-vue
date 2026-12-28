/** Horas del día como texto `HH:mm`, siempre en 24 horas. Sin DOM ni Vue. */

import { latinDigits } from './number';

export type TimeFormat = '24' | '12';

export interface TimeRules {
    min?: string;
    max?: string;
    /** Minutos entre una opción y la siguiente. */
    step?: number;
}

const pad = (value: number): string => String(value).padStart(2, '0');

export const timeOf = (hours: number, minutes: number): string => `${pad(hours)}:${pad(minutes)}`;
export const hoursIn = (time: string): number => Number(time.slice(0, 2));
export const minutesIn = (time: string): number => Number(time.slice(3, 5));

/** Lee `9:05`, `09:05:30`, `0905`, `9`, `9:05 pm` o `9 p. m.`. `null` si no es una hora. */
export function parseTime(value: unknown): string | null {
    const text = latinDigits(String(value ?? '')).trim();
    const match = /^(\d{1,2})(?:[:.h\s]?(\d{2}))?(?::\d{2}(?:\.\d+)?)?\s*(?:([ap])\.?\s*m\.?)?$/i.exec(text);
    if (!match) return null;
    let hours = Number(match[1]);
    const minutes = Number(match[2] ?? 0);
    const period = match[3]?.toLowerCase();
    if (period) {
        if (hours < 1 || hours > 12) return null;
        hours = (hours % 12) + (period === 'p' ? 12 : 0);
    }
    return hours > 23 || minutes > 59 ? null : timeOf(hours, minutes);
}

export function formatTime(time: string, format: TimeFormat): string {
    if (format === '24') return time;
    return `${pad(hoursIn(time) % 12 || 12)}:${time.slice(3)} ${periodOf(time)}`;
}

export const periodOf = (time: string): 'AM' | 'PM' => (hoursIn(time) < 12 ? 'AM' : 'PM');

export function isTimeAllowed(time: string, rules: TimeRules): boolean {
    return !((rules.min && time < rules.min) || (rules.max && time > rules.max));
}

export function clampTime(time: string, rules: TimeRules): string {
    if (rules.min && time < rules.min) return rules.min;
    return rules.max && time > rules.max ? rules.max : time;
}

/** La siguiente hora que tenga algún minuto permitido, dando la vuelta al día. */
export function stepHour(time: string, direction: 1 | -1, rules: TimeRules): string {
    for (let i = 1; i <= 24; i++) {
        const hours = (((hoursIn(time) + direction * i) % 24) + 24) % 24;
        const candidate = clampTime(timeOf(hours, minutesIn(time)), rules);
        if (hoursIn(candidate) === hours) return candidate;
    }
    return time;
}

/**
 * El siguiente minuto dentro de la misma hora. Un minuto que no cae en el paso
 * (las 9:07 con pasos de 15) va al múltiplo más cercano en esa dirección.
 */
export function stepMinute(time: string, direction: 1 | -1, rules: TimeRules): string {
    const step = Math.max(1, Math.min(60, Math.trunc(rules.step ?? 1)));
    const count = Math.ceil(60 / step);
    const now = minutesIn(time) / step;
    const from = direction === 1 ? Math.floor(now) : Math.ceil(now);
    for (let i = 1; i <= count; i++) {
        const minutes = ((((from + direction * i) % count) + count) % count) * step;
        const candidate = timeOf(hoursIn(time), minutes);
        if (isTimeAllowed(candidate, rules)) return candidate;
    }
    return time;
}

/** La hora por la que se empieza al no haber ninguna: la pedida, dentro de los límites. */
export function startingTime(preferred: string | undefined, rules: TimeRules): string {
    return clampTime(parseTime(preferred) ?? '00:00', rules);
}
