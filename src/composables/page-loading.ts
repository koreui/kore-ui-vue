/** El velo de página completa. Lo pinta `<KorePageLoading />`, que va una vez en el layout. */
import { inject, reactive, type InjectionKey } from 'vue';

export interface PageLoadingStore {
    open(text?: string): void;
    close(): void;
    /** Lo enseña mientras dure la promesa, y devuelve lo que ella devuelva. */
    during<T>(work: Promise<T> | (() => Promise<T>), text?: string): Promise<T>;
}

export interface InternalPageLoadingStore extends PageLoadingStore {
    /** Quién lo tiene abierto, con su texto. Manda el último. */
    readonly requests: { id: number; text?: string }[];
}

export const KORE_PAGE_LOADING: InjectionKey<InternalPageLoadingStore> = Symbol('kore-page-loading');

const MANUAL = 0;

export function createPageLoadingStore(): InternalPageLoadingStore {
    const requests = reactive<{ id: number; text?: string }[]>([]);
    let next = MANUAL;

    const drop = (id: number): void => {
        const at = requests.findIndex((r) => r.id === id);
        if (at !== -1) requests.splice(at, 1);
    };

    return {
        requests,
        open(text) {
            drop(MANUAL);
            requests.push({ id: MANUAL, text });
        },
        close: () => drop(MANUAL),
        async during(work, text) {
            const id = ++next;
            requests.push({ id, text });
            try {
                return await (typeof work === 'function' ? work() : work);
            } finally {
                drop(id);
            }
        },
    };
}

export function usePageLoading(): PageLoadingStore {
    const store = inject(KORE_PAGE_LOADING, null);
    if (!store) throw new Error('[kore-ui] usePageLoading() necesita app.use(createKoreUi()).');
    return store;
}
