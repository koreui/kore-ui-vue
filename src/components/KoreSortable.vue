<script lang="ts">
export interface KoreSortMove<T = unknown> {
    item: T;
    /** Posición de la que sale y a la que llega, desde cero. */
    from: number;
    to: number;
    /** El `list-id` de cada lista. Es el mismo si no ha cambiado de lista. */
    fromList?: string | number;
    toList?: string | number;
}
</script>

<script setup lang="ts" generic="T">
import { GripVertical } from '@lucide/vue';
import { computed, useTemplateRef } from 'vue';
import { useSortable } from '../composables/sortable';
import { useKoreConfig } from '../config';
import { announce } from '../utils/announce';
import { replaceText } from '../utils/text';

const props = withDefaults(
    defineProps<{
        /** Lo que identifica a cada elemento: una clave o una función. Los textos y números se identifican solos. */
        itemKey?: string | ((item: T) => string | number);
        /** Cómo se llama cada elemento para un lector de pantalla: una clave o una función. */
        itemLabel?: string | ((item: T, index: number) => string);
        /** Entre las listas con el mismo grupo se pueden pasar elementos. */
        group?: string;
        /** Identifica esta lista en `moved`. */
        listId?: string | number;
        /** Solo se arrastra desde el asa. Sin ella, desde cualquier parte. */
        handle?: boolean;
        disabled?: boolean;
        /** Si esta lista admite un elemento que viene de otra. */
        accepts?: (item: T) => boolean;
        /** `plain`: sin caja, para pintarla en el slot. */
        variant?: 'row' | 'plain';
        tag?: string;
        itemTag?: string;
        animated?: boolean;
    }>(),
    { itemKey: 'id', itemLabel: 'label', handle: undefined, variant: 'row', tag: 'div', itemTag: 'div', animated: true },
);

const model = defineModel<readonly T[] | null>();
const emit = defineEmits<{ moved: [move: KoreSortMove<T>] }>();
defineSlots<{ default?(props: { item: T; index: number }): unknown; empty?(): unknown }>();

const { messages, ui } = useKoreConfig();
const list = useTemplateRef<HTMLElement>('list');
const items = computed(() => (model.value ?? []) as readonly T[]);
const hasHandle = computed(() => props.handle ?? ui.sortable.handle);

const read = (item: T, name: string): unknown => (typeof item === 'object' && item !== null ? (item as Record<string, unknown>)[name] : item);
const keyOf = (item: T): string => String(typeof props.itemKey === 'function' ? props.itemKey(item) : read(item, props.itemKey));
const labelOf = (item: T, index: number): string =>
    String((typeof props.itemLabel === 'function' ? props.itemLabel(item, index) : read(item, props.itemLabel)) ?? index + 1);

if (process.env.NODE_ENV !== 'production' && items.value.some((item) => keyOf(item) === 'undefined')) {
    console.warn('[kore-ui] Hay elementos de KoreSortable sin clave. Revisa item-key.');
}

const { hole, dragged, onPointerdown, onKeydown } = useSortable({
    list,
    items: () => items.value,
    keyOf: (item) => keyOf(item as T),
    id: () => props.listId,
    group: () => props.group,
    enabled: () => !props.disabled,
    accepts: (item) => props.accepts?.(item as T) ?? true,
    drop(from, to, isOwn) {
        const next = items.value.filter((_, i) => !isOwn || i !== from.index);
        next.splice(to, 0, from.item as T);
        model.value = next;
        emit('moved', { item: from.item as T, from: from.index, to, fromList: from.list, toList: props.listId });
        const name = list.value?.getAttribute('aria-label');
        const text = isOwn || !name ? messages.vue.row_moved : messages.vue.moved_to;
        if (list.value) announce(replaceText(text, { list: name ?? '', to: to + 1, total: next.length }), list.value);
    },
    remove(item) {
        model.value = items.value.filter((other) => keyOf(other) !== keyOf(item as T));
    },
});

/** Los elementos y, mientras se arrastra, el hueco. El arrastrado sigue en la página: es quien recibe los eventos del dedo. */
const entries = computed(() => {
    const rows = items.value.map((item, index) => ({ key: keyOf(item), item, index }));
    if (!hole.value) return rows;
    const others = rows.filter((row) => row.key !== dragged.value);
    const next = others[hole.value.index];
    const at = next ? rows.indexOf(next) : rows.length;
    return [...rows.slice(0, at), null, ...rows.slice(at)];
});
</script>

<template>
    <component
        :is="tag"
        ref="list"
        role="list"
        data-kore-sort-list
        class="relative flex flex-col gap-2"
        :class="group && 'min-h-10'"
        :data-kore-motion="animated ? undefined : 'off'"
        @pointerdown="onPointerdown"
    >
        <template v-for="entry in entries" :key="entry?.key ?? '\nhueco'">
            <component
                :is="itemTag"
                v-if="!entry"
                data-kore-hole
                aria-hidden="true"
                class="box-border shrink-0 rounded-kore-md border border-dashed border-kore-primary/50 bg-kore-primary/5"
                :style="{ height: `${hole?.height}px` }"
            />
            <component
                :is="itemTag"
                v-else
                role="listitem"
                :data-kore-sort-key="entry.key"
                class="relative"
                :class="[
                    variant === 'row' && 'flex items-center gap-2 kore-row px-3 py-2',
                    !hasHandle && !disabled && 'cursor-grab pointer-coarse:select-none pointer-coarse:[-webkit-touch-callout:none]',
                ]"
                :style="dragged === entry.key ? { display: 'none' } : undefined"
            >
                <!-- Sin asa a la vista sigue estando para el teclado: aparece al recibir el foco. -->
                <button
                    v-if="!disabled"
                    type="button"
                    :data-kore-grip="hasHandle ? 'visible' : 'hidden'"
                    :aria-label="replaceText(messages.vue.move_item, { item: labelOf(entry.item, entry.index) })"
                    :class="hasHandle ? ['kore-grip touch-none pointer-coarse:size-9', variant === 'plain' && 'absolute start-3 top-2.5 z-10'] : 'sr-only focus-visible:not-sr-only focus-visible:absolute! focus-visible:end-1 focus-visible:top-1 focus-visible:z-10 focus-visible:kore-grip focus-visible:bg-kore-surface'"
                    @keydown="onKeydown($event, entry.index)"
                >
                    <GripVertical class="size-4" aria-hidden="true" />
                </button>
                <slot :item="entry.item" :index="entry.index"><span class="text-sm">{{ labelOf(entry.item, entry.index) }}</span></slot>
            </component>
        </template>
        <slot v-if="items.length === 0 && !hole" name="empty" />
    </component>
</template>
