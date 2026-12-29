import { inject, nextTick, ref, shallowRef, type InjectionKey, type Ref, type ShallowRef } from 'vue';
import type { KoreConfig, KoreIconSource } from '../config';
import { errorText, isAbort } from '../utils/error-text';
import { currentPath } from './navigation';

export interface KoreConfirmOptions {
    title: string;
    description?: string;
    /** Icono y color. `warning` y `destructive` pintan de rojo el botón de confirmar. */
    type?: 'question' | 'info' | 'success' | 'warning' | 'destructive';
    icon?: KoreIconSource;
    confirmText?: string;
    cancelText?: string;
    size?: 'sm' | 'md' | 'lg';
    /** Ni Escape ni el clic fuera: hay que pulsar un botón. */
    persistent?: boolean;
    /**
     * Se ejecuta al confirmar, con el botón cargando y el diálogo abierto. Si falla,
     * sigue abierto con el error; si termina, se cierra y la promesa resuelve `true`.
     */
    onConfirm?: () => unknown;
    /** Hay que escribir este texto para poder confirmar. */
    requireText?: string;
    /** Lo que necesite el slot de `<KoreConfirm>`. */
    data?: unknown;
}

export interface ConfirmStore {
    /** Abre el diálogo y resuelve `true` si se confirma, `false` si se cierra de cualquier otra forma. */
    ask(options: KoreConfirmOptions | string): Promise<boolean>;
}

interface ConfirmRequest {
    options: KoreConfirmOptions;
    /** La página desde la que se preguntó. */
    path: string;
    resolve(value: boolean): void;
}

/** Lo que usa `<KoreConfirm>` para pintar las preguntas. No es API pública. */
export interface ConfirmHost extends ConfirmStore {
    /** La que está en pantalla, también mientras se cierra. */
    current: Readonly<ShallowRef<ConfirmRequest | null>>;
    open: Readonly<Ref<boolean>>;
    /** `onConfirm` está en marcha: no se puede cerrar. */
    busy: Readonly<Ref<boolean>>;
    error: Readonly<Ref<string | null>>;
    /** Las que se piden mientras `onConfirm` está en marcha: salen encima. */
    nested: Readonly<ShallowRef<ConfirmHost | null>>;
    /** Con dos anfitriones montados por error solo pinta el primero. */
    isActive(host: symbol): boolean;
    attach(host: symbol): void;
    detach(host: symbol): void;
    accept(): Promise<void>;
    cancel(): void;
    /** Responde `false` a las que se hicieron en otra página, salvo si `onConfirm` está en marcha. */
    cancelStale(): void;
    /** El diálogo ha terminado de cerrarse: pasa a la siguiente. */
    next(): void;
}

export const KORE_CONFIRM: InjectionKey<ConfirmHost> = Symbol('kore-confirm');

export function createConfirmStore(config: KoreConfig): ConfirmHost {
    let queue: ConfirmRequest[] = [];
    const hosts = shallowRef<symbol[]>([]);
    const current = shallowRef<ConfirmRequest | null>(null);
    const open = ref(false);
    const busy = ref(false);
    const error = ref<string | null>(null);
    const nested = shallowRef<ConfirmHost | null>(null);
    const isStale = (peticion: ConfirmRequest): boolean => peticion.path !== currentPath();

    function show(): void {
        if (current.value || hosts.value.length === 0) return;
        const siguiente = queue.shift();
        if (!siguiente) return;
        current.value = siguiente;
        open.value = true;
    }

    function answer(value: boolean): void {
        if (!open.value) return;
        // Antes de resolver: lo que haga quien esperaba (abrir otro modal, por
        // ejemplo) tiene que encontrarse este ya cerrándose y el foco devuelto.
        open.value = false;
        current.value?.resolve(value);
    }

    function cancel(): void {
        if (!busy.value) answer(false);
    }

    async function accept(): Promise<void> {
        const peticion = current.value;
        if (!peticion || !open.value || busy.value) return;

        if (peticion.options.onConfirm) {
            busy.value = true;
            error.value = null;
            let fallo: string | null = null;
            let isCut = false;
            try {
                await peticion.options.onConfirm();
            } catch (e) {
                isCut = isAbort(e);
                fallo = errorText(e, config.messages.vue.action_error);
            }
            // El anfitrión se ha desmontado entretanto: ya se respondió `false`.
            if (current.value !== peticion) return;
            busy.value = false;
            // Se ha cambiado de página mientras tanto: no queda dónde reintentar.
            if (fallo && isStale(peticion)) return answer(false);
            // Cortada por otra visita: sigue abierta, sin decir que ha fallado.
            error.value = isCut ? null : fallo;
            if (fallo) return;
        }
        answer(true);
    }

    function clear(): void {
        current.value = null;
        busy.value = false;
        error.value = null;
    }

    function next(): void {
        if (open.value) return;
        clear();
        show();
    }

    function cancelStale(): void {
        const viejas = queue.filter(isStale);
        queue = queue.filter((peticion) => !viejas.includes(peticion));
        viejas.forEach((peticion) => peticion.resolve(false));
        if (current.value && isStale(current.value)) cancel();
    }

    function cancelAll(): void {
        answer(false);
        clear();
        queue.splice(0).forEach((peticion) => peticion.resolve(false));
    }

    return {
        current,
        open,
        busy,
        error,
        nested,
        ask(options) {
            // En la cola esperaría a la que está en marcha, y si la pide su propio
            // `onConfirm`, cada una esperaría a la otra.
            if (busy.value || nested.value?.current.value) return (nested.value ??= createConfirmStore(config)).ask(options);

            return new Promise((resolve) => {
                queue.push({ options: typeof options === 'string' ? { title: options } : options, path: currentPath(), resolve });
                show();
                if (hosts.value.length > 0) return;

                // Un tick de margen: una página pregunta en su `onMounted` antes de
                // que se monte el layout que la envuelve.
                void nextTick(() => {
                    if (hosts.value.length > 0 || queue.length === 0) return;
                    console.error('[kore-ui] Se ha pedido una confirmación y no hay ningún <KoreConfirm /> montado: se responde «no». Pon uno en el layout.');
                    cancelAll();
                });
            });
        },
        accept,
        cancel,
        cancelStale,
        next,
        isActive: (host) => hosts.value[0] === host,
        attach(host) {
            hosts.value = [...hosts.value, host];
            show();
        },
        detach(host) {
            const eraElActivo = hosts.value[0] === host;
            hosts.value = hosts.value.filter((h) => h !== host);
            if (hosts.value.length === 0) cancelAll();
            // Se va a media salida: nadie más avisará de que ha terminado.
            else if (eraElActivo) next();
        },
    };
}

export function useConfirmHost(): ConfirmHost {
    const store = inject(KORE_CONFIRM, null);
    if (!store) throw new Error('[kore-ui] Las confirmaciones necesitan la librería instalada: app.use(createKoreUi()).');
    return store;
}

/**
 *     const confirmar = useConfirm();
 *     if (await confirmar({ title: '¿Borrar?', type: 'destructive' })) …
 */
export function useConfirm(): ConfirmStore['ask'] {
    return useConfirmHost().ask;
}
