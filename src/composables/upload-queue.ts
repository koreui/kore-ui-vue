/** Las subidas de `KoreUpload`: cuántas a la vez, avance, reintentos y cancelación. */
import { onScopeDispose, reactive, shallowReactive } from 'vue';
import { KoreUploadError, type KoreUploadContext } from '../utils/upload';

/**
 * `ready`: viaja con el formulario. `pending`: espera a que se pulse «Subir».
 * `queued`: espera su turno.
 */
export type KoreUploadStatus = 'ready' | 'pending' | 'queued' | 'uploading' | 'retrying' | 'complete' | 'error';

export interface KoreUploadItem<T = unknown> {
    key: number;
    file: File;
    name: string;
    size: number;
    type: string;
    /** Una miniatura, si es una imagen. */
    preview: string | null;
    status: KoreUploadStatus;
    /** De 0 a 100. */
    progress: number;
    /** Bytes por segundo. */
    speed: number;
    /** Segundos que faltan. */
    remaining: number | null;
    retries: number;
    /** Por qué ha fallado. */
    error: string;
    /** Lo que devolvió la subida. */
    value: T | undefined;
}

export interface UploadQueue<T> {
    items: KoreUploadItem<T>[];
    create: (file: File, status: KoreUploadStatus, preview: boolean) => KoreUploadItem<T>;
    enqueue: (item: KoreUploadItem<T>) => void;
    retry: (item: KoreUploadItem<T>) => void;
    /** Lo quita y cancela su subida. */
    drop: (item: KoreUploadItem<T>) => void;
}

export function useUploadQueue<T>(settings: {
    send: () => ((file: File, context: KoreUploadContext) => Promise<T>) | undefined;
    parallel: () => number;
    /** Reintentos automáticos; 0, ninguno. */
    retries: () => number;
    retryDelay: () => number;
    fallbackError: string;
    onDone: (item: KoreUploadItem<T>) => void;
    onFail: (item: KoreUploadItem<T>, error: unknown) => void;
}): UploadQueue<T> {
    const items = shallowReactive<KoreUploadItem<T>[]>([]);
    const running = new Map<KoreUploadItem<T>, AbortController>();
    const waiting = new Map<KoreUploadItem<T>, ReturnType<typeof setTimeout>>();
    let last = 0;

    function create(file: File, status: KoreUploadStatus, preview: boolean): KoreUploadItem<T> {
        return reactive({
            key: ++last,
            file,
            name: file.name,
            size: file.size,
            type: file.type,
            preview: preview && file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
            status,
            progress: 0,
            speed: 0,
            remaining: null,
            retries: 0,
            error: '',
            value: undefined,
        }) as KoreUploadItem<T>;
    }

    function pump(): void {
        // Sin función de subida nada saldría de la cola, y este bucle no acabaría.
        if (!settings.send()) return;
        while (running.size < Math.max(1, settings.parallel())) {
            const next = items.find((item) => item.status === 'queued');
            if (!next) return;
            void start(next);
        }
    }

    async function start(item: KoreUploadItem<T>): Promise<void> {
        const send = settings.send();
        if (!send) return;
        const controller = new AbortController();
        running.set(item, controller);
        Object.assign(item, { status: 'uploading', progress: 0, speed: 0, remaining: null, error: '' });

        let at = performance.now();
        let sent = 0;
        const onProgress = (percent: number): void => {
            if (controller.signal.aborted || item.status !== 'uploading') return;
            item.progress = Math.min(100, Math.max(0, percent));
            const now = performance.now();
            const seconds = (now - at) / 1000;
            // Con tramos más cortos la velocidad salta y no se puede leer.
            if (seconds < 0.2) return;
            const bytes = (item.progress / 100) * item.size;
            const speed = (bytes - sent) / seconds;
            item.speed = item.speed > 0 ? item.speed * 0.7 + speed * 0.3 : speed;
            item.remaining = item.speed > 0 ? (item.size - bytes) / item.speed : null;
            at = now;
            sent = bytes;
        };

        try {
            const value = await send(item.file, { onProgress, signal: controller.signal });
            if (controller.signal.aborted) return;
            running.delete(item);
            // El valor llega antes de darla por terminada: quien espere a eso ya lo encuentra.
            item.value = value;
            settings.onDone(item);
            Object.assign(item, { status: 'complete', progress: 100, speed: 0, remaining: null });
        } catch (error) {
            if (controller.signal.aborted) return;
            running.delete(item);
            fail(item, error);
        }
        pump();
    }

    function fail(item: KoreUploadItem<T>, error: unknown): void {
        Object.assign(item, { speed: 0, remaining: null });
        // El servidor ha dicho que no: repetirlo da lo mismo.
        const refused = error instanceof KoreUploadError && error.status !== undefined && error.status >= 400 && error.status < 500 && ![408, 429].includes(error.status);
        if (!refused && item.retries < settings.retries()) {
            item.retries++;
            item.status = 'retrying';
            waiting.set(
                item,
                setTimeout(() => {
                    waiting.delete(item);
                    item.status = 'queued';
                    pump();
                }, settings.retryDelay()),
            );
            return;
        }
        item.status = 'error';
        item.error = (typeof error === 'string' ? error : error instanceof KoreUploadError ? error.message : '') || settings.fallbackError;
        settings.onFail(item, error);
    }

    function stop(item: KoreUploadItem<T>): void {
        clearTimeout(waiting.get(item));
        waiting.delete(item);
        running.get(item)?.abort();
        running.delete(item);
        if (item.preview) URL.revokeObjectURL(item.preview);
    }

    onScopeDispose(() => items.forEach(stop));

    return {
        items,
        create,
        enqueue(item) {
            item.status = 'queued';
            pump();
        },
        retry(item) {
            item.retries = 0;
            item.status = 'queued';
            pump();
        },
        drop(item) {
            const index = items.indexOf(item);
            if (index === -1) return;
            items.splice(index, 1);
            stop(item);
            pump();
        },
    };
}
