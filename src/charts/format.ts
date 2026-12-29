/** Cómo se escriben los números de un gráfico, y cuánto ocupa un texto. */
import { localeTag } from '../utils/text';
import { stepDecimals } from './ticks';

/** `percent` recibe 73 y escribe «73 %». Con las opciones de `Intl.NumberFormat`, manda `Intl`: ahí 0,73 es «73 %». */
export type KoreChartFormat = 'number' | 'currency' | 'percent' | 'compact' | Intl.NumberFormatOptions | ((value: number) => string);

export interface ChartFormat {
    /** Un dato: con los decimales que pide su serie. */
    value: (value: number | null, decimals?: number) => string;
    /** Un tick: con los que hacen falta para que dos seguidos no se escriban igual. */
    tick: (value: number, step: number) => string;
    /** Los decimales de una serie entera escrita así. */
    decimals: (values: readonly (number | null)[]) => number;
}

/** Un hueco se escribe como hueco, no como «0». */
const NOTHING = '—';

export function createChartFormat(format: KoreChartFormat, locale: string, currency: string): ChartFormat {
    const cache = new Map<string, Intl.NumberFormat>();
    const write = (value: number, options: Intl.NumberFormatOptions): string => {
        const key = JSON.stringify(options);
        let writer = cache.get(key);
        if (!writer) cache.set(key, (writer = new Intl.NumberFormat(localeTag(locale), options)));
        // `-0` existe en coma flotante, y nadie quiere un «-0» en un eje.
        return writer.format(value === 0 ? 0 : value);
    };
    // En español, sin pedirlo, «7000» saldría junto a «12.000».
    const digits = (decimals: number) => ({ minimumFractionDigits: decimals, maximumFractionDigits: decimals, useGrouping: 'always' as const });

    /** `Intl` ya multiplica por cien: 0,012 son «1,2 %». */
    const isRatio = typeof format === 'object' && format.style === 'percent';

    const apply = (value: number, decimals: number, compact: number): string => {
        if (typeof format === 'function') return format(value);
        if (typeof format === 'object') {
            const isOwn = format.minimumFractionDigits !== undefined || format.maximumFractionDigits !== undefined || format.maximumSignificantDigits !== undefined;
            if (isOwn) return write(value, format);
            if (format.notation === 'compact') return write(value, { maximumFractionDigits: compact, ...format });
            return write(value, { ...digits(isRatio ? Math.max(0, decimals - 2) : decimals), ...format });
        }
        if (format === 'compact') return write(value, { notation: 'compact', maximumFractionDigits: compact });
        if (format === 'percent') return write(value / 100, { style: 'percent', ...digits(decimals) });
        return write(value, format === 'currency' ? { style: 'currency', currency, ...digits(decimals) } : digits(decimals));
    };
    return {
        value: (value, decimals = 0) => (value === null || !Number.isFinite(value) ? NOTHING : apply(value, decimals, Math.abs(value) < 1 ? Math.max(1, decimals) : 1)),
        tick: (value, step) => apply(value, stepDecimals(step), compactDecimals(value, step)),
        decimals: (values) => decimalsFor(values, isRatio ? 4 : 2),
    };
}

/** Entre 1.000.000 y 1.010.000, con dos decimales medio eje diría «1 M». Sobrar no importa: son un máximo. */
function compactDecimals(value: number, step: number): number {
    if (value === 0 || !(Math.abs(step) > 0)) return 0;
    const power = (n: number): number => Math.floor(Math.log10(Math.abs(n)) + 1e-12);
    return Math.max(0, Math.min(20, Math.max(0, power(value)) - power(step)));
}

/** Los decimales que necesita una serie entera para no mentir: los mismos para todos sus valores. */
export function decimalsFor(values: readonly (number | null)[], max = 2): number {
    let [least, most] = [Infinity, 0];
    for (const value of values) {
        const size = value === null || !Number.isFinite(value) ? 0 : Math.abs(value);
        if (size > most) most = size;
        if (size > 0 && size < least) least = size;
    }
    // Un 0,0012 escrito «0,00» sería mentira. Un resto de coma flotante no cuenta como dato.
    if (least < 0.01 && least > most * 1e-6) max = Math.max(max, Math.min(8, Math.ceil(-Math.log10(least)) + 1));

    let needed = 0;
    for (const value of values) {
        if (value === null || !Number.isFinite(value)) continue;
        // Con tolerancia: 21,4 no es exactamente 21,4 en coma flotante.
        while (needed < max && Math.abs(Number(value.toFixed(needed)) - value) > 1e-9 * Math.max(1, Math.abs(value))) needed++;
        if (needed === max) break;
    }
    return needed;
}

/**
 * Lo que mide un texto, en `ch`. El servidor no puede medirlo, pero sí contarlo, y el navegador
 * convierte el `ch` con la fuente de verdad. Son cotas por arriba: quedarse corto lo recortaría.
 */
export function textWidth(text: string): number {
    // Medio de holgura: con el ancho justo, Safari ya lo recorta.
    let width = 0.5;
    for (const char of text) {
        width +=
            /\d/.test(char) ? 1
            : /[.,:'\s]/.test(char) ? 0.5
            : /[-−+]/.test(char) ? 0.8
            // Un ideograma o una sílaba coreana ocupan dos letras.
            : /[ᄀ-ᅟ⺀-鿿가-힣＀-｠]/.test(char) ? 2
            : /[ijl]/.test(char) ? 0.5
            : /[frt]/.test(char) ? 0.7
            : /[mw]/.test(char) ? 1.55
            : /[a-z]/.test(char) ? 1.1
            : /[MW@%]/.test(char) ? 1.7
            : 1.3;
    }
    return Math.round(width * 100) / 100;
}
