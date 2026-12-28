/** Sustituye `:clave` en un texto de interfaz: `replaceText(':n de :total', { n: 1, total: 5 })`. */
export function replaceText(text: string, values: Record<string, string | number>): string {
    return text.replace(/:([a-z_]+)/gi, (todo, clave: string) => (clave in values ? String(values[clave]) : todo));
}

/** `es_MX`, como lo escribe Laravel, es `es-MX` para `Intl`, que con el guion bajo falla. */
export const localeTag = (locale: string): string => locale.replaceAll('_', '-');
