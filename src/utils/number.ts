/** Leer y escribir números como los escribe la gente de cada país. Sin DOM ni Vue. */
import { localeTag } from './text';

export interface NumberFormat {
    /** Con separador de miles y símbolo de moneda: lo que se lee. */
    display: (value: number) => string;
    /** Solo cifras y separador decimal: lo que se edita. */
    edit: (value: number) => string;
    parse: (text: string) => number | null;
    /** Como `parse`, pero solo si todo el texto es un número. */
    parseStrict: (text: string) => number | null;
    precision: number;
}

export interface NumberFormatOptions {
    locale: string;
    /** Sin ella, un número corriente. */
    currency?: string;
    precision: number;
    grouping: boolean;
}

export function createNumberFormat({ locale: given, currency, precision, grouping }: NumberFormatOptions): NumberFormat {
    const locale = localeTag(given);
    // Cifras latinas: con las propias de «ar» no se podría volver a leer lo pintado.
    const base = { numberingSystem: 'latn', maximumFractionDigits: precision } as const;
    const display = new Intl.NumberFormat(locale, {
        ...base,
        minimumFractionDigits: currency ? precision : 0,
        useGrouping: grouping,
        ...(currency ? { style: 'currency' as const, currency } : {}),
    });
    const edit = new Intl.NumberFormat(locale, { ...base, useGrouping: false });
    // Con otro formato: sin decimales, el de editar no lo escribe, y «12.500» se leería como 12,5.
    const decimal = new Intl.NumberFormat(locale, { numberingSystem: 'latn', minimumFractionDigits: 1 }).formatToParts(1.5).find((part) => part.type === 'decimal')?.value ?? '.';

    return {
        display: (value) => display.format(value),
        edit: (value) => edit.format(value).replace('−', '-'),
        parse: (text) => parseNumber(text, decimal),
        parseStrict: (text) => parseStrict(text, decimal),
        precision,
    };
}

/**
 * Admite `1.234,50`, `1,234.50` y `12.5` sea cual sea el idioma: se teclea con el
 * punto del teclado numérico y se pega de sitios que escriben de otra manera.
 */
export function parseNumber(text: string, decimal: string): number | null {
    const plain = latinDigits(text).replace(/[−–]/g, '-');
    // Copiado de una hoja de cálculo: `1.5e6`.
    if (/^\s*[+-]?\d+(\.\d+)?e[+-]?\d+\s*$/i.test(plain)) return finite(Number(plain));
    // Desde la primera cifra hasta la última: «B/.», «kr.» y «Fr.» llevan un punto que no es decimal.
    const match = plain.match(/^([^\d]*?)([.,]?\d(?:.*\d)?)/s);
    if (!match) return null;

    const negative = match[1]!.includes('-') || /^\s*\(.*\)\s*$/s.test(plain);
    const lead = match[2]!;
    // Un separador delante de la primera cifra solo es decimal si no hay símbolo antes: «.5».
    const body = (/^[.,]/.test(lead) && match[1]!.replace(/[-\s(]/g, '') !== '' ? lead.slice(1) : lead).replace(/[^\d.,]/g, '');

    const value = finite(Number(withPoint(body, decimal)));
    return value !== null && negative ? -value : value;
}

/** Lo que se escribe en una celda: «1-2» o «doce» no son un número, y adivinarlo guardaría otro. */
export function parseStrict(text: string, decimal: string): number | null {
    const plain = latinDigits(text).trim();
    // Por partes: en una sola expresión, 50.000 cifras pegadas tardaban segundos.
    const rest = plain.replace(/^[^\d.,]+/, '');
    const body = /^[\d.,\s'’]*/.exec(rest)![0];
    const isNumber = /\d/.test(body) && !/\d/.test(rest.slice(body.length));
    return isNumber || /^[+-]?\d+(\.\d+)?e[+-]?\d+$/i.test(plain) ? parseNumber(text, decimal) : null;
}

const finite = (value: number): number | null => (Number.isFinite(value) ? value : null);

/** Las cifras y separadores del árabe, el persa y los de ancho completo, como `0-9`, `.` y `,`. */
export function latinDigits(text: string): string {
    return text
        .normalize('NFKC')
        .replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (digit) => String(digit.charCodeAt(0) & 15))
        .replace(/\u066b/g, '.')
        .replace(/\u066c/g, ',');
}

function withPoint(body: string, decimal: string): string {
    const last = Math.max(body.lastIndexOf('.'), body.lastIndexOf(','));
    if (last === -1) return body;

    const separator = body[last]!;
    const mixed = body.includes('.') && body.includes(',');
    const repeated = body.indexOf(separator) !== last;
    // Uno solo y distinto del decimal del idioma: son miles si parte la cifra como los miles.
    const thousands = !mixed && separator !== decimal && /^[1-9]\d{0,2}[.,]\d{3}$/.test(body);
    if ((repeated && !mixed) || thousands) return body.replace(/[.,]/g, '');

    return `${body.slice(0, last).replace(/[.,]/g, '')}.${body.slice(last + 1)}`;
}

/** Sin el error de coma flotante: `0.1 + 0.2` da `0.3`, y `1.005` a dos decimales, `1.01`. */
export function roundTo(value: number, precision: number): number {
    const text = String(Math.abs(value));
    if (text.includes('e')) return Number(value.toFixed(Math.min(precision, 100)));
    const result = Math.sign(value) * Number(`${Math.round(Number(`${text}e${precision}`))}e-${precision}`);
    // Tan grande que ya no tiene decimales que redondear.
    return Number.isFinite(result) ? result : value;
}

export function decimalsOf(value: number): number {
    const [mantissa = '', exponent = '0'] = String(value).split('e');
    return Math.max(0, (mantissa.split('.')[1]?.length ?? 0) - Number(exponent));
}

/** Los decimales de una moneda: 2 el euro, 0 el yen, 3 el dinar. */
export function currencyDecimals(currency: string): number {
    return new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
}
