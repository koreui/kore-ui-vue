/** Si el ratón está encima de un elemento. */
import { onScopeDispose, ref, watch, type Ref } from 'vue';

/**
 * Chrome no manda `mouseleave` si se quita el elemento que estaba bajo el ratón (un botón
 * que desaparece al pulsarlo): además de escuchar la salida, se mira dónde entra después.
 */
export function useHover(root: Readonly<Ref<HTMLElement | null>>): Ref<boolean> {
    const isHovered = ref(false);
    const onMouseover = (event: Event): void => {
        if (!root.value?.contains(event.target as Node)) isHovered.value = false;
    };
    const stop = (): void => document.removeEventListener('mouseover', onMouseover);
    watch(isHovered, (now) => (now ? document.addEventListener('mouseover', onMouseover) : stop()), { flush: 'sync' });
    onScopeDispose(() => typeof document !== 'undefined' && stop());
    return isHovered;
}
