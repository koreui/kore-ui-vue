/** La dirección de la página, para saber qué enlace del menú es el actual. */
import { getCurrentInstance, onBeforeUnmount, onMounted, shallowRef } from 'vue';
import { useKoreConfig } from '../config';
import { onNavigate } from './navigation';

export interface CurrentUrl {
    /** Vacía si no se sabe: en el servidor, sin `createKoreUi({ currentUrl })`. */
    url: () => string;
    /** El servidor no sabe en qué dominio está, y al hidratar hay que pintar lo mismo que él. */
    knowsOrigin: () => boolean;
}

export function useCurrentUrl(): CurrentUrl {
    const { currentUrl } = useKoreConfig();
    const isClient = typeof window !== 'undefined' && !getCurrentInstance()?.vnode.el;
    const read = (): string => location.pathname + location.search;
    const url = shallowRef(isClient ? read() : '');
    const knowsOrigin = shallowRef(isClient);
    const sync = (): void => void (url.value = read());

    onMounted(() => {
        knowsOrigin.value = true;
        sync();
    });
    if (!currentUrl) {
        onNavigate(sync);
        // Una visita con `replace` no emite `navigate`.
        onMounted(() => document.addEventListener('inertia:success', sync));
        onBeforeUnmount(() => document.removeEventListener('inertia:success', sync));
    }
    return { url: currentUrl ?? (() => url.value), knowsOrigin: () => knowsOrigin.value };
}
