<script lang="ts">
import type { Component } from 'vue';
import type { KoreIconSource } from '../config';

export interface KoreBreadcrumb {
    label: string;
    href?: string | null;
    /** Lo mismo que `href`: así lo llama el registro de migas de Laravel. */
    url?: string | null;
    icon?: KoreIconSource | null;
    tooltip?: string | null;
    /** De fábrica, la última. */
    current?: boolean | null;
}
</script>

<script setup lang="ts">
import { Ellipsis } from '@lucide/vue';
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import { useLinkTag } from '../composables/link';
import { useKoreConfig, type KoreSize } from '../config';
import { safeHref } from '../utils/table-values';
import KoreIcon from './KoreIcon.vue';
import KoreTooltip from './KoreTooltip.vue';

const props = withDefaults(
    defineProps<{
        items?: readonly KoreBreadcrumb[] | null;
        /** Un texto (`/`) o un componente de icono. */
        separator?: string | Component;
        separatorClass?: string;
        size?: 'xs' | KoreSize;
        /** Con más, las de en medio se pliegan detrás de unos puntos. Mínimo 3. */
        maxItems?: number;
        /** Datos para buscadores. Como texto, el dominio con el que completar las direcciones. */
        jsonLd?: boolean | string;
        animated?: boolean;
    }>(),
    { jsonLd: undefined, animated: true },
);

defineSlots<{ left?(): unknown; right?(): unknown; item?(props: { item: KoreBreadcrumb; current: boolean }): unknown }>();

const { messages, breadcrumbs } = useKoreConfig();
const linkTag = useLinkTag();
const list = useTemplateRef('list');
const isExpanded = ref(false);
// En un layout que no se desmonta, otra página empieza plegada.
watch(() => props.items?.map((item) => item.label).join('\n'), () => (isExpanded.value = false));

const SIZE = {
    xs: { gap: 'gap-0.5', text: 'text-xs', icon: 'size-3' },
    sm: { gap: 'gap-1', text: 'text-sm', icon: 'size-3.5' },
    md: { gap: 'gap-1.5', text: 'text-sm', icon: 'size-4' },
    lg: { gap: 'gap-2', text: 'text-base', icon: 'size-5' },
};
const look = computed(() => SIZE[props.size ?? breadcrumbs.size]);
const divider = computed(() => props.separator ?? breadcrumbs.separator);

const all = computed(() => {
    const items = props.items ?? [];
    const marked = items.findIndex((item) => item.current);
    const current = marked === -1 ? items.length - 1 : marked;
    return items.map((item, i) => ({ item, key: i, href: safeHref(item.href ?? item.url) ?? null, isCurrent: i === current }));
});

/** Los puntos cuentan como una: la primera, los puntos y las últimas. */
const folded = computed(() => {
    const max = Math.max(3, Math.trunc(props.maxItems ?? 0));
    const count = props.maxItems && all.value.length > max ? all.value.length - (max - 1) : 0;
    // La actual se ve siempre, aunque esté en medio.
    return all.value.filter(({ key, isCurrent }) => key > 0 && key <= count && !isCurrent);
});
const isFolded = computed(() => folded.value.length > 0 && !isExpanded.value);
const shown = computed(() => (isFolded.value ? all.value.filter((crumb) => !folded.value.includes(crumb)) : all.value));

async function expand(): Promise<void> {
    const first = folded.value[0]!.key;
    isExpanded.value = true;
    await nextTick();
    // Los puntos ya no están: el foco pasa a lo primero que ha aparecido.
    list.value?.querySelector<HTMLElement>(`[data-kore-crumb="${first}"]`)?.focus();
}

const schema = computed(() => {
    const wanted = props.jsonLd ?? breadcrumbs.jsonLd;
    if (!wanted || all.value.length === 0) return null;
    const absolute = (href: string): string => {
        try {
            return typeof wanted === 'string' ? new URL(href, wanted).href : href;
        } catch {
            return href;
        }
    };
    const itemListElement = all.value.map(({ item, href, isCurrent }, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: item.label,
        ...(href && !isCurrent ? { item: absolute(href) } : {}),
    }));
    // Un nombre con el cierre de la etiqueta dentro la cerraría.
    return JSON.stringify({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement }).replace(/</g, '\\u003c');
});
</script>

<template>
    <nav v-if="all.length > 0" class="flex min-w-0 items-center gap-2" :aria-label="messages.ui.breadcrumb" :data-kore-motion="animated ? undefined : 'off'">
        <slot name="left" />
        <ol ref="list" role="list" class="flex min-w-0 flex-wrap items-center" :class="look.gap">
            <template v-for="(crumb, i) in shown" :key="crumb.key">
                <li v-if="i > 0" aria-hidden="true" class="flex items-center text-kore-muted-fg/60 select-none" :class="separatorClass">
                    <span v-if="typeof divider === 'string'" :class="look.text">{{ divider }}</span>
                    <component :is="divider" v-else class="shrink-0 rtl:-scale-x-100" :class="look.icon" />
                </li>
                <template v-if="isFolded && i === 1">
                    <li class="flex items-center">
                        <button
                            type="button"
                            class="flex min-h-6 items-center rounded-kore-sm px-1 text-kore-muted-fg kore-transition kore-focus hover:bg-kore-muted hover:text-kore-fg pointer-coarse:p-2"
                            :aria-label="messages.ui.breadcrumb_expand"
                            @click="expand"
                        ><Ellipsis :class="look.icon" aria-hidden="true" /></button>
                    </li>
                    <li aria-hidden="true" class="flex items-center text-kore-muted-fg/60 select-none" :class="separatorClass">
                        <span v-if="typeof divider === 'string'" :class="look.text">{{ divider }}</span>
                        <component :is="divider" v-else class="shrink-0 rtl:-scale-x-100" :class="look.icon" />
                    </li>
                </template>
                <li class="flex min-w-0 items-center">
                    <component :is="crumb.item.tooltip ? KoreTooltip : 'span'" v-bind="crumb.item.tooltip ? { text: crumb.item.tooltip } : { class: 'contents' }">
                        <component
                            :is="crumb.href && !crumb.isCurrent ? linkTag(crumb.href) : 'span'"
                            :href="crumb.href && !crumb.isCurrent ? crumb.href : undefined"
                            :aria-current="crumb.isCurrent ? 'page' : undefined"
                            :data-kore-crumb="crumb.key"
                            :tabindex="crumb.href && !crumb.isCurrent ? undefined : -1"
                            class="flex min-w-0 items-center rounded-kore-sm"
                            :class="[look.gap, look.text, crumb.href && !crumb.isCurrent ? 'text-kore-muted-fg kore-transition kore-focus hover:text-kore-fg' : crumb.isCurrent ? 'font-medium text-kore-fg outline-none' : 'text-kore-muted-fg outline-none']"
                        >
                            <slot name="item" :item="crumb.item" :current="crumb.isCurrent">
                                <KoreIcon v-if="crumb.item.icon" :name="crumb.item.icon" :size="size ?? breadcrumbs.size" class="shrink-0" />
                                <span class="truncate">{{ crumb.item.label }}</span>
                            </slot>
                        </component>
                    </component>
                </li>
            </template>
        </ol>
        <slot name="right" />
        <!-- eslint-disable-next-line vue/no-v-text-v-html-on-component -->
        <component :is="'script'" v-if="schema" type="application/ld+json" v-html="schema" />
    </nav>
</template>
