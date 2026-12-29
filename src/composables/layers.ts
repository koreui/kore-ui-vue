/**
 * Qué hay abierto por encima de qué, dentro de una aplicación.
 *
 * Un select dentro de un modal: un Escape cierra el select y no el modal. En el
 * original cada componente escuchaba en `window` y una pulsación podía cerrar
 * dos cosas; aquí hay un solo escucha y solo se avisa a la capa de arriba.
 */
import { inject, onScopeDispose, type InjectionKey } from 'vue';

export interface KoreLayer {
    onEscape(event: KeyboardEvent): void;
}

export interface LayerStack {
    push(layer: KoreLayer): void;
    remove(layer: KoreLayer): void;
    isTop(layer: KoreLayer): boolean;
    /** Si era la de arriba en el momento de la última pulsación del puntero. */
    wasTopOnPress(layer: KoreLayer): boolean;
    /** Si en la última pulsación había otra encima. */
    wasCoveredOnPress(layer: KoreLayer): boolean;
}

export const KORE_LAYERS: InjectionKey<LayerStack> = Symbol('kore-layers');

export function createLayerStack(): LayerStack {
    const layers: KoreLayer[] = [];
    let arribaAlPulsar: KoreLayer | undefined;

    const onKeydown = (event: KeyboardEvent): void => {
        // Con la tecla mantenida, las repeticiones cerrarían la pila entera.
        if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || event.repeat) return;
        layers[layers.length - 1]?.onEscape(event);
    };

    // En captura y sobre `window`, para mirar ANTES de que nadie reaccione: un
    // select se cierra en `pointerdown`, y cuando al modal le llega el `click`
    // ya vuelve a ser él el de arriba.
    const onPointerdown = (): void => {
        arribaAlPulsar = layers[layers.length - 1];
    };

    return {
        push(layer) {
            if (layers.includes(layer)) return;
            // Solo se llama al abrir algo, nunca al renderizar: `window` existe.
            if (layers.length === 0) {
                window.addEventListener('keydown', onKeydown);
                window.addEventListener('pointerdown', onPointerdown, true);
            }
            layers.push(layer);
        },
        remove(layer) {
            const i = layers.indexOf(layer);
            if (i === -1) return;
            layers.splice(i, 1);
            if (layers.length === 0) {
                window.removeEventListener('keydown', onKeydown);
                window.removeEventListener('pointerdown', onPointerdown, true);
                arribaAlPulsar = undefined;
            }
        },
        isTop: (layer) => layers[layers.length - 1] === layer,
        wasTopOnPress: (layer) => arribaAlPulsar === layer,
        wasCoveredOnPress: (layer) => layers.includes(layer) && arribaAlPulsar !== undefined && layers.indexOf(arribaAlPulsar) !== -1 && layers.indexOf(arribaAlPulsar) > layers.indexOf(layer),
    };
}

let sueltas: LayerStack | undefined;

/**
 * Una capa para el componente actual. Se retira sola al desmontarlo.
 *
 * Sin `createKoreUi()` instalado se usa una pila de módulo: solo se toca en el
 * navegador, así que no se comparte entre peticiones de SSR.
 */
export function useLayer(onEscape: KoreLayer['onEscape']) {
    const inyectada = inject(KORE_LAYERS, null);
    const pila = (): LayerStack => inyectada ?? (sueltas ??= createLayerStack());
    const layer: KoreLayer = { onEscape };
    let abierta = false;

    const close = (): void => {
        if (!abierta) return;
        abierta = false;
        pila().remove(layer);
    };

    onScopeDispose(close);

    return {
        open(): void {
            abierta = true;
            pila().push(layer);
        },
        close,
        isTop: (): boolean => abierta && pila().isTop(layer),
        /**
         * Para cerrar con un clic fuera: `isTop()` en el `click` llega tarde si
         * la capa de encima se ha cerrado con esa misma pulsación.
         */
        wasTopOnPress: (): boolean => abierta && pila().wasTopOnPress(layer),
        wasCoveredOnPress: (): boolean => abierta && pila().wasCoveredOnPress(layer),
    };
}
