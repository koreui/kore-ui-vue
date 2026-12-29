/** Archivos: qué se admite, cómo se leen sus medidas y cómo se mandan solos a una dirección. */
import { firstText } from './error-text';

const IMAGE_EXTENSION = /\.(avif|bmp|gif|heic|heif|jpe?g|png|svg|tiff?|webp)$/i;

/** Los navegadores dejan `type` vacío en los formatos que no conocen, como HEIC en Windows. */
export function matchesAccept(file: { name: string; type: string }, accept: string | undefined): boolean {
    const tokens = (accept ?? '').toLowerCase().split(',').map((token) => token.trim()).filter(Boolean);
    if (tokens.length === 0) return true;
    const name = file.name.toLowerCase();
    const type = file.type.toLowerCase();
    return tokens.some((token) => {
        if (token === '*/*' || token === '*') return true;
        if (token.startsWith('.')) return name.endsWith(token);
        if (token === 'image/*' && !type) return IMAGE_EXTENSION.test(name);
        return token.endsWith('/*') ? type.startsWith(token.slice(0, -1)) : type === token;
    });
}

/** `image/*,.pdf` como se le dice a una persona: `image, PDF`. */
export const acceptText = (accept: string): string =>
    accept
        .split(',')
        .map((token) => token.trim())
        .filter((token) => token && token !== '*/*' && token !== '*')
        .map((token) => (token.startsWith('.') ? token.slice(1).toUpperCase() : token.endsWith('/*') ? token.slice(0, -2) : token))
        .join(', ');

export function formatBytes(bytes: number): string {
    if (!(bytes > 0)) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let unit = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
    // 1023,99 KB se redondearía a «1024.0 KB».
    if (unit > 0 && unit < units.length - 1 && Math.round((bytes / 1024 ** unit) * 10) >= 10240) unit++;
    return `${(bytes / 1024 ** unit).toFixed(unit === 0 ? 0 : 1)} ${units[unit]}`;
}

export function formatRemaining(seconds: number): string {
    const whole = Math.ceil(seconds);
    if (whole < 60) return `${whole}s`;
    return whole % 60 ? `${Math.floor(whole / 60)}m ${whole % 60}s` : `${whole / 60}m`;
}

export interface KoreUploadContext {
    /** De 0 a 100. */
    onProgress: (percent: number) => void;
    /** Se cancela al quitar el archivo o al salir de la página. */
    signal: AbortSignal;
}

/** Un fallo con un mensaje para la persona. Los demás errores se enseñan con un texto general. */
export class KoreUploadError extends Error {
    override name = 'KoreUploadError';

    constructor(
        message: string,
        /** El código HTTP, si lo hubo. */
        readonly status?: number,
    ) {
        super(message);
    }
}

export interface KoreUploaderOptions {
    /** El nombre del campo del archivo. */
    field?: string;
    /** Otros campos que acompañan a cada archivo. */
    data?: Record<string, string> | ((file: File) => Record<string, string>);
    headers?: Record<string, string>;
    method?: string;
}

const cookie = (name: string): string | null => {
    const found = document.cookie.split('; ').find((entry) => entry.startsWith(`${name}=`));
    return found ? decodeURIComponent(found.slice(name.length + 1)) : null;
};

/** De un 422 de Laravel, el primer error del archivo; si no, el mensaje. */
function messageIn(body: unknown, field: string): string {
    const { errors, message } = (body ?? {}) as { errors?: Record<string, string | string[]>; message?: string };
    return firstText(errors?.[field]) || firstText(errors) || message || '';
}

/**
 * Manda cada archivo por su cuenta y devuelve el JSON de la respuesta, con el token
 * CSRF de Laravel. Con XMLHttpRequest: `fetch` no informa de lo que lleva subido.
 */
export function createUploader<T = unknown>(url: string, options: KoreUploaderOptions = {}): (file: File, context: KoreUploadContext) => Promise<T> {
    const { field = 'file', data = {}, headers = {}, method = 'POST' } = options;

    return (file, { onProgress, signal }) =>
        new Promise<T>((resolve, reject) => {
            const request = new XMLHttpRequest();
            const body = new FormData();
            for (const [name, value] of Object.entries(typeof data === 'function' ? data(file) : data)) body.append(name, value);
            body.append(field, file, file.name);

            const abort = (): void => request.abort();
            const settle = (finish: () => void) => (): void => {
                signal.removeEventListener('abort', abort);
                finish();
            };

            request.open(method, url);
            request.responseType = 'text';
            // El token es una credencial: solo para el propio servidor.
            const token = new URL(url, location.href).origin === location.origin ? cookie('XSRF-TOKEN') : null;
            const all: Record<string, string> = { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', ...(token ? { 'X-XSRF-TOKEN': token } : {}), ...headers };
            for (const [name, value] of Object.entries(all)) request.setRequestHeader(name, value);

            request.upload.onprogress = (event) => event.lengthComputable && onProgress((event.loaded / event.total) * 100);
            request.onload = settle(() => {
                let answer: unknown = null;
                try {
                    answer = request.responseText ? JSON.parse(request.responseText) : null;
                } catch {
                    // Una página de error en HTML, o la de inicio de sesión tras una redirección.
                    reject(new KoreUploadError('', request.status));
                    return;
                }
                if (request.status >= 200 && request.status < 300) {
                    // Sin respuesta no hay valor que guardar en el formulario.
                    if (answer === null) reject(new KoreUploadError('', request.status));
                    else resolve(answer as T);
                }
                // Fuera de la validación, `message` es para quien programa: «CSRF token mismatch.», un error de SQL.
                else reject(new KoreUploadError(request.status === 422 ? messageIn(answer, field) : '', request.status));
            });
            request.onerror = settle(() => reject(new Error('Sin conexión')));
            request.onabort = settle(() => reject(new DOMException('Cancelado', 'AbortError')));

            if (signal.aborted) {
                reject(new DOMException('Cancelado', 'AbortError'));
                return;
            }
            signal.addEventListener('abort', abort);
            request.send(body);
        });
}
