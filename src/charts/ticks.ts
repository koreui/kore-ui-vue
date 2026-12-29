/**
 * Los valores redondos de un eje. Portado de kore-ui/src/Charts/Ticks.php.
 *
 * Derivado de d3-array (src/ticks.js). Copyright 2010-2023 Mike Bostock. Licencia ISC.
 * https://github.com/d3/d3-array/blob/main/LICENSE
 */

/** Medias geométricas de los pares de candidatos (1, 2), (2, 5) y (5, 10). */
const E2 = Math.sqrt(2);
const E5 = Math.sqrt(10);
const E10 = Math.sqrt(50);

/**
 * `[i1, i2, inc]`. Si `inc` es negativo, es el INVERSO del paso: 0,3 se calcula como 3/10 y
 * no como 3 × 0,1, que da 0.30000000000000004.
 */
function spec(start: number, stop: number, count: number): [number, number, number] {
    const step = count > 0 ? (stop - start) / count : 0;
    if (!(step > 0) || !Number.isFinite(step)) return [0, -1, 0];

    const power = Math.floor(Math.log10(step));
    const error = step / 10 ** power;
    const factor = error >= E10 ? 10 : error >= E5 ? 5 : error >= E2 ? 2 : 1;
    let i1: number;
    let i2: number;
    let inc: number;
    if (power < 0) {
        inc = 10 ** -power / factor;
        i1 = Math.round(start * inc);
        i2 = Math.round(stop * inc);
        if (i1 / inc < start) i1++;
        if (i2 / inc > stop) i2--;
        inc = -inc;
    } else {
        inc = 10 ** power * factor;
        i1 = Math.round(start / inc);
        i2 = Math.round(stop / inc);
        if (i1 * inc < start) i1++;
        if (i2 * inc > stop) i2--;
    }
    // No cabe ni uno con los que se piden: se busca con el doble.
    return i2 < i1 && count >= 0.5 && count < 2 ? spec(start, stop, count * 2) : [i1, i2, inc];
}

/** `count` es una pista: salen entre la mitad y el doble. */
export function ticks(start: number, stop: number, count = 10): number[] {
    if (count <= 0 || !Number.isFinite(start) || !Number.isFinite(stop)) return [];
    if (start === stop) return [start];

    const reverse = stop < start;
    const [i1, i2, inc] = reverse ? spec(stop, start, count) : spec(start, stop, count);
    const out = Array.from({ length: Math.max(0, i2 - i1 + 1) }, (_, i) => (inc < 0 ? (i1 + i) / -inc : (i1 + i) * inc));
    return reverse ? out.reverse() : out;
}

/** El paso entre ticks, con signo. */
export function tickStep(start: number, stop: number, count = 10): number {
    const reverse = stop < start;
    const inc = reverse ? spec(stop, start, count)[2] : spec(start, stop, count)[2];
    return inc === 0 ? 0 : (reverse ? -1 : 1) * (inc < 0 ? 1 / -inc : inc);
}

/** Redondea hacia fuera hasta caer en ticks. Al hacerlo puede cambiar el paso, y se repite. */
export function nice(min: number, max: number, count = 10): [number, number] {
    if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) return [min, max];

    let start = Math.min(min, max);
    let stop = Math.max(min, max);
    let previous: number | null = null;
    for (let i = 0; i < 10; i++) {
        const step = spec(start, stop, count)[2];
        if (step === previous || step === 0) break;
        if (step > 0) {
            start = Math.floor(start / step) * step;
            stop = Math.ceil(stop / step) * step;
        } else {
            start = Math.ceil(start * step) / step;
            stop = Math.floor(stop * step) / step;
        }
        previous = step;
    }
    // El `+ 0` quita el signo a un -0.
    return min <= max ? [start + 0, stop + 0] : [stop + 0, start + 0];
}

/** Cuántos decimales pide un paso para no mentir: con 0,05 y uno solo, el eje diría «0,1». */
export function stepDecimals(step: number): number {
    const size = Math.abs(step);
    return size > 0 && Number.isFinite(size) ? Math.max(0, -Math.floor(Math.log10(size) + 1e-12)) : 0;
}
