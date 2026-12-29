import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFocusTrap, focusableWithin, type FocusTrap } from '../src/utils/focus-trap';

const traps: FocusTrap[] = [];
const el = (id: string) => document.getElementById(id)!;
const foco = () => document.activeElement!.id;
const frame = () => new Promise((r) => requestAnimationFrame(r));

function trap(id: string): FocusTrap {
    const t = createFocusTrap(el(id));
    traps.push(t);
    return t;
}

function tab(shift = false): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: shift, bubbles: true, cancelable: true });
    document.dispatchEvent(event);
    return event;
}

beforeEach(() => {
    // jsdom dice ser Safari, donde el tabulador se da a mano.
    vi.spyOn(navigator, 'vendor', 'get').mockReturnValue('Google Inc.');
    // jsdom no calcula layout: offsetParent es null para todo.
    Object.defineProperty(HTMLElement.prototype, 'offsetParent', {
        configurable: true,
        get(this: HTMLElement) { return this.hidden ? null : this.parentNode; },
    });
    document.body.innerHTML = `
        <button id="fuera"></button>
        <div id="panel" data-kore-layer tabindex="-1"><button id="uno"></button><input id="dos"><button id="tres"></button></div>
        <div id="otro" data-kore-layer tabindex="-1"><button id="cuatro"></button><button id="cinco"></button></div>
        <div id="lista" data-kore-layer><button id="opcion"></button></div>`;
});

// Sin desactivar, el escucha se queda en el documento.
afterEach(() => traps.splice(0).reverse().forEach((t) => t.deactivate()));

describe('trampa de foco', () => {
    it('da la vuelta en los extremos y no toca el resto', () => {
        trap('panel').activate();
        el('tres').focus();
        expect(tab().defaultPrevented).toBe(true);
        expect(foco()).toBe('uno');
        expect(tab(true).defaultPrevented).toBe(true);
        expect(foco()).toBe('tres');
        el('dos').focus();
        expect(tab().defaultPrevented).toBe(false);
    });

    it('recupera el foco perdido, pero no se lo quita a una capa suelta', () => {
        trap('panel').activate();
        el('fuera').focus();
        tab();
        expect(foco()).toBe('uno');
        el('opcion').focus();
        expect(tab().defaultPrevented).toBe(false);
        expect(foco()).toBe('opcion');
    });

    it('enfoca al abrir, salvo que el foco ya esté dentro', async () => {
        const t = trap('panel');
        t.activate(el('tres'));
        await frame();
        expect(foco()).toBe('tres');
        t.deactivate();
        t.activate();
        el('dos').focus();
        await frame();
        expect(foco()).toBe('dos');
    });

    it('insiste si en el primer frame el panel todavía no se puede enfocar', async () => {
        const uno = el('uno');
        const enfocar = uno.focus;
        uno.focus = () => { uno.focus = enfocar; };
        trap('panel').activate(() => uno);
        await frame();
        expect(foco()).not.toBe('uno');
        await frame();
        expect(foco()).toBe('uno');
    });

    it('devuelve el foco y deja de escuchar', () => {
        el('fuera').focus();
        const t = trap('panel');
        t.activate();
        t.activate();
        el('tres').focus();
        t.deactivate();
        expect(foco()).toBe('fuera');
        expect(tab().defaultPrevented).toBe(false);
    });

    it('se le puede decir a quién devolverlo, o que no lo mueva', () => {
        el('fuera').focus();
        const t = trap('panel');
        t.activate();
        el('uno').focus();
        t.deactivate(el('opcion'));
        expect(foco()).toBe('opcion');
        t.activate();
        el('uno').focus();
        t.deactivate(false);
        expect(foco()).toBe('uno');
    });

    it('con dos paneles manda el de arriba, aunque el foco esté en ninguna parte', () => {
        trap('panel').activate();
        trap('otro').activate();
        tab();
        expect(foco()).toBe('cuatro');
        // El de debajo es otra capa, pero no está encima: hay que salir de él.
        el('uno').focus();
        tab();
        expect(foco()).toBe('cuatro');
    });

    it('si se cierra primero el de abajo, el de arriba devuelve el foco al origen', () => {
        el('fuera').focus();
        const [a, b] = [trap('panel'), trap('otro')];
        a.activate();
        el('dos').focus();
        b.activate();
        el('cuatro').focus();
        a.deactivate();
        expect(foco()).toBe('cuatro');
        b.deactivate();
        expect(foco()).toBe('fuera');
    });

    it('si el disparador ya no existe, el foco queda en el panel de debajo', () => {
        const [a, b] = [trap('panel'), trap('otro')];
        a.activate();
        el('dos').focus();
        b.activate();
        el('cuatro').focus();
        el('dos').remove();
        b.deactivate();
        expect(foco()).toBe('panel');
    });

    it('solo cuenta lo que el tabulador alcanza de verdad', () => {
        el('panel').innerHTML = `
            <button id="si"></button><button tabindex="-1"></button><button disabled></button><button hidden></button>
            <fieldset disabled><input></fieldset><div inert><button></button></div><input type="hidden">
            <button style="visibility: hidden"></button><div id="tambien" tabindex="0"></div>`;
        expect(focusableWithin(el('panel')).map((e) => e.id)).toEqual(['si', 'tambien']);
    });
});
