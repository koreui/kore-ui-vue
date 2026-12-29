/** Del slot de `KoreChart` a la lista de lo que hay que pintar. */
import { camelize, Comment, Fragment, isVNode, Text } from 'vue';
import {
    KINDS,
    type KoreChartAxisXProps, type KoreChartAxisYProps, type KoreChartLegendProps, type KoreChartMark,
    type KoreChartReferenceProps, type KoreChartStreamProps, type KoreChartTooltipProps, type KoreChartZoomProps, type MarkType,
} from './marks';
import { SCATTER_ORDER, seriesColor } from './palette';

/** Una marca con su sitio en la paleta ya asignado. Los campos que no son suyos quedan vacíos. */
export type Mark = KoreChartMark & { key: string; name: string; cssColor: string; show: boolean };

export interface ChartSpec {
    marks: Mark[];
    axisX: KoreChartAxisXProps;
    axisY: KoreChartAxisYProps;
    /** `null`: no se ha pedido. */
    legend: KoreChartLegendProps | null;
    tooltip: KoreChartTooltipProps | null;
    zoom: KoreChartZoomProps | null;
    stream: KoreChartStreamProps | null;
    references: KoreChartReferenceProps[];
    /** Apagadas a propósito: un donut lleva leyenda y un mapa de calor tooltip sin pedirlos. */
    isLegendOff: boolean;
    isTooltipOff: boolean;
}

export interface SpecDefaults {
    marks?: readonly KoreChartMark[];
    legend?: boolean | 'top' | 'bottom';
    tooltip?: boolean;
    zoom?: boolean;
    format?: KoreChartAxisYProps['format'];
}

const FLAGS = new Set(['show', 'dots', 'connectors', 'highlight', 'crosshair', 'slider', 'wheel', 'transition']);

/** Las props tal como llegan al vnode: `max-gap` sin traducir, y `<X dots>` como cadena vacía. */
function readProps(raw: Record<string, unknown> | null): Record<string, unknown> {
    return Object.fromEntries(
        Object.entries(raw ?? {}).flatMap(([name, value]) => {
            const key = camelize(name);
            return value === undefined ? [] : [[key, FLAGS.has(key) ? value !== false && value !== null : value]];
        }),
    );
}

/** Un gráfico entero para ellas: no comparten ni ejes ni caja con nada. */
const ALONE: ReadonlySet<MarkType> = new Set(['donut', 'funnel', 'gauge', 'heatmap', 'waterfall']);

function warn(message: string): void {
    if (process.env.NODE_ENV !== 'production') console.warn(`[kore-ui] KoreChart: ${message}`);
}

function toMarks(given: readonly KoreChartMark[]): Mark[] {
    const taken = new Set<string>();
    // Por orden de aparición y no por las que se ven: al ocultar una, las demás no cambian de color.
    const used = new Set(given.flatMap((mark, i) => (mark.type === 'scatter' ? [] : [i + 1])));
    const nextScatter = (): number => {
        const slot = SCATTER_ORDER.find((free) => !used.has(free)) ?? 0;
        used.add(slot);
        return slot;
    };
    return given.map((mark, i) => {
        const own = 'id' in mark && mark.id ? mark.id : typeof mark.y === 'string' ? mark.y : `s${i + 1}`;
        let key = own;
        while (taken.has(key)) key = `${key}_`;
        taken.add(key);
        const slot = mark.type === 'scatter' ? nextScatter() : i + 1;
        if (slot < 1 || slot > 8) warn(`hay más series que colores distinguibles, y «${key}» sale en gris. Agrupa las menores, o reparte los datos en varios gráficos.`);
        return { ...mark, key, name: mark.label ?? own, cssColor: seriesColor(slot, 'color' in mark ? mark.color : null), show: mark.show !== false };
    });
}

/** Las que no pueden ir juntas se quitan avisando: dibujarlas mezcladas daría un gráfico que miente. */
function compatible(marks: Mark[], isHorizontal: boolean): Mark[] {
    const seen = marks.filter((mark) => mark.show);
    const alone = seen.find((mark) => ALONE.has(mark.type));
    if (alone && seen.length > 1) {
        warn(`«${alone.type}» no comparte gráfico con otras marcas. Pon las demás en el suyo.`);
        return marks.filter((mark) => mark === alone || !mark.show);
    }
    if (isHorizontal && seen.some((mark) => mark.type !== 'bar')) {
        warn('orientation="horizontal" solo sirve para barras. Las demás marcas no se pintan.');
        return marks.filter((mark) => mark.type === 'bar' || !mark.show);
    }
    return marks;
}

export function readSpec(nodes: unknown, defaults: SpecDefaults, isHorizontal: boolean): ChartSpec {
    const marks: KoreChartMark[] = [...(defaults.marks ?? [])];
    const references: KoreChartReferenceProps[] = [];
    const set: Record<string, Record<string, unknown>> = {};

    const walk = (list: unknown): void => {
        if (Array.isArray(list)) return list.forEach(walk);
        if (!isVNode(list) || list.type === Comment) return;
        if (list.type === Fragment) return walk(list.children);
        const kind = KINDS.get(list.type);
        if (!kind) {
            if (list.type !== Text || String(list.children).trim()) warn('en el slot solo van sus marcas (KoreChartLine, KoreChartBar…). Lo demás no se pinta.');
            return;
        }
        const props = readProps(list.props);
        if (kind === 'reference') references.push(props as unknown as KoreChartReferenceProps);
        else if (kind === 'axisX' || kind === 'axisY' || kind === 'legend' || kind === 'tooltip' || kind === 'zoom' || kind === 'stream') set[kind] = props;
        else marks.push({ ...props, type: kind } as unknown as KoreChartMark);
    };
    walk(nodes);

    /** Con la etiqueta en el slot manda ella, también para apagarla. */
    const optional = <P>(kind: string, preset: P | null): P | null => (set[kind] ? (set[kind].show === false ? null : (set[kind] as P)) : preset);
    return {
        marks: compatible(toMarks(marks), isHorizontal),
        axisX: set.axisX ?? {},
        axisY: { format: defaults.format, ...set.axisY },
        legend: optional<KoreChartLegendProps>('legend', defaults.legend ? { position: defaults.legend === true ? 'top' : defaults.legend } : null),
        tooltip: optional<KoreChartTooltipProps>('tooltip', defaults.tooltip ? {} : null),
        zoom: optional<KoreChartZoomProps>('zoom', defaults.zoom ? {} : null),
        stream: optional<KoreChartStreamProps>('stream', null),
        references: references.filter((reference) => reference.show !== false),
        isLegendOff: set.legend?.show === false,
        isTooltipOff: set.tooltip?.show === false,
    };
}
