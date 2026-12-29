/** Props y clases de KoreModal. Las clases salen de OverlayDefaults.php y de getPositionClasses() en overlay.js. */

export type KoreModalType = 'modal' | 'drawer' | 'bottom-sheet' | 'fullscreen';
export type KoreModalSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '3xl' | '4xl' | '5xl' | '6xl' | '7xl' | 'full';
export type KoreModalPosition = 'left' | 'right' | 'top' | 'bottom';
/** Qué ha pedido el cierre. `button`: el aspa. `api`: `close()`, o `v-model:open` a `false`. */
export type KoreModalCloseReason = 'escape' | 'backdrop' | 'button' | 'swipe' | 'api';
export type KoreModalGuard = (reason: KoreModalCloseReason) => boolean | void | Promise<boolean | void>;

export interface KoreModalProps {
    type?: KoreModalType;
    /** De fábrica, `overlay.size`; `full` en los cajones de arriba y abajo. `fullscreen` lo ignora. */
    size?: KoreModalSize;
    /** De qué lado sale el `drawer`. */
    position?: KoreModalPosition;
    title?: string;
    description?: string;
    /** Botón de cerrar en la cabecera. */
    closable?: boolean;
    /** El contenido, el pie y `#header` llegan de borde a borde. */
    flush?: boolean;
    closeOnClickAway?: boolean;
    closeOnEscape?: boolean;
    /** Ni Escape, ni clic fuera, ni deslizar: el panel avisa con un pequeño movimiento. */
    persistent?: boolean;
    backdropBlur?: boolean;
    /** `false` conserva el contenido (y lo escrito en él) para la próxima vez. */
    destroyOnClose?: boolean;
    /** Con `false`, o una promesa de `false`, no se cierra. */
    beforeClose?: KoreModalGuard;
    /** Tapa el contenido y el pie, y lo anuncia. */
    loading?: boolean;
    /** Selector dentro del panel, o función. De fábrica, `[autofocus]` o el primer control. */
    initialFocus?: string | (() => HTMLElement | null | undefined);
    /** Selector en el documento o función; `false` no lo mueve. De fábrica, a quien lo tenía. */
    returnFocus?: boolean | string | (() => HTMLElement | null | undefined);
    /** Alturas en las que se para el `bottom-sheet`: hasta 1, parte de la pantalla; más de 1, píxeles. */
    snapPoints?: number[];
    role?: 'dialog' | 'alertdialog';
    animated?: boolean;
}

export const MODAL_SIZE: Record<KoreModalSize, string> = {
    sm: 'sm:max-w-sm',
    md: 'sm:max-w-md',
    lg: 'sm:max-w-md md:max-w-lg',
    xl: 'sm:max-w-md md:max-w-xl',
    '2xl': 'sm:max-w-md md:max-w-xl lg:max-w-2xl',
    '3xl': 'sm:max-w-md md:max-w-xl lg:max-w-3xl',
    '4xl': 'sm:max-w-md md:max-w-xl lg:max-w-3xl xl:max-w-4xl',
    '5xl': 'sm:max-w-md md:max-w-xl lg:max-w-3xl xl:max-w-5xl',
    '6xl': 'sm:max-w-md md:max-w-xl lg:max-w-3xl xl:max-w-5xl 2xl:max-w-6xl',
    '7xl': 'sm:max-w-md md:max-w-xl lg:max-w-3xl xl:max-w-5xl 2xl:max-w-7xl',
    full: 'max-w-full',
};

/**
 * Lo grande tarda más que un menú: 280 ms al entrar y 180 al salir, como `kore-drawer`.
 * `&&&`: la salida de `kore-pop` va en un selector con más peso que una clase suelta.
 */
export const SLOW = { enter: '[transition-duration:var(--kore-duration-slow)]', leave: '[&&&]:[transition-duration:var(--kore-duration-base)]' };

const DRAWER: Record<KoreModalPosition, { panel: string; container: string }> = {
    right: { panel: 'h-full overflow-y-auto kore-drawer', container: 'h-full items-stretch justify-end' },
    left: { panel: 'h-full overflow-y-auto kore-drawer [--kore-drawer-from:-100%]', container: 'h-full items-stretch justify-start' },
    // `kore-drawer` solo se mueve en horizontal.
    top: { panel: 'max-h-[80dvh] overflow-y-auto kore-slide-down [--kore-slide-offset:-100%]', container: 'h-full items-start justify-center' },
    bottom: { panel: 'max-h-[80dvh] overflow-y-auto kore-slide-down [--kore-slide-offset:100%]', container: 'h-full items-end justify-center' },
};

/** Las clases del panel y las del contenedor que lo coloca. */
export function modalLayout(type: KoreModalType, position: KoreModalPosition): { panel: string; container: string } {
    switch (type) {
        case 'drawer':
            return DRAWER[position];
        case 'bottom-sheet':
            return {
                // Entra desde abajo su altura entera, no los píxeles de un aviso.
                panel: 'rounded-t-kore-xl max-h-[80dvh] overflow-y-auto kore-slide-down [--kore-slide-offset:100%]',
                container: 'h-full items-end justify-center',
            };
        case 'fullscreen':
            return { panel: 'min-h-screen overflow-y-auto kore-fade', container: 'h-full items-stretch' };
        default:
            // `items-start` y `my-auto` en el panel: centra los modales bajos y alinea
            // arriba los que no caben, para que la cabecera siga al alcance. Sin
            // `text-center`, que se heredaba a todo lo que hubiera dentro.
            return {
                panel: 'my-auto rounded-kore-xl border border-kore-border kore-pop',
                container: 'min-h-dvh items-start justify-center p-4 sm:py-8',
            };
    }
}
