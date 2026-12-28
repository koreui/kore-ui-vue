import type { App } from 'vue';
import { KORE_CONFIG, resolveConfig, type KoreConfig, type KoreOptions } from './config';
import { createConfirmStore, KORE_CONFIRM, type ConfirmStore } from './composables/confirm';
import { createLayerStack, KORE_LAYERS } from './composables/layers';
import { createModalStore, KORE_MODALS, type ModalStore } from './composables/modal';
import { createPageLoadingStore, KORE_PAGE_LOADING, type PageLoadingStore } from './composables/page-loading';
import { createToastStore, KORE_TOASTS, type ToastStore } from './composables/toast';

export interface KoreUi {
    install(app: App): void;
    config: KoreConfig;
    /** Para avisar desde fuera de un componente (un evento del router, un cliente HTTP). */
    toast: ToastStore;
    confirm: ConfirmStore;
    modal: ModalStore;
    pageLoading: PageLoadingStore;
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

    return {
        config,
        toast,
        confirm,
        modal,
        pageLoading,
        install(app) {
            app.provide(KORE_CONFIG, config);
            app.provide(KORE_TOASTS, toast);
            app.provide(KORE_CONFIRM, confirm);
            app.provide(KORE_MODALS, modal);
            app.provide(KORE_PAGE_LOADING, pageLoading);
            app.provide(KORE_LAYERS, layers);

            // Toda la aplicación sin movimiento, igual que `'motion' => false` en Blade.
            if (!config.motion && typeof document !== 'undefined') {
                document.documentElement.setAttribute('data-kore-motion', 'off');
            }
        },
    };
}
