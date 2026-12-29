/** Lo que salió en el segundo repaso contra la demo original. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import {
    KoreChart, KoreChartLine, KoreChartStream, KoreChartTooltip, KoreChartWaterfall, KoreColorPicker, KoreDataTable, KoreDatepicker, KoreInput, KoreNumber, KoreRepeater, KoreSelect, KoreTagInput, KoreTransfer,
} from '../src';
import { textWidth } from '../src/charts/format';
import { montar } from './helpers';

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); document.body.innerHTML = ''; delete document.documentElement.dataset.korePointer; });
const q = <T extends HTMLElement = HTMLElement>(s: string) => document.body.querySelector<T>(s)!;
const m = (c: any, props: Record<string, unknown> = {}, slots: Record<string, any> = {}) => montar(c, { props, slots }).wrapper;
/** Con el `v-model` puesto. */
const con = (c: any, model: string, props: Record<string, unknown>) => {
    const w = m(c, { ...props, [`onUpdate:${model}`]: (v: unknown) => w.setProps({ [model]: v }) });
    return { w, valor: () => (w.props() as any)[model] };
};
const tecla = (el: Element, key: string) => el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

describe('formularios', () => {
    it('un precio con decimales se guarda entero en `KoreRepeater`', async () => {
        const { w, valor } = con(KoreRepeater, 'modelValue', { modelValue: [{ precio: null }], fields: [{ key: 'precio', label: 'Precio', type: 'number' }] });
        const campo = w.get<HTMLInputElement>('input[inputmode]');
        const punto = new InputEvent('beforeinput', { data: '.', inputType: 'insertText', cancelable: true, bubbles: true });
        campo.element.dispatchEvent(punto);
        expect(punto.defaultPrevented).toBe(false);
        campo.element.focus();
        await campo.setValue('9.5');
        campo.element.blur();
        await nextTick();
        expect(valor()).toEqual([{ precio: 9.5 }]);
    });

    it('un contador redondea el decimal, no se lo come', async () => {
        const { w, valor } = con(KoreNumber, 'modelValue', { modelValue: null });
        const campo = w.get<HTMLInputElement>('[role=spinbutton]');
        campo.element.focus();
        await campo.setValue('9,5');
        campo.element.blur();
        await nextTick();
        expect(valor()).toBe(10);
    });

    it('pulsar el prefijo enfoca el campo aunque un antepasado tenga `tabindex`', async () => {
        const w = m({ render: () => h('main', { tabindex: -1 }, h(KoreInput, { prefix: 'https://' })) });
        await w.findAll('span').find((s) => s.text() === 'https://')!.trigger('mousedown');
        expect(document.activeElement).toBe(w.get('input').element);
    });

    it('un campo de solo lectura se distingue de uno que se puede escribir', () => {
        for (const c of [KoreInput, KoreNumber, KoreDatepicker, KoreSelect]) {
            expect(m(c, { readonly: true, options: [] }).html()).toContain('bg-kore-muted/40!');
            expect(m(c, { options: [] }).html()).not.toContain('bg-kore-muted/40!');
        }
    });

    it('Mayús sola no enciende el marco de un panel abierto con el ratón; una flecha, sí', () => {
        m(KoreDatepicker);
        const { dataset } = document.documentElement;
        document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
        tecla(document.body, 'Shift');
        expect(dataset.korePointer).toBe('');
        tecla(document.body, 'ArrowDown');
        expect(dataset.korePointer).toBeUndefined();
    });

    it('cerrar el selector de color del sistema aplica el color', async () => {
        const { w, valor } = con(KoreColorPicker, 'modelValue', { inline: true, modelValue: null });
        const campo = w.get<HTMLInputElement>('input[type=color]');
        campo.element.value = '#336699';
        await campo.trigger('input');
        expect(valor()).toBeNull();
        await campo.trigger('change');
        expect(valor()).toBe('#336699');
    });

    it('las etiquetas conservan el texto de ayuda', () => {
        expect(m(KoreTagInput, { modelValue: ['a'], placeholder: 'Añade otra' }).get('input').attributes('placeholder')).toBe('Añade otra');
    });
});

describe('colecciones', () => {
    it('sin elementos, el aviso de `KoreTransfer` va arriba', () => {
        const w = m(KoreTransfer, { modelValue: [], items: ['a', 'b'] });
        const [llena, vacia] = w.findAll('[role=listbox]');
        expect(llena!.classes()).toContain('flex-1');
        expect(vacia!.classes()).not.toContain('flex-1');
    });
});

describe('gráficos', () => {
    const dato = [{ x: 'a', n: 1 }, { x: 'b', n: 2 }];

    it('con la misma función, uno pide por todos, y se para si se señala cualquiera', async () => {
        vi.useFakeTimers();
        const load = vi.fn();
        const uno = () => h(KoreChart, { data: dato, x: 'x' }, () => [h(KoreChartLine, { y: 'n' }), h(KoreChartTooltip), h(KoreChartStream, { every: '1s', load })]);
        const w = m({ render: () => h('div', [uno(), uno()]) });
        await vi.advanceTimersByTimeAsync(3050);
        expect(load).toHaveBeenCalledTimes(3);

        const segundo = w.findAll('[role=figure]')[1]!.get('[tabindex="0"]');
        await segundo.trigger('focus');
        await segundo.trigger('keydown', { key: 'ArrowRight' });
        await vi.advanceTimersByTimeAsync(3000);
        expect(load).toHaveBeenCalledTimes(3);
        w.unmount();
    });

    it('al irse el que pedía, sigue el otro', async () => {
        vi.useFakeTimers();
        const load = vi.fn();
        const uno = () => montar(KoreChart, { props: { data: dato, x: 'x' }, slots: { default: () => [h(KoreChartLine, { y: 'n' }), h(KoreChartStream, { every: '1s', load })] } as never }).wrapper;
        const [a, b] = [uno(), uno()];
        a.unmount();
        await vi.advanceTimersByTimeAsync(2050);
        expect(load).toHaveBeenCalledTimes(2);
        b.unmount();
        await vi.advanceTimersByTimeAsync(3000);
        expect(load).toHaveBeenCalledTimes(2);
    });

    it('con todas las series apagadas quedan los ejes; sin datos, el aviso', () => {
        const linea = { default: () => h(KoreChartLine, { y: 'n' }) };
        expect(m(KoreChart, { data: dato, x: 'x', hidden: ['n'] }, linea).attributes('data-kore-chart-empty')).toBeUndefined();
        expect(m(KoreChart, { data: [], x: 'x', hidden: ['n'] }, linea).attributes('data-kore-chart-empty')).toBeDefined();
    });

    it('el margen del eje no reserva de más a las letras estrechas', () => {
        expect(textWidth('7 mil')).toBeLessThan(5);
        expect(textWidth('7 mil')).toBeGreaterThan(4);
    });

    it('en una cascada, el punto del tooltip es del color de su barra', async () => {
        const vistos: string[] = [];
        const w = m(KoreChart, { data: [{ x: 'a', n: 5 }, { x: 'b', n: -2 }], x: 'x' }, {
            default: () => [h(KoreChartWaterfall, { y: 'n' }), h(KoreChartTooltip)],
            tooltip: ({ series }: any) => (vistos.push(series[0].color), 'x'),
        });
        const zona = w.get('[tabindex="0"]');
        await zona.trigger('focus');
        await zona.trigger('keydown', { key: 'End' });
        await nextTick();
        expect(vistos.at(-1)).toBe('var(--kore-destructive)');
    });
});

describe('tabla', () => {
    const filas = Array.from({ length: 30 }, (_, i) => ({ id: i + 1, nombre: `N${i}`, correo: 'a', sueldo: 10 }));
    const columnas = [{ key: 'nombre', pinned: 'left' as const, width: 130 }, { key: 'correo', width: 200 }, { key: 'sueldo', type: 'number' as const, editable: true, pinned: 'right' as const, width: 100 }];
    const ancho = (px: number) => vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(px);

    it('en estrecho suelta las columnas fijas que taparían a las demás', async () => {
        const fijas = async (px: number) => {
            ancho(px);
            const w = m(KoreDataTable, { rows: filas, columns: columnas, selectable: true });
            // jsdom no mide: con cualquier ancho, `measure` llega a leer el de la caja.
            vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) { return { width: ({ nombre: 130, correo: 200, sueldo: 100, __select: 48 } as Record<string, number>)[this.dataset.column ?? ''] ?? 0 } as DOMRect; });
            await nextTick(); await nextTick();
            return w.findAll('th[data-pinned]').map((th) => th.attributes('data-column'));
        };
        expect(await fijas(1000)).toEqual(['__select', 'nombre', 'sueldo']);
        expect(await fijas(290)).toEqual(['nombre']);
    });

    it('una letra en una celda numérica no borra el número', async () => {
        const w = m(KoreDataTable, { rows: filas, columns: columnas });
        await w.get('[data-edit]').trigger('click');
        await nextTick();
        const letra = (data: string) => {
            const evento = new InputEvent('beforeinput', { data, inputType: 'insertText', cancelable: true, bubbles: true });
            w.get('td input[inputmode=decimal]').element.dispatchEvent(evento);
            return evento.defaultPrevented;
        };
        expect(['x', '5', '-'].map(letra)).toEqual([true, false, false]);
    });

    it('al quitar la selección, el foco pasa a la casilla de la cabecera', async () => {
        vi.useFakeTimers();
        const w = m(KoreDataTable, { rows: filas, columns: columnas, selectable: true, selected: [1, 2] });
        const quitar = w.findAll<HTMLElement>('button').find((b) => b.text() === 'Quitar la selección')!;
        quitar.element.focus();
        await quitar.trigger('click');
        await vi.advanceTimersByTimeAsync(500);
        expect(document.activeElement).toBe(w.get('thead input[type=checkbox]').element);
    });

    it('guardar una vista con el nombre de otra la sustituye', async () => {
        const { w, valor } = con(KoreDataTable, 'views', { rows: filas, columns: columnas, savedViews: true, views: [] });
        const guardar = async () => {
            await w.findAll('button').find((b) => b.text() === 'Vistas')!.trigger('click');
            await nextTick();
            const campo = q<HTMLInputElement>('form input');
            campo.value = 'Mía';
            campo.dispatchEvent(new Event('input', { bubbles: true }));
            await nextTick();
            q('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
            await nextTick();
            await w.findAll('button').find((b) => b.text() === 'Vistas')!.trigger('click');
        };
        await guardar();
        await guardar();
        expect(valor().map((v: any) => v.name)).toEqual(['Mía']);
    });
});
