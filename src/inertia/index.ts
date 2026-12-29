import { router, usePage } from '@inertiajs/vue3';
import { onBeforeUnmount, onMounted, toRaw } from 'vue';
import { useToast, type InternalToastStore, type KoreToastOptions, type KoreToastType } from '../composables/toast';
import { firstText } from '../utils/error-text';

export { useTableVisit, type KoreTableVisit, type KoreTableVisitOptions } from './table-visit';

const TYPES: readonly KoreToastType[] = ['default', 'success', 'error', 'warning', 'info', 'question', 'loading'];

/** El dato viene del servidor: solo pasa lo que tiene la forma acordada. */
function parse(value: unknown): KoreToastOptions | null {
    if (typeof value === 'string') return value.trim() ? { title: value } : null;
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;

    // `null` es como llega un `Option::None`: vale como ausente.
    const { type, title, description, timeout } = value as Record<string, unknown>;
    if (typeof title !== 'string' || !title.trim()) return null;
    if (type != null && !TYPES.includes(type as KoreToastType)) return null;
    if (description != null && typeof description !== 'string') return null;
    if (timeout != null && !(typeof timeout === 'number' && Number.isFinite(timeout) && timeout >= 0)) return null;

    return {
        title,
        type: (type ?? undefined) as KoreToastType | undefined,
        description: description ?? undefined,
        timeout: timeout ?? undefined,
    };
}

/**
 * El navegador repite el HTML de la primera carga, flash incluido, al volver
 * atrás desde otra web o tras una carga completa.
 */
function isReplayed(key: string, value: unknown): boolean {
    const [entry] = window.performance?.getEntriesByType?.('navigation') ?? [];
    if ((entry as PerformanceNavigationTiming | undefined)?.type !== 'back_forward') return false;
    try {
        const initial = JSON.parse(document.querySelector('script[data-page][type="application/json"]')?.textContent ?? '{}');
        return JSON.stringify(initial.flash?.[key]) === JSON.stringify(value);
    } catch {
        return false;
    }
}

/**
 * Muestra como toast lo que el servidor deje en `page.flash[key]`. Se llama una
 * vez, en el setup del layout. En SSR no hace nada.
 */
export function useKoreFlash(options: { key?: string } = {}): void {
    const key = options.key ?? 'toast';
    const store = useToast() as InternalToastStore;
    const page = usePage();
    const off: (() => void)[] = [];

    const show = (flash: object | undefined, mounting = false): void => {
        if (!flash) return;
        const raw = toRaw(flash) as Record<string, unknown>;
        const value = raw[key];
        const previous = store.previousFlash.get(key) ?? {};
        store.previousFlash.set(key, raw);
        if (value == null) return;

        // Cada respuesta trae su propio objeto `flash`: es lo que distingue dos
        // avisos con el mismo texto de uno visto dos veces.
        const seen = store.seenFlash.get(raw) ?? new Set<string>();
        if (seen.has(key)) return;
        store.seenFlash.set(raw, seen.add(key));

        // Al montar puede llegar una COPIA del flash anterior (las props diferidas la
        // hacen): otro objeto `flash` con el mismo valor dentro. Una respuesta nueva
        // trae valores nuevos, y si es la misma cadena llega además por el evento.
        //
        // Y `router.flash('otra', …)` vuelve a mandar todas las claves: si la que ha
        // cambiado es otra, esta ya se mostró.
        const known = store.lastFlash.has(key) && Object.is(store.lastFlash.get(key), value);
        const copied = mounting || (!store.flashIsFresh && Object.keys(raw).some((k) => !Object.is(raw[k], previous[k])));
        if (known && copied) {
            seen.delete(key);
            return;
        }
        store.lastFlash.set(key, value);
        if (mounting && isReplayed(key, value)) return;

        for (const entry of Array.isArray(value) ? value : [value]) {
            const toast = parse(entry);
            if (toast) store.show(toast);
            else if (process.env.NODE_ENV !== 'production') {
                console.warn(`[kore-ui] flash.${key} ignorado: se esperaba una cadena o { type, title, description, timeout }.`, entry);
            }
        }
    };

    onMounted(() => {
        // Lo que ya está en la página: la primera carga, o un layout que se monta
        // después de que Inertia lanzara su evento.
        show(page.flash, true);
        // El evento y no un `watch` de `page.flash`: las props diferidas copian el
        // flash anterior en un objeto nuevo y se repetiría. Inertia no lo lanza ahí.
        off.push(
            router.on('beforeUpdate', () => void (store.flashIsFresh = true)),
            router.on('success', () => void (store.flashIsFresh = false)),
            router.on('error', () => void (store.flashIsFresh = false)),
            router.on('flash', (event) => show(event.detail.flash)),
        );
    });

    onBeforeUnmount(() => off.forEach((fn) => fn()));
}

export interface VisitAsyncCallbacks {
    onStart: () => void;
    onSuccess: () => void;
    onError: (errors: Record<string, string | string[]>) => void;
    onHttpException: () => void;
    onFinish: (visit?: { cancelled?: boolean; interrupted?: boolean }) => void;
}

/** Con `errorBag` en el servidor y no en la visita, los errores llegan un nivel más adentro. */
const flat = (errors: Record<string, unknown>): Record<string, string | string[]> =>
    Object.assign({}, ...Object.entries(errors).map(([key, value]) => (typeof value === 'object' && value !== null && !Array.isArray(value) ? flat(value as Record<string, unknown>) : { [key]: value })));

/**
 * Una visita de Inertia como promesa, para `action` de KoreButton, `onConfirm` de
 * useConfirm y las acciones de los toasts, que esperan a que termine:
 *
 *   visitAsync((callbacks) => router.delete(`/clientes/${id}`, { preserveScroll: true, ...callbacks }))
 *
 * Falla con el primer error de validación (y todos en `errors`, por campo), con un `AbortError` si otra visita la
 * corta —puede haberse guardado— o sin mensaje si no llega a empezar (un `before` la impide) o el servidor no
 * responde bien.
 *
 * La visita tiene que empezar dentro de la función, o antes de que acabe la
 * promesa que devuelva.
 */
export function visitAsync(start: (callbacks: VisitAsyncCallbacks) => unknown): Promise<void> {
    return new Promise((resolve, reject) => {
        // Una visita vetada no llama a nada, ni a `onFinish`. Y una instantánea
        // empieza más tarde, pero su `before` ya ha pasado sin que nadie lo impida.
        let started = false;
        const before: Event[] = [];
        const onBefore = (event: Event): void => void before.push(event);
        document.addEventListener('inertia:before', onBefore);
        const check = (): void => {
            document.removeEventListener('inertia:before', onBefore);
            if (!started && !before.some((event) => !event.defaultPrevented)) reject(new Error(''));
        };

        const result = start({
            onStart: () => void (started = true),
            onSuccess: () => resolve(),
            onError: (errors) => reject(Object.assign(new Error(firstText(errors)), { errors: flat(errors) })),
            // Una página de error pintada con Inertia llega después también a `onSuccess`.
            onHttpException: () => reject(new Error('')),
            // Llega siempre y la última: solo cuenta si no hubo ni éxito ni errores.
            onFinish: (visit) => reject(visit?.cancelled || visit?.interrupted ? new DOMException('', 'AbortError') : new Error('')),
        });
        if (typeof (result as Promise<unknown> | undefined)?.then !== 'function') return check();
        (result as Promise<unknown>).then(check, (error: unknown) => {
            reject(error);
            check();
        });
    });
}
