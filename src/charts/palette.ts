/**
 * Qué color le toca a cada serie. Portado de kore-ui/src/Charts/Palette.php. El color viaja
 * siempre como token: al cambiar de tema, el navegador lo resuelve solo.
 */
export type KoreChartColor =
    | 'primary' | 'secondary' | 'accent' | 'destructive' | 'success' | 'warning' | 'info' | 'muted-fg'
    | `chart-${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}` | `seq-${1 | 2 | 3 | 4 | 5 | 6 | 7}` | `ord-${1 | 2 | 3 | 4 | 5 | 6 | 7}`
    // Cualquier color CSS, sin perder el autocompletado de los tokens.
    | (string & {});

export const SLOTS = 8;
/** Los que se distinguen entre sí con daltonismo cuando cualquier par puede tocarse, como en una nube de puntos. */
export const SCATTER_ORDER = [1, 2, 3, 6, 8] as const;
export const RAMP_STEPS = 7;

const TOKEN = /^(primary|secondary|accent|destructive|success|warning|info|muted-fg|chart-[1-8]|seq-[1-7]|ord-[1-7])$/;

/** Sin colores de sobra, gris: repetir el de la primera serie haría pasar a una por otra. */
export const slotColor = (slot: number): string => (slot >= 1 && slot <= SLOTS ? `var(--kore-chart-${slot})` : 'var(--kore-muted-fg)');

const FUNCTIONS = new Set(['rgb', 'rgba', 'hsl', 'hsla', 'hwb', 'lab', 'lch', 'oklab', 'oklch', 'color', 'color-mix', 'light-dark', 'var', 'calc', 'min', 'max', 'clamp']);

/** Con cualquier función, un color guardado en la base de datos podría ser `url(…)`, y el navegador haría la petición. */
const isColorFunction = (text: string): boolean =>
    /^[a-z-]+\([^;{}\\]*\)$/i.test(text) && [...text.matchAll(/([\w-]*)\s*\(/g)].every(([, name]) => name === '' || FUNCTIONS.has(name!.toLowerCase()));

export function seriesColor(slot: number, color?: string | null): string {
    const wanted = color?.trim();
    if (!wanted) return slotColor(slot);
    if (TOKEN.test(wanted)) return `var(--kore-${wanted})`;
    if (/^#[\da-f]{3,8}$/i.test(wanted) || isColorFunction(wanted)) return wanted;
    if (process.env.NODE_ENV !== 'production') {
        console.warn(`[kore-ui] «${wanted}» no es un color de gráfico. Usa un token (primary, success, chart-1…chart-8) o un color CSS (#e11d48, oklch(…)).`);
    }
    return slotColor(slot);
}

/** En qué escalón cae un valor. El color se reparte en escalones: en un degradado continuo no se lee un dato. */
export function bucketOf(value: number, min: number, max: number, steps = RAMP_STEPS): number {
    const span = max - min;
    if (!(span > 0) || !Number.isFinite(span)) return steps;
    return Math.max(1, Math.min(steps, Math.floor(((value - min) / span) * steps) + 1));
}

/** De un escalón de `steps` a los siete tonos de la rampa: el último es siempre el más oscuro. */
export const shadeOf = (bucket: number, steps: number): number => (steps > 1 ? Math.round(((bucket - 1) / (steps - 1)) * (RAMP_STEPS - 1)) + 1 : RAMP_STEPS);
