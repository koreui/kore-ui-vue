/** Cuándo se pinta el contenido de un panel que puede estar cerrado. */
import { computed, nextTick, ref, watch, type ComputedRef } from 'vue';

/** `true`, al abrirlo por primera vez, y ya se queda; `unmount`, solo mientras está abierto. */
export type KoreLazy = boolean | 'unmount';

export function useLazyPanel(lazy: () => KoreLazy | undefined, active: () => boolean): ComputedRef<boolean> {
    const seen = ref(active());
    watch(active, (now) => now && (seen.value = true), { flush: 'sync' });
    return computed(() => active() || !lazy() || (lazy() !== 'unmount' && seen.value));
}

/**
 * El navegador no envía un formulario con un campo sin rellenar, pero si está en un panel
 * cerrado no puede enfocarlo y no dice nada. Se abre el panel del primero que falle.
 */
export function useInvalidReveal(active: () => boolean, reveal: () => void): (event: Event) => void {
    return (event) => {
        if (active()) return;
        const control = event.target as HTMLInputElement;
        const first = control.form && ([...control.form.elements] as HTMLInputElement[]).find((el) => el.willValidate && !el.validity.valid);
        if (first && first !== control) return;
        reveal();
        void nextTick(() =>
            requestAnimationFrame(() => {
                if (!event.defaultPrevented && document.activeElement !== control) control.focus();
            }),
        );
    };
}

/** Un `id` de usuario dentro de uno del documento: con espacios, `aria-controls` lo partiría. */
export const domId = (base: string, part: string, key: string): string => `${base}-${part}-${encodeURIComponent(key)}`;
