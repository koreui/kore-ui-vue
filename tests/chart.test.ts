import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import {
    KoreChart, KoreChartArea, KoreChartAxisX, KoreChartAxisY, KoreChartBar, KoreChartDonut, KoreChartFunnel, KoreChartGauge, KoreChartHeatmap, KoreChartLegend, KoreChartLine,
    KoreChartReference, KoreChartScatter, KoreChartStream, KoreChartTooltip, KoreChartWaterfall, KoreChartZoom, type KoreOptions,
} from '../src';
import { hidratar, montar } from './helpers';

const espera = async () => { for (let i = 0; i < 5; i++) await nextTick(); };
const ventas = [{ mes: 'ene', a: 10, b: 30 }, { mes: 'feb', a: 20, b: 5 }, { mes: 'mar', a: null, b: 15 }];
const chart = (props: Record<string, unknown> = {}, hijos: any = () => h(KoreChartLine, { y: 'a' }), slots: Record<string, any> = {}, kore: KoreOptions = {}) =>
    montar(KoreChart as any, { props: { data: ventas, x: 'mes', ...props }, slots: { default: hijos, ...slots }, kore }).wrapper;
const tabla = (w: ReturnType<typeof chart>) => w.findAll('table tr').map((tr) => tr.findAll('th, td').map((celda) => celda.text()));
/** jsdom no mide nada: la caja del dibujo, de 200 × 100. */
const medir = (w: ReturnType<typeof chart>) => {
    const caja = w.get('.kore-chart-plot');
    caja.element.getBoundingClientRect = () => ({ left: 0, top: 0, width: 200, height: 100, right: 200, bottom: 100, x: 0, y: 0, toJSON: () => '' });
    (caja.element as any).setPointerCapture = () => {};
    return caja;
};
const puntero = (tipo: string, x: number, y = 50, extra = {}) => new PointerEvent(tipo, { clientX: x, clientY: y, bubbles: true, pointerId: 1, isPrimary: true, pointerType: 'mouse', button: tipo === 'pointermove' ? -1 : 0, buttons: tipo === 'pointerup' ? 0 : 1, ...extra });

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

describe('lo que se pinta', () => {
    it('tiene nombre, el dibujo va oculto y los datos están en una tabla', () => {
        const w = chart({ title: 'Ventas' }, () => [h(KoreChartLine, { y: 'a', label: 'Tienda' }), h(KoreChartBar, { y: 'b' })]);
        expect(w.get('.kore-chart').attributes()).toMatchObject({ role: 'figure', 'aria-label': 'Ventas' });
        expect(w.get('svg').attributes('aria-hidden')).toBe('true');
        expect(tabla(w)).toEqual([['Categoría', 'Tienda', 'b'], ['ene', '10', '30'], ['feb', '20', '5'], ['mar', '—', '15']]);
        // Dentro del SVG solo trazos: un círculo saldría deformado.
        expect(w.findAll('svg *').every((el) => el.element.tagName === 'path')).toBe(true);
        expect(w.findAll('.kore-chart-bar')).toHaveLength(3);
    });

    it('servidor y navegador pintan lo mismo, con todos los tipos', async () => {
        const fechas = [{ x: '2026-01-01', y: 1 }, { x: '2026-01-02T10:00:00Z', y: 3 }];
        const { html } = await hidratar(KoreChart as any, { data: fechas, x: 'x', zoom: true, legend: true, tooltip: true }, { default: () => [h(KoreChartArea, { y: 'y' }), h(KoreChartReference, { y: 2, label: 'meta' })] });
        expect(html).toContain('meta');
        for (const marca of [h(KoreChartDonut, { y: 'b' }), h(KoreChartFunnel, { y: 'b' }), h(KoreChartGauge, { y: 'b' }), h(KoreChartHeatmap, { y: 'b', row: 'a' }), h(KoreChartWaterfall, { y: 'b' }), h(KoreChartScatter, { y: 'b' })]) {
            const { html: otro } = await hidratar(KoreChart as any, { data: ventas, x: 'mes' }, { default: () => marca });
            expect(otro).not.toContain('NaN');
            expect(otro).not.toContain('kore-chart-empty');
        }
    });

    it('sin datos no divide por cero: lo dice', () => {
        for (const data of [[], null, [{ mes: 'ene', a: null }]]) expect(chart({ data }).text()).toContain('No hay datos que mostrar');
        expect(chart({ data: [] }, undefined, { empty: () => 'Vuelve mañana' }).text()).toBe('Vuelve mañana');
        expect(chart({}, () => h(KoreChartDonut, { y: 'nada' })).text()).toContain('No hay datos');
    });

    it('v-for, v-if y fragmentos valen, y show guarda el color', () => {
        const colores = (show: boolean) => chart({ legend: true }, () => [[h(KoreChartLine, { y: 'a', show })], [[h(KoreChartLine, { y: 'b' })]]]).findAll('.kore-chart-legend-dot').map((punto) => punto.attributes('style'));
        expect(colores(true)).toEqual(['--kore-series: var(--kore-chart-1);', '--kore-series: var(--kore-chart-2);']);
        expect(colores(false)).toEqual(['--kore-series: var(--kore-chart-2);']);
    });

    it('las marcas también valen como lista', () => {
        const w = chart({ marks: [{ type: 'bar', y: 'a' }, { type: 'bar', y: (fila: any) => fila.b * 2, label: 'Doble' }] }, undefined);
        expect(tabla(w)[0]).toEqual(['Categoría', 'a', 'Doble', 'a']);
        expect(tabla(w)[1]).toEqual(['ene', '10', '60', '10']);
    });

    it('lo que no va junto avisa y no se mezcla', () => {
        const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const w = chart({}, () => [h(KoreChartDonut, { y: 'a' }), h(KoreChartLine, { y: 'b' })]);
        expect(w.find('.kore-chart-donut').exists()).toBe(true);
        expect(w.find('.kore-chart-plot').exists()).toBe(false);
        expect(chart({ orientation: 'horizontal' }).text()).toContain('No hay datos');
        const Suelto = defineComponent({ render: () => h(KoreChartLine, { y: 'a' }) });
        chart({}, () => h(Suelto));
        expect(aviso).toHaveBeenCalledTimes(3);
        expect(String(aviso.mock.calls[2])).toContain('solo van sus marcas');
    });

    it('altos y proporciones: solo pasa lo que es una medida', () => {
        const estilo = (props: Record<string, unknown>) => chart(props).get('.kore-chart').attributes('style')!;
        expect(estilo({ height: 320 })).toContain('--kore-chart-height: 320px');
        expect(estilo({ height: '40vh' })).toContain('40vh');
        expect(estilo({ height: '1px;background:url(x)' })).toContain('16rem');
        expect(estilo({ aspect: '16 / 9' })).toContain('--kore-chart-aspect: 16 / 9');
        expect(estilo({ aspect: '1;color:red' })).not.toContain('red');
    });

    it('ejes, rejilla y formato', () => {
        const w = chart({ grid: false }, () => [h(KoreChartBar, { y: 'b' }), h(KoreChartAxisX, { show: false }), h(KoreChartAxisY, { min: 0, max: 40, format: (n: number) => `${n} kg` })]);
        expect(w.find('.kore-chart-grid').exists()).toBe(false);
        expect(w.find('.kore-chart-gutter-x').exists()).toBe(false);
        expect(w.get('.kore-chart-gutter-y').text()).toContain('40 kg');
        expect(tabla(w)[1]).toEqual(['ene', '30 kg']);
        expect(chart({ format: 'currency' }, undefined, {}, { chart: { currency: 'EUR' } }).get('.kore-chart-gutter-y').text()).toContain('€');
    });

    it('la silueta, y la tabla con un máximo de filas', () => {
        expect(chart({ skeleton: true, data: null }).find('.kore-chart').exists()).toBe(false);
        const w = chart({}, undefined, {}, { chart: { tableMaxRows: 2 } });
        expect(tabla(w)).toHaveLength(3);
        expect(w.get('caption').text()).toContain('las primeras 2 filas de 3');
    });
});

describe('lo que se ve al usarlo', () => {
    const dias = Array.from({ length: 60 }, (_, i) => ({ dia: `2026-01-${String(1 + (i % 28)).padStart(2, '0')}`.replace('-01-', i < 28 ? '-01-' : i < 56 ? '-02-' : '-03-'), n: 10 + i }));

    it('con un dato por día no hay marcas a las 12:00, por mucho que se amplíe', () => {
        for (const tramo of [null, [40, 45], [40, 43.5], [41, 44.6]]) {
            const w = chart({ data: dias, x: 'dia', window: tramo }, () => h(KoreChartBar, { y: 'n' }));
            const textos = w.findAll('.kore-chart-gutter-x .kore-chart-tick').map((el) => el.text());
            expect(textos.length).toBeGreaterThan(0);
            expect(textos.filter((texto) => texto.includes(':'))).toEqual([]);
        }
    });

    it('con un dato por mes, solo meses; con horas, siguen las horas', () => {
        const eje = (data: unknown[]) => chart({ data, x: 'x' }, () => h(KoreChartBar, { y: 'n' })).findAll('.kore-chart-gutter-x .kore-chart-tick').map((el) => el.text());
        expect(eje([{ x: '2026-01-01', n: 1 }, { x: '2026-02-01', n: 2 }, { x: '2026-03-01', n: 3 }])).toEqual(['2026', 'feb', 'mar']);
        expect(eje([{ x: '2026-01-01T00:00', n: 1 }, { x: '2026-01-01T12:00', n: 2 }]).some((texto) => texto.includes(':'))).toBe(true);
    });

    it('una barra cortada por el borde también se señala', async () => {
        const active = ref<number | null>(null);
        const w = chart({ data: dias, x: 'dia', window: [40.6, 45.4], 'onUpdate:active': (n: number | null) => (active.value = n) }, () => [h(KoreChartBar, { y: 'n' }), h(KoreChartTooltip)]);
        const caja = medir(w);
        const vistas = w.findAll('.kore-chart-bar').map((barra) => ({ row: Number(barra.attributes('data-row')), x: Number((barra.element as HTMLElement).style.getPropertyValue('--kx')), w: Number((barra.element as HTMLElement).style.getPropertyValue('--kw')) }))
            .filter((barra) => barra.x + barra.w > 1 && barra.x < 99);
        expect(vistas[0]!.x).toBeLessThan(0);
        caja.element.dispatchEvent(puntero('pointermove', 1));
        await espera();
        expect(active.value).toBe(vistas[0]!.row);
        caja.element.dispatchEvent(puntero('pointermove', 199));
        await espera();
        expect(active.value).toBe(vistas.at(-1)!.row);
    });

    it('en uno bajito, menos números en el eje; los que se piden, siempre', () => {
        const eje = (props: object, hijos: any = () => h(KoreChartLine, { y: 'n' })) => chart({ data: dias, x: 'dia', ...props }, hijos).findAll('.kore-chart-gutter-y .kore-chart-tick').length;
        expect(eje({ height: '8rem' })).toBeLessThan(eje({}));
        expect(eje({ height: 128 })).toBe(eje({ height: '8rem' }));
        expect(eje({ height: '8rem' }, () => [h(KoreChartLine, { y: 'n' }), h(KoreChartAxisY, { ticks: 7 })])).toBeGreaterThan(eje({ height: '8rem' }));
    });

    it('el nombre de una referencia va encima de las líneas', () => {
        const w = chart({}, () => [h(KoreChartReference, { y: 15, label: 'Meta' }), h(KoreChartLine, { y: 'a' })]);
        const nombre = w.findAll('.kore-chart-plot span').find((el) => el.text() === 'Meta')!;
        expect(w.get('svg').element.compareDocumentPosition(nombre.element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('tras un clic, Mayús sola no enciende el marco de foco; una flecha, sí', async () => {
        const caja = chart({ tooltip: true }).get('.kore-chart-plot');
        caja.element.dispatchEvent(puntero('pointerdown', 20));
        expect(caja.attributes()).toHaveProperty('data-kore-pointer');
        await caja.trigger('keydown', { key: 'Shift' });
        expect(caja.element.hasAttribute('data-kore-pointer')).toBe(true);
        await caja.trigger('keydown', { key: 'ArrowRight' });
        expect(caja.element.hasAttribute('data-kore-pointer')).toBe(false);
        caja.element.dispatchEvent(puntero('pointerdown', 20));
        await caja.trigger('focusout');
        expect(caja.element.hasAttribute('data-kore-pointer')).toBe(false);
    });
});

describe('leyenda', () => {
    it('apaga y enciende sin cambiar los colores, y va en v-model:hidden', async () => {
        const apagadas = ref<string[]>([]);
        const w = chart({ hidden: apagadas.value, 'onUpdate:hidden': (v: string[]) => w.setProps({ hidden: (apagadas.value = v) }) }, () => [h(KoreChartLine, { y: 'a' }), h(KoreChartLine, { y: 'b' }), h(KoreChartLegend, { position: 'bottom' })]);
        const [a] = w.findAll('.kore-chart-legend button');
        expect(a!.attributes('aria-pressed')).toBe('true');
        await a!.trigger('click');
        expect(apagadas.value).toEqual(['a']);
        expect(tabla(w)[0]).toEqual(['Categoría', 'b']);
        expect(w.get('.kore-chart-line').attributes('style')).toContain('chart-2');
        await w.findAll('.kore-chart-legend button')[1]!.trigger('click');
        // Datos hay: están apagados. Quedan los ejes, y la leyenda para volver.
        expect(w.text()).not.toContain('No hay datos');
        expect(w.find('.kore-chart-plot').exists()).toBe(true);
        await w.findAll('.kore-chart-legend button')[0]!.trigger('click');
        expect(tabla(w)[0]).toEqual(['Categoría', 'a']);
    });
});

describe('señalar', () => {
    const tip = () => document.querySelector('.kore-chart-tooltip');

    it('el ratón señala el dato más cercano y sale el tooltip', async () => {
        const w = chart({ tooltip: true });
        const caja = medir(w);
        caja.element.dispatchEvent(puntero('pointermove', 90));
        await espera();
        expect(w.emitted('update:active')).toEqual([[1]]);
        expect(tip()!.textContent).toContain('feb');
        expect(tip()!.textContent).toContain('20');
        expect(w.find('.kore-chart-crosshair').exists()).toBe(true);
        caja.element.dispatchEvent(puntero('pointerleave', 300));
        await espera();
        expect(tip()).toBeNull();
        expect(w.emitted('update:active')!.at(-1)).toEqual([null]);
    });

    it('sin tooltip no se escucha nada', async () => {
        const w = chart();
        const caja = medir(w);
        expect(caja.attributes('tabindex')).toBeUndefined();
        caja.element.dispatchEvent(puntero('pointermove', 90));
        await espera();
        expect(tip()).toBeNull();
        expect(w.emitted('update:active')).toBeUndefined();
    });

    it('con el dedo se queda hasta tocar fuera', async () => {
        const w = chart({ tooltip: true });
        const caja = medir(w);
        caja.element.dispatchEvent(puntero('pointerdown', 5, 50, { pointerType: 'touch' }));
        caja.element.dispatchEvent(puntero('pointerleave', 5, 50, { pointerType: 'touch' }));
        await espera();
        expect(tip()!.textContent).toContain('ene');
        document.body.dispatchEvent(puntero('pointerdown', 0));
        await espera();
        expect(tip()).toBeNull();
    });

    it('con el teclado se recorre y se lee; Escape lo cierra', async () => {
        const w = chart({ tooltip: true });
        const caja = medir(w);
        expect(caja.attributes('aria-label')).toContain('flechas');
        await caja.trigger('keydown', { key: 'ArrowRight' });
        expect(w.get('[aria-live]').text()).toBe('ene, a: 10');
        await caja.trigger('keydown', { key: 'End' });
        expect(w.get('[aria-live]').text()).toBe('mar, a: —');
        await caja.trigger('keydown', { key: 'ArrowLeft' });
        expect(w.emitted('update:active')!.at(-1)).toEqual([1]);
        await caja.trigger('keydown', { key: 'Escape' });
        expect(tip()).toBeNull();
        expect(w.get('[aria-live]').text()).toBe('');
    });

    it('un v-model:active de fuera marca el dato sin abrir el tooltip', async () => {
        const w = chart({ tooltip: true, active: 0 });
        await espera();
        expect(w.find('.kore-chart-crosshair').exists()).toBe(true);
        expect(tip()).toBeNull();
    });

    it('el slot del tooltip recibe la fila, y al desmontar no queda nada', async () => {
        const w = chart({ tooltip: true }, undefined, { tooltip: ({ row, series }: any) => `${row.mes}/${row.b}/${series[0].value}` });
        medir(w).element.dispatchEvent(puntero('pointermove', 0));
        await espera();
        expect(tip()!.textContent).toBe('ene/30/10');
        w.unmount();
        expect(tip()).toBeNull();
    });

    it('señalar no vuelve a leer el slot ni a calcular el gráfico', async () => {
        const leer = vi.fn(() => h(KoreChartLine, { y: 'a' }));
        const w = chart({ tooltip: true }, leer);
        const caja = medir(w);
        const antes = leer.mock.calls.length;
        for (const x of [0, 90, 190, 20]) caja.element.dispatchEvent(puntero('pointermove', x));
        await espera();
        expect(leer.mock.calls.length).toBe(antes);
    });

    it('select da la fila; pulsando una barra, también su serie', async () => {
        const onSelect = vi.fn();
        const w = chart({ onSelect }, () => [h(KoreChartBar, { y: 'a' }), h(KoreChartBar, { y: 'b' })]);
        medir(w);
        await w.findAll('.kore-chart-bar')[1]!.trigger('click');
        expect(onSelect).toHaveBeenCalledWith({ row: ventas[1], index: 1, indexes: [1], series: 'a' });
        await w.get('.kore-chart-plot').trigger('keydown', { key: 'ArrowRight' });
        await w.get('.kore-chart-plot').trigger('keydown', { key: 'Enter' });
        expect(onSelect).toHaveBeenLastCalledWith({ row: ventas[0], index: 0, indexes: [0], series: null });
    });

    it('en un donut son botones, y «Otros» da todas sus filas', async () => {
        const onSelect = vi.fn();
        const w = chart({ onSelect }, () => h(KoreChartDonut, { y: 'b', max: 2 }));
        await w.findAll('.kore-chart-legend button')[1]!.trigger('click');
        expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ indexes: [1, 2] }));
        expect(chart({}, () => h(KoreChartDonut, { y: 'b' })).find('button').exists()).toBe(false);
    });

    it('un mapa de calor se recorre en las dos direcciones, saltando los huecos', async () => {
        const data = [{ d: 'lu', f: '9', n: 1 }, { d: 'ma', f: '9', n: 2 }, { d: 'mi', f: '9', n: 3 }, { d: 'lu', f: '10', n: 4 }, { d: 'mi', f: '10', n: 5 }];
        const w = chart({ data, x: 'd' }, () => h(KoreChartHeatmap, { y: 'n', row: 'f', label: 'Visitas' }));
        const caja = w.get('.kore-chart-heatmap-plot');
        const pulsar = async (key: string) => { await caja.trigger('keydown', { key }); return w.get('[aria-live]').text(); };
        expect(await pulsar('ArrowDown')).toBe('lu · 9, 1');
        expect(await pulsar('ArrowDown')).toBe('lu · 10, 4');
        expect(await pulsar('ArrowRight')).toBe('mi · 10, 5');
        expect(await pulsar('ArrowRight')).toBe('mi · 10, 5');
        expect(tabla(w)[2]).toEqual(['10', '4', '—', '5']);
    });
});

describe('ampliar', () => {
    const muchas = Array.from({ length: 101 }, (_, i) => ({ mes: String(i), a: i }));
    const conZoom = (extra: Record<string, unknown> = {}) => {
        const w = chart({ data: muchas, zoom: true, 'onUpdate:window': (v: unknown) => w.setProps({ window: v }), ...extra });
        return w;
    };
    const boton = (w: ReturnType<typeof chart>, nombre: string) => w.findAll('.kore-chart-zoom-button').find((b) => (b.attributes('aria-label') ?? b.text()) === nombre)!;

    it('arrastrar sobre el dibujo amplía ese tramo, y los botones vuelven', async () => {
        const w = conZoom();
        const caja = medir(w);
        expect(boton(w, 'Ver todo').attributes('aria-disabled')).toBe('true');
        caja.element.dispatchEvent(puntero('pointerdown', 50));
        caja.element.dispatchEvent(puntero('pointermove', 100));
        await espera();
        expect(w.find('.kore-chart-brush').exists()).toBe(true);
        caja.element.dispatchEvent(puntero('pointerup', 100));
        await espera();
        expect(w.emitted('update:window')).toEqual([[[25, 50]]]);
        await boton(w, 'Ampliar').trigger('click');
        expect(w.emitted('update:window')!.at(-1)).toEqual([[31.25, 43.75]]);
        await boton(w, 'Ver todo').trigger('click');
        expect(w.emitted('update:window')!.at(-1)).toEqual([null]);
    });

    it('un clic no amplía, y Escape deja el arrastre', async () => {
        const w = conZoom();
        const caja = medir(w);
        caja.element.dispatchEvent(puntero('pointerdown', 50));
        caja.element.dispatchEvent(puntero('pointerup', 51));
        caja.element.dispatchEvent(puntero('pointerdown', 50));
        caja.element.dispatchEvent(puntero('pointermove', 100));
        await espera();
        await caja.trigger('keydown', { key: 'Escape' });
        caja.element.dispatchEvent(puntero('pointerup', 100));
        await espera();
        expect(w.emitted('update:window')).toBeUndefined();
    });

    it('la rueda amplía con Ctrl y deja la página en paz sin él', async () => {
        const w = conZoom();
        const caja = medir(w);
        const rueda = (ctrlKey: boolean) => { const e = new WheelEvent('wheel', { deltaY: -50, clientX: 100, ctrlKey, bubbles: true, cancelable: true }); caja.element.dispatchEvent(e); return e.defaultPrevented; };
        expect(rueda(false)).toBe(false);
        expect(rueda(true)).toBe(true);
        const [[tramo]] = w.emitted('update:window') as [[[number, number]]];
        expect((tramo[0] + tramo[1]) / 2).toBeCloseTo(50, 0);
    });

    it('la barra de abajo se mueve con las flechas y lo dice', async () => {
        const w = conZoom({ window: [20, 40] });
        const barra = w.get('.kore-chart-slider-window');
        expect(barra.attributes('aria-label')).toBe('Tramo visible: del 20 % al 40 %');
        await barra.trigger('keydown', { key: 'ArrowRight' });
        expect(w.emitted('update:window')!.at(-1)).toEqual([[21, 41]]);
        await barra.trigger('keydown', { key: 'ArrowRight', shiftKey: true });
        expect(w.emitted('update:window')!.at(-1)).toEqual([[26, 46]]);
        await barra.trigger('keydown', { key: 'Home' });
        expect(w.emitted('update:window')!.at(-1)).toEqual([null]);
    });

    it('sin datos en el tramo lo dice y se puede volver', async () => {
        const w = conZoom({ data: muchas.map((fila, i) => ({ ...fila, a: i < 50 ? i : null })), window: [80, 90] });
        expect(w.text()).toContain('No hay datos en este tramo');
        await boton(w, 'Ver todo').trigger('click');
        expect(w.text()).not.toContain('No hay datos');
    });

    it('sin v-model también amplía, y un donut no lleva zoom', async () => {
        const w = chart({ data: muchas, zoom: true });
        await boton(w, 'Ampliar').trigger('click');
        expect(w.get('.kore-chart-slider-window').attributes('aria-label')).toContain('del 25 % al 75 %');
        expect(chart({ zoom: true }, () => h(KoreChartDonut, { y: 'b' })).find('.kore-chart-zoom-controls').exists()).toBe(false);
        expect(chart({ data: muchas }, () => [h(KoreChartLine, { y: 'a' }), h(KoreChartZoom, { slider: false })]).find('.kore-chart-slider').exists()).toBe(false);
    });
});

describe('datos que llegan solos', () => {
    const vivo = (load: () => unknown, extra: any = {}, marca = h(KoreChartBar, { y: 'a' })) => chart({}, () => [marca, h(KoreChartTooltip), h(KoreChartStream, { every: '1s', load, ...extra })]);

    it('pide cada tanto, sin solaparse, y para al desmontar', async () => {
        vi.useFakeTimers();
        let acabar = () => {};
        const load = vi.fn(() => new Promise<void>((ok) => (acabar = ok)));
        const w = vivo(load);
        await vi.advanceTimersByTimeAsync(3500);
        expect(load).toHaveBeenCalledTimes(1);
        acabar();
        await vi.advanceTimersByTimeAsync(1000);
        expect(load).toHaveBeenCalledTimes(2);
        w.unmount();
        acabar();
        await vi.advanceTimersByTimeAsync(5000);
        expect(load).toHaveBeenCalledTimes(2);
    });

    it('espera mientras se mira un dato, y sigue tras un fallo', async () => {
        vi.useFakeTimers();
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const load = vi.fn(() => Promise.reject(new Error('red')));
        const w = vivo(load);
        const caja = medir(w);
        caja.element.dispatchEvent(puntero('pointermove', 90));
        await vi.advanceTimersByTimeAsync(2000);
        expect(load).not.toHaveBeenCalled();
        caja.element.dispatchEvent(puntero('pointerleave', 300));
        await vi.advanceTimersByTimeAsync(2000);
        expect(load).toHaveBeenCalledTimes(2);
        expect(error).toHaveBeenCalledTimes(2);
        w.unmount();
    });

    it('las barras se deslizan; con una línea, nada', () => {
        const desliza = (w: ReturnType<typeof chart>) => w.get('.kore-chart').attributes('data-kore-chart-stream') !== undefined;
        expect(desliza(vivo(() => {}))).toBe(true);
        expect(desliza(vivo(() => {}, { transition: false }))).toBe(false);
        expect(desliza(vivo(() => {}, {}, h(KoreChartLine, { y: 'a' })))).toBe(false);
    });
});
