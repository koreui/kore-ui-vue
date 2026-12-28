/** Copiar y comparar datos de formulario. Un `File` o una fecha se tratan como un solo valor. */
import { toRaw } from 'vue';

function isPlain(value: unknown): value is Record<string, unknown> {
    if (typeof value !== 'object' || value === null) return false;
    const proto: unknown = Object.getPrototypeOf(value);
    return proto === Object.prototype || proto === null;
}

export function clonePlain<T>(value: T): T {
    // Se recorre el proxy y no el original: así quien llama desde un `watch` se entera de los cambios de dentro.
    if (Array.isArray(value)) return value.map((v) => clonePlain<unknown>(v)) as T;
    if (isPlain(value)) return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, clonePlain(v)])) as T;
    return toRaw(value);
}

export function equalPlain(a: unknown, b: unknown): boolean {
    // Un proxy y su original son el mismo valor: una instancia de clase no se puede comparar por dentro.
    if (Object.is(toRaw(a), toRaw(b))) return true;
    if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => equalPlain(v, b[i]));
    if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
    if (!isPlain(a) || !isPlain(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((k) => k in b && equalPlain(a[k], b[k]));
}
