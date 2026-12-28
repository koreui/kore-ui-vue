import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLayerStack, type KoreLayer } from '../src/composables/layers';

const capa = (): KoreLayer => ({ onEscape: vi.fn() });
const escape = (extra = {}) => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true, ...extra }));

let pila = createLayerStack();
const abiertas: KoreLayer[] = [];
const abrir = (c: KoreLayer) => { abiertas.push(c); pila.push(c); };

afterEach(() => {
    abiertas.splice(0).forEach((c) => pila.remove(c));
    pila = createLayerStack();
});

describe('pila de capas', () => {
    it('Escape solo llega a la de arriba', () => {
        const [a, b] = [capa(), capa()];
        abrir(a);
        abrir(b);
        escape();
        expect(b.onEscape).toHaveBeenCalledTimes(1);
        expect(a.onEscape).not.toHaveBeenCalled();

        pila.remove(b);
        escape();
        expect(a.onEscape).toHaveBeenCalledTimes(1);
    });

    it('ignora el Escape ya atendido, el de un IME y el de la tecla mantenida', () => {
        const a = capa();
        abrir(a);
        escape({ isComposing: true });
        escape({ repeat: true });
        const atendido = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
        atendido.preventDefault();
        window.dispatchEvent(atendido);

        expect(a.onEscape).not.toHaveBeenCalled();
    });

    it('recuerda cuál era la de arriba al pulsar aunque se cierre con esa pulsación', () => {
        const [modal, select] = [capa(), capa()];
        abrir(modal);
        abrir(select);
        const cerrar = () => pila.remove(select);
        document.addEventListener('pointerdown', cerrar, { capture: true, once: true });
        document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));

        expect(pila.isTop(modal)).toBe(true);
        expect(pila.wasTopOnPress(modal)).toBe(false);
        document.body.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
        expect(pila.wasTopOnPress(modal)).toBe(true);
    });

    it('al vaciarse deja de escuchar', () => {
        const quitar = vi.spyOn(window, 'removeEventListener');
        const a = capa();
        pila.push(a);
        pila.push(a);
        pila.remove(a);

        expect(quitar.mock.calls.map(([tipo]) => tipo)).toEqual(['keydown', 'pointerdown']);
        escape();
        expect(a.onEscape).not.toHaveBeenCalled();
    });
});
