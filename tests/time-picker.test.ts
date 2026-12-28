import { afterEach, describe, expect, it, vi } from 'vitest';
import { enableAutoUnmount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { KoreTimePicker } from '../src';
import { hidratar, montar } from './helpers';

// Un panel que siguiera abierto atendería el Escape del siguiente test.
enableAutoUnmount(afterEach);

afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
});

function crear(props: Record<string, unknown> = {}) {
    const emitidos: unknown[] = [];
    const { wrapper } = montar(KoreTimePicker, {
        props: {
            label: 'Hora de entrada',
            ...props,
            'onUpdate:modelValue': (valor: unknown) => {
                emitidos.push(valor);
                void wrapper.setProps({ modelValue: valor });
            },
        },
    });
    return { wrapper, emitidos, control: () => wrapper.get<HTMLInputElement>('[role="combobox"]') };
}

const parte = (nombre: 'hour' | 'minute') => document.querySelector<HTMLInputElement>(`[data-part="${nombre}"]`)!;
const boton = (nombre: string) => [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === nombre || b.textContent!.trim().startsWith(nombre))!;
const pulsar = async (el: HTMLElement) => {
    el.click();
    await nextTick();
};
const abrir = async (c: ReturnType<typeof crear>) => {
    await c.control().trigger('click');
    await nextTick();
};
const escribir = async (el: HTMLInputElement, texto: string) => {
    el.value = texto;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    await nextTick();
};

describe('KoreTimePicker', () => {
    it('sin valor no inventa las 00:00: la primera pulsación pone la hora de partida', async () => {
        const c = crear({ defaultTime: '08:30' });
        await abrir(c);
        expect(document.activeElement).toBe(parte('hour'));
        expect(parte('hour').value).toBe('');
        await pulsar(boton('Subir la hora'));
        await pulsar(boton('Subir la hora'));
        await pulsar(boton('Bajar los minutos'));
        expect(c.emitidos).toEqual(['08:30', '09:30', '09:29']);
        expect(c.control().text()).toBe('09:29');
    });

    it('en 12 horas guarda siempre 24', async () => {
        const c = crear({ timeFormat: '12', modelValue: '11:15:00' });
        expect(c.control().text()).toBe('11:15 AM');
        await abrir(c);
        await pulsar(boton('Subir la hora'));
        expect(c.emitidos.at(-1)).toBe('12:15');
        expect(c.control().text()).toBe('12:15 PM');
        await pulsar(boton('PM'));
        expect(c.emitidos.at(-1)).toBe('00:15');
        await escribir(parte('hour'), '3');
        expect(c.emitidos.at(-1)).toBe('03:15');
        await escribir(parte('hour'), '15');
        expect(c.emitidos.at(-1)).toBe('15:15');
    });

    it('teclear las cifras pasa de la hora al minuto', async () => {
        const c = crear();
        await abrir(c);
        await escribir(parte('hour'), '1');
        expect(c.emitidos).toEqual([]);
        await escribir(parte('hour'), '14');
        expect(c.emitidos).toEqual(['14:00']);
        expect(document.activeElement).toBe(parte('minute'));
        await escribir(parte('minute'), '4');
        await escribir(parte('minute'), '45');
        expect(c.emitidos.at(-1)).toBe('14:45');
        await escribir(parte('minute'), '99');
        expect(c.emitidos).toHaveLength(2);
        expect(parte('minute').value).toBe('45');
    });

    it('paso y límites', async () => {
        const c = crear({ modelValue: '17:45', minuteStep: 15, minTime: '09:00', maxTime: '18:00' });
        await abrir(c);
        await pulsar(boton('Subir la hora'));
        expect(c.emitidos.at(-1)).toBe('18:00');
        await pulsar(boton('Subir los minutos'));
        expect(c.emitidos).toHaveLength(1);
        await pulsar(boton('Subir la hora'));
        expect(c.emitidos.at(-1)).toBe('09:00');
        await escribir(parte('minute'), '22');
        expect(c.emitidos.at(-1)).toBe('09:15');
    });

    it('mantener pulsado repite y para al soltar', async () => {
        vi.useFakeTimers();
        const c = crear({ modelValue: '10:00' });
        await abrir(c);
        const subir = boton('Subir los minutos');
        subir.dispatchEvent(new MouseEvent('pointerdown', { button: 0, bubbles: true }));
        await vi.advanceTimersByTimeAsync(400 + 75 * 3);
        subir.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));
        const total = c.emitidos.length;
        expect(c.emitidos.at(-1)).toBe('10:04');
        await vi.advanceTimersByTimeAsync(1000);
        expect(c.emitidos).toHaveLength(total);
    });

    it('«Ahora» respeta el paso y los límites', async () => {
        vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 2, 12, 10, 22) });
        const c = crear({ now: true, minuteStep: 15 });
        await abrir(c);
        await pulsar(boton('Ahora'));
        expect(c.emitidos).toEqual(['10:15']);
        expect(document.activeElement).toBe(c.control().element);
    });

    it('escribirla y limpiarla', async () => {
        const c = crear({ manualInput: true, clearable: true, modelValue: '', maxTime: '20:00' });
        const salir = async (texto: string) => {
            c.control().element.focus();
            await escribir(c.control().element, texto);
            c.control().element.blur();
            await nextTick();
        };
        await salir('9:05 pm');
        expect(c.emitidos).toEqual([]);
        await salir('7:05 pm');
        expect(c.emitidos).toEqual(['19:05']);
        await c.wrapper.get('[aria-label="Limpiar"]').trigger('click');
        expect(c.emitidos.at(-1)).toBe('');
    });

    it('se envía en un formulario, sin props sueltas en el HTML, y se hidrata', async () => {
        const c = crear({ name: 'entrada', modelValue: '09:00', minuteStep: 5, 'data-x': '1' });
        expect(c.wrapper.get('input[type="hidden"]').attributes()).toMatchObject({ name: 'entrada', value: '09:00' });
        expect(Object.keys(c.wrapper.get('[data-x]').attributes()).sort()).toEqual(['class', 'data-x']);
        await hidratar(KoreTimePicker, { label: 'Hora', modelValue: '21:00', timeFormat: '12' });
    });

    it('AM/PM no cambia la hora si la otra mitad está fuera de los límites', async () => {
        const c = crear({ timeFormat: '12', minTime: '13:00', maxTime: '20:00', modelValue: '14:30' });
        await abrir(c);
        await pulsar(boton('PM'));
        expect(c.emitidos).toEqual([]);
    });

    it('los límites admiten segundos y horas de una cifra', async () => {
        const c = crear({ minTime: '9:00', maxTime: '18:00:00', modelValue: '17:00' });
        await abrir(c);
        await pulsar(boton('Subir la hora'));
        await pulsar(boton('Subir la hora'));
        expect(c.emitidos).toEqual(['18:00', '09:00']);
    });
});
