import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { KoreNumber } from '../src';
import { createNumberFormat, currencyDecimals, decimalsOf, parseNumber, roundTo } from '../src/utils/number';
import { hidratar, montar } from './helpers';

const crear = (props: Record<string, unknown> = {}, kore = {}) => {
    const { wrapper } = montar(KoreNumber, { props, kore });
    const campo = wrapper.get<HTMLInputElement>('[role=spinbutton]');
    return {
        wrapper,
        campo,
        ver: () => campo.element.value,
        oculto: () => wrapper.get<HTMLInputElement>('input[type=hidden]').element.value,
        emitido: () => (wrapper.emitted('update:modelValue') ?? []).flat(),
        teclear: async (texto: string) => {
            campo.element.focus();
            await nextTick();
            campo.element.value = texto;
            await campo.trigger('input');
        },
        salir: async () => {
            campo.element.blur();
            await nextTick();
            await nextTick();
        },
        boton: (nombre: string) => wrapper.get<HTMLButtonElement>(`button[aria-label="${nombre}"]`),
    };
};

describe('leer números', () => {
    it.each([
        ['1234,5', ',', 1234.5],
        ['1.234,50', ',', 1234.5],
        ['1,234.50', ',', 1234.5],
        ['12.5', ',', 12.5],
        ['1.234', ',', 1234],
        ['0.234', ',', 0.234],
        ['1.234.567', ',', 1234567],
        ['1.234', '.', 1.234],
        ['1,234', '.', 1234],
        ['12,5', '.', 12.5],
        ['1 234,5 €', ',', 1234.5],
        ['1’234.50', '.', 1234.5],
        ['B/.1,234.50', '.', 1234.5],
        ['1.234,50 kr.', ',', 1234.5],
        ['.5', '.', 0.5],
        ['5,', ',', 5],
        ['-3', '.', -3],
        ['−3', '.', -3],
        ['-1.234,5 €', ',', -1234.5],
        ['(1,234.50)', '.', -1234.5],
        ['１２', '.', 12],
        ['١٢٣٫٥', '.', 123.5],
        ['۱۲', ',', 12],
        ['1e5', '.', 100000],
        ['1.5E-3', ',', 0.0015],
        ['abc', '.', null],
        ['', '.', null],
        ['-', '.', null],
    ])('%j con decimal «%s» es %j', (texto, decimal, esperado) => {
        expect(parseNumber(texto, decimal)).toBe(esperado);
    });

    it('lo que se pinta se vuelve a leer igual, en cualquier idioma y moneda', () => {
        for (const locale of ['es', 'es-MX', 'en-US', 'de-CH', 'fr-FR', 'sv-SE', 'da-DK', 'pt-BR', 'en-IN', 'ar-EG', 'es-PA', 'ja-JP']) {
            for (const currency of [undefined, 'EUR', 'USD', 'DKK', 'PAB', 'CHF']) {
                const f = createNumberFormat({ locale, currency, precision: 2, grouping: true });
                for (const n of [0, 0.5, 12.34, -1234.5, 1234567.89]) {
                    expect([locale, currency, f.parse(f.display(n))]).toEqual([locale, currency, n]);
                    expect([locale, f.parse(f.edit(n))]).toEqual([locale, n]);
                }
            }
        }
    });

    it('redondea sin el error de la coma flotante', () => {
        expect([roundTo(1.005, 2), roundTo(0.1 + 0.2, 10), roundTo(-1.5, 0), roundTo(1e21, 2), roundTo(1e-7, 2)]).toEqual([1.01, 0.3, -2, 1e21, 0]);
        expect([decimalsOf(0.001), decimalsOf(5), decimalsOf(1e-7), decimalsOf(1.5e-7)]).toEqual([3, 0, 7, 8]);
        expect(['EUR', 'JPY', 'KWD'].map(currencyDecimals)).toEqual([2, 0, 3]);
    });
});

describe('KoreNumber', () => {
    it('entrega número o null, y acepta una cadena del servidor sin tocarla al pasar', async () => {
        const n = crear({ modelValue: '12.50', step: 0.01 });
        expect(n.ver()).toBe('12,5');
        await n.teclear('12,5');
        await n.salir();
        expect(n.emitido()).toEqual([]);
        await n.teclear('7,25');
        expect(n.emitido()).toEqual([7.25]);
        await n.teclear('');
        expect(n.emitido()).toEqual([7.25, null]);
    });

    it('no reescribe lo que se teclea, y al salir lo formatea', async () => {
        const n = crear({ modelValue: null, step: 0.5 });
        await n.teclear('1,');
        expect([n.ver(), n.emitido()]).toEqual(['1,', [1]]);
        await n.teclear('1,50');
        expect(n.ver()).toBe('1,50');
        await n.salir();
        expect(n.ver()).toBe('1,5');
    });

    it('los límites se aplican al salir o con Intro, no a media cifra', async () => {
        const n = crear({ modelValue: null, min: 10, max: 99 });
        await n.teclear('1');
        expect(n.ver()).toBe('1');
        await n.salir();
        expect([n.ver(), n.emitido().at(-1)]).toEqual(['10', 10]);
        await n.teclear('500');
        await n.campo.trigger('keydown', { key: 'Enter' });
        expect([n.ver(), n.emitido().at(-1)]).toEqual(['99', 99]);
    });

    it('un valor fuera de límites o con más decimales no cambia por pasar por el campo', async () => {
        const n = crear({ modelValue: 500.129, max: 99, step: 0.01 });
        n.campo.element.focus();
        await n.salir();
        expect(n.emitido()).toEqual([]);
    });

    it('texto que no es un número se borra al salir', async () => {
        const n = crear({ modelValue: null });
        await n.teclear('abc');
        await n.salir();
        expect(n.ver()).toBe('');
    });

    it('no deja teclear letras, ni el signo con mínimo cero', () => {
        const pulsar = (props: object, data: string) => {
            const evento = new InputEvent('beforeinput', { data, inputType: 'insertText', cancelable: true, bubbles: true });
            crear({ ...props }).campo.element.dispatchEvent(evento);
            return !evento.defaultPrevented;
        };
        expect(['5', 'e', ',', '-'].map((t) => pulsar({}, t))).toEqual([true, false, true, true]);
        expect(['.', ',', '-'].map((t) => pulsar({ step: 0.5, min: 0 }, t))).toEqual([true, true, false]);
        // De golpe (autocompletado, dictado) sí: se limpia al salir.
        expect(pulsar({}, '1.234 €')).toBe(true);
        expect(pulsar({ mode: 'currency' }, ',')).toBe(true);
        expect(pulsar({ mode: 'currency', precision: 0 }, ',')).toBe(true);
    });

    it('las flechas, Re Pág y Av Pág cambian el valor dentro de los límites', async () => {
        const n = crear({ modelValue: 5, max: 20, min: 0 });
        n.campo.element.focus();
        for (const key of ['ArrowUp', 'ArrowDown', 'PageUp', 'PageUp', 'ArrowUp', 'PageDown', 'PageDown', 'ArrowDown']) await n.campo.trigger('keydown', { key });
        expect(n.emitido()).toEqual([6, 5, 15, 20, 10, 0]);
        expect(n.ver()).toBe('0');
    });

    it('vacío, sumar y restar arrancan del mínimo, o de cero', async () => {
        for (const [props, esperado] of [[{}, 0], [{ min: 3 }, 3], [{ max: -2 }, -2]] as const) {
            for (const nombre of ['Sumar', 'Restar']) {
                const n = crear({ modelValue: null, ...props });
                await n.boton(nombre).trigger('click');
                expect(n.emitido()).toEqual([esperado]);
            }
        }
    });

    it('un paso decimal no acumula error', async () => {
        const n = crear({ modelValue: 0.1, step: 0.1 });
        await n.boton('Sumar').trigger('click');
        await n.boton('Sumar').trigger('click');
        expect(n.emitido()).toEqual([0.2, 0.3]);
    });

    it('en moneda pinta el formato, y al entrar deja solo las cifras', async () => {
        const n = crear({ modelValue: 1234.5, mode: 'currency', currency: 'MXN', locale: 'es-MX' });
        expect(n.ver()).toBe('$1,234.50');
        expect(n.campo.attributes('aria-valuetext')).toBe('$1,234.50');
        n.campo.element.focus();
        await nextTick();
        expect(n.ver()).toBe('1234.5');
        await n.salir();
        expect(n.ver()).toBe('$1,234.50');
    });

    it('la moneda y el idioma de fábrica salen de la configuración', () => {
        expect(crear({ modelValue: 5, mode: 'currency' }, { form: { number: { currency: 'EUR', locale: 'de-DE' } } }).ver()).toMatch(/^5,00\s€$/);
        expect(crear({ modelValue: 1.5, step: 0.5 }, { locale: 'en' }).ver()).toBe('1.5');
        expect(crear({ modelValue: 1500, mode: 'currency', currency: 'JPY', locale: 'en-US' }).ver()).toBe('¥1,500');
    });

    it('el borde es del grupo; sin controles ni adornos, del campo', () => {
        const con = crear({ error: 'No' });
        expect(con.campo.classes()).not.toContain('kore-control');
        expect(con.wrapper.get('.kore-control').classes()).toContain('kore-invalid');
        const sin = crear({ controls: false });
        expect(sin.campo.classes()).toContain('kore-control');
        expect(sin.wrapper.findAll('button')).toHaveLength(0);
        expect(crear({ controls: false, suffix: 'kg' }).wrapper.text()).toContain('kg');
    });

    it('solo lectura y deshabilitado paran también los botones y las flechas', async () => {
        for (const props of [{ readonly: true }, { disabled: true }]) {
            const n = crear({ modelValue: 5, ...props });
            expect([n.boton('Sumar').element.disabled, n.boton('Restar').element.disabled]).toEqual([true, true]);
            await n.campo.trigger('keydown', { key: 'ArrowUp' });
            expect(n.emitido()).toEqual([]);
        }
    });

    it('envía el número sin formato con su nombre', () => {
        const n = crear({ modelValue: 1234.5, mode: 'currency', name: 'importe' });
        expect(n.wrapper.get('input[name=importe]').attributes('type')).toBe('hidden');
        expect(n.wrapper.findAll('[name]')).toHaveLength(1);
        expect(n.oculto()).toBe('1234.5');
    });

    it('se hidrata sin avisos', async () => {
        const { html } = await hidratar(KoreNumber, { modelValue: 1234.5, mode: 'currency', label: 'Importe', min: 0 });
        expect(html).toContain('aria-valuenow="1234.5"');
    });

    describe('botón mantenido', () => {
        beforeEach(() => void vi.useFakeTimers());
        afterEach(() => void vi.useRealTimers());
        const pulsar = (el: Element, tipo: string) => el.dispatchEvent(new MouseEvent(tipo, { bubbles: true, button: 0 }));

        it('repite tras 400 ms, para al soltar y no cuenta dos veces el clic', async () => {
            const n = crear({ modelValue: 0 });
            const mas = n.boton('Sumar').element;
            pulsar(mas, 'pointerdown');
            expect(n.emitido()).toEqual([1]);
            await vi.advanceTimersByTimeAsync(400 + 75 * 2);
            pulsar(mas, 'pointerup');
            mas.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
            await vi.advanceTimersByTimeAsync(1000);
            expect(n.emitido()).toEqual([1, 2, 3]);
        });

        it('se detiene en el límite y al desmontar', async () => {
            const n = crear({ modelValue: 0, max: 2 });
            pulsar(n.boton('Sumar').element, 'pointerdown');
            await vi.advanceTimersByTimeAsync(2000);
            expect(n.emitido()).toEqual([1, 2]);
            // Apagado sin `disabled`, que se llevaría el foco.
            expect([n.boton('Sumar').attributes('aria-disabled'), n.boton('Sumar').element.disabled]).toEqual(['true', false]);
            expect(vi.getTimerCount()).toBe(0);

            const otro = crear({ modelValue: 0 });
            pulsar(otro.boton('Sumar').element, 'pointerdown');
            otro.wrapper.unmount();
            expect(vi.getTimerCount()).toBe(0);
        });
    });
});
