/**
 * Con qué se pinta un enlace: el componente de `createKoreUi({ link })`, normalmente el
 * `Link` de Inertia, salvo que lleve fuera de la aplicación. Un `Link` a otra web, a un
 * ancla o a una descarga no funciona.
 */
import { getCurrentInstance, onMounted, shallowRef, useAttrs, type Component } from 'vue';
import { useKoreConfig } from '../config';

export function useLinkTag() {
    const { link } = useKoreConfig();
    const attrs = useAttrs();
    // El servidor no sabe en qué dominio está: al hidratar se empieza por lo mismo que pintó él.
    const knowsOrigin = shallowRef(typeof window !== 'undefined' && !getCurrentInstance()?.vnode.el);
    onMounted(() => (knowsOrigin.value = true));

    return (href?: string | null, target?: string): Component | string => {
        if (!href || href.startsWith('#') || 'download' in attrs || (target && target !== '_self')) return 'a';
        if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(href) && !(knowsOrigin.value && isOwn(href))) return 'a';
        return link;
    };
}

function isOwn(href: string): boolean {
    try {
        return new URL(href, location.href).origin === location.origin;
    } catch {
        return false;
    }
}
