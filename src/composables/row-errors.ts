/**
 * Los errores de las filas de una lista, `lineas.1.producto`, pegados a su fila.
 * El servidor los manda por posición; si después se mueve o se quita una fila, el
 * error tiene que irse con la suya y no quedarse en el sitio.
 */
import { computed, watch, type ComputedRef } from 'vue';
import { useKoreErrorBag, type KoreErrorBag } from './errors';

export function useRowErrors(name: () => string | undefined, ids: () => number[]): ComputedRef<KoreErrorBag> {
    const bag = useKoreErrorBag();

    /** Los de las filas, sin el nombre de la lista: `1.producto`. */
    const own = computed(() => {
        const prefix = `${name()}.`;
        return Object.fromEntries(
            Object.entries(name() ? bag() : {})
                .filter(([key]) => key.startsWith(prefix) && /^\d+(\.|$)/.test(key.slice(prefix.length)))
                .map(([key, value]) => [key.slice(prefix.length), value]),
        );
    });
    const rowOf = new Map<string, number | undefined>();

    // `useForm` vacía los errores y pone los nuevos en el mismo instante: sin `sync`
    // no se distinguiría de borrar o añadir uno, que deja los demás donde estaban.
    watch(own, (now, before = {}) => {
        const stays = (key: string): boolean => key in before && String(before[key]) === String(now[key]);
        const keys = Object.keys(now);
        const related = keys.every(stays) || Object.keys(before).every((key) => key in now && stays(key));
        const current = ids();
        for (const key of [...rowOf.keys()]) if (!(key in now)) rowOf.delete(key);
        for (const key of keys) if (!related || !stays(key)) rowOf.set(key, current[parseInt(key)]);
    }, { immediate: true, flush: 'sync' });

    return computed(() => {
        const prefix = `${name()}.`;
        const current = ids();
        const mine = own.value;
        const result: KoreErrorBag = {};
        for (const [key, value] of Object.entries(bag())) {
            if (!key.startsWith(prefix) || !(key.slice(prefix.length) in mine)) result[key] = value;
        }
        for (const [key, value] of Object.entries(mine)) {
            const at = current.indexOf(rowOf.get(key) ?? -1);
            if (at >= 0) result[prefix + key.replace(/^\d+/, String(at))] = value;
        }
        return result;
    });
}
