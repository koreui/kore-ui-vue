/** El primer texto, también dentro de una lista o de una bolsa de errores con nombre. */
export function firstText(value: unknown): string {
    if (typeof value === 'string') return value;
    if (typeof value !== 'object' || value === null) return '';
    for (const inner of Object.values(value)) {
        const text = firstText(inner);
        if (text) return text;
    }
    return '';
}

/** Por qué ha fallado, para enseñarlo. Un `TypeError` («Failed to fetch») es del navegador, en inglés y sin explicar nada. */
export function errorText(error: unknown, fallback: string): string {
    if (error instanceof TypeError) return fallback;
    return (error instanceof Error ? error.message : typeof error === 'string' ? error : '') || fallback;
}

/** Se ha cortado a mitad, por ejemplo al cambiar de página: no se sabe si llegó a hacerse, así que no se dice que falló. */
export const isAbort = (error: unknown): boolean => (error as Error | null)?.name === 'AbortError';
