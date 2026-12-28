import { enableAutoUnmount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';
import { KoreColorPicker } from '../src';
import { isLight, parseHex } from '../src/utils/color';
import { hidratar, montar } from './helpers';

enableAutoUnmount(afterEach);
afterEach(() => void (document.body.innerHTML = ''));

function crear(props: Record<string, unknown> = {}) {
    const emitidos: unknown[] = [];
    const { wrapper } = montar(KoreColorPicker, {
        props: {
            label: 'Color',
            ...props,
            'onUpdate:modelValue': (valor: unknown) => {
                emitidos.push(valor);
                void wrapper.setProps({ modelValue: valor });
            },
        },
    });
    return { wrapper, emitidos };
}

const campo = () => document.querySelector<HTMLElement>('[role=combobox]')!;
const muestra = (nombre: string) => document.querySelector<HTMLButtonElement>(`button[aria-label="${nombre}"]`)!;
const propio = () => document.querySelector<HTMLInputElement>('[aria-label="Color personalizado"]')!;
const boton = (texto: string) => [...document.querySelectorAll('button')].find((b) => b.textContent!.trim() === texto)!;
const espera = async () => {
    await nextTick();
    await nextTick();
};
const pulsar = async (el: HTMLElement) => {
    el.click();
    await espera();
};
const tecla = async (key: string) => {
    const evento = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    document.activeElement!.dispatchEvent(evento);
    await espera();
    return evento;
};
const escribir = async (texto: string) => {
    propio().focus();
    propio().value = texto;
    propio().dispatchEvent(new InputEvent('input', { bubbles: true }));
    await nextTick();
};

describe('hexadecimales', () => {
    it.each([
        ['#ABC', '#aabbcc'],
        ['3b82f6', '#3b82f6'],
        ['#12345', null],
        ['red', null],
        [null, null],
    ])('%s', (entrada, salida) => expect(parseHex(entrada)).toBe(salida));

    it('contraste de la marca', () => expect(['#ffffff', '#eab308', '#000', '#3b82f6'].map(isLight)).toEqual([true, true, false, false]));
});

describe('KoreColorPicker', () => {
    it('elige de la paleta, cierra y devuelve el foco', async () => {
        const { emitidos } = crear();
        expect(campo().textContent!.trim()).toBe('Elegir color');
        await pulsar(campo());
        expect(document.activeElement).toBe(muestra('#ef4444'));
        await pulsar(muestra('#3b82f6'));
        expect(emitidos).toEqual(['#3b82f6']);
        expect(campo().getAttribute('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(campo());
        expect(campo().textContent!.trim()).toBe('#3b82f6');
        expect(campo().querySelector<HTMLElement>('[data-kore-color]')!.style.backgroundColor).toBe('rgb(59, 130, 246)');
    });

    it('colores con nombre; el valor sale como está en la paleta', async () => {
        const { emitidos } = crear({ colors: [{ value: '#1A1A2E', label: 'Noche' }, '#e94560'], modelValue: '#1a1a2e' });
        expect(campo().textContent!.trim()).toBe('Noche');
        await pulsar(campo());
        expect(muestra('Noche').getAttribute('aria-pressed')).toBe('true');
        await pulsar(muestra('Noche'));
        expect(emitidos).toEqual(['#1A1A2E']);
    });

    it('las flechas recorren la cuadrícula y solo hay una parada de tabulador', async () => {
        crear({ inline: true, columns: 4 });
        muestra('#ef4444').focus();
        expect((await tecla('ArrowDown')).defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(muestra('#84cc16'));
        await tecla('ArrowRight');
        await tecla('ArrowUp');
        expect(document.activeElement).toBe(muestra('#f97316'));
        await tecla('ArrowUp');
        expect(document.activeElement).toBe(muestra('#f97316'));
        await tecla('End');
        expect(document.activeElement).toBe(muestra('#475569'));
        expect(document.querySelectorAll('[role=group] [role=group] [tabindex="0"]')).toHaveLength(1);
    });

    it('un color propio se normaliza; uno que no vale se marca', async () => {
        const { emitidos } = crear({ inline: true });
        await escribir('#12');
        expect((await tecla('Enter')).defaultPrevented).toBe(true);
        expect([emitidos, propio().getAttribute('aria-invalid')]).toEqual([[], 'true']);
        await escribir('ABC');
        expect(propio().hasAttribute('aria-invalid')).toBe(false);
        await pulsar(boton('Aplicar'));
        expect([emitidos, propio().value]).toEqual([['#aabbcc'], '#aabbcc']);
    });

    it('cerrar sin aplicar olvida lo escrito', async () => {
        const { emitidos } = crear({ modelValue: '#000000' });
        await pulsar(campo());
        await escribir('#ffffff');
        await tecla('Escape');
        await pulsar(campo());
        expect([emitidos, propio().value]).toEqual([[], '#000000']);
    });

    it('limpiar conserva el vacío que había', async () => {
        for (const [vacio, inline] of [['', false], [null, false], [null, true]] as const) {
            const { wrapper, emitidos } = crear({ modelValue: vacio, inline });
            await wrapper.setProps({ modelValue: '#000000' });
            await pulsar(inline ? boton('Limpiar') : muestra('Limpiar'));
            expect(emitidos).toEqual([vacio]);
            wrapper.unmount();
        }
    });

    it('allowCustom apagado, deshabilitado y solo lectura', async () => {
        const c = crear({ inline: true, allowCustom: false, readonly: true });
        expect(propio()).toBeNull();
        await pulsar(muestra('#ef4444'));
        await c.wrapper.setProps({ readonly: false, disabled: true });
        await pulsar(muestra('#ef4444'));
        expect(c.emitidos).toEqual([]);
        c.wrapper.unmount();
        crear({ readonly: true, modelValue: '#000000' });
        await pulsar(campo());
        expect(document.querySelector('[role=dialog]')).toBeNull();
        expect(muestra('Limpiar')).toBeNull();
    });

    it('se envía, se reinicia y se hidrata', async () => {
        const { wrapper } = crear({ name: 'tono', modelValue: '#000000', 'data-x': '1' });
        expect(wrapper.get('input[type=hidden]').attributes()).toMatchObject({ name: 'tono', value: '#000000' });
        expect(Object.keys(wrapper.get('[data-x]').attributes()).sort()).toEqual(['class', 'data-x']);
        await hidratar(KoreColorPicker, { label: 'Color', modelValue: '#3b82f6', inline: true });
    });
});
