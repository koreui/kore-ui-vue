<!-- El dibujo. Aparte de lo que se señala: mover el ratón no puede repintar miles de barras. -->
<script setup lang="ts">
import { computed } from 'vue';
import type { Bar, Plot, Serie } from '../../charts/plot';

const props = defineProps<{ plot: Plot; hasGrid: boolean; clip?: string; /** Las barras siguen a su dato y no a su sitio: al entrar uno nuevo, se desplazan. */ isLive: boolean }>();

const gridLines = computed(() => props.plot.valueTicks.map((tick) => ({ [props.plot.isHorizontal ? '--kx' : '--ky']: tick.pos })));
const references = computed(() =>
    props.plot.references.flatMap((reference) => {
        const from = Math.max(0, reference.pos);
        const to = Math.min(100, reference.pos + reference.size);
        if (to < from) return [];
        const isBand = to > from;
        const isRow = reference.axis === 'y';
        const place = { [isRow ? 'top' : 'left']: `${from}%`, ...(isBand && { [isRow ? 'height' : 'width']: `${to - from}%` }) };
        return [{
            ...reference, isBand, isRow, isEnd: !isRow && from > 70, place,
            style: {
                ...place,
                [isBand ? 'background' : 'borderColor']: isBand ? `color-mix(in oklch, ${reference.color} 14%, transparent)` : reference.color,
            },
        }];
    }),
);
/** Por lo que traía el dato, y no por cómo se escribe. Si se repite, con un número. */
const ids = computed(() => {
    if (!props.isLive) return null;
    const seen = new Map<string, number>();
    return Array.from({ length: props.plot.rows }, (_, row) => {
        const id = props.plot.id(row);
        const times = seen.get(id) ?? 0;
        seen.set(id, times + 1);
        return `b${id}#${times}`;
    });
});
const barStyle = (serie: Serie, bar: Bar) => ({ '--kore-series': serie.color, '--kx': bar.x, '--kw': bar.w, '--ky': bar.y, '--kh': bar.h });
</script>

<template>
    <div v-if="hasGrid" class="kore-chart-grid" aria-hidden="true">
        <div v-for="(style, i) in gridLines" :key="i" class="kore-chart-grid-line" :style />
    </div>
    <div
        v-for="(reference, i) in references"
        :key="`r${i}`"
        aria-hidden="true"
        class="pointer-events-none absolute"
        :class="[reference.isRow ? 'inset-x-0' : 'inset-y-0', !reference.isBand && (reference.isRow ? 'border-t border-dashed' : 'border-l border-dashed')]"
        :style="reference.style"
    />
    <!-- Una capa por cada grupo seguido de marcas del mismo medio: el orden en que se escriben es el orden en que se pintan. -->
    <template v-for="(layer, i) in plot.layers" :key="i">
        <!-- Aquí dentro solo hay trazos: con el escalado sin proporción, un círculo o un texto saldrían deformados. -->
        <svg v-if="layer.isTrace" class="kore-chart-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false" :style="{ clipPath: clip }">
            <template v-for="serie in layer.series" :key="serie.key">
                <path v-if="serie.area" class="kore-chart-area" :d="serie.area" :data-kore-stacked="serie.isStacked || undefined" :data-kore-serie="serie.key" :style="{ '--kore-series': serie.color }" />
                <path v-if="serie.line" class="kore-chart-line" :d="serie.line" :data-kore-serie="serie.key" vector-effect="non-scaling-stroke" :style="{ '--kore-series': serie.color }" />
            </template>
        </svg>
        <div v-if="!layer.isTrace || layer.series.some((serie) => serie.dots.length)" class="kore-chart-marks" aria-hidden="true" :style="{ clipPath: clip }">
            <template v-for="serie in layer.series" :key="serie.key">
                <div
                    v-for="bar in serie.bars"
                    :key="ids ? ids[bar.row] : bar.row"
                    class="kore-chart-bar"
                    :data-kore-serie="serie.key"
                    :data-row="bar.row"
                    :data-negative="bar.isNegative || undefined"
                    :data-cap="bar.isCap || undefined"
                    :data-variant="bar.variant"
                    :style="barStyle(serie, bar)"
                />
                <div v-for="(link, n) in serie.connectors" :key="`c${n}`" class="kore-chart-connector" :style="{ '--kx': link.x, '--kw': link.w, '--ky': link.y }" />
                <div
                    v-for="dot in serie.dots"
                    :key="`d${dot.row}`"
                    class="kore-chart-dot pointer-events-auto"
                    :class="serie.type === 'scatter' && 'opacity-70'"
                    :data-kore-serie="serie.key"
                    :data-row="dot.row"
                    :style="{ '--kore-series': serie.color, '--kx': dot.x, '--ky': dot.y, width: `${dot.size}px`, height: `${dot.size}px` }"
                />
            </template>
        </div>
    </template>
    <!-- Los nombres, al final: debajo de una línea no se leerían. -->
    <div v-for="(reference, i) in references" :key="`l${i}`" aria-hidden="true" class="pointer-events-none absolute" :class="reference.isRow ? 'inset-x-0' : 'inset-y-0'" :style="reference.place">
        <span
            v-if="reference.label"
            class="absolute rounded-kore-sm bg-kore-surface/90 px-1 py-0.5 text-xs leading-none whitespace-nowrap text-kore-muted-fg"
            :class="reference.isRow ? ['right-0', reference.pos < 10 ? 'top-0' : 'bottom-full'] : ['top-0', reference.isEnd ? 'right-full' : 'left-0']"
        >{{ reference.label }}</span>
    </div>
</template>
