/** Tema claro, oscuro o el del sistema. Portado de kore-ui/resources/js/theme.js. */
import { computed, inject, onMounted, shallowRef, type InjectionKey } from 'vue';
import { writeCookie } from '../utils/cookie';

export type KoreThemeMode = 'light' | 'dark' | 'system';

export interface ThemeStore {
    /** Lo elegido. */
    readonly mode: KoreThemeMode;
    /** Lo que se ve: con `system`, lo que diga el sistema. */
    readonly resolved: 'light' | 'dark';
    readonly isDark: boolean;
    setMode(mode: KoreThemeMode): void;
}

export interface InternalThemeStore extends ThemeStore {
    /** Lee lo guardado y empieza a seguir al sistema. Solo en el navegador. */
    start(): void;
    stop(): void;
}

export const KORE_THEME: InjectionKey<InternalThemeStore> = Symbol('kore-theme');
export const THEME_COOKIE = 'kore_theme';
const STORAGE = 'kore-theme';

const isMode = (value: unknown): value is KoreThemeMode => value === 'light' || value === 'dark' || value === 'system';

export function createThemeStore(fallback: KoreThemeMode, cookie?: string | null): InternalThemeStore {
    const mode = shallowRef<KoreThemeMode>(isMode(cookie) ? cookie : fallback);
    const systemIsDark = shallowRef(false);
    const resolved = computed(() => (mode.value === 'system' ? (systemIsDark.value ? 'dark' : 'light') : mode.value));
    let media: MediaQueryList | null = null;

    function apply(): void {
        const root = document.documentElement;
        root.classList.toggle('dark', resolved.value === 'dark');
        root.setAttribute('data-theme', resolved.value);
    }

    /** Lo que no es de Vue y lee los colores una vez (un canvas, un mapa) necesita enterarse. */
    function announce(): void {
        apply();
        document.dispatchEvent(new CustomEvent('theme-changed', { detail: { mode: mode.value, resolved: resolved.value } }));
    }

    const onSystem = (event: MediaQueryListEvent): void => {
        systemIsDark.value = event.matches;
        if (mode.value === 'system') announce();
    };
    /** Otra pestaña lo ha cambiado. */
    const onStorage = (event: StorageEvent): void => {
        if (event.key !== STORAGE) return;
        mode.value = isMode(event.newValue) ? event.newValue : fallback;
        announce();
    };

    const store: InternalThemeStore = {
        get mode() {
            return mode.value;
        },
        get resolved() {
            return resolved.value;
        },
        get isDark() {
            return resolved.value === 'dark';
        },
        setMode(next) {
            store.start();
            mode.value = next;
            try {
                localStorage.setItem(STORAGE, next);
            } catch {
                // Modo privado o almacenamiento lleno: vale para esta visita.
            }
            writeCookie(THEME_COOKIE, next);
            announce();
        },
        start() {
            if (media) return;
            media = window.matchMedia('(prefers-color-scheme: dark)');
            media.addEventListener('change', onSystem);
            window.addEventListener('storage', onStorage);
            systemIsDark.value = media.matches;
            try {
                const saved = localStorage.getItem(STORAGE);
                if (isMode(saved)) mode.value = saved;
            } catch {
                // Sin acceso al almacenamiento, el de fábrica.
            }
            apply();
        },
        stop() {
            media?.removeEventListener('change', onSystem);
            media = null;
            if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage);
        },
    };
    return store;
}

/** El tema de la aplicación. Usarlo es lo que hace que la librería se ocupe de él. */
export function useTheme(): ThemeStore {
    const store = inject(KORE_THEME, null);
    if (!store) throw new Error('[kore-ui] useTheme() necesita app.use(createKoreUi()).');
    // Al montar y no antes: el servidor no sabe qué hay guardado, y al hidratar no coincidiría.
    onMounted(store.start);
    return store;
}
