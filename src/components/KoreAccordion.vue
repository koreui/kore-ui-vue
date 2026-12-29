<script lang="ts">
import type { ComputedRef, InjectionKey } from 'vue';

export type KoreAccordionId = string | number;

export const KORE_ACCORDION: InjectionKey<{
    isOpen: (id: KoreAccordionId) => boolean;
    toggle: (id: KoreAccordionId) => void;
    /** Un elemento que nace abierto. */
    seed: (id: KoreAccordionId) => void;
    variant: ComputedRef<'bordered' | 'flush' | 'separated'>;
    headingLevel: ComputedRef<number>;
}> = Symbol('kore-accordion');
</script>

<script setup lang="ts">
import { computed, provide, shallowReactive } from 'vue';
import { useKoreConfig } from '../config';

const props = withDefaults(
    defineProps<{
        /** Varios abiertos a la vez. El v-model es entonces un array. */
        multiple?: boolean;
        variant?: 'bordered' | 'flush' | 'separated';
        /** El nivel de encabezado de los títulos. */
        headingLevel?: 2 | 3 | 4 | 5 | 6;
        animated?: boolean;
    }>(),
    { headingLevel: 3, animated: true },
);

/** Lo abierto. Sin él, o en `undefined`, manda el `open` de cada elemento. */
const model = defineModel<KoreAccordionId | KoreAccordionId[] | null>();

const { ui } = useKoreConfig();
const variant = computed(() => props.variant ?? ui.accordion.variant);
const seeds = shallowReactive<KoreAccordionId[]>([]);

const opened = computed<KoreAccordionId[]>(() => {
    const value = model.value;
    const list = value === undefined ? seeds : Array.isArray(value) ? value : value === null || value === '' ? [] : [value];
    return props.multiple ? [...list] : list.slice(0, 1);
});
const isSame = (a: KoreAccordionId, b: KoreAccordionId): boolean => String(a) === String(b);
const isOpen = (id: KoreAccordionId): boolean => opened.value.some((other) => isSame(other, id));

provide(KORE_ACCORDION, {
    isOpen,
    toggle(id) {
        if (!props.multiple) model.value = isOpen(id) ? null : id;
        else model.value = isOpen(id) ? opened.value.filter((other) => !isSame(other, id)) : [...opened.value, id];
    },
    seed(id) {
        if (!seeds.some((other) => isSame(other, id))) seeds.push(id);
    },
    variant,
    headingLevel: computed(() => props.headingLevel),
});

const VARIANT = {
    bordered: 'divide-y divide-kore-border overflow-hidden rounded-kore-lg border border-kore-border bg-kore-surface shadow-kore-xs',
    flush: 'divide-y divide-kore-border',
    separated: 'space-y-3',
};
</script>

<template>
    <div :class="VARIANT[variant]" :data-kore-motion="animated ? undefined : 'off'"><slot /></div>
</template>
