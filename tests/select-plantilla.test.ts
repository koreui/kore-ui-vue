import type { VueWrapper } from '@vue/test-utils';
import { nextTick } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { montar } from './helpers';
import Plantilla from './select-plantilla.vue';

/** Con `generic`, una prop puede compilarse sin `type: Boolean`: `multiple` a secas llegaría como `''`. */
let w: VueWrapper;
const v = () => (w.vm as unknown as { v: { varios: string[]; uno: string; nativo: string[] } }).v;
const abiertos = () => Array.from(document.querySelectorAll<HTMLElement>('[data-kore-layer]')).filter((p) => p.style.display !== 'none');
const opciones = () => Array.from(abiertos()[0]?.querySelectorAll<HTMLElement>('[role="option"]') ?? []);
const asentar = async () => {
    for (let i = 0; i < 6; i++) await nextTick();
};

async function abrir(id: string) {
    await w.get(`[id="${id}"]`).trigger('click');
    await asentar();
}

beforeEach(() => {
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
    w = montar(Plantilla).wrapper;
});
afterEach(() => w.unmount());

describe('KoreSelect · atributos sin valor en una plantilla', () => {
    it('multiple guarda una lista y no cierra al elegir', async () => {
        await abrir('varios');
        opciones()[0]!.click();
        await asentar();
        opciones()[1]!.click();
        await asentar();

        expect(v().varios).toEqual(['prensa', 'radio']);
        expect(abiertos()).toHaveLength(1);
        expect(w.findAll('[data-kore-chip]')).toHaveLength(2);
        expect(w.find('button[aria-label="Limpiar"]').exists()).toBe(true);
    });

    it('searchable, creatable, select-all y virtual quedan encendidos', async () => {
        await abrir('varios');
        const panel = abiertos()[0]!;
        const buscador = panel.querySelector('input')!;
        expect(panel.querySelector('button')!.textContent!.trim()).toBe('Seleccionar todo');
        // Con tres opciones, «auto» no numeraría.
        expect(opciones()[0]!.getAttribute('aria-setsize')).toBe('3');

        buscador.value = 'web';
        buscador.dispatchEvent(new Event('input'));
        await asentar();
        expect(opciones().map((o) => o.textContent!.trim())).toEqual(['Crear «web»']);
    });

    it('sin escribirlos, los valores de fábrica', async () => {
        await abrir('uno');
        const panel = abiertos()[0]!;
        expect(panel.querySelector('input, button')).toBeNull();
        expect(opciones()[0]!.getAttribute('aria-setsize')).toBeNull();
        opciones()[2]!.click();
        await asentar();

        expect(v().uno).toBe('tele');
        expect(abiertos()).toHaveLength(0);
        expect(w.get('#uno').element.parentElement!.querySelectorAll('button')).toHaveLength(1);
    });

    it('native, grouped, clearable, disabled, readonly y required', async () => {
        const nativo = w.get<HTMLSelectElement>('select#nativo');
        await nativo.setValue(['prensa', 'tele']);
        expect(v().nativo).toEqual(['prensa', 'tele']);

        expect(w.get('#apagado').attributes('disabled')).toBeDefined();
        expect(w.get('#lectura').attributes()).toMatchObject({ 'aria-readonly': 'true', 'aria-required': 'true' });
        expect(Array.from(new FormData(w.get('form').element as HTMLFormElement).keys())).toEqual(['lectura']);
        expect(w.get('#limpiar').element.parentElement!.querySelector('button[aria-label="Limpiar"]')).not.toBeNull();

        await abrir('grupos');
        const grupos = abiertos()[0]!.querySelectorAll('[role="group"]');
        expect(Array.from(grupos, (g) => g.getAttribute('aria-label'))).toEqual(['A', 'B']);
    });
});
