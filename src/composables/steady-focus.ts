/** Al reordenar, Vue mueve las filas, y el navegador le quita el foco a lo que se mueve. */
import { onBeforeUpdate, onUpdated, type Ref } from 'vue';

export function useSteadyFocus(root: Readonly<Ref<HTMLElement | null>>, patch: { isOn: boolean }): void {
    let active: HTMLElement | null = null;
    onBeforeUpdate(() => {
        const now = document.activeElement;
        active = now instanceof HTMLElement && root.value?.contains(now) ? now : null;
        patch.isOn = true;
        // Todo el repintado va en una sola tarea.
        queueMicrotask(() => (patch.isOn = false));
    });
    onUpdated(() => {
        if (active?.isConnected && document.activeElement === document.body) active.focus({ preventScroll: true });
        active = null;
    });
}
