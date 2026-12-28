/** Pares clave-valor: los formatos en que llegan y lo que se pega. Sin DOM ni Vue. */

export interface KorePair {
    key: string;
    value: string;
}

const text = (value: unknown): string =>
    value === null || value === undefined ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value);

/** `{ clave: valor }`, `[{ key, value }]` o `[[clave, valor]]`. De una lista de objetos se conserva lo demás que lleven: un `id`. */
export function toPairs(value: unknown): KorePair[] {
    if (Array.isArray(value)) {
        return value.map((v: unknown) => {
            if (Array.isArray(v)) return { key: text(v[0]), value: text(v[1]) };
            const pair = (v ?? {}) as Partial<KorePair>;
            return { ...pair, key: text(pair.key), value: text(pair.value) };
        });
    }
    if (value && typeof value === 'object') return Object.entries(value).map(([key, v]) => ({ key, value: text(v) }));
    return [];
}

/** Sin las filas que no tienen clave, que no significan nada en el servidor. */
export const withKey = (pairs: readonly KorePair[]): KorePair[] =>
    pairs.map((p) => ({ ...p, key: p.key.trim() })).filter((p) => p.key !== '');

/** Con `fromEntries`, una clave `__proto__` es una clave más. */
export const toObject = (pairs: readonly KorePair[]): Record<string, string> =>
    Object.fromEntries(withKey(pairs).map((p) => [p.key, p.value]));

/**
 * Un `.env`, unas cabeceras HTTP o un objeto JSON. `null` si no lo parece: se pega como texto.
 * Una sola línea solo cuenta como par con `=`: `https://…` o una hora llevan dos puntos.
 */
export function parsePairs(source: string): KorePair[] | null {
    const clean = source.trim();
    if (clean.startsWith('{')) {
        try {
            const pairs = toPairs(JSON.parse(clean));
            return pairs.length ? pairs : null;
        } catch {
            return null;
        }
    }

    const lines = clean.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
    const pairs = lines.map((line) => {
        const [, key, value] = (lines.length === 1 ? /^(?:export\s+)?([\w.-]+)=(.*)$/ : /^(?:export\s+)?([\w.-]+)\s*[=:]\s*(.*)$/).exec(line) ?? [];
        return key === undefined ? null : { key, value: value!.replace(/^(["'])(.*)\1$/, '$2') };
    });
    return pairs.length && pairs.every((p) => p !== null) ? pairs : null;
}
