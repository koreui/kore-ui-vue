/** Las entradas de la búsqueda rápida, y abrirla y cerrarla desde cualquier parte. */
import { inject, onActivated, onBeforeUnmount, onDeactivated, onMounted, shallowReactive, shallowRef, toValue, type InjectionKey, type MaybeRefOrGetter } from 'vue';
import type { KoreIconSource } from '../config';

/** Una URL, que recibe `?search=`, o una función. Devuelven la lista, o `{ items }`. */
export type KoreSpotlightSearch = string | ((search: string, signal: AbortSignal) => Promise<readonly KoreSpotlightItem[] | { items: readonly KoreSpotlightItem[] }>);

export type KoreSpotlightStep =
    /** Una lista fija. Como objeto, `{ valor: 'Texto' }`. */
    | { type: 'select'; placeholder: string; options: Record<string, string> | readonly KoreSpotlightItem[] }
    | { type: 'search'; placeholder: string; search: KoreSpotlightSearch }
    /** Texto libre. `validate` devuelve el motivo por el que no vale. */
    | { type: 'input'; placeholder: string; validate?: (text: string) => string | null | undefined | false };

export interface KoreSpotlightItem {
    /** Con lo que se recuerda en «Recientes». Sin él, sale del nombre. Basta con que no se repita dentro de su grupo. */
    id?: string | number;
    name: string;
    description?: string | null;
    icon?: KoreIconSource | null;
    /** La sección en la que sale. */
    group?: string | null;
    /** Otras palabras por las que se encuentra. */
    synonyms?: readonly string[] | null;
    /** Un atajo que se enseña a la derecha. Solo lo enseña. */
    shortcut?: string | null;
    /** Solo sale al buscar. */
    hidden?: boolean | null;
    href?: string | null;
    newTab?: boolean | null;
    /** Lo que hay que elegir o escribir antes de ejecutarla. */
    steps?: readonly KoreSpotlightStep[] | null;
    /** Recibe lo elegido en cada paso. Se llama con la búsqueda ya cerrada. */
    action?: (...values: string[]) => unknown;
}

export interface SpotlightStore {
    readonly isOpen: boolean;
    /** `query`: con qué texto se abre. */
    open(query?: string): void;
    close(): void;
    toggle(): void;
}

export interface InternalSpotlightStore extends SpotlightStore {
    readonly query: string;
    readonly sources: Map<symbol, () => readonly KoreSpotlightItem[]>;
}

export const KORE_SPOTLIGHT: InjectionKey<InternalSpotlightStore> = Symbol('kore-spotlight');

export function createSpotlightStore(): InternalSpotlightStore {
    const isOpen = shallowRef(false);
    let query = '';
    const store: InternalSpotlightStore = {
        sources: shallowReactive(new Map()),
        get isOpen() {
            return isOpen.value;
        },
        get query() {
            return query;
        },
        open(text = '') {
            if (isOpen.value) return;
            query = text;
            isOpen.value = true;
        },
        close: () => void (isOpen.value = false),
        toggle: () => (isOpen.value ? store.close() : store.open()),
    };
    return store;
}

function useStore(who: string): InternalSpotlightStore {
    const store = inject(KORE_SPOTLIGHT, null);
    if (!store) throw new Error(`[kore-ui] ${who} necesita app.use(createKoreUi()).`);
    return store;
}

export const useSpotlight = (): SpotlightStore => useStore('useSpotlight()');

/** Añade entradas mientras el componente esté en pantalla: las acciones de cada página. */
export function useSpotlightItems(items: MaybeRefOrGetter<readonly KoreSpotlightItem[]>): void {
    const { sources } = useStore('useSpotlightItems()');
    const key = Symbol('kore-spotlight-items');
    const add = (): void => void sources.set(key, () => toValue(items));
    const drop = (): void => void sources.delete(key);
    onMounted(add);
    onActivated(add);
    onDeactivated(drop);
    onBeforeUnmount(drop);
}
