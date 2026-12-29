<script setup lang="ts">
import { TrendingDown, TrendingUp } from '@lucide/vue';
import { computed, useTemplateRef } from 'vue';
import { useCountUp } from '../composables/count-up';
import { useLinkTag } from '../composables/link';
import { useLook } from '../composables/look';
import { useKoreConfig, type KoreIconSource } from '../config';
import { TINT, type KoreTone } from '../utils/palette';
import { localeTag } from '../utils/text';
import { linkHref } from '../utils/table-values';
import KoreIcon from './KoreIcon.vue';
import KoreSkeletonStats from './KoreSkeletonStats.vue';

const props = withDefaults(
    defineProps<{
        label?: string;
        /** Un número se cuenta y se escribe según el idioma. Un texto se deja como está. */
        value?: number | string | null;
        previousValue?: number | null;
        /** La variación en porcentaje, si ya viene calculada. */
        change?: number | null;
        icon?: KoreIconSource;
        href?: string;
        trend?: 'auto' | 'up' | 'down' | 'none';
        /** Bajar es bueno: gastos, quejas, tiempos de espera. */
        invertTrend?: boolean;
        /** Cómo se escribe el número. O las opciones de `Intl.NumberFormat`: `{ style: 'currency', currency: 'MXN' }`. */
        format?: Intl.NumberFormatOptions | ((value: number) => string);
        animated?: boolean;
        variant?: 'default' | 'compact';
        color?: KoreTone;
        bordered?: boolean;
        shadow?: boolean;
        padding?: boolean;
        skeleton?: boolean;
    }>(),
    { trend: 'auto', color: 'primary', animated: undefined, bordered: undefined, shadow: undefined, padding: undefined },
);

defineSlots<{ default?(): unknown }>();

const { ui, form, messages } = useKoreConfig();
const linkTag = useLinkTag();
const figure = useTemplateRef<HTMLElement>('figure');
const compact = computed(() => (props.variant ?? ui.stats.variant) === 'compact');
const moves = computed(() => props.animated ?? ui.stats.animated);
const bordered = useLook('stats', 'bordered', () => props.bordered, true);
const shadow = useLook('stats', 'shadow', () => props.shadow, true);
const padding = useLook('stats', 'padding', () => props.padding, true);

const number = computed(() => (typeof props.value === 'number' && Number.isFinite(props.value) ? props.value : null));
const counted = useCountUp(figure, () => number.value, () => moves.value);
const formatter = computed(() => new Intl.NumberFormat(localeTag(form.number.locale), typeof props.format === 'object' ? props.format : undefined));
const write = (n: number): string => (typeof props.format === 'function' ? props.format(n) : formatter.value.format(n));

const final = computed(() => (number.value === null ? String(props.value ?? '') : write(number.value)));
const shown = computed(() => (counted.value === null || number.value === null ? final.value : write(counted.value)));

const change = computed(() => {
    if (props.trend === 'none') return null;
    if (props.change !== undefined && props.change !== null) return props.change;
    if (number.value === null || !props.previousValue) return null;
    return Math.round(((number.value - props.previousValue) / Math.abs(props.previousValue)) * 1000) / 10;
});
const link = computed(() => linkHref(props.href));
const direction = computed(() => (props.trend === 'up' || props.trend === 'down' ? props.trend : change.value === 0 ? 'flat' : (change.value ?? 0) > 0 ? 'up' : 'down'));
const trendColor = computed(() => {
    if (direction.value === 'flat') return 'text-kore-muted-fg';
    return (direction.value === 'up') !== props.invertTrend ? 'text-kore-success-text' : 'text-kore-destructive-text';
});
const percent = computed(() => new Intl.NumberFormat(localeTag(form.number.locale), { maximumFractionDigits: 1 }).format(Math.abs(change.value ?? 0)));
</script>

<template>
    <KoreSkeletonStats v-if="skeleton" :variant :icon="Boolean(icon)" :trend="trend !== 'none'" :bordered :shadow :padding />
    <component
        :is="link ? linkTag(link) : 'div'"
        v-else
        :href="link"
        class="block rounded-kore-lg bg-kore-surface"
        :class="[bordered && 'border border-kore-border', shadow && 'shadow-kore-sm', padding && (compact ? 'p-4' : 'p-6'), link && 'hover:shadow-kore-md kore-transition kore-focus']"
        :data-kore-motion="moves ? undefined : 'off'"
    >
        <div class="flex items-center" :class="compact ? 'gap-3' : 'justify-between gap-4'">
            <div v-if="icon && compact" class="flex size-10 shrink-0 items-center justify-center rounded-kore-md" :class="TINT[color]"><KoreIcon :name="icon" class="size-5" /></div>
            <div class="min-w-0 flex-1">
                <p v-if="label" class="font-medium text-kore-muted-fg" :class="compact ? 'truncate text-xs' : 'text-sm'">{{ label }}</p>
                <!-- El lector de pantalla y el papel reciben la cifra, no la cuenta. -->
                <p ref="figure" class="font-semibold tracking-tight tabular-nums text-kore-fg" :class="compact ? 'text-xl' : 'mt-1 text-3xl'">
                    <span aria-hidden="true" class="print:hidden">{{ shown }}</span><span class="sr-only print:not-sr-only">{{ final }}</span>
                </p>
            </div>
            <div v-if="icon && !compact" class="flex size-12 shrink-0 items-center justify-center rounded-kore-lg" :class="TINT[color]"><KoreIcon :name="icon" class="size-6" /></div>
            <div v-if="compact && change !== null" class="flex shrink-0 items-center gap-0.5 text-xs font-medium" :class="trendColor">
                <component :is="direction === 'down' ? TrendingDown : TrendingUp" v-if="direction !== 'flat'" class="size-4" aria-hidden="true" />
                <span v-if="direction !== 'flat'" class="sr-only">{{ messages.vue[`trend_${direction}`] }}</span>{{ percent }}%
            </div>
        </div>
        <template v-if="!compact">
            <div v-if="change !== null" class="mt-2 flex items-center gap-1 text-sm font-medium" :class="trendColor">
                <component :is="direction === 'down' ? TrendingDown : TrendingUp" v-if="direction !== 'flat'" class="size-4" aria-hidden="true" />
                <span v-if="direction !== 'flat'" class="sr-only">{{ messages.vue[`trend_${direction}`] }}</span>{{ percent }}%
            </div>
        </template>
        <div v-if="$slots.default" class="mt-2 text-sm text-kore-muted-fg"><slot /></div>
    </component>
</template>
