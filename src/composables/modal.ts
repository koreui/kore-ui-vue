import { inject, markRaw, nextTick, ref, shallowRef, type Component, type InjectionKey, type Ref, type ShallowRef } from 'vue';
import type { KoreModalGuard, KoreModalProps } from './modal-layout';
import { currentPath } from './navigation';

/** Las props de un componente, venga de un SFC, de `defineComponent` o sea una función. */
type PropsOf<C> = C extends abstract new (...args: never[]) => { $props: infer P } ? P : C extends (props: infer P, ...args: never[]) => unknown ? P : object;
/** Lo que emite con `close`. Sin ese evento declarado no se sabe: `unknown`. */
type ResultOf<C> = PropsOf<C> extends { onClose?: infer F } ? (NonNullable<F> extends (...args: infer A) => unknown ? A[0] : unknown) : unknown;

/** Todo lo de `<KoreModal>`, y `class`. */
/** `aria-label`: el nombre de una ventana sin `title`. */
export type KoreModalOptions = KoreModalProps & { class?: unknown; 'aria-label'?: string };

type OpenArgs<P> = object extends P ? [props?: P | null, options?: KoreModalOptions] : [props: P, options?: KoreModalOptions];

export interface ModalStore {
    /**
     * Abre un componente como modal y resuelve con lo que devuelva al cerrarse, o
     * `undefined` si se descarta. El tipo sale de su evento `close`; si cierra con
     * `useModalInstance()`, indícalo: `open<Usuario>(…)`.
     */
    // Solo se elige indicando `R`. Va primero para que los errores de props se
    // expliquen con la otra.
    open<R = never>(component: [R] extends [never] ? never : Component, props?: Record<string, unknown> | null, options?: KoreModalOptions): Promise<R | undefined>;
    open<C extends Component>(component: C, ...args: OpenArgs<PropsOf<C>>): Promise<ResultOf<C> | undefined>;
    /** Cierra todos sin consultar `beforeClose`. */
    closeAll(): void;
}

export interface KoreModalInstance<R = unknown> {
    /** Cierra devolviendo un valor. Resuelve `false` si `beforeClose` lo ha impedido. */
    close(value?: R): Promise<boolean>;
    /** Lo que sabe el propio componente: si hay cambios sin guardar. Manda sobre la opción del mismo nombre. */
    beforeClose(guard: KoreModalGuard): void;
}

/** Uno de los abiertos. No es API pública. */
export interface ModalEntry {
    id: number;
    component: Component;
    props: Record<string, unknown>;
    options: KoreModalOptions;
    open: Ref<boolean>;
    /** La página desde la que se abrió. */
    path: string;
    resolve(value: unknown): void;
}

/** Lo que usa `<KoreModals>` para pintarlos. No es API pública. */
export interface ModalHost extends ModalStore {
    entries: Readonly<ShallowRef<ModalEntry[]>>;
    isActive(host: symbol): boolean;
    attach(host: symbol): void;
    detach(host: symbol): void;
    /** Empieza a cerrarse: ya hay respuesta. */
    settle(entry: ModalEntry, value: unknown): void;
    /** Cierra los que se abrieron en otra página. */
    closeStale(): void;
    /** Ha terminado de cerrarse. */
    remove(entry: ModalEntry): void;
}

export const KORE_MODALS: InjectionKey<ModalHost> = Symbol('kore-modals');
export const KORE_MODAL_INSTANCE: InjectionKey<KoreModalInstance> = Symbol('kore-modal-instance');

export function createModalStore(): ModalHost {
    const entries = shallowRef<ModalEntry[]>([]);
    const hosts = shallowRef<symbol[]>([]);
    let lastId = 0;

    function settle(entry: ModalEntry, value: unknown): void {
        if (!entry.open.value) return;
        // Antes de resolver: quien esperaba puede abrir otro modal, y el foco ya
        // tiene que haber vuelto.
        entry.open.value = false;
        entry.resolve(value);
    }

    const closeAll = (): void => entries.value.forEach((entry) => settle(entry, undefined));

    function dropAll(): void {
        closeAll();
        entries.value = [];
    }

    function open(component: Component, props?: Record<string, unknown> | null, options: KoreModalOptions = {}): Promise<never> {
        return new Promise((resolve) => {
            const entry: ModalEntry = {
                id: ++lastId,
                component: markRaw(component),
                props: props ?? {},
                options,
                open: ref(true),
                path: currentPath(),
                resolve: resolve as ModalEntry['resolve'],
            };
            entries.value = [...entries.value, entry];
            if (hosts.value.length > 0) return;

            // Un tick de margen, por si el layout aún no se ha montado.
            void nextTick(() => {
                if (hosts.value.length > 0 || entries.value.length === 0) return;
                console.error('[kore-ui] Se ha abierto un modal y no hay ningún <KoreModals /> montado: se descarta. Pon uno en el layout.');
                dropAll();
            });
        });
    }

    return {
        entries,
        open,
        closeAll,
        settle,
        closeStale: () => entries.value.filter((e) => e.path !== currentPath()).forEach((e) => settle(e, undefined)),
        remove: (entry) => (entries.value = entries.value.filter((e) => e !== entry)),
        isActive: (host) => hosts.value[0] === host,
        attach: (host) => (hosts.value = [...hosts.value, host]),
        detach(host) {
            hosts.value = hosts.value.filter((h) => h !== host);
            if (hosts.value.length === 0) dropAll();
        },
    };
}

export function useModalHost(): ModalHost {
    const store = inject(KORE_MODALS, null);
    if (!store) throw new Error('[kore-ui] useModal() necesita la librería instalada: app.use(createKoreUi()).');
    return store;
}

/**
 *     const modal = useModal();
 *     const usuario = await modal.open(EditarUsuario, { id: 7 }, { size: 'lg', title: 'Editar' });
 */
export function useModal(): ModalStore {
    return useModalHost();
}

/** Dentro de un componente abierto con `useModal()`. */
export function useModalInstance<R = unknown>(): KoreModalInstance<R> {
    const instance = inject(KORE_MODAL_INSTANCE, null);
    if (!instance) throw new Error('[kore-ui] useModalInstance() solo funciona dentro de un componente abierto con useModal().');
    return instance as KoreModalInstance<R>;
}
