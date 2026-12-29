/** Lo que queda `inert` bajo un velo pierde el foco, y el navegador no lo devuelve. */
import { watch, type Ref } from 'vue';

export function useKeptFocus(root: Readonly<Ref<HTMLElement | null>>, covered: () => boolean): void {
    let previous: HTMLElement | null = null;
    watch(covered, (now) => {
        const active = document.activeElement;
        // Todavía sin pintar: el foco sigue donde estaba.
        if (now) previous = active instanceof HTMLElement && root.value?.contains(active) ? active : null;
    });
    watch(covered, (now) => {
        if (now) return;
        // Quien se haya ido a otro sitio mientras tanto se queda allí.
        if (previous?.isConnected && document.activeElement === document.body) previous.focus({ preventScroll: true });
        previous = null;
    }, { flush: 'post' });
}
