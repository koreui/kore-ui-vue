/** Cuándo se pinta el contenido de un panel que puede estar cerrado. */
import { computed, ref, watch, type ComputedRef } from 'vue';

/** `true`, al abrirlo por primera vez, y ya se queda; `unmount`, solo mientras está abierto. */
export type KoreLazy = boolean | 'unmount';

export function useLazyPanel(lazy: () => KoreLazy | undefined, active: () => boolean): ComputedRef<boolean> {
    const seen = ref(active());
    watch(active, (now) => now && (seen.value = true), { flush: 'sync' });
    return computed(() => active() || !lazy() || (lazy() !== 'unmount' && seen.value));
}

/** Un `id` de usuario dentro de uno del documento: con espacios, `aria-controls` lo partiría. */
export const domId = (base: string, part: string, key: string): string => `${base}-${part}-${encodeURIComponent(key)}`;
