import type { App } from 'vue';
import { KORE_CONFIG, resolveConfig, type KoreConfig, type KoreOptions } from './config';
import { createConfirmStore, KORE_CONFIRM, type ConfirmStore } from './composables/confirm';
import { createLayerStack, KORE_LAYERS } from './composables/layers';
import { createModalStore, KORE_MODALS, type ModalStore } from './composables/modal';
import { createPageLoadingStore, KORE_PAGE_LOADING, type PageLoadingStore } from './composables/page-loading';
import { createShellStore, KORE_SHELL } from './composables/shell';
import { createSpotlightStore, KORE_SPOTLIGHT, type SpotlightStore } from './composables/spotlight';
import { createThemeStore, KORE_THEME, type ThemeStore } from './composables/theme';
import { createToastStore, KORE_TOASTS, type ToastStore } from './composables/toast';
import { watchPointerMode } from './utils/pointer-mode';

export interface KoreUi {
    install(app: App): void;
    config: KoreConfig;
    /** Para avisar desde fuera de un componente (un evento del router, un cliente HTTP). */
    toast: ToastStore;
    confirm: ConfirmStore;
    modal: ModalStore;
    pageLoading: PageLoadingStore;
    spotlight: SpotlightStore;
    theme: ThemeStore;
}

/**
 *     createApp(App).use(createKoreUi({ locale: 'en' }))
 *
 * Todo el estado compartido cuelga de aquí. Con SSR hay que llamarla UNA VEZ POR
 * PETICIÓN, dentro de `setup`: creada en el módulo, los toasts de un visitante
 * los vería otro.
 */
export function createKoreUi(options: KoreOptions = {}): KoreUi {
    const config = resolveConfig(options);
    const toast = createToastStore(config);
    const confirm = createConfirmStore(config);
    const modal = createModalStore();
    const pageLoading = createPageLoadingStore();
    const layers = createLayerStack();
    const spotlight = createSpotlightStore();
    const theme = createThemeStore(config.theme.default, options.cookies?.kore_theme);
    const shell = createShellStore(options.cookies?.kore_sidebar);

    return {
        config,
        toast,
        confirm,
        modal,
        pageLoading,
        spotlight,
        theme,
        install(app) {
            app.provide(KORE_CONFIG, config);
            app.provide(KORE_TOASTS, toast);
            app.provide(KORE_CONFIRM, confirm);
            app.provide(KORE_MODALS, modal);
            app.provide(KORE_PAGE_LOADING, pageLoading);
            app.provide(KORE_LAYERS, layers);
            app.provide(KORE_SPOTLIGHT, spotlight);
            app.provide(KORE_THEME, theme);
            app.provide(KORE_SHELL, shell);
            app.onUnmount(theme.stop);
            watchPointerMode();

            // Toda la aplicación sin movimiento, igual que `'motion' => false` en Blade.
            if (!config.motion && typeof document !== 'undefined') {
                document.documentElement.setAttribute('data-kore-motion', 'off');
            }
        },
    };
}
