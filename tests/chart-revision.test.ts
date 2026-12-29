/** Los fallos que encontró la revisión de los gráficos, uno por uno. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, KeepAlive, nextTick, ref } from 'vue';
import { KoreChart, KoreChartAxisY, KoreChartBar, KoreChartHeatmap, KoreChartLine, KoreChartScatter, KoreChartStream, KoreChartTooltip } from '../src';
import { createChartFormat, decimalsFor } from '../src/charts/format';
import { donutFigure, heatmapFigure } from '../src/charts/figures';
import type { KoreChartFormat, KoreChartMark } from '../src';
import { seriesColor } from '../src/charts/palette';
import { buildPlot, type PlotInput } from '../src/charts/plot';
import { readSpec } from '../src/charts/spec';
import { montar } from './helpers';

const espera = async () => { for (let i = 0; i < 5; i++) await nextTick(); };
const formato = createChartFormat('number', 'es', 'EUR');
const pintar = (data: unknown[], marks: KoreChartMark[], extra: Partial<PlotInput> & { axisX?: object; axisY?: object } = {}) => {
    const { axisX, axisY, ...resto } = extra;
    const spec = { ...readSpec(null, { marks }, resto.isHorizontal ?? false), axisX: axisX ?? {}, axisY: axisY ?? {} };
    return buildPlot({ data, spec, x: 'x', format: formato, xFormat: formato, locale: 'es', timezone: 'UTC', settings: { ticks: 5, xTicks: 6, maxXLabels: 12, barPadding: 0.2 }, ...resto });
};
const filas = (n: number) => Array.from({ length: n }, (_, i) => ({ x: `c${i}`, y: 10 + i * 5 }));
const puntero = (tipo: string, x: number, extra = {}) => new PointerEvent(tipo, { clientX: x, clientY: 50, bubbles: true, pointerId: 1, isPrimary: true, pointerType: 'mouse', button: 0, buttons: 1, ...extra });
/** jsdom no mide nada: la caja del dibujo, de 200 × 100. */
const medir = (raiz: Element, clase = '.kore-chart-plot') => {
    const caja = raiz.querySelector<HTMLElement>(clase)!;
    caja.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100, right: 200, bottom: 100, x: 0, y: 0, toJSON: () => '' });
    caja.setPointerCapture = () => {};
    return caja;
};
const datos = filas(20);
const chart = (props: Record<string, unknown>, hijos: () => unknown = () => h(KoreChartLine, { y: 'y' }), slots = {}) =>
    montar(KoreChart as any, { props: { data: filas(20), x: 'x', ...props }, slots: { default: hijos as any, ...slots } }).wrapper;
const tip = () => document.querySelector('.kore-chart-tooltip');

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

describe('lo que dice un eje', () => {
    const eje = (format: KoreChartFormat, ...ys: number[]) =>
        pintar(ys.map((y, i) => ({ x: `c${i}`, y })), [{ type: 'line', y: 'y' }], { format: createChartFormat(format, 'es', 'EUR') }).valueTicks.map(({ label }) => label);

    it.each<[string, KoreChartFormat, number[]]>([
        ['porcentajes de Intl', { style: 'percent' }, [0.012, 0.03]],
        ['compacto con cifras muy juntas', 'compact', [1_000_000, 1_010_000]],
        ['compacto de Intl', { notation: 'compact' }, [1_000_000, 1_010_000]],
        ['compacto de milésimas', 'compact', [0.001, 0.005]],
    ])('no repite etiquetas: %s', (_, format, ys) => {
        const etiquetas = eje(format, ...ys);
        expect(etiquetas.length).toBeGreaterThan(2);
        expect(new Set(etiquetas).size).toBe(etiquetas.length);
    });

    it('en japonés, donde las magnitudes son otras, tampoco', () => {
        const { tick } = createChartFormat('compact', 'ja', 'JPY');
        expect(tick(100_200_000, 200_000)).not.toBe(tick(100_400_000, 200_000));
    });

    it('un valor pequeño no se escribe como cero', () => {
        expect(decimalsFor([0.0012])).toBe(4);
        expect(decimalsFor([1000, 0.1 + 0.2 - 0.3])).toBe(0);
        const porciento = createChartFormat({ style: 'percent' }, 'es', 'EUR');
        expect(porciento.value(0.012, porciento.decimals([0.012, 0.0149]))).toBe('1,20\u00a0%');
    });

    it('la coma flotante no abre un eje entre dos números iguales', () => {
        expect(eje('number', 0.3, 0.1 + 0.2).every((etiqueta) => etiqueta.length < 6)).toBe(true);
    });
});

describe('fechas raras', () => {
    it.each([['0000-00-00'], ['2026-02-30'], [new Date(NaN)]])('una columna sin ninguna fecha de verdad no tumba la página: %s', (x) => {
        expect(pintar([{ x, y: 3 }], [{ type: 'line', y: 'y' }]).x.kind).toBe('band');
        expect(pintar([{ x, y: 3 }, { x: '2026-01-01', y: 1 }], [{ type: 'line', y: 'y' }]).x.kind).toBe('time');
    });
    it('un número que no cabe en el calendario tampoco', () => {
        expect(() => pintar([{ x: 1e20, y: 3 }, { x: 1e12, y: 3 }], [{ type: 'line', y: 'y' }], { axisX: { scale: 'time' } })).not.toThrow();
    });
    it('medio segundo también tiene etiqueta', () => {
        expect(pintar([{ x: '2026-01-01T10:00:00.200Z', y: 3 }, { x: '2026-01-01T10:00:00.700Z', y: 1 }], [{ type: 'line', y: 'y' }]).xTicks).toHaveLength(1);
    });
    it('tumbadas y en un mapa de calor, se escriben sin la zona de cada máquina', () => {
        const x = new Date('2026-03-05T00:00:00Z');
        const tumbadas = pintar([{ x, y: 3 }, { x: '2026-03-06T00:00:00.000000Z', y: 3 }], [{ type: 'bar', y: 'y' }], { isHorizontal: true });
        expect(tumbadas.bandTicks.map(({ label }) => label)).toEqual(['5 mar 2026', '6 mar 2026']);
        expect(pintar([{ x, y: 3 }], [{ type: 'bar', y: 'y' }], { axisX: { scale: 'band' } }).xTicks[0]!.label).toBe('5 mar 2026');
        const mapa = heatmapFigure({ data: [{ x, y: 0, f: 'a' }], x: 'x', y: 'y', format: formato, locale: 'es', timezone: 'UTC' }, { row: 'f' })!;
        expect(mapa.cols).toEqual(['5 mar 2026']);
        expect(mapa.cells[0]!.value).toBe(0);
    });
});

describe('series', () => {
    it('una nube no repite el color de una línea', () => {
        const { marks } = readSpec(null, { marks: [{ type: 'line', y: 'a' }, { type: 'scatter', y: 'b' }, { type: 'bar', y: 'c' }] }, false);
        expect(new Set(marks.map(({ cssColor }) => cssColor)).size).toBe(3);
    });
    it('un color no puede pedir nada por la red', () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        for (const color of ['url(https://x.test/a.png)', 'var(--x, url(https://x.test))', 'image-set("a.png" 1x)', 'color-mix(in srgb, u\\72l(x), red)']) expect(seriesColor(1, color)).toBe('var(--kore-chart-1)');
        for (const color of ['oklch(0.7 0.1 200)', 'var(--mio)', 'color-mix(in oklch, var(--a) 14%, transparent)', 'rgb(from var(--a) r g calc(b * 2))']) expect(seriesColor(1, color)).toBe(color);
    });
    it('el total de un donut lleva sus decimales', () => {
        const { totalLabel } = donutFigure({ data: [{ x: 'a', y: 12.5 }, { x: 'b', y: 7.25 }], x: 'x', y: 'y', format: formato, locale: 'es', timezone: 'UTC' }, {}, 'Otros');
        expect(totalLabel).toBe('19,75');
    });
    it('las etiquetas de los bordes, corridas hacia dentro, no pisan a la siguiente', () => {
        const { xTicks } = pintar(filas(20), [{ type: 'line', y: 'y' }]);
        const cajas = xTicks.map(({ pos, room }) => { const de = Math.max(0, Math.min(100 - room, pos - room / 2)); return [de, de + room]; });
        for (let i = 1; i < cajas.length; i++) expect(cajas[i]![0]).toBeGreaterThan(cajas[i - 1]![1]!);
    });
});

describe('datos en directo', () => {
    const reloj = (data: unknown[], hijo: () => unknown, props = {}) => {
        vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
        const load = vi.fn();
        const w = chart({ data, ...props }, () => [hijo(), h(KoreChartStream, { every: 100, load })]);
        const cargas = async () => { load.mockClear(); await vi.advanceTimersByTimeAsync(300); return load.mock.calls.length; };
        return { w, cargas };
    };

    it('quedarse sin datos mientras se señala no los para', async () => {
        const { w, cargas } = reloj(filas(5), () => [h(KoreChartLine, { y: 'y' }), h(KoreChartTooltip)]);
        medir(w.element).dispatchEvent(puntero('pointermove', 100, { buttons: 0 }));
        await espera();
        expect(await cargas()).toBe(0);
        await w.setProps({ data: [] });
        expect(await cargas()).toBe(3);
        await w.setProps({ data: filas(5) });
        expect(await cargas()).toBe(3);
    });

    it('un mapa de calor que se vacía, tampoco', async () => {
        const { w, cargas } = reloj([{ x: 'a', f: 'b', y: 1 }], () => h(KoreChartHeatmap, { y: 'y', row: 'f' }));
        w.element.querySelector('[data-cell]')!.dispatchEvent(puntero('pointermove', 1));
        await espera();
        expect(await cargas()).toBe(0);
        await w.setProps({ data: [] });
        expect(await cargas()).toBe(3);
    });

    it('ni perder la barra de zoom a mitad de arrastre', async () => {
        const { w, cargas } = reloj(filas(20), () => h(KoreChartLine, { y: 'y' }), { zoom: true });
        medir(w.element, '.kore-chart-slider').dispatchEvent(puntero('pointerdown', 100));
        expect(await cargas()).toBe(0);
        await w.setProps({ data: filas(2) });
        expect(await cargas()).toBe(3);
    });

    it('dos lecturas del mismo segundo son dos barras, y al deslizar no quedan de más', async () => {
        const aviso = vi.spyOn(console, 'warn');
        const lecturas = (desde: number) => Array.from({ length: 6 }, (_, i) => ({ x: new Date(1.77e12 + (i + desde) * 500).toISOString(), y: 5 }));
        const { w } = reloj(lecturas(0), () => h(KoreChartBar, { y: 'y' }));
        for (const desde of [1, 2, 3]) await w.setProps({ data: lecturas(desde) });
        expect(w.findAll('.kore-chart-bar')).toHaveLength(6);
        await w.setProps({ data: [{ x: 'a', y: 1 }, { x: 'a', y: 2 }] });
        expect(w.findAll('.kore-chart-bar')).toHaveLength(2);
        expect(aviso).not.toHaveBeenCalled();
    });
});

describe('señalar y ampliar', () => {
    it('soltar fuera no deja una selección colgada', async () => {
        const w = chart({ zoom: true });
        const caja = medir(w.element);
        caja.dispatchEvent(puntero('pointerdown', 2));
        caja.dispatchEvent(puntero('pointermove', 100, { buttons: 0 }));
        await espera();
        expect(w.find('.kore-chart-brush').exists()).toBe(false);
        caja.dispatchEvent(puntero('pointerup', 150, { buttons: 0 }));
        expect(w.emitted('update:window')).toBeUndefined();
    });

    it('el dedo pasa de la rejilla a la caja sin cortar el arrastre', async () => {
        const w = chart({ zoom: true });
        const caja = medir(w.element);
        caja.dispatchEvent(puntero('pointerdown', 50, { pointerType: 'touch' }));
        caja.dispatchEvent(puntero('pointermove', 100, { pointerType: 'touch' }));
        caja.querySelector('.kore-chart-grid')!.dispatchEvent(new PointerEvent('lostpointercapture', { bubbles: true }));
        caja.dispatchEvent(puntero('pointerup', 100, { pointerType: 'touch', buttons: 0 }));
        await espera();
        expect(w.emitted('update:window')).toHaveLength(1);
        expect(caja.classList).toContain('touch-pan-y');
    });

    it('en el límite, la rueda no desplaza el tramo', async () => {
        const w = chart({ data: filas(101), zoom: true, window: [40, 42], 'onUpdate:window': (window: unknown) => w.setProps({ window }) });
        const caja = medir(w.element);
        for (let i = 0; i < 5; i++) caja.dispatchEvent(new WheelEvent('wheel', { deltaY: -60, clientX: 20, ctrlKey: true, bubbles: true, cancelable: true }));
        await espera();
        expect(w.emitted('update:window')).toBeUndefined();
    });

    it('sin zoom, el tramo se aplica igual, y así un gráfico sigue a otro', () => {
        expect(chart({ window: [0, 50] }, () => h(KoreChartBar, { y: 'y' })).findAll('.kore-chart-bar').length).toBeLessThanOrEqual(11);
    });

    it('la miniatura enseña el dato entero aunque el eje esté fijado', () => {
        const plot = chart({ zoom: true }, () => h(KoreChartLine, { y: 'y' }));
        const suelto = plot.get('.kore-chart-slider-line').attributes('d');
        plot.unmount();
        expect(chart({ zoom: true }, () => [h(KoreChartLine, { y: 'y' }), h(KoreChartAxisY, { max: 20 })]).get('.kore-chart-slider-line').attributes('d')).toBe(suelto);
    });

    it('un dato fuera del eje fijado no se señala fuera del dibujo', async () => {
        const w = chart({ tooltip: true }, () => [h(KoreChartLine, { y: 'y' }), h(KoreChartAxisY, { min: 0, max: 40 })]);
        medir(w.element).dispatchEvent(puntero('pointermove', 199, { buttons: 0 }));
        await espera();
        expect(tip()!.textContent).toContain('105');
        expect(w.find('.kore-chart-dot').exists()).toBe(false);
    });

    it('select sin tooltip: un clic da el más cercano, y las flechas se leen y se ven', async () => {
        const onSelect = vi.fn();
        const w = chart({ onSelect, 'aria-label': 'V' });
        const caja = medir(w.element);
        caja.dispatchEvent(new MouseEvent('click', { clientX: 200, clientY: 10, bubbles: true }));
        expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ index: 19 }));
        await w.get('.kore-chart-plot').trigger('keydown', { key: 'ArrowRight' });
        expect(w.get('[aria-live]').text()).toBe('c0, y: 10');
        expect(w.find('.kore-chart-crosshair').exists()).toBe(true);
        expect(tip()).toBeNull();
    });

    it('guardado en un KeepAlive no deja su tooltip encima de otra vista', async () => {
        const vista = ref(true);
        const Grafico = defineComponent({ render: () => h(KoreChart as any, { data: filas(5), x: 'x', tooltip: true }, () => h(KoreChartLine, { y: 'y' })) });
        const Raiz = defineComponent({ setup: () => () => h('div', [h(KeepAlive, () => (vista.value ? h(Grafico) : null))]) });
        const { wrapper } = montar(Raiz);
        medir(wrapper.element).dispatchEvent(puntero('pointermove', 100, { buttons: 0 }));
        await espera();
        expect(tip()).not.toBeNull();
        vista.value = false;
        await espera();
        expect(tip()).toBeNull();
        vista.value = true;
        await espera();
        expect(tip()).toBeNull();
    });

    it('un mapa de calor suelta su tooltip al desplazar o tocar fuera', async () => {
        const w = chart({ data: [{ x: 'a', f: 'b', y: 1 }] }, () => h(KoreChartHeatmap, { y: 'y', row: 'f' }));
        const celda = w.element.querySelector('[data-cell]')!;
        for (const salir of [() => celda.dispatchEvent(puntero('pointercancel', 1)), () => document.body.dispatchEvent(puntero('pointerdown', 500))]) {
            celda.dispatchEvent(puntero('pointerdown', 1, { pointerType: 'touch' }));
            await espera();
            expect(tip()).not.toBeNull();
            salir();
            await espera();
            expect(tip()).toBeNull();
        }
    });

    it('que el padre guarde el tramo no vuelve a leer las filas', async () => {
        const y = vi.fn((fila: any) => fila.y);
        const window = ref<any>(null);
        const { wrapper } = montar(defineComponent({ setup: () => () => h(KoreChart as any, { data: datos, x: 'x', zoom: true, window: window.value }, () => [h(KoreChartScatter, { y })]) }));
        const antes = y.mock.calls.length;
        window.value = [0, 50];
        await espera();
        expect(wrapper.findAll('.kore-chart-dot').length).toBeLessThan(20);
        expect(y.mock.calls.length).toBe(antes);
    });
});
