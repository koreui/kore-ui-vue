/** Lo que la barra lateral comparte con sus entradas y sus grupos. */
import { inject, onBeforeUnmount, provide, shallowReactive, useId, watch, type InjectionKey } from 'vue';
import type { KoreIconSource } from '../config';
import { containsActive, hasActiveNode, isNavActive, type KoreNavMatch, type NavTarget } from '../utils/nav-active';

export interface KoreSidebarLink {
    label: string;
    icon?: KoreIconSource;
    href?: string;
    target?: string;
    /** Marca la entrada en más páginas que la de `href`: `/users/*`. */
    match?: KoreNavMatch | readonly KoreNavMatch[];
    /** Manda sobre todo lo demás. */
    active?: boolean;
    opened?: boolean;
    badge?: string | number | null;
    badgeVariant?: 'soft' | 'solid' | 'dot';
    badgeColor?: 'primary' | 'success' | 'warning' | 'destructive' | 'info';
    badgeMax?: number;
    disabled?: boolean;
    items?: readonly KoreSidebarLink[];
    onClick?: (event: MouseEvent) => unknown;
}

export interface KoreSidebarSection {
    /** El título de la sección. */
    group: string;
    icon?: KoreIconSource;
    collapsible?: boolean;
    collapsed?: boolean;
    separator?: 'line' | 'space' | 'none';
    items: readonly KoreSidebarLink[];
}

export type KoreSidebarEntry = KoreSidebarLink | KoreSidebarSection;

export interface Flyout {
    root: HTMLElement;
    close(): void;
}

export interface SidebarContext {
    url: () => string;
    knowsOrigin: () => boolean;
    smart: () => boolean;
    placement: () => 'left' | 'right';
    /** Reducida a iconos y sin ensancharse al pasar el ratón: los submenús salen flotando. */
    isIconOnly: () => boolean;
    /** Los submenús flotantes abiertos. Los anidados se abren uno al lado de otro. */
    flyouts: Set<Flyout>;
    showTip(anchor: HTMLElement, text: string): void;
    hideTip(): void;
}

export const KORE_SIDEBAR: InjectionKey<SidebarContext> = Symbol('kore-sidebar');

/** Quien contiene a una entrada: otra entrada, o un grupo. */
interface Branch {
    report(id: string, active: boolean): void;
    /** Está dentro del submenú de otra entrada, y no suelta en la barra. */
    isNested: boolean;
}
const KORE_BRANCH: InjectionKey<Branch> = Symbol('kore-sidebar-branch');

export function useSidebarContext(who: string): SidebarContext {
    const context = inject(KORE_SIDEBAR, null);
    if (!context) throw new Error(`[kore-ui] ${who} tiene que ir dentro de un KoreSidebar.`);
    return context;
}

/**
 * Si algo de dentro es la página actual. Se mira en el slot, que es lo único que sirve en
 * el servidor, y además cada hijo avisa: los que van dentro de otro componente no se ven.
 */
export function useBranch(context: SidebarContext, isItem: boolean) {
    const id = useId();
    const parent = inject(KORE_BRANCH, null);
    const reported = shallowReactive(new Set<string>());

    provide(KORE_BRANCH, {
        report: (child, active) => void (active ? reported.add(child) : reported.delete(child)),
        isNested: isItem || (parent?.isNested ?? false),
    });

    const isActive = (target: NavTarget, inside = false): boolean => isNavActive(target, context.url(), context.knowsOrigin(), context.smart(), inside);

    return {
        isNested: parent?.isNested ?? false,
        isActive,
        hasActiveChild: (nodes: unknown, items?: readonly NavTarget[]): boolean =>
            reported.size > 0 || Boolean(items?.some((item) => containsActive(item, context.url(), context.knowsOrigin(), context.smart()))) || hasActiveNode(nodes, isActive),
        /** Avisa hacia arriba. */
        follow(active: () => boolean): void {
            watch(active, (now) => parent?.report(id, now), { immediate: true, flush: 'post' });
            onBeforeUnmount(() => parent?.report(id, false));
        },
    };
}
