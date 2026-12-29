<script lang="ts">
import type { InjectionKey, Ref } from 'vue';
import type { KoreIconSource, KoreSize } from '../config';

export interface KoreDescription {
    /** Para rellenarlo con el slot `item-<key>`. */
    key?: string;
    label: string;
    /** `true` y `false` se escriben «Sí» y «No». */
    value?: string | number | boolean | null;
    icon?: KoreIconSource;
    span?: 1 | 2 | 3;
}

export const KORE_DESCRIPTIONS: InjectionKey<{ columns: Ref<number>; layout: Ref<'horizontal' | 'vertical'>; bordered: Ref<boolean>; size: Ref<KoreSize>; empty: Ref<string | undefined> }> = Symbol('kore-descriptions');
</script>

<script setup lang="ts">
import { computed, provide } from 'vue';
import { useLook } from '../composables/look';
import { useKoreConfig } from '../config';
import KoreDescriptionsItem from './KoreDescriptionsItem.vue';

const props = withDefaults(
    defineProps<{
        title?: string;
        description?: string;
        items?: readonly KoreDescription[];
        columns?: 1 | 2 | 3;
        layout?: 'horizontal' | 'vertical';
        bordered?: boolean;
        size?: KoreSize;
        /** Lo que se escribe donde no hay valor: `—`. */
        emptyText?: string;
        titleAs?: string;
    }>(),
    { bordered: undefined, titleAs: 'h3' },
);

defineSlots<{ default?(): unknown } & { [K in `item-${string}`]?: (props: { item: KoreDescription }) => unknown }>();

const { ui } = useKoreConfig();
const columns = computed(() => props.columns ?? ui.descriptions.columns);
const bordered = useLook('descriptions', 'bordered', () => props.bordered, false);
const COLUMNS = { 1: '', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3' };

provide(KORE_DESCRIPTIONS, {
    columns,
    layout: computed(() => props.layout ?? ui.descriptions.layout),
    bordered,
    size: computed(() => props.size ?? ui.descriptions.size),
    empty: computed(() => props.emptyText),
});
</script>

<template>
    <div class="text-kore-fg">
        <div v-if="title || description" class="mb-4">
            <component :is="titleAs" v-if="title" class="text-base font-semibold text-kore-fg">{{ title }}</component>
            <p v-if="description" class="mt-1 text-sm text-kore-muted-fg">{{ description }}</p>
        </div>
        <dl class="grid grid-cols-1" :class="[COLUMNS[columns], bordered ? 'gap-px overflow-hidden rounded-kore-lg border border-kore-border bg-kore-border shadow-kore-xs' : 'gap-x-6 gap-y-3']">
            <KoreDescriptionsItem v-for="(item, i) in items" :key="item.key ?? i" :label="item.label" :value="item.value" :icon="item.icon" :span="item.span">
                <template v-if="item.key && $slots[`item-${item.key}`]" #default><slot :name="`item-${item.key}`" :item /></template>
            </KoreDescriptionsItem>
            <slot />
        </dl>
    </div>
</template>
