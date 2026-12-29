/** El motor de los gráficos. Los fixtures son los de kore-ui, generados con d3 de verdad. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createChartFormat, decimalsFor, textWidth } from '../src/charts/format';
import { donutFigure, funnelStages, gaugeFigure, heatmapFigure } from '../src/charts/figures';
import type { KoreChartMark } from '../src/charts/marks';
import { areaPath, donutSlices, linePath } from '../src/charts/path';
import { bucketOf, seriesColor } from '../src/charts/palette';
import { buildPlot, clampWindow, minWindow, type PlotInput } from '../src/charts/plot';
import { domainOf } from '../src/charts/scales';
import { readSpec } from '../src/charts/spec';
import { nice, stepDecimals, ticks, tickStep } from '../src/charts/ticks';
import { duration, looksLikeDate, rowLabel, tickLabel, timeTicks, toInstant } from '../src/charts/time';
import numeros from './fixtures/d3-ticks.json';
import fechas from './fixtures/d3-time-ticks.json';

afterEach(() => vi.restoreAllMocks());
const formato = createChartFormat('number', 'es', 'EUR');
const pintar = (data: unknown[], marks: KoreChartMark[], extra: Partial<PlotInput> & { axisX?: object; axisY?: object } = {}) => {
    const { axisX, axisY, ...resto } = extra;
    const spec = { ...readSpec(null, { marks }, resto.isHorizontal ?? false), axisX: axisX ?? {}, axisY: axisY ?? {} };
    return buildPlot({ data, spec, x: 'x', format: formato, xFormat: formato, locale: 'es', timezone: 'UTC', settings: { ticks: 5, xTicks: 6, maxXLabels: 12, barPadding: 0.2 }, ...resto });
};
const filas = (...ys: (number | null)[]) => ys.map((y, i) => ({ x: `c${i}`, y }));

describe('ticks', () => {
    it.each(numeros)('igual que d3: $start–$stop en $count', ({ start, stop, count, ticks: esperados, step, nice: redondo }) => {
        expect(ticks(start, stop, count)).toEqual(esperados);
        expect(tickStep(start, stop, count)).toBe(step);
        expect(nice(start, stop, count)).toEqual(redondo);
    });

    it('un dominio que no es finito o es un punto no cuelga nada', () => {
        expect(ticks(0, Infinity, 5)).toEqual([]);
        expect(ticks(3, 3, 5)).toEqual([3]);
        expect(ticks(0, 1, 0)).toEqual([]);
        expect(stepDecimals(0.05)).toBe(2);
        expect(stepDecimals(20)).toBe(0);
        expect(stepDecimals(0)).toBe(0);
    });
});

describe('tiempo', () => {
    const zona = 'Europe/Madrid';
    /** Lo que se separa de d3 a propósito: la semana, el segundo como mínimo y «cada 2 días», que aquí cae en los mismos días en cualquier zona. */
    const propias = new Set(['2026-02-01T00:00:00|2026-02-15T00:00:00', '2026-01-01T00:00:00|2026-03-01T00:00:00', '2026-02-14T00:00:00|2026-02-14T00:00:03']);
    const pared = (at: number) => new Intl.DateTimeFormat('sv-SE', { timeZone: zona, dateStyle: 'short', timeStyle: 'medium' }).format(at);

    it.each(fechas.filter(({ start, stop }) => !propias.has(`${start}|${stop}`)))('igual que d3: $start–$stop en $count', ({ start, stop, count, ticks: esperados }) => {
        expect(timeTicks(toInstant(start, zona)!, toInstant(stop, zona)!, count, zona).map(pared)).toEqual(esperados);
    });

    it('la semana empieza en lunes', () => {
        const at = timeTicks(toInstant('2026-01-01', zona)!, toInstant('2026-03-01', zona)!, 8, zona);
        expect(pared(at[0]!)).toBe('2026-01-05 00:00:00');
        expect(at.every((dia) => new Date(dia + 7_200_000).getUTCDay() === 1)).toBe(true);
    });

    it('«cada 2 días» no se descuadra al cambiar de hora ni de mes', () => {
        const londres = 'Europe/London';
        const at = timeTicks(toInstant('2026-03-24', londres)!, toInstant('2026-04-07', londres)!, 7, londres);
        const dias = at.map((dia) => Math.round(dia / 86_400_000));
        expect(dias.slice(1).map((dia, i) => dia - dias[i]!)).toEqual(Array(at.length - 1).fill(2));
    });

    it('un día de 23 o de 25 horas no descuadra los siguientes', () => {
        for (const [desde, hasta] of [['2026-03-27', '2026-04-01'], ['2026-10-23', '2026-10-28']]) {
            const at = timeTicks(toInstant(desde!, zona)!, toInstant(hasta!, zona)!, 6, zona);
            expect(at).toHaveLength(6);
            expect(at.every((dia) => pared(dia).endsWith('00:00:00'))).toBe(true);
        }
        const horas = timeTicks(toInstant('2026-03-29', zona)!, toInstant('2026-03-30', zona)!, 5, zona).map(pared);
        expect(horas.map((hora) => hora.slice(11, 13))).toEqual(['00', '06', '12', '18', '00']);
    });

    it('lee lo que manda un servidor, y no lo que ya viene escrito', () => {
        expect(toInstant('2026-03-05', 'UTC')).toBe(Date.UTC(2026, 2, 5));
        expect(toInstant('2026-03-05 14:30:00', zona)).toBe(Date.UTC(2026, 2, 5, 13, 30));
        expect(toInstant('2026-03-05T14:30:00.123456Z', zona)).toBe(Date.UTC(2026, 2, 5, 14, 30, 0, 123));
        expect(toInstant('2026-03-05T14:30:00-06:00', zona)).toBe(Date.UTC(2026, 2, 5, 20, 30));
        expect(toInstant('2026-02-30', 'UTC')).toBeNull();
        expect(toInstant('5 mar', 'UTC')).toBeNull();
        expect(looksLikeDate('2026-03')).toBe(false);
        expect(looksLikeDate(2026)).toBe(false);
    });

    it('cada fecha se escribe con lo que la distingue', () => {
        const escribir = (texto: string, antes: string | null = null) => tickLabel(toInstant(texto, 'UTC')!, antes === null ? null : toInstant(antes, 'UTC'), 'es', 'UTC');
        expect(escribir('2026-02-14')).toEqual({ label: '14', context: 'feb 2026' });
        expect(escribir('2026-02-15', '2026-02-14').context).toBeNull();
        expect(escribir('2026-02-01')).toEqual({ label: 'feb', context: '2026' });
        expect(escribir('2026-01-01')).toEqual({ label: '2026', context: null });
        expect(escribir('2026-02-14T09:30')).toEqual({ label: '09:30', context: '14 feb' });
        expect(rowLabel(toInstant('2026-02-14T09:30:05', 'UTC')!, 'es', 'UTC')).toBe('14 feb 2026, 09:30:05');
        expect(rowLabel(toInstant('2026-02-14', 'UTC')!, 'es', 'UTC')).toBe('14 feb 2026');
    });

    it('intervalos', () => {
        expect(['30ms', '30s', '5m', '2h', '7d', 250].map(duration)).toEqual([30, 30_000, 300_000, 7_200_000, 604_800_000, 250]);
        expect(duration('un rato')).toBeNull();
    });
});

describe('formato y colores', () => {
    it('números, monedas, porcentajes y magnitudes', () => {
        expect(formato.value(1234.5, 1)).toBe('1.234,5');
        expect(formato.value(null)).toBe('—');
        expect(formato.tick(-0, 0)).toBe('0');
        expect(createChartFormat('currency', 'es', 'EUR').value(1200, 0)).toBe('1.200\u00a0€');
        expect(createChartFormat('percent', 'es', 'EUR').value(73, 0)).toBe('73\u00a0%');
        expect(createChartFormat('compact', 'en', 'USD').value(1_250_000)).toBe('1.3M');
        expect(createChartFormat((n) => `${n} kg`, 'es', 'EUR').value(3)).toBe('3 kg');
        expect(createChartFormat({ style: 'unit', unit: 'celsius' }, 'es', 'EUR').value(21.5, 1)).toBe('21,5 °C');
    });

    it('los decimales, los mismos para toda la serie', () => {
        expect(decimalsFor([1, 2.5, null])).toBe(1);
        expect(decimalsFor([21.4, 0.1 + 0.2])).toBe(1);
        expect(decimalsFor([1 / 3])).toBe(2);
        expect(textWidth('1.200')).toBeLessThan(textWidth('ABCDE'));
    });

    it('un color es un token o CSS, y una errata avisa y no deja nada en blanco', () => {
        const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
        expect(seriesColor(2)).toBe('var(--kore-chart-2)');
        expect(seriesColor(1, 'success')).toBe('var(--kore-success)');
        expect(seriesColor(1, '#e11d48')).toBe('#e11d48');
        expect(seriesColor(9)).toBe('var(--kore-muted-fg)');
        expect(aviso).not.toHaveBeenCalled();
        expect(seriesColor(3, 'sucess')).toBe('var(--kore-chart-3)');
        expect(seriesColor(3, 'red;background:url(x)')).toBe('var(--kore-chart-3)');
        expect(aviso).toHaveBeenCalledTimes(2);
    });

    it('escalones de un mapa de calor', () => {
        expect([0, 50, 100, 200, -5].map((n) => bucketOf(n, 0, 100, 5))).toEqual([1, 3, 5, 5, 1]);
        expect(bucketOf(3, 3, 3)).toBe(7);
    });
});

describe('dominio', () => {
    const de = (series: (number | null)[][], opciones = {}) => {
        const { min, max } = domainOf(series, { includeZero: false, count: 5, ...opciones });
        return [min, max];
    };
    it('redondea, llega al cero si la marca lo pide y no inventa negativos', () => {
        expect(de([[12, 87], [140]])).toEqual([0, 140]);
        expect(de([[50, 90]], { includeZero: true })[0]).toBe(0);
        expect(de([[-50, -90]], { includeZero: true })[1]).toBe(0);
        expect(de([[0, 0]])).toEqual([0, 1]);
        expect(de([[5]])[0]).toBeGreaterThanOrEqual(0);
        expect(domainOf([[null], []], { includeZero: true, count: 5 }).isEmpty).toBe(true);
    });
    it('lo fijado a mano no se toca, y NaN no contagia', () => {
        expect(de([[3, 97]], { min: 1, max: 99 })).toEqual([1, 99]);
        expect(de([[1, NaN, 9]]).every(Number.isFinite)).toBe(true);
        const [low, high] = de([[3, 5]], { min: 10 });
        expect(high).toBeGreaterThan(low!);
    });
});

describe('trazos', () => {
    it('un hueco parte la línea, y un punto suelto entre dos se ve', () => {
        expect(linePath([[0, 0], [50, 10], null, [100, 0]]).match(/M/g)).toHaveLength(2);
        expect(linePath([null, [50, 5], null])).not.toBe('');
        expect(linePath([])).toBe('');
        expect(linePath([[0, 1 / 3], [100, 0]])).toContain('0.33');
    });
    it('la curva monótona no se sale de sus puntos', () => {
        const ys = linePath([[0, 100], [25, 0], [50, 0], [75, 80], [100, 80]], 'monotone').match(/-?[\d.]+/g)!.map(Number).filter((_, i) => i % 2 === 1);
        expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
        expect(Math.max(...ys)).toBeLessThanOrEqual(100);
    });
    it('un área se cierra en su base, y una de un solo punto no existe', () => {
        expect(areaPath([[0, 10], [100, 20]], 100)).toMatch(/Z$/i);
        expect(areaPath([[50, 10]], 100)).toBe('');
    });
    it('una porción del 100 % va en dos arcos, o no se pintaría', () => {
        expect(donutSlices([100])[0]!.path.match(/M/g)!.length).toBeGreaterThanOrEqual(2);
        expect(donutSlices([0, 7, 0])).toHaveLength(1);
        expect(donutSlices([null, -3, NaN])).toEqual([]);
        expect(donutSlices([25, 25, 50]).map(({ fraction }) => fraction)).toEqual([0.25, 0.25, 0.5]);
    });
});

describe('ejes', () => {
    it('con fechas, tres días de hueco miden tres días, y las filas se ordenan', () => {
        const plot = pintar([{ x: '2026-01-05', y: 3 }, { x: '2026-01-01', y: 1 }, { x: '2026-01-02', y: 2 }], [{ type: 'line', y: 'y' }]);
        expect(plot.x.kind).toBe('time');
        expect(plot.order).toEqual([1, 2, 0]);
        expect([0, 1, 2].map((row) => plot.x.at(row))).toEqual([0, 25, 100]);
        expect(plot.label(0)).toBe('1 ene 2026');
        expect(pintar([{ x: '2026-01-10', y: 1 }, { x: '2026-01-15', y: 2 }], [{ type: 'line', y: 'y' }]).xTicks[0]).toMatchObject({ label: '10', context: 'ene 2026' });
    });
    it('unos años son categorías, salvo que se pida', () => {
        const data = [{ x: 2020, y: 1 }, { x: 2025, y: 2 }, { x: 2021, y: 3 }];
        expect(pintar(data, [{ type: 'bar', y: 'y' }]).x.kind).toBe('band');
        const plot = pintar(data, [{ type: 'line', y: 'y' }], { axisX: { scale: 'linear' } });
        expect([0, 1, 2].map((row) => plot.x.at(row))).toEqual([0, 20, 100]);
    });
    it('pedir fechas y dar textos avisa', () => {
        const aviso = vi.spyOn(console, 'warn').mockImplementation(() => {});
        expect(pintar([{ x: '5 mar', y: 1 }], [{ type: 'line', y: 'y' }], { axisX: { scale: 'time' } }).x.kind).toBe('band');
        expect(aviso).toHaveBeenCalledOnce();
    });
    it('las barras de fechas miden según el hueco menor y no se salen', () => {
        const { bars } = pintar([{ x: '2026-01-01', y: 3 }, { x: '2026-01-02', y: 1 }, { x: '2026-01-10', y: 2 }], [{ type: 'bar', y: 'y' }]).series[0]!;
        expect(bars[0]!.x).toBeGreaterThanOrEqual(0);
        expect(bars[2]!.x + bars[2]!.w).toBeLessThanOrEqual(100);
        expect(bars[1]!.x).toBeGreaterThan(bars[0]!.x + bars[0]!.w);
    });
    it('muchas categorías no se escriben todas', () => {
        expect(pintar(filas(...Array.from({ length: 60 }, (_, i) => i)), [{ type: 'line', y: 'y' }]).xTicks.length).toBeLessThanOrEqual(13);
        expect(pintar(filas(1, 2, 3), [{ type: 'line', y: 'y' }]).xTicks).toHaveLength(3);
    });
    it('maxGap parte la línea donde faltan filas', () => {
        const data = ['01', '02', '03', '09', '10'].map((d) => ({ x: `2026-01-${d}`, y: 1 }));
        const trazos = (maxGap?: string) => pintar(data, [{ type: 'line', y: 'y', maxGap }]).series[0]!.line.match(/M/g)!.length;
        expect(trazos()).toBe(1);
        expect(trazos('2d')).toBe(2);
        expect(trazos('30d')).toBe(1);
    });
    it('un decimal de Eloquent (texto) es un número, y un texto no', () => {
        expect(pintar([{ x: 'a', y: '12.50' }, { x: 'b', y: '' }, { x: 'c', y: 'n/d' }], [{ type: 'line', y: 'y' }]).series[0]!.values).toEqual([12.5, null, null]);
    });
});

describe('barras y pilas', () => {
    it('agrupadas se reparten la banda, y apiladas empiezan donde acaba la anterior', () => {
        const data = [{ x: 'a', p: 10, q: 30 }];
        const juntas = pintar(data, [{ type: 'bar', y: 'p' }, { type: 'bar', y: 'q' }]).series.map(({ bars }) => bars[0]!);
        expect(juntas[1]!.x).toBeCloseTo(juntas[0]!.x + juntas[0]!.w, 1);
        const pila = pintar(data, [{ type: 'bar', y: 'p', stack: 's' }, { type: 'bar', y: 'q', stack: 's' }]).series.map(({ bars }) => bars[0]!);
        expect(pila[1]!.x).toBe(pila[0]!.x);
        expect(pila[1]!.y + pila[1]!.h).toBeCloseTo(pila[0]!.y, 1);
        expect(pila.map((bar) => bar.isCap)).toEqual([false, true]);
    });
    it('un cero no es la punta, y lo negativo crece hacia el otro lado', () => {
        const pila = pintar([{ x: 'a', p: 10, q: 0, r: -5 }], ['p', 'q', 'r'].map((y): KoreChartMark => ({ type: 'bar', y, stack: 's' }))).series.map(({ bars }) => bars[0]!);
        expect(pila.map((bar) => bar.isCap)).toEqual([true, false, true]);
        expect(pila[2]!.isNegative).toBe(true);
        expect(pila[2]!.y).toBeCloseTo(pila[0]!.y + pila[0]!.h, 1);
    });
    it('un área apilada llega a la cima de la pila', () => {
        const plot = pintar([{ x: 'a', p: 60, q: 60 }, { x: 'b', p: 60, q: 60 }], [{ type: 'area', y: 'p', stack: 's' }, { type: 'area', y: 'q', stack: 's' }]);
        expect(plot.series[1]!.points[0]![1]).toBeCloseTo(0, 0);
        expect(plot.series.every((serie) => serie.isStacked)).toBe(true);
    });
    it('en horizontal, el valor va al ancho y la primera categoría arriba', () => {
        const plot = pintar(filas(10, -5), [{ type: 'bar', y: 'y' }], { isHorizontal: true });
        const [a, b] = plot.series[0]!.bars;
        expect(a!.y).toBeLessThan(b!.y);
        expect(b!.x).toBeLessThan(a!.x);
        expect(plot.bandTicks.map(({ label }) => label)).toEqual(['c0', 'c1']);
        expect(pintar([{ x: 'x'.repeat(90), y: 1 }], [{ type: 'bar', y: 'y' }], { isHorizontal: true }).gutter).toBe(22);
    });
    it('una cascada flota, y un total es el acumulado', () => {
        const data = [{ x: 'inicio', y: 100, t: true }, { x: 'sube', y: 40 }, { x: 'baja', y: -60 }, { x: 'fin', y: null, t: true }];
        const [serie] = pintar(data, [{ type: 'waterfall', y: 'y', total: 't' }]).series;
        expect(serie!.bars.map((bar) => bar.variant)).toEqual(['total', 'up', 'down', 'total']);
        expect(serie!.label(3)).toBe('80');
        expect(serie!.label(2)).toBe('-60');
        expect(serie!.connectors).toHaveLength(3);
        expect(serie!.bars[1]!.y + serie!.bars[1]!.h).toBeCloseTo(serie!.bars[0]!.y, 1);
    });
    it('una referencia entra en el eje y se coloca en él', () => {
        const spec = { ...readSpec(null, { marks: [{ type: 'line', y: 'y' }] }, false), references: [{ y: 500, label: 'meta' }, { x: 'c1' }] };
        const plot = buildPlot({ data: filas(1, 2, 3), spec, x: 'x', format: formato, xFormat: formato, locale: 'es', timezone: 'UTC', settings: { ticks: 5, xTicks: 6, maxXLabels: 12, barPadding: 0.2 } });
        expect(plot.references[0]).toMatchObject({ axis: 'y', pos: 0, size: 0, label: 'meta' });
        expect(plot.references[1]).toMatchObject({ axis: 'x', pos: 50 });
    });
});

describe('tramo visible', () => {
    it('el eje del dato se ajusta a lo que se ve, y las filas de fuera siguen ahí', () => {
        const data = filas(1, 2, 3, 2, 1, 900);
        const todo = pintar(data, [{ type: 'line', y: 'y' }]);
        const cerca = pintar(data, [{ type: 'line', y: 'y' }], { window: [0, 60] });
        expect(todo.valueTicks.at(-1)!.label).not.toBe(cerca.valueTicks.at(-1)!.label);
        expect(cerca.series[0]!.points).toHaveLength(6);
        expect(cerca.x.at(3)).toBeCloseTo(100, 0);
    });
    it('con fechas, al acercarse cambia de unidad', () => {
        const data = Array.from({ length: 360 }, (_, i) => ({ x: new Date(Date.UTC(2026, 0, 1 + i)), y: i }));
        expect(pintar(data, [{ type: 'line', y: 'y' }]).xTicks[1]!.label).toMatch(/[a-z]/);
        expect(pintar(data, [{ type: 'line', y: 'y' }], { window: [52, 54] }).xTicks[1]!.label).toMatch(/^\d+$/);
    });
    it('una ventana torcida se endereza, y la que lo abarca todo es null', () => {
        expect(clampWindow([60, 20], 100)).toEqual([20, 60]);
        expect(clampWindow([0, 100], 100)).toBeNull();
        expect(clampWindow([-20, 20], 100)).toEqual([0, 40]);
        expect(clampWindow([NaN, 3], 100)).toBeNull();
        const [from, to] = clampWindow([50, 50], 101)!;
        expect(to - from).toBeCloseTo(minWindow(101), 1);
        expect(minWindow(2)).toBe(100);
    });
});

describe('figuras sin ejes', () => {
    const entrada = (data: unknown[]) => ({ data, x: 'x', y: 'y', format: formato, locale: 'es', timezone: 'UTC' });
    it('donut: las que sobran se juntan en «Otros», con todas sus filas', () => {
        const { slices, total } = donutFigure(entrada(filas(10, 1, 20, 2, 3)), { max: 3 }, 'Otros');
        expect(slices.map(({ label }) => label)).toEqual(['c0', 'c2', 'Otros']);
        expect(slices[2]).toMatchObject({ value: '6', rows: [1, 3, 4] });
        expect(total).toBe(36);
        expect(donutFigure(entrada(filas(0, null)), {}, 'Otros').slices).toEqual([]);
    });
    it('embudo: lo que queda y lo que se pierde en cada paso', () => {
        const etapas = funnelStages(entrada(filas(200, 100, 25)));
        expect(etapas.map(({ percent, drop }) => [percent, drop])).toEqual([[100, null], [50, 50], [12.5, 75]]);
        expect(etapas.map(({ color }) => color)).toEqual(['var(--kore-ord-1)', 'var(--kore-ord-4)', 'var(--kore-ord-7)']);
        expect(funnelStages(entrada([]))).toEqual([]);
    });
    it('medidor: su banda, sus fronteras y sus decimales', () => {
        const bandas = { thresholds: { 60: 'success', 85: 'warning', 100: 'destructive' } };
        const color = (y: number) => gaugeFigure(entrada([{ y }]), bandas)!.color;
        expect([10, 70, 90, 130].map(color)).toEqual(['success', 'warning', 'destructive', 'destructive'].map((c) => `var(--kore-${c})`));
        expect(gaugeFigure(entrada([{ y: null }, { y: 99.2 }]), bandas)).toMatchObject({ value: 99.2, label: '99,2' });
        expect(gaugeFigure(entrada([{ y: 5 }]), bandas)!.ticks).toHaveLength(2);
        expect(gaugeFigure(entrada([{ y: 0 }]), {})!.arc).toBe('');
        expect(gaugeFigure(entrada([]), {})).toBeNull();
    });
    it('mapa de calor: un hueco no es un cero', () => {
        const data = [{ x: 'lu', f: 9, y: 0 }, { x: 'ma', f: 9, y: 10 }, { x: 'lu', f: 10, y: null }];
        const mapa = heatmapFigure(entrada(data), { row: 'f' })!;
        expect([mapa.cols, mapa.rows]).toEqual([['lu', 'ma'], ['9', '10']]);
        expect(mapa.cells.map(({ shade }) => shade)).toEqual([1, 7, null]);
        expect(mapa.cells[2]).toMatchObject({ x: 0, y: 50, label: '—' });
        expect(mapa.shades).toHaveLength(5);
    });
});
