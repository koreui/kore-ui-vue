/**
 * Con qué se pinta un enlace: el componente de `createKoreUi({ link })`, normalmente el
 * `Link` de Inertia, salvo que lleve fuera de la aplicación. Un `Link` a otra web, a un
 * ancla o a una descarga no funciona.
 */
import { useAttrs, type Component } from 'vue';
import { useKoreConfig } from '../config';

export function useLinkTag() {
    const { link } = useKoreConfig();
    const attrs = useAttrs();

    /** `own`: se sabe que es de la aplicación aunque la dirección sea absoluta, como las de un paginador. */
    return (href?: string | null, target?: string, own = false): Component | string => {
        if (!href || href.startsWith('#') || 'download' in attrs || (target && target !== '_self')) return 'a';
        if (!own && /^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(href)) {
            if (typeof window === 'undefined' || !URL.canParse(href, location.href) || new URL(href, location.href).origin !== location.origin) return 'a';
        }
        return link;
    };
}
