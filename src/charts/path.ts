/**
 * Los trazos de una serie: líneas, áreas y arcos. Portado de kore-ui/src/Charts/{Path,Arc}.php.
 *
 * Curva monótona derivada de d3-shape (src/curve/monotone.js), que implementa Steffen (1990).
 * Copyright 2010-2022 Mike Bostock. Licencia ISC.
 * https://github.com/d3/d3-shape/blob/main/LICENSE
 */
export type KoreChartCurve = 'linear' | 'monotone' | 'step';
export type Point = readonly [x: number, y: number];

/** Dos decimales: en un espacio de 0 a 100 el tercero no se ve, y con 2.000 puntos pesa. */
export const round = (value: number, places = 2): number => {
    const result = Math.round(value * 10 ** places) / 10 ** places;
    return result === 0 ? 0 : result;
};
const at = ([x, y]: Point): string => `${round(x)} ${round(y)}`;

/** Un solo valor no finito haría que el navegador descartara el trazo entero, sin avisar. */
const isPoint = (point: Point | null | undefined): point is Point => !!point && Number.isFinite(point[0]) && Number.isFinite(point[1]);

/** Un hueco parte el trazo: no es un cero. */
function split(points: readonly (Point | null)[]): Point[][] {
    const segments: Point[][] = [];
    let current: Point[] | null = null;
    for (const point of points) {
        if (!isPoint(point)) current = null;
        else if (current) current.push(point);
        else segments.push((current = [point]));
    }
    return segments;
}

/** La tangente se aplana en cada máximo y mínimo: la curva no enseña un pico que no está en el dato. */
function monotone(points: readonly Point[]): string {
    const last = points.length - 1;
    const sign = (n: number): number => (n < 0 ? -1 : 1);
    const inner = (i: number): number => {
        const [[x0, y0], [x1, y1], [x2, y2]] = [points[i - 1]!, points[i]!, points[i + 1]!];
        const [h0, h1] = [x1 - x0, x2 - x1];
        if (h0 === 0 || h1 === 0) return 0;
        const [s0, s1] = [(y1 - y0) / h0, (y2 - y1) / h1];
        const slope = (sign(s0) + sign(s1)) * Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs((s0 * h1 + s1 * h0) / (h0 + h1)));
        return Number.isFinite(slope) ? slope : 0;
    };
    const end = (i: number, j: number, slope: number): number => {
        const h = points[j]![0] - points[i]![0];
        return h === 0 ? slope : ((3 * (points[j]![1] - points[i]![1])) / h - slope) / 2;
    };

    let d = `M${at(points[0]!)}`;
    let before = 0;
    for (let i = 1; i <= last; i++) {
        const slope = i < last ? inner(i) : end(last - 1, last, before);
        if (i === 1) before = end(0, 1, slope);
        const [[x0, y0], [x1, y1]] = [points[i - 1]!, points[i]!];
        const dx = (x1 - x0) / 3;
        d += ` C${at([x0 + dx, y0 + dx * before])} ${at([x1 - dx, y1 - dx * slope])} ${at([x1, y1])}`;
        before = slope;
    }
    return d;
}

function step(points: readonly Point[]): string {
    let d = `M${at(points[0]!)}`;
    for (let i = 1; i < points.length; i++) {
        const [[x0, y0], [x1, y1]] = [points[i - 1]!, points[i]!];
        const middle = (x0 + x1) / 2;
        d += ` L${at([middle, y0])} L${at([middle, y1])} L${at([x1, y1])}`;
    }
    return d;
}

function trace(points: readonly Point[], curve: KoreChartCurve): string {
    // Un punto suelto entre dos huecos: con las puntas redondeadas, un trazo de longitud cero se ve.
    if (points.length === 1) return `M${at(points[0]!)} L${at(points[0]!)}`;
    if (curve === 'step') return step(points);
    if (curve === 'monotone' && points.length > 2) return monotone(points);
    return points.map((point, i) => `${i ? 'L' : 'M'}${at(point)}`).join(' ');
}

export const linePath = (points: readonly (Point | null)[], curve: KoreChartCurve = 'linear'): string => split(points).map((segment) => trace(segment, curve)).join(' ');

/** La superficie bajo la línea, cerrada contra una recta. */
export function areaPath(points: readonly (Point | null)[], baseline: number, curve: KoreChartCurve = 'linear'): string {
    return split(points)
        .filter((segment) => segment.length > 1)
        .map((segment) => `${trace(segment, curve)} L${at([segment.at(-1)![0], baseline])} L${at([segment[0]![0], baseline])} Z`)
        .join(' ');
}

/** La banda entre dos curvas: el borde de abajo se recorre del revés. Se parte donde falte cualquiera de los dos. */
export function bandPath(top: readonly (Point | null)[], base: readonly (Point | null)[], curve: KoreChartCurve = 'linear'): string {
    const isWhole = (i: number): boolean => isPoint(top[i]) && isPoint(base[i]);
    const tops = split(top.map((point, i) => (isWhole(i) ? point : null)));
    const bases = split(top.map((_, i) => (isWhole(i) ? base[i]! : null)));
    return tops
        .flatMap((segment, i) => (segment.length > 1 ? [`${trace(segment, curve)} L${trace([...bases[i]!].reverse(), curve).slice(1)} Z`] : []))
        .join(' ');
}

const onCircle = (radius: number, angle: number): Point => [50 + radius * Math.cos(angle), 50 + radius * Math.sin(angle)];

function ring(start: number, end: number, inner: number, outer: number): string {
    const large = end - start > Math.PI ? 1 : 0;
    const arc = `M${at(onCircle(outer, start))} A${round(outer)} ${round(outer)} 0 ${large} 1 ${at(onCircle(outer, end))}`;
    return inner <= 0 ? `${arc} L50 50 Z` : `${arc} L${at(onCircle(inner, end))} A${round(inner)} ${round(inner)} 0 ${large} 0 ${at(onCircle(inner, start))} Z`;
}

export interface Slice {
    path: string;
    /** El sitio que ocupa en los datos: las porciones de cero no se dibujan. */
    index: number;
    fraction: number;
    value: number;
}

/** Las porciones de un donut, desde las 12 en punto. `inner` 0 es una tarta; `pad`, grados entre porciones. */
export function donutSlices(given: readonly (number | null)[], inner = 0.6, pad = 0): Slice[] {
    const values = given.map((value) => (value !== null && Number.isFinite(value) && value > 0 ? value : 0));
    const total = values.reduce((sum, value) => sum + value, 0);
    if (total <= 0) return [];

    const hole = 50 * Math.max(0, Math.min(0.95, inner));
    const gapOf = values.filter((value) => value > 0).length > 1 ? (Math.max(0, pad) * Math.PI) / 180 : 0;
    let angle = -Math.PI / 2;
    return values.flatMap((value, index) => {
        if (value === 0) return [];
        const sweep = (value / total) * 2 * Math.PI;
        // La separación se le quita a la porción: sumada al círculo, la última pisaría a la primera.
        const gap = Math.min(gapOf, sweep / 2);
        const [start, end] = [angle + gap / 2, angle + sweep - gap / 2];
        angle += sweep;
        // Un arco de vuelta entera empieza donde acaba, y el navegador no pinta nada.
        const path =
            end - start >= 2 * Math.PI - 1e-9
                ? `${ring(start, start + Math.PI, hole, 50)} ${ring(start + Math.PI, start + 2 * Math.PI, hole, 50)}`
                : ring(start, end, hole, 50);
        return [{ path, index, fraction: value / total, value }];
    });
}

/** Un arco abierto, para trazar y no para rellenar. */
export function arcPath(start: number, end: number, radius: number): string {
    if (Math.abs(end - start) < 1e-9) return '';
    return `M${at(onCircle(radius, start))} A${round(radius)} ${round(radius)} 0 ${end - start > Math.PI ? 1 : 0} 1 ${at(onCircle(radius, end))}`;
}

/** Una marca que cruza el arco a esa altura. */
export function arcTick(angle: number, radius: number, half: number): { x1: number; y1: number; x2: number; y2: number } {
    const [[x1, y1], [x2, y2]] = [onCircle(radius - half, angle), onCircle(radius + half, angle)];
    return { x1: round(x1), y1: round(y1), x2: round(x2), y2: round(y2) };
}
