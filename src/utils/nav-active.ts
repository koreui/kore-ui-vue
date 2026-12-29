/** Qué entrada de un menú es la de la página actual. Portado de kore-ui/src/Shell/NavigationMatcher.php. */
import { Comment, Fragment, isVNode, Text, type VNode } from 'vue';

/** `/users/*`, una expresión regular, o una función. Se comparan con la ruta sin codificar (`/categorías/5`) y sin la query. */
export type KoreNavMatch = string | RegExp | ((path: string) => boolean);

const BASE = 'http://kore.invalid';
const trimmed = (path: string): string => path.replace(/\/+$/, '') || '/';

function decoded(path: string): string {
    try {
        return decodeURI(path);
    } catch {
        return path;
    }
}

function parse(href: string): URL | null {
    try {
        const url = new URL(href, BASE);
        return /^https?:$/.test(url.protocol) ? url : null;
    } catch {
        return null;
    }
}

/** Lo que lleve en la query tiene que estar en la actual; lo demás de la actual no importa. */
export function isCurrentHref(href: string, current: string, knowsOrigin = true): boolean {
    if (href === '' || href.startsWith('#') || current === '') return false;
    const target = parse(href);
    const now = parse(current);
    if (!target || !now || trimmed(target.pathname) !== trimmed(now.pathname)) return false;
    if (target.origin !== BASE && knowsOrigin && typeof location !== 'undefined' && target.origin !== location.origin) return false;
    return [...target.searchParams].every(([key, value]) => now.searchParams.getAll(key).includes(value));
}

export function matchesPath(match: KoreNavMatch | readonly KoreNavMatch[], current: string): boolean {
    const url = current === '' ? null : parse(current);
    if (!url) return false;
    const path = decoded(trimmed(url.pathname));
    return ([match].flat() as KoreNavMatch[]).some((one) => {
        if (typeof one === 'function') return one(path);
        // Con `g`, una expresión regular recuerda por dónde iba.
        if (one instanceof RegExp) return new RegExp(one.source, one.flags.replace(/[gy]/g, '')).test(path);
        const pattern = decoded(`/${one.replace(/^\/+/, '')}`);
        const source = trimmed(pattern).split('*').map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*');
        return new RegExp(`^${source}$`).test(path);
    });
}

export interface NavTarget {
    active?: boolean | null;
    match?: KoreNavMatch | readonly KoreNavMatch[] | null;
    href?: string | null;
    items?: readonly NavTarget[] | null;
}

/** `active` manda; luego `match`; luego `href`; y si no, que lo sea algo de dentro. */
export function isNavActive(target: NavTarget, current: string, knowsOrigin: boolean, smart: boolean, hasActiveChild = false): boolean {
    // Vue convierte en `false` una booleana ausente si no se declara; aquí llega sin convertir.
    if (target.active !== undefined && target.active !== null) return (target.active as unknown) === '' || Boolean(target.active);
    const inside = hasActiveChild || Boolean(target.items?.some((item) => containsActive(item, current, knowsOrigin, smart)));
    if (inside || !smart) return inside;
    if (target.match) return matchesPath(target.match, current);
    return Boolean(target.href && isCurrentHref(target.href, current, knowsOrigin));
}

/** Una entrada con `active: false` no se marca, pero lo que tiene dentro sí puede ser la página actual. */
export const containsActive = (target: NavTarget, current: string, knowsOrigin: boolean, smart: boolean): boolean =>
    isNavActive(target, current, knowsOrigin, smart) || Boolean(target.items?.some((item) => containsActive(item, current, knowsOrigin, smart)));

const nameOf = (type: unknown): string | undefined => (type as { __name?: string } | null)?.__name;

/**
 * Si entre lo que hay en un slot está la página actual, a cualquier profundidad. El
 * servidor pinta el padre antes que los hijos: preguntarles a ellos llegaría tarde y la
 * rama saldría cerrada.
 */
export function hasActiveNode(nodes: unknown, check: (target: NavTarget, hasActiveChild: boolean) => boolean): boolean {
    if (Array.isArray(nodes)) return nodes.some((node) => hasActiveNode(node, check));
    if (!isVNode(nodes)) return false;
    const { type, children } = nodes;
    if (type === Text || type === Comment) return false;
    if (type === Fragment || typeof type === 'string') return hasActiveNode(children, check);

    const name = nameOf(type);
    if (name !== 'KoreSidebarItem' && name !== 'KoreSidebarGroup') return false;
    const slot = children && typeof children === 'object' && !Array.isArray(children) ? (children as Record<string, unknown>).default : undefined;
    const inside = typeof slot === 'function' && hasActiveNode(slot(), check);
    return inside || check(name === 'KoreSidebarItem' ? ((nodes.props ?? {}) as NavTarget) : { items: nodes.props?.items }, inside);
}

/** Si un slot pinta algo: un `v-if` apagado deja un comentario. */
export const hasContent = (nodes: readonly VNode[] | undefined): boolean =>
    Boolean(nodes?.some((node) => node.type !== Comment && (node.type !== Fragment || !Array.isArray(node.children) || hasContent(node.children as VNode[]))));
