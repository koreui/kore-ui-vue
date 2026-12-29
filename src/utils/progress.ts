import type { KoreTone } from './palette';

export type KoreProgressColor = Exclude<KoreTone, 'secondary' | 'muted'> | 'auto';

/** Con `auto`, de rojo a verde según avanza. */
export function progressColor(color: KoreTone | 'auto', percent: number): Exclude<KoreProgressColor, 'auto'> {
    if (color === 'auto') return percent >= 75 ? 'success' : percent >= 40 ? 'warning' : 'destructive';
    return color === 'secondary' || color === 'muted' ? 'primary' : color;
}

/** Ni una cuenta a medias (`NaN`) ni lo que aún no ha llegado dicen cuánto falta. */
export const isKnown = (value: number | null | undefined): value is number => Number.isFinite(value);

export const percentOf = (value: number, max: number): number => (max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0);
