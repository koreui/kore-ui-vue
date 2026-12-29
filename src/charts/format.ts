/** Cómo se escriben los números de un gráfico, y cuánto ocupa un texto. */
import { localeTag } from '../utils/text';

/** `percent` recibe 73 y escribe «73 %». Con las opciones de `Intl.NumberFormat`, manda `Intl`: ahí 0,73 es «73 %». */
export type KoreChartFormat = 'number' | 'currency' | 'percent' | 'compact' | Intl.NumberFormatOptions | ((value: number) => string);

export interface ChartFormat {
    /** Un dato: con los decimales que pide su serie. */
    value: (value: number | null, decimals?: number) => string;
    /** Un tick: con los que pide el paso del eje. */
    tick: (value: number, decimals: number) => string;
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
    const digits = (decimals: number) => ({ minimumFractionDigits: decimals, maximumFractionDigits: decimals });

    const apply = (value: number, decimals: number, compact: number): string => {
        if (typeof format === 'function') return format(value);
        if (typeof format === 'object') {
            const isOwn = format.minimumFractionDigits !== undefined || format.maximumFractionDigits !== undefined || format.maximumSignificantDigits !== undefined;
            return write(value, isOwn || format.style === 'percent' || format.notation === 'compact' ? format : { ...digits(decimals), ...format });
        }
        if (format === 'compact') return write(value, { notation: 'compact', maximumFractionDigits: compact });
        if (format === 'percent') return write(value / 100, { style: 'percent', ...digits(decimals) });
        return write(value, format === 'currency' ? { style: 'currency', currency, ...digits(decimals) } : digits(decimals));
    };
    return {
        value: (value, decimals = 0) => (value === null || !Number.isFinite(value) ? NOTHING : apply(value, decimals, 1)),
        tick: (value, decimals) => apply(value, decimals, 2),
    };
}

/** Los decimales que necesita una serie entera para no mentir: los mismos para todos sus valores. */
export function decimalsFor(values: readonly (number | null)[], max = 2): number {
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
            : /[mwMW@%]/.test(char) ? 1.7
            : 1.3;
    }
    return Math.round(width * 100) / 100;
}
