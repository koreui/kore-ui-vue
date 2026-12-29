/**
 * El estado de las barras laterales, compartido por la barra, el contenido que le deja
 * sitio y los botones que la abren. Portado de kore-ui/resources/js/sidebar.js.
 */
import { computed, inject, shallowReactive, type InjectionKey } from 'vue';
import { readCookie, writeCookie } from '../utils/cookie';

export type KoreBreakpoint = 'sm' | 'md' | 'lg' | 'xl';

/** Los de `kore-theme.css`: por debajo, la barra es un cajón. */
export const BREAKPOINT_PX: Record<KoreBreakpoint, number> = { sm: 640, md: 768, lg: 1024, xl: 1280 };

export const SIDEBAR_COOKIE = 'kore_sidebar';
const MAX_ENTRIES = 10;
const ID = /^[\w-]{1,32}$/;

export interface SidebarOptions {
    placement: 'left' | 'right';
    width: string;
    collapsedWidth: string;
    breakpoint: KoreBreakpoint;
    collapsible: boolean;
    persist: boolean;
    rail: boolean;
    overlay: boolean;
}

export interface SidebarEntry {
    options: () => SidebarOptions;
    /** Reducida a iconos, en pantallas anchas. */
    collapsed: boolean;
    /** El cajón, en pantallas estrechas. */
    open: boolean;
    isMobile: boolean;
}

export interface ShellStore {
    readonly entries: Record<string, SidebarEntry>;
    /** Lo que eligió el usuario; `undefined` si nunca eligió. */
    saved(id: string): boolean | undefined;
    /** Vuelve a leer la cookie: el HTML puede venir de una visita anterior. */
    refresh(): void;
    register(id: string, entry: SidebarEntry): SidebarEntry;
    /** La misma que devolvió `register`, tras haberla quitado. */
    restore(id: string, entry: SidebarEntry): void;
    unregister(id: string, entry: SidebarEntry): void;
    setCollapsed(id: string, collapsed: boolean): void;
    setOpen(id: string, open: boolean): void;
}

export const KORE_SHELL: InjectionKey<ShellStore> = Symbol('kore-shell');

/** La cookie la puede escribir cualquiera: solo se aceptan ids normales y sí o no. */
export function parseSidebars(raw: string | null | undefined): Map<string, boolean> {
    const state = new Map<string, boolean>();
    try {
        // PHP entrega la cookie descodificada; otros servidores, tal como viaja.
        const decoded: unknown = JSON.parse(raw?.startsWith('%') ? decodeURIComponent(raw) : raw || '{}');
        if (typeof decoded !== 'object' || decoded === null || Array.isArray(decoded)) return state;
        for (const [id, collapsed] of Object.entries(decoded)) {
            if (state.size < MAX_ENTRIES && ID.test(id)) state.set(id, collapsed === 1 || collapsed === true || collapsed === '1');
        }
    } catch {
        // Ilegible: como si no hubiera.
    }
    return state;
}

export function createShellStore(cookie?: string | null): ShellStore {
    const entries = shallowReactive<Record<string, SidebarEntry>>({});
    let state = parseSidebars(cookie);

    return {
        entries,
        saved: (id) => state.get(id),
        refresh() {
            const raw = readCookie(SIDEBAR_COOKIE);
            if (raw !== null) state = parseSidebars(raw);
        },
        register(id, entry) {
            return (entries[id] = shallowReactive(entry));
        },
        restore: (id, entry) => void (entries[id] = entry),
        unregister(id, entry) {
            // Otra página puede haber montado ya la suya con el mismo `id`.
            if (entries[id] === entry) delete entries[id];
        },
        setCollapsed(id, collapsed) {
            const entry = entries[id];
            if (!entry?.options().collapsible || entry.options().rail) return;
            entry.collapsed = collapsed;
            if (!entry.options().persist || !ID.test(id)) return;
            state.set(id, collapsed);
            // Sobre lo guardado: esta página puede no tener todas las barras de la aplicación.
            const merged = parseSidebars(readCookie(SIDEBAR_COOKIE));
            merged.delete(id);
            const all = [[id, collapsed] as const, ...merged].slice(0, MAX_ENTRIES);
            writeCookie(SIDEBAR_COOKIE, JSON.stringify(Object.fromEntries(all.map(([key, value]) => [key, value ? 1 : 0]))));
        },
        setOpen(id, open) {
            const entry = entries[id];
            // En ancho no hay cajón: quedaría pendiente y saldría solo al estrechar la ventana.
            if (entry && (!open || entry.isMobile)) entry.open = open;
        },
    };
}

export function useShellStore(who: string): ShellStore {
    const store = inject(KORE_SHELL, null);
    if (!store) throw new Error(`[kore-ui] ${who} necesita app.use(createKoreUi()).`);
    return store;
}

export interface KoreSidebarControls {
    /** Reducida a iconos. */
    readonly isCollapsed: boolean;
    /** El cajón de pantallas estrechas está abierto. */
    readonly isOpen: boolean;
    /** La pantalla es estrecha: la barra es un cajón. */
    readonly isMobile: boolean;
    /** Se puede reducir a iconos. No, con `rail` o `collapsible: false`. */
    readonly canCollapse: boolean;
    /** Lo que hace el botón del menú: abre el cajón en el móvil, y reduce la barra en lo demás. */
    toggle(): void;
    collapse(): void;
    expand(): void;
    open(): void;
    close(): void;
}

/** Maneja una barra lateral desde cualquier parte de la aplicación. */
export function useSidebar(id: string | (() => string) = 'main'): KoreSidebarControls {
    const store = useShellStore('useSidebar()');
    const key = (): string => (typeof id === 'function' ? id() : id);
    const entry = computed(() => store.entries[key()]);
    const isCollapsed = computed(() => Boolean(entry.value && (entry.value.collapsed || entry.value.options().rail)));

    return {
        get isCollapsed() {
            return isCollapsed.value;
        },
        get isOpen() {
            return entry.value?.open ?? false;
        },
        get isMobile() {
            return entry.value?.isMobile ?? false;
        },
        get canCollapse() {
            const options = entry.value?.options();
            return options ? options.collapsible && !options.rail : true;
        },
        toggle() {
            if (entry.value?.isMobile) store.setOpen(key(), !entry.value.open);
            else store.setCollapsed(key(), !entry.value?.collapsed);
        },
        collapse: () => store.setCollapsed(key(), true),
        expand: () => store.setCollapsed(key(), false),
        open: () => store.setOpen(key(), true),
        close: () => store.setOpen(key(), false),
    };
}
