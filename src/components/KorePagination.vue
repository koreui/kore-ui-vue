<!-- Con `paginator`, enlaces; con `total` y `v-model:page`, botones. -->
<script lang="ts">
/**
 * `default`: flechas y números. `simple`: «Anterior» y «Siguiente», para cuando el número
 * no dice nada. `compact`: «3 / 12» en un carril, que siempre ocupa lo mismo. `minimal`:
 * los números sin cajas.
 */
export type KorePaginationVariant = 'default' | 'simple' | 'compact' | 'minimal';
</script>

<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue';
import { computed, nextTick, onMounted, useTemplateRef, watch, type Component } from 'vue';
import { useKoreConfig } from '../config';
import { pageSlots, readPaginator, withoutOrigin, type KorePaginator, type PageInfo } from '../utils/paginator';
import { localeTag, replaceText } from '../utils/text';

const props = withDefaults(
    defineProps<{
        /** El de Laravel, tal como llega: completo, simple o por cursor. */
        paginator?: KorePaginator;
        /** Sin `paginator`: cuántos resultados hay. */
        total?: number;
        perPage?: number;
        /** Sin `paginator` ni `total`: si hay una página después. */
        more?: boolean;
        variant?: KorePaginationVariant;
        /** Páginas a cada lado de la actual. */
        siblings?: number;
        /** «Mostrando 1 a 15 de 45 resultados». */
        info?: boolean;
        /** El componente de los enlaces. De fábrica, el de `createKoreUi({ link })`. */
        as?: Component | string;
        /** Props para cada enlace: `{ preserveScroll: true, only: ['usuarios'] }`. */
        linkProps?: Record<string, unknown>;
        label?: string;
        disabled?: boolean;
    }>(),
    { perPage: 15, siblings: 2, variant: 'default', more: undefined },
);

const model = defineModel<number>('page', { default: 1 });
/** El texto del recuento. */
defineSlots<{ info?(props: { from: number | null; to: number | null; total: number | null }): unknown }>();

const { link, form, messages } = useKoreConfig();

const state = computed<PageInfo>(() => {
    if (props.paginator) return readPaginator(props.paginator);
    if (props.more !== undefined && props.total === undefined) {
        return { page: Math.max(1, model.value), pages: 0, total: null, previous: null, next: null, url: () => null, from: null, to: null };
    }
    const total = props.total ?? 0;
    const pages = Math.max(1, Math.ceil(total / props.perPage));
    const page = Math.min(Math.max(1, model.value), pages);
    return {
        page, pages, total, previous: null, next: null, url: () => null,
        from: total ? (page - 1) * props.perPage + 1 : 0, to: Math.min(page * props.perPage, total),
    };
});
const linked = computed(() => Boolean(props.paginator));
const hasPrevious = computed(() => (linked.value ? state.value.previous !== null : state.value.page > 1));
const hasNext = computed(() => (linked.value ? state.value.next !== null : (props.more ?? state.value.page < state.value.pages)));
const items = computed(() => (props.variant === 'simple' || props.variant === 'compact' ? [] : pageSlots(state.value.page, state.value.pages, props.siblings)));

// Al filtrar puede haber menos páginas. Quien tiene la página debe saberlo, o pediría una que no existe.
onMounted(() => {
    watch([() => props.total, () => props.perPage, model], () => {
        if (!linked.value && props.total && model.value !== state.value.page) model.value = state.value.page;
    }, { immediate: true });
});

/** La flecha que se queda sin sitio adonde ir cambia de elemento, y el foco se perdería. */
const nav = useTemplateRef<HTMLElement>('nav');
watch(() => props.paginator, async () => {
    if (!nav.value?.contains(document.activeElement)) return;
    await nextTick();
    if (document.activeElement !== document.body) return;
    (nav.value?.querySelector<HTMLElement>('a[aria-current], a[href]'))?.focus({ preventScroll: true });
});

const count = computed(() => {
    const { from, to, total } = state.value;
    if (total === 0) return messages.datatable.showing_none;
    if (total === null) return '';
    const write = new Intl.NumberFormat(localeTag(form.number.locale));
    return replaceText(messages.datatable.showing, { from: write.format(from ?? 0), to: write.format(to ?? 0), total: write.format(total) });
});

const ONLY = { wide: 'max-sm:hidden', narrow: 'sm:hidden' };
const BOX = 'inline-flex h-8 min-w-8 items-center justify-center rounded-kore-md px-2 text-[0.8125rem] tabular-nums kore-transition kore-focus pointer-coarse:h-9 pointer-coarse:min-w-9';
const BARE = 'relative inline-flex min-w-7 items-center justify-center rounded-kore-sm px-1 py-1 text-sm tabular-nums kore-transition kore-focus pointer-coarse:min-h-9 pointer-coarse:min-w-9';
const RAIL = 'inline-flex size-7 items-center justify-center rounded-kore-sm kore-transition kore-focus pointer-coarse:size-9';
const LOOK = {
    default: { base: BOX, on: 'text-kore-fg hover:bg-kore-muted', current: 'border border-kore-input bg-kore-field font-semibold text-kore-fg shadow-kore-xs' },
    simple: { base: 'kore-tool', on: '', current: '' },
    compact: { base: RAIL, on: 'text-kore-fg hover:bg-kore-muted', current: '' },
    minimal: { base: BARE, on: 'text-kore-muted-fg hover:text-kore-fg', current: 'font-semibold text-kore-primary-text after:absolute after:inset-x-1 after:bottom-0 after:h-0.5 after:rounded-full after:bg-kore-primary' },
};
const look = computed(() => LOOK[props.variant]);
const arrow = (isOn: boolean): string[] => [look.value.base, isOn ? look.value.on : props.variant === 'simple' ? 'cursor-not-allowed opacity-50' : 'cursor-not-allowed text-kore-muted-fg/40'];

/**
 * Un enlace o un botón. En botones, el que se queda sin sitio adonde ir sigue siendo el
 * mismo elemento: si se cambiara, quien usa el teclado perdería el foco al llegar al final.
 */
const tagOf = (off: boolean): Component | string => (!linked.value ? 'button' : off ? 'span' : (props.as ?? link));

function attrsOf(page: number, url: string | null, off: boolean, rel?: 'prev' | 'next'): Record<string, unknown> {
    if (!linked.value) return { type: 'button', 'aria-disabled': off || undefined, onClick: () => off || (model.value = page) };
    if (off) return { role: 'link', 'aria-disabled': true };
    const plain = typeof (props.as ?? link) === 'string';
    return { href: plain ? url : withoutOrigin(url!), rel, ...(plain ? {} : props.linkProps) };
}
</script>

<template>
    <div v-if="hasPrevious || hasNext || info" class="flex flex-col items-center justify-between gap-3 sm:flex-row sm:flex-wrap" :inert="disabled || undefined">
        <div v-if="info" class="text-[0.8125rem] tabular-nums text-kore-muted-fg" :aria-live="linked ? undefined : 'polite'"><slot name="info" :from="state.from" :to="state.to" :total="state.total">{{ count }}</slot></div>
        <nav v-if="hasPrevious || hasNext" ref="nav" class="flex flex-wrap items-center gap-0.5 sm:gap-1" :class="[info && 'sm:ms-auto', variant === 'compact' && 'rounded-kore-md border border-kore-border bg-kore-surface p-0.5 sm:gap-0.5']" :aria-label="label ?? messages.datatable.pagination">
            <component
                :is="tagOf(!hasPrevious)"
                v-bind="attrsOf(state.page - 1, state.previous, !hasPrevious, 'prev')"
                :class="arrow(hasPrevious)"
                :aria-label="messages.datatable.previous"
            >
                <ChevronLeft class="size-4 rtl:rotate-180" aria-hidden="true" />
                <template v-if="variant === 'simple'">{{ messages.datatable.previous }}</template>
            </component>

            <span v-if="variant === 'compact' && state.page > 0" class="px-2 text-sm text-kore-muted-fg tabular-nums select-none">
                <span class="font-semibold text-kore-fg">{{ state.page }}</span><template v-if="state.pages"> / {{ state.pages }}</template>
            </span>

            <template v-for="({ page: item, only }, i) in items" :key="item ?? `salto-${i}`">
                <span v-if="item === null" :class="[look.base, 'text-kore-muted-fg/40', only && ONLY[only]]" aria-hidden="true">…</span>
                <!-- La actual también es un enlace: al elegir un número, el elemento no cambia y conserva el foco. -->
                <component
                    :is="tagOf(linked && !state.url(item))"
                    v-else
                    v-bind="attrsOf(item, state.url(item), linked && !state.url(item))"
                    :class="[look.base, item === state.page ? look.current : look.on, only && ONLY[only]]"
                    :aria-current="item === state.page ? 'page' : undefined"
                    :aria-label="replaceText(messages.datatable.go_to_page, { page: item })"
                >{{ item }}</component>
            </template>

            <component
                :is="tagOf(!hasNext)"
                v-bind="attrsOf(state.page + 1, state.next, !hasNext, 'next')"
                :class="arrow(hasNext)"
                :aria-label="messages.datatable.next"
            >
                <template v-if="variant === 'simple'">{{ messages.datatable.next }}</template>
                <ChevronRight class="size-4 rtl:rotate-180" aria-hidden="true" />
            </component>
        </nav>
    </div>
</template>
