/**
 * El estado de los toasts de UNA aplicación. Lo crea `createKoreUi()`: nada vive
 * en el módulo, que con SSR se compartiría entre visitantes.
 *
 * El tiempo de cada toast no lo lleva el almacén sino el toast pintado
 * (components/toast/KoreToast.vue): como en el original, solo corre mientras se
 * ve, así que los que esperan turno detrás de `maxVisible` no caducan.
 */
import { hasInjectionContext, inject, markRaw, shallowReactive, type Component, type InjectionKey } from 'vue';

import type { KoreConfig, KoreIconSource, KoreToastPosition } from '../config';
import { isAbort } from '../utils/error-text';

/** Lo último que tuvo el foco fuera de los avisos. */
export const KORE_TOAST_ORIGIN: InjectionKey<() => HTMLElement | null> = Symbol('kore-toast-origin');

export type KoreToastType = 'default' | 'success' | 'error' | 'warning' | 'info' | 'question' | 'loading';

/** Qué lo ha cerrado. `button`: el aspa. `action`: uno de sus botones. `api`: `dismiss()`. */
export type KoreToastCloseReason = 'timeout' | 'button' | 'swipe' | 'action' | 'api';

export interface KoreToastAction {
    label: string;
    /** Si devuelve una promesa, el botón espera: se cierra al cumplirse y sigue abierto si falla. */
    onClick: () => unknown;
}

export interface KoreToastOptions {
    title: string;
    description?: string;
    type?: KoreToastType;
    icon?: KoreIconSource;
    /** Segundos; 0 lo deja fijo. */
    timeout?: number;
    position?: KoreToastPosition;
    dismissible?: boolean;
    action?: KoreToastAction;
    actions?: KoreToastAction[];
    /** Botón principal de una pregunta. Un toast con él no se agrupa ni se desliza. */
    confirm?: KoreToastAction;
    cancel?: { label: string; onClick?: KoreToastAction['onClick'] };
    /** Un segundo toast con la misma clave sustituye al que ya está, sin duplicarlo. */
    key?: string;
    /** Contenido propio en lugar del icono, el título y la descripción. `title` se sigue anunciando. */
    component?: Component;
    /** Props de `component`, que además puede emitir `dismiss`. */
    props?: Record<string, unknown>;
    /** Se ejecuta al cerrarse, lo cierre quien lo cierre (menos `clear()` y `sole`). */
    onClose?: (reason: KoreToastCloseReason) => void;
    /** `false`: nunca se funde con otro igual. */
    group?: boolean;
    /** Quita los demás antes de mostrarse. */
    sole?: boolean;
    /** `false`: empieza plegado y se despliega al pasar el ratón o recibir el foco. */
    expanded?: boolean;
}

type Extra = Omit<KoreToastOptions, 'title' | 'type'>;

export type KoreToastUndoOptions = Omit<Extra, 'action' | 'actions' | 'confirm' | 'cancel' | 'onClose'> & {
    onUndo: KoreToastAction['onClick'];
    /** Una sola vez, si caduca o se cierra sin deshacer. */
    onCommit?: () => void;
};

type Message = string | Partial<Omit<KoreToastOptions, 'type'>>;

export interface KoreToastPromiseMessages<T> {
    loading: Message;
    success: Message | ((value: T) => Message);
    error: Message | ((reason: unknown) => Message);
}

export interface ToastStore {
    /** Devuelve el id, para actualizarlo o cerrarlo. */
    show(options: KoreToastOptions | string): number;
    success(title: string, options?: Extra): number;
    error(title: string, options?: Extra): number;
    warning(title: string, options?: Extra): number;
    info(title: string, options?: Extra): number;
    question(title: string, options?: Extra): number;
    loading(title: string, options?: Extra): number;
    /** Un toast de carga que se resuelve solo. Devuelve la misma promesa. */
    promise<T>(promise: Promise<T>, messages: KoreToastPromiseMessages<T>): Promise<T>;
    /** Un toast con botón «Deshacer»: hacer ahora en pantalla y confirmar cuando se va. */
    undo(title: string, options: KoreToastUndoOptions): number;
    update(id: number, options: Partial<KoreToastOptions>): void;
    dismiss(id: number): void;
    clear(): void;
}

/** Un toast en pantalla. Interno: lo consume `<KoreToaster>`. */
export interface KoreToastItem {
    readonly id: number;
    type: KoreToastType;
    title: string;
    description?: string;
    icon?: KoreIconSource;
    timeout: number;
    position: KoreToastPosition;
    dismissible: boolean;
    actions: KoreToastAction[];
    confirm?: KoreToastAction;
    cancel?: { label: string; onClick?: KoreToastAction['onClick'] };
    onClose?: (reason: KoreToastCloseReason) => void;
    key?: string;
    component?: Component;
    props?: Record<string, unknown>;
    /** Lo pendiente de `undo()`: corre si el toast se va sin deshacer. */
    commit?: () => void;
    /** Milisegundos que le quedan. Vive aquí para sobrevivir a que el toaster se vuelva a montar. */
    remaining: number;
    /** La acción que se está esperando. */
    busy: ToastButton | null;
    failed: boolean;
    /** Cambia cuando otro toast con la misma clave ocupa su sitio. */
    generation: number;
    group: boolean;
    expanded: boolean;
    count: number;
    /** Sube cuando el tiempo vuelve a empezar. */
    run: number;
    /** Sube cuando hay algo nuevo que anunciar, y `announced` la sigue. */
    version: number;
    announced: number;
    leaving: boolean;
}

/** El índice de una acción, o uno de los botones de una pregunta. */
export type ToastButton = number | 'confirm' | 'cancel';

export interface InternalToastStore extends ToastStore {
    readonly items: KoreToastItem[];
    dismiss(id: number, reason?: KoreToastCloseReason): void;
    runAction(id: number, button: ToastButton): void;
    /** Último valor mostrado de cada clave de flash. */
    readonly lastFlash: Map<string, unknown>;
    /** Flashes del servidor ya mostrados (ver `useKoreFlash`). */
    readonly seenFlash: WeakMap<object, Set<string>>;
    /** El último objeto `flash` recibido por cada clave. */
    readonly previousFlash: Map<string, Record<string, unknown>>;
    /** Inertia está procesando una respuesta: su flash es nuevo aunque repita el texto. */
    flashIsFresh: boolean;
}

export const KORE_TOASTS: InjectionKey<ToastStore> = Symbol('kore-toasts');

/** Lo que dura la salida antes de quitar el toast del DOM. */
const LEAVE_MS = 300;

export function createToastStore(config: KoreConfig): ToastStore {
    const items = shallowReactive<KoreToastItem[]>([]);
    const removals = new Map<number, ReturnType<typeof setTimeout>>();
    let lastId = 0;

    const defaultTimeout = (type: KoreToastType): number => {
        if (type === 'error' || type === 'question' || type === 'loading') return 0;
        return type === 'warning' ? 8 : config.toast.timeout;
    };

    const isStill = (): boolean =>
        !config.motion || Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    const find = (id: number) => items.find((item) => item.id === id);

    const remove = (id: number): void => {
        removals.delete(id);
        const i = items.findIndex((item) => item.id === id);
        if (i !== -1) items.splice(i, 1);
    };

    const commit = (item: KoreToastItem): void => {
        const pending = item.commit;
        item.commit = undefined;
        try {
            pending?.();
        } catch (error) {
            // Uno que falla no puede dejar sin confirmar a los demás.
            console.error(error);
        }
    };

    const clear = (keep?: KoreToastItem): void => {
        const gone = items.filter((item) => item !== keep);
        for (const item of gone) {
            clearTimeout(removals.get(item.id));
            removals.delete(item.id);
        }
        items.splice(0, items.length, ...(keep ? [keep] : []));
        gone.forEach(commit);
    };

    const dismiss = (id: number, reason: KoreToastCloseReason = 'api'): void => {
        const item = find(id);
        if (!item || item.leaving) return;

        item.leaving = true;
        // En el servidor no arranca ningún temporizador.
        if (typeof window === 'undefined') remove(id);
        else removals.set(id, setTimeout(() => remove(id), isStill() ? 0 : LEAVE_MS));

        commit(item);
        item.onClose?.(reason);
    };

    const raw = <T>(icon: T): T => (typeof icon === 'object' || typeof icon === 'function' ? markRaw(icon as object) as T : icon);

    const show = (input: KoreToastOptions | string, pending?: () => void): number => {
        const options = typeof input === 'string' ? { title: input } : input;
        const type = options.type ?? 'default';
        const actions = [...(options.action ? [options.action] : []), ...(options.actions ?? [])];
        const position = options.position ?? config.toast.position;
        const timeout = Math.max(0, options.timeout ?? defaultTimeout(type));
        const group =
            (options.group ?? true) && !options.sole && !options.key && !options.component && type !== 'loading' &&
            actions.length === 0 && !options.confirm && !options.onClose;

        const fields = {
            type,
            title: options.title,
            description: options.description || undefined,
            icon: raw(options.icon),
            timeout,
            position,
            dismissible: options.dismissible ?? (type === 'loading' ? false : config.toast.dismissible),
            actions,
            confirm: options.confirm,
            cancel: options.cancel,
            onClose: options.onClose,
            key: options.key,
            component: raw(options.component),
            props: options.props,
            commit: pending,
            group,
            expanded: options.expanded ?? true,
            count: 1,
            remaining: timeout * 1000,
            busy: null,
            failed: false,
        };

        const keyed = options.key ? items.find((item) => item.key === options.key && !item.leaving) : undefined;
        if (options.sole) clear(keyed);

        if (keyed) {
            const previous = keyed.commit;
            Object.assign(keyed, fields, { run: keyed.run + 1, version: keyed.version + 1, generation: keyed.generation + 1 });
            // Lo que sustituye no se deshizo: se confirma.
            previous?.();
            return keyed.id;
        }

        if (group) {
            // La descripción cuenta: con un título genérico («¡Listo!») el mensaje va
            // en ella. Y uno que ya se está cerrando no agrupa: el nuevo se iría con él.
            const same = items.find(
                (item) =>
                    item.group && !item.leaving && item.type === type && item.position === position &&
                    item.title === options.title && item.description === (options.description || undefined),
            );
            if (same) {
                same.count++;
                same.timeout = timeout;
                same.remaining = timeout * 1000;
                same.run++;
                same.version++;
                return same.id;
            }
        }

        const id = ++lastId;
        items.push(shallowReactive<KoreToastItem>({ ...fields, id, run: 0, version: 1, announced: 0, generation: 0, leaving: false }));
        return id;
    };

    const undo = (title: string, options: KoreToastUndoOptions): number => {
        const { onUndo, onCommit, ...rest } = options;
        let undone = false;

        return show(
            {
                timeout: config.toast.timeout,
                ...rest,
                title,
                action: {
                    label: config.messages.vue.undo,
                    onClick: () => {
                        undone = true;
                        return onUndo();
                    },
                },
            },
            () => {
                if (!undone) onCommit?.();
            },
        );
    };

    const runAction = (id: number, button: ToastButton): void => {
        const item = find(id);
        if (!item || item.leaving || item.busy !== null) return;

        const { generation } = item;
        const fail = (error: unknown) => {
            item.busy = null;
            if (isAbort(error)) return;
            item.failed = true;
            item.version++;
            console.error(error);
        };
        const done = () => {
            if (item.generation === generation) dismiss(id, 'action');
        };

        let result: unknown;
        try {
            result = (typeof button === 'number' ? item.actions[button] : item[button])?.onClick?.();
        } catch (error) {
            fail(error);
            return;
        }
        // La acción ha puesto otro aviso en su lugar (misma `key`): ya no es el suyo.
        if (item.generation !== generation) {
            void Promise.resolve(result).catch(console.error);
            return;
        }

        if (typeof (result as Promise<unknown> | undefined)?.then !== 'function') return done();

        item.busy = button;
        item.failed = false;
        (result as Promise<unknown>).then(done, (error: unknown) => {
            if (item.generation === generation) fail(error);
        });
    };

    const update = (id: number, options: Partial<KoreToastOptions>): void => {
        const item = find(id);
        if (!item || item.leaving) return;

        const { type, action, actions, icon, component, timeout, sole: _sole, key: _key, ...rest } = options;

        // Con otro tipo es otro aviso: recupera los valores de fábrica de ese tipo.
        if (type && type !== item.type) {
            item.type = type;
            item.icon = undefined;
            item.dismissible = type === 'loading' ? false : config.toast.dismissible;
            item.timeout = defaultTimeout(type);
            item.remaining = item.timeout * 1000;
            item.failed = false;
            item.run++;
        }

        for (const [key, value] of Object.entries(rest)) {
            if (value !== undefined) Object.assign(item, { [key]: value });
        }
        if ('description' in options) item.description = options.description || undefined;
        if (icon !== undefined) item.icon = raw(icon);
        if (component !== undefined) item.component = raw(component);
        if (action || actions) {
            item.actions = [...(action ? [action] : []), ...(actions ?? [])];
            item.busy = null;
            item.failed = false;
        }
        if (timeout !== undefined) {
            item.timeout = Math.max(0, timeout);
            item.remaining = item.timeout * 1000;
            item.run++;
        }
        item.version++;
    };

    const typed = (type: KoreToastType) => (title: string, options?: Extra) => show({ ...options, title, type });

    const promise = <T>(pending: Promise<T>, messages: KoreToastPromiseMessages<T>): Promise<T> => {
        const asOptions = (message: Message) => (typeof message === 'string' ? { title: message } : message);
        const first = asOptions(messages.loading);
        const id = show({ ...first, title: first.title ?? '', type: 'loading' });
        const generation = find(id)?.generation;

        const settle = (type: KoreToastType, message: Message) => {
            // Otra llamada con la misma clave ya se quedó con el toast.
            if (find(id)?.generation !== generation) return;
            const next = asOptions(message);
            // La descripción de la carga («Puede tardar») no vale para el resultado.
            update(id, { ...next, type, description: next.description });
        };

        pending.then(
            (value) => settle('success', typeof messages.success === 'function' ? messages.success(value) : messages.success),
            (reason: unknown) => isAbort(reason) ? find(id)?.generation === generation && dismiss(id) : settle('error', typeof messages.error === 'function' ? messages.error(reason) : messages.error),
        );

        // La misma promesa: quien la espera recibe el valor o el fallo, y quien no,
        // no deja un rechazo sin capturar.
        return pending;
    };

    const store: InternalToastStore = {
        items,
        seenFlash: new WeakMap(),
        lastFlash: new Map(),
        previousFlash: new Map(),
        flashIsFresh: false,
        runAction,
        undo,
        show: (input) => show(input),
        success: typed('success'),
        error: typed('error'),
        warning: typed('warning'),
        info: typed('info'),
        question: typed('question'),
        loading: typed('loading'),
        promise,
        update,
        dismiss,
        clear: () => clear(),
    };

    return store;
}

export function useToast(): ToastStore {
    const store = hasInjectionContext() ? inject(KORE_TOASTS, null) : null;
    if (!store) {
        throw new Error(
            '[kore-ui] useToast() necesita app.use(createKoreUi()) y llamarse dentro de setup. ' +
                'Fuera de un componente usa la propiedad `toast` de lo que devuelve createKoreUi().',
        );
    }
    return store;
}
