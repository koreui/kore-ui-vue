/**
 * Qué hay abierto por encima de qué, dentro de una aplicación.
 *
 * Un select dentro de un modal: un Escape cierra el select y no el modal. En el
 * original cada componente escuchaba en `window` y una pulsación podía cerrar
 * dos cosas; aquí hay un solo escucha y solo se avisa a la capa de arriba.
 */
import { inject, onScopeDispose, shallowRef, type InjectionKey, type Ref } from 'vue';

/**
 * `panel`: flota junto a su campo o su botón. `modal`: tapa la página, y va por debajo de
 * los paneles salvo que se abra desde uno. `screen`: un editor a pantalla completa.
 */
export type KoreLayerKind = 'panel' | 'modal' | 'screen';

export interface KoreLayer {
    onEscape(event: KeyboardEvent): void;
    kind?: KoreLayerKind;
    /** Su `z-index`. Sin él vale el de la hoja de estilos. */
    z?: number;
}

/** El de los paneles. A partir de aquí, cada capa va por encima de lo que ya había. */
const PANEL_Z = 9999;
/** Los avisos, con algo a pantalla completa por encima de los paneles. */
export const RAISED_TOAST_Z = 10040;

export interface LayerStack {
    /** Devuelve el `z-index` que le toca. */
    push(layer: KoreLayer): number | undefined;
    remove(layer: KoreLayer): void;
    isTop(layer: KoreLayer): boolean;
    /** Si era la de arriba en el momento de la última pulsación del puntero. */
    wasTopOnPress(layer: KoreLayer): boolean;
    /** Si en la última pulsación había otra encima. */
    wasCoveredOnPress(layer: KoreLayer): boolean;
    /** Hay algo a pantalla completa por encima de los paneles. */
    isRaised: Readonly<Ref<boolean>>;
}

export const KORE_LAYERS: InjectionKey<LayerStack> = Symbol('kore-layers');

export function createLayerStack(): LayerStack {
    const layers: KoreLayer[] = [];
    let arribaAlPulsar: KoreLayer | undefined;
    /** Las que en la última pulsación tenían otra encima, aunque ya se haya cerrado. */
    let tapadas = new Set<KoreLayer>();
    const isRaised = shallowRef(false);

    const place = (layer: KoreLayer): number | undefined => {
        const highest = Math.max(0, ...layers.map(({ z }) => z ?? 0));
        return layer.kind === 'modal' && highest < PANEL_Z ? undefined : Math.max(PANEL_Z, highest + 1);
    };
    const checkRaised = (): void => void (isRaised.value = layers.some(({ kind, z }) => (kind ?? 'panel') !== 'panel' && z !== undefined));

    const onKeydown = (event: KeyboardEvent): void => {
        // Con la tecla mantenida, las repeticiones cerrarían la pila entera.
        if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || event.repeat) return;
        // El de los errores de Inertia va por encima de todo, y lo cierra el navegador.
        if ([...document.querySelectorAll('dialog[open]')].some((dialog) => dialog.matches(':modal'))) return;
        layers[layers.length - 1]?.onEscape(event);
    };

    // En captura y sobre `window`, para mirar ANTES de que nadie reaccione: un
    // select se cierra en `pointerdown`, y cuando al modal le llega el `click`
    // ya vuelve a ser él el de arriba.
    const onPointerdown = (): void => {
        arribaAlPulsar = layers[layers.length - 1];
        tapadas = new Set(layers.slice(0, -1));
    };

    return {
        push(layer) {
            if (layers.includes(layer)) return layer.z;
            // Solo se llama al abrir algo, nunca al renderizar: `window` existe.
            if (layers.length === 0) {
                window.addEventListener('keydown', onKeydown);
                window.addEventListener('pointerdown', onPointerdown, true);
            }
            layer.z = place(layer);
            layers.push(layer);
            checkRaised();
            return layer.z;
        },
        remove(layer) {
            const i = layers.indexOf(layer);
            if (i === -1) return;
            layers.splice(i, 1);
            tapadas.delete(layer);
            checkRaised();
            if (layers.length === 0) {
                window.removeEventListener('keydown', onKeydown);
                window.removeEventListener('pointerdown', onPointerdown, true);
                arribaAlPulsar = undefined;
            }
        },
        isTop: (layer) => layers[layers.length - 1] === layer,
        wasTopOnPress: (layer) => arribaAlPulsar === layer,
        wasCoveredOnPress: (layer) => tapadas.has(layer),
        isRaised,
    };
}

let sueltas: LayerStack | undefined;

function useStack(): () => LayerStack {
    const inyectada = inject(KORE_LAYERS, null);
    return () => inyectada ?? (sueltas ??= createLayerStack());
}

/** Si los avisos tienen que subir para seguir viéndose. */
export function useRaised(): () => boolean {
    const pila = useStack();
    return () => pila().isRaised.value;
}

/**
 * Una capa para el componente actual. Se retira sola al desmontarlo.
 *
 * Sin `createKoreUi()` instalado se usa una pila de módulo: solo se toca en el
 * navegador, así que no se comparte entre peticiones de SSR.
 */
export function useLayer(onEscape: KoreLayer['onEscape'], kind: KoreLayerKind = 'panel') {
    const pila = useStack();
    const layer: KoreLayer = { onEscape, kind };
    let abierta = false;
    /** Se conserva al cerrar: el panel sigue a la vista mientras se va. */
    const z = shallowRef<number>();

    const close = (): void => {
        if (!abierta) return;
        abierta = false;
        pila().remove(layer);
    };

    onScopeDispose(close);

    return {
        open(): void {
            abierta = true;
            z.value = pila().push(layer);
        },
        close,
        z: z as Readonly<Ref<number | undefined>>,
        isTop: (): boolean => abierta && pila().isTop(layer),
        /**
         * Para cerrar con un clic fuera: `isTop()` en el `click` llega tarde si
         * la capa de encima se ha cerrado con esa misma pulsación.
         */
        wasTopOnPress: (): boolean => abierta && pila().wasTopOnPress(layer),
        wasCoveredOnPress: (): boolean => abierta && pila().wasCoveredOnPress(layer),
    };
}
