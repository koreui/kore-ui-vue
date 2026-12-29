/** Avisa al pulsar fuera de un panel. Devuelve cómo dejar de escuchar. */
export function onPressOutside(inside: () => readonly (Element | null)[], leave: () => void): () => void {
    const check = (target: EventTarget | null): void => {
        if (!inside().some((el) => el?.contains(target as Node))) leave();
    };
    const onMousedown = (event: MouseEvent): void => check(event.target);
    /** Quien cancela `pointerdown` (la pista de un rango) se queda sin `mousedown`. */
    const onPointerdown = (event: PointerEvent): void => {
        if (event.pointerType === 'mouse' || event.pointerType === 'pen') check(event.target);
    };
    /**
     * Safari en iOS no emite eventos de ratón al tocar donde no hay nada pulsable. Al
     * levantar el dedo y no al ponerlo: desplazarse por la página no lo cierra.
     */
    const onPointerup = (event: PointerEvent): void => {
        if (event.pointerType === 'touch') check(event.target);
    };
    /** Lo pulsado dentro de un iframe no llega aquí: solo se sabe que se ha llevado el foco. */
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onBlur = (): void => {
        timer = setTimeout(() => document.activeElement instanceof HTMLIFrameElement && check(document.activeElement));
    };

    // En captura: quien pare la propagación no deja el panel abierto.
    document.addEventListener('mousedown', onMousedown, true);
    document.addEventListener('pointerdown', onPointerdown, true);
    document.addEventListener('pointerup', onPointerup, true);
    window.addEventListener('blur', onBlur);

    return () => {
        clearTimeout(timer);
        document.removeEventListener('mousedown', onMousedown, true);
        document.removeEventListener('pointerdown', onPointerdown, true);
        document.removeEventListener('pointerup', onPointerup, true);
        window.removeEventListener('blur', onBlur);
    };
}
