<!-- Con `paginator`, enlaces; con `total` y `v-model:page`, botones. -->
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
    { perPage: 15, siblings: 2 },
);

const model = defineModel<number>('page', { default: 1 });
/** El texto del recuento. */
defineSlots<{ info?(props: { from: number | null; to: number | null; total: number | null }): unknown }>();

const { link, form, messages } = useKoreConfig();

const state = computed<PageInfo>(() => {
    if (props.paginator) return readPaginator(props.paginator);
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
const hasNext = computed(() => (linked.value ? state.value.next !== null : state.value.page < state.value.pages));
const items = computed(() => pageSlots(state.value.page, state.value.pages, props.siblings));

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

const BASE = 'inline-flex h-8 min-w-8 items-center justify-center rounded-kore-md px-2 text-[0.8125rem] tabular-nums kore-transition kore-focus pointer-coarse:h-9 pointer-coarse:min-w-9';
const ONLY = { wide: 'max-sm:hidden', narrow: 'sm:hidden' };
const NORMAL = `${BASE} text-kore-fg hover:bg-kore-muted`;
const CURRENT = `${BASE} border border-kore-input bg-kore-field font-semibold text-kore-fg shadow-kore-xs`;
const OFF = `${BASE} cursor-not-allowed text-kore-muted-fg/40`;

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
    <div v-if="hasPrevious || hasNext || info" class="flex flex-col items-center justify-between gap-3 sm:flex-row" :inert="disabled || undefined">
        <div v-if="info" class="text-[0.8125rem] tabular-nums text-kore-muted-fg"><slot name="info" :from="state.from" :to="state.to" :total="state.total">{{ count }}</slot></div>
        <nav v-if="hasPrevious || hasNext" ref="nav" class="flex flex-wrap items-center gap-0.5 sm:gap-1" :class="info && 'sm:ms-auto'" :aria-label="label ?? messages.datatable.pagination">
            <component
                :is="tagOf(!hasPrevious)"
                v-bind="attrsOf(state.page - 1, state.previous, !hasPrevious, 'prev')"
                :class="hasPrevious ? NORMAL : OFF"
                :aria-label="messages.datatable.previous"
            >
                <ChevronLeft class="size-4 rtl:rotate-180" aria-hidden="true" />
            </component>

            <template v-for="({ page: item, only }, i) in items" :key="item ?? `salto-${i}`">
                <span v-if="item === null" :class="[BASE, 'text-kore-muted-fg/40', only && ONLY[only]]" aria-hidden="true">…</span>
                <!-- La actual también es un enlace: al elegir un número, el elemento no cambia y conserva el foco. -->
                <component
                    :is="tagOf(linked && !state.url(item))"
                    v-else
                    v-bind="attrsOf(item, state.url(item), linked && !state.url(item))"
                    :class="[item === state.page ? CURRENT : NORMAL, only && ONLY[only]]"
                    :aria-current="item === state.page ? 'page' : undefined"
                    :aria-label="replaceText(messages.datatable.go_to_page, { page: item })"
                >{{ item }}</component>
            </template>

            <component
                :is="tagOf(!hasNext)"
                v-bind="attrsOf(state.page + 1, state.next, !hasNext, 'next')"
                :class="hasNext ? NORMAL : OFF"
                :aria-label="messages.datatable.next"
            >
                <ChevronRight class="size-4 rtl:rotate-180" aria-hidden="true" />
            </component>
        </nav>
    </div>
</template>
