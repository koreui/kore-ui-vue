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
import { computed, useModel, useTemplateRef } from 'vue';
import { useSortable } from '../composables/sortable';
import { useKoreConfig } from '../config';
import { announce } from '../utils/announce';
import { replaceText } from '../utils/text';

const props = withDefaults(
    defineProps<{
        modelValue?: readonly T[] | null;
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

// Sin `defineModel`: lo que recibe puede ser de solo lectura o `null`; lo que emite es siempre una lista.
const model = useModel(props, 'modelValue');
const emit = defineEmits<{ 'update:modelValue': [value: T[]]; moved: [move: KoreSortMove<T>] }>();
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

const { isReceiving, onPointerdown, onKeydown } = useSortable({
    list,
    items: () => items.value,
    keyOf: (item) => keyOf(item as T),
    id: () => props.listId,
    group: () => props.group,
    enabled: () => !props.disabled,
    accepts: (item) => props.accepts?.(item as T) ?? true,
    insert(item, to, own) {
        const next = items.value.filter((_, i) => i !== own);
        next.splice(to, 0, item as T);
        model.value = next;
        const name = list.value?.getAttribute('aria-label');
        const text = own !== undefined || !name ? messages.vue.row_moved : messages.vue.moved_to;
        if (list.value) announce(replaceText(text, { list: name ?? '', to: to + 1, total: next.length }), list.value);
    },
    remove(item) {
        model.value = items.value.filter((other) => keyOf(other) !== keyOf(item as T));
    },
    moved: (move) => emit('moved', move as KoreSortMove<T>),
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
        <component
            :is="itemTag"
            v-for="(item, index) in items"
            :key="keyOf(item)"
            role="listitem"
            :data-kore-sort-key="keyOf(item)"
            class="relative"
            :class="[
                variant === 'row' && 'flex items-center gap-2 kore-row px-3 py-2',
                !hasHandle && !disabled && 'cursor-grab pointer-coarse:select-none pointer-coarse:[-webkit-touch-callout:none]',
            ]"
        >
            <!-- Sin asa a la vista sigue estando para el teclado: aparece al recibir el foco. -->
            <button
                v-if="!disabled"
                type="button"
                :data-kore-grip="hasHandle ? 'visible' : 'hidden'"
                :aria-label="replaceText(messages.vue.move_item, { item: labelOf(item, index) })"
                :class="hasHandle ? ['kore-grip touch-none pointer-coarse:size-9', variant === 'plain' && 'absolute start-3 top-2.5 z-10'] : 'sr-only focus-visible:not-sr-only focus-visible:absolute! focus-visible:end-1 focus-visible:top-1 focus-visible:z-10 focus-visible:kore-grip focus-visible:bg-kore-surface'"
                @keydown="onKeydown($event, index)"
            >
                <GripVertical class="size-4" aria-hidden="true" />
            </button>
            <slot :item :index><span class="min-w-0 text-sm wrap-anywhere">{{ labelOf(item, index) }}</span></slot>
        </component>
        <slot v-if="items.length === 0 && !isReceiving" name="empty" />
    </component>
</template>
