/**
 * Qué slots hay, para leerlo desde un `computed`. Los de Vue no son reactivos: uno puesto con
 * `v-if` no volvería a calcular lo que depende de él, y el componente se quedaría a medias.
 */
import { onBeforeUpdate, shallowReactive } from 'vue';

export function useLiveSlots<T extends object>(slots: T): Readonly<Record<keyof T, boolean>> {
    const has = shallowReactive<Record<string, boolean>>({});
    const read = (): void => {
        const now = slots as Record<string, unknown>;
        for (const name of new Set([...Object.keys(has), ...Object.keys(now)])) has[name] = Boolean(now[name]);
    };
    read();
    onBeforeUpdate(read);
    return has as Record<keyof T, boolean>;
}
