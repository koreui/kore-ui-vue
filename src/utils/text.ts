/** Sustituye `:clave` en un texto de interfaz: `replaceText(':n de :total', { n: 1, total: 5 })`. */
export function replaceText(text: string, values: Record<string, string | number>): string {
    return text.replace(/:([a-z_]+)/gi, (todo, clave: string) => (clave in values ? String(values[clave]) : todo));
}
