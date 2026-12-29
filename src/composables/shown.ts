/**
 * `v-show` para lo que se anima al cerrarse. El tema lo hace con `allow-discrete`: el navegador sigue
 * pintando lo que ya tiene `display: none` hasta que acaba la transición. Firefox dice que lo admite y no lo
 * hace con `display`. Ahí el `display: none` se escribe primero en una propiedad que no pinta nada, que es lo
 * que busca el selector del tema, y el de verdad cuando acaba.
 */
import { vShow, type ObjectDirective } from 'vue';

const LEAVING = '--kore-leaving';
const turns = new WeakMap<Element, number>();
let isNative: boolean | undefined;

/** `CSS.supports` contesta que sí en los tres. */
function animatesDisplay(): boolean {
    if (isNative === undefined) {
        const probe = document.createElement('div');
        probe.style.cssText = 'position: absolute; transition: display 1s allow-discrete !important';
        document.documentElement.append(probe);
        getComputedStyle(probe).display;
        probe.style.display = 'none';
        isNative = getComputedStyle(probe).display !== 'none';
        probe.remove();
    }
    return isNative;
}

export const vShown: ObjectDirective<HTMLElement, unknown> & { name: 'show' } = {
    // Con este nombre, Vue no da por distinto el `display` que llega del servidor.
    name: 'show',
    beforeMount: (el, binding, vnode, previous) => vShow.beforeMount?.(el as never, binding as never, vnode as never, previous as never),
    updated(el, binding, vnode, previous) {
        if (!binding.value === !binding.oldValue) return;
        const apply = (): void => {
            el.style.removeProperty(LEAVING);
            vShow.updated?.(el as never, binding as never, vnode as never, previous as never);
        };
        const turn = (turns.get(el) ?? 0) + 1;
        turns.set(el, turn);
        if (binding.value || !el.getAnimations || !el.isConnected || !getComputedStyle(el).transitionProperty.includes('display') || animatesDisplay()) return apply();
        el.style.setProperty(LEAVING, 'display: none');
        void Promise.allSettled(el.getAnimations().map((animation) => animation.finished)).then(() => {
            if (turns.get(el) === turn) apply();
        });
    },
    getSSRProps: ({ value }) => (value ? undefined : { style: { display: 'none' } }),
};
