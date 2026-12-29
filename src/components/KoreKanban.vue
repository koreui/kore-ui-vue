<script lang="ts">
import type { KoreTone } from '../utils/palette';

export interface KoreKanbanColumn {
    id: string | number;
    label?: string;
    color?: KoreTone;
    /** Con tantas tarjetas no admite más. */
    max?: number;
    /** No se mueve nada de ella ni a ella. */
    disabled?: boolean;
}

export interface KoreKanbanCard {
    id: string | number;
    column: string | number;
    title?: string;
    description?: string;
    badge?: string;
    badgeColor?: KoreTone;
}

export interface KoreKanbanMove<T = KoreKanbanCard, C = string | number> {
    /** La tarjeta, ya con su columna nueva. */
    card: T;
    column: C;
    /** Posición dentro de la columna, desde cero. */
    position: number;
    fromColumn: C;
    fromPosition: number;
}
</script>

<script setup lang="ts" generic="T extends object = KoreKanbanCard, C extends KoreKanbanColumn = KoreKanbanColumn">
import { computed, useId } from 'vue';
import { useKoreConfig } from '../config';
import { FILL } from '../utils/palette';
import KoreBadge from './KoreBadge.vue';
import KoreSortable, { type KoreSortMove } from './KoreSortable.vue';

type Move = KoreKanbanMove<T, C['id']>;

const props = withDefaults(
    defineProps<{
        columns: readonly C[];
        /** En qué propiedad está cada cosa: `card-column="status"`. */
        cardKey?: string;
        cardColumn?: string;
        cardLabel?: string;
        /** Guarda el cambio. Si falla, la tarjeta vuelve a su sitio. */
        action?: (move: Move) => unknown;
        /** Si una tarjeta puede ir a una columna. */
        canMove?: (card: T, column: C) => boolean;
        /** Solo se arrastra desde el asa. */
        handle?: boolean;
        disabled?: boolean;
        columnWidth?: string;
        animated?: boolean;
    }>(),
    { cardKey: 'id', cardColumn: 'column', cardLabel: 'title', animated: true },
);

/** Todas las tarjetas, en orden. */
const cards = defineModel<readonly T[]>('cards', { default: () => [] });
const emit = defineEmits<{ moved: [move: Move]; actionError: [error: unknown, move: Move] }>();

defineSlots<{
    card?(props: { card: T; column: C; index: number }): unknown;
    column?(props: { column: C; count: number }): unknown;
    empty?(props: { column: C }): unknown;
    footer?(props: { column: C; count: number }): unknown;
}>();

const { ui } = useKoreConfig();
const group = useId();

const read = (card: T, name: string): unknown => (card as Record<string, unknown>)[name];
const text = (card: T, name: string): string | undefined => (read(card, name) == null ? undefined : String(read(card, name)));
const keyOf = (card: T): string => String(read(card, props.cardKey));
const isIn = (card: T, column: string | number): boolean => String(read(card, props.cardColumn)) === String(column);

const board = computed(() => props.columns.map((column) => ({ column, cards: cards.value.filter((card) => isIn(card, column.id)) })));

function isOpenTo(card: T, { column, cards: own }: { column: C; cards: T[] }): boolean {
    return !column.disabled && (column.max === undefined || own.length < column.max) && (props.canMove?.(card, column) ?? true);
}

/** Pone una tarjeta en una posición de una columna. Devuelve la tarjeta, ya con su columna. */
function place(key: string, column: string | number, position: number): T | undefined {
    const card = cards.value.find((c) => keyOf(c) === key);
    if (!card) return undefined;
    const moved = isIn(card, column) ? card : { ...card, [props.cardColumn]: column };
    const others = cards.value.filter((c) => c !== card);
    const own = others.filter((c) => isIn(c, column));
    const next = own[position];
    const last = own.at(-1);
    const at = next ? others.indexOf(next) : last ? others.indexOf(last) + 1 : others.length;
    cards.value = [...others.slice(0, at), moved, ...others.slice(at)];
    return moved;
}

async function onMoved({ item, from, to, fromList, toList }: KoreSortMove<T>): Promise<void> {
    const card = place(keyOf(item), toList!, to);
    if (!card) return;
    const move = { card, column: toList!, position: to, fromColumn: fromList!, fromPosition: from } as Move;
    emit('moved', move);
    if (!props.action) return;
    try {
        await props.action(move);
    } catch (error) {
        // Solo si sigue donde se dejó: puede haberse vuelto a mover, o haber llegado otra lista.
        const own = cards.value.filter((c) => isIn(c, move.column));
        if (own[to] && keyOf(own[to]) === keyOf(card)) place(keyOf(card), move.fromColumn, from);
        emit('actionError', error, move);
    }
}
</script>

<template>
    <div class="flex w-full items-start gap-4 overflow-x-auto pb-3 contain-inline-size" :data-kore-motion="animated ? undefined : 'off'">
        <section
            v-for="lane in board"
            :key="lane.column.id"
            data-kore-sort-zone
            :aria-label="lane.column.label ?? String(lane.column.id)"
            class="flex shrink-0 flex-col rounded-kore-lg border border-kore-border bg-kore-muted/50"
            :style="{ width: columnWidth ?? ui.kanban.columnWidth }"
        >
            <header class="flex items-center justify-between gap-2 px-3 pt-3 pb-1">
                <slot name="column" :column="lane.column" :count="lane.cards.length">
                    <div class="flex min-w-0 items-center gap-2">
                        <span v-if="lane.column.color" class="size-2 shrink-0 rounded-full" :class="lane.column.color === 'muted' ? 'bg-kore-muted-fg' : FILL[lane.column.color]" />
                        <span class="truncate text-sm font-medium text-kore-fg">{{ lane.column.label ?? lane.column.id }}</span>
                    </div>
                    <span class="inline-flex min-w-5 items-center justify-center rounded-full border border-kore-border bg-kore-surface px-1.5 text-xs font-medium text-kore-muted-fg tabular-nums">
                        {{ lane.cards.length }}<template v-if="lane.column.max !== undefined"> / {{ lane.column.max }}</template>
                    </span>
                </slot>
            </header>
            <!-- Las tarjetas las cambia `onMoved`: aquí cada columna es solo una parte de la lista. -->
            <KoreSortable
                :model-value="lane.cards"
                :item-key="keyOf"
                :item-label="(card: T) => text(card, cardLabel) ?? keyOf(card)"
                :group
                :list-id="lane.column.id"
                :accepts="(card: T) => isOpenTo(card, lane)"
                :handle="handle ?? false"
                :disabled="disabled || lane.column.disabled"
                variant="plain"
                :animated
                :aria-label="lane.column.label ?? String(lane.column.id)"
                class="max-h-[70vh] min-h-24 overflow-y-auto p-2"
                @update:model-value="() => {}"
                @moved="onMoved"
            >
                <template #default="{ item: card, index }">
                    <div class="flex items-start gap-2 rounded-kore-md border border-kore-border bg-kore-surface p-3 shadow-kore-xs kore-transition hover:border-kore-input-hover hover:shadow-kore-md" :class="handle && !disabled && !lane.column.disabled && 'ps-9 pointer-coarse:ps-12'">
                        <div class="min-w-0 flex-1">
                            <slot name="card" :card :column="lane.column" :index>
                                <p class="text-sm font-medium text-kore-fg">{{ text(card, cardLabel) }}</p>
                                <p v-if="text(card, 'description')" class="mt-1 text-xs text-kore-muted-fg">{{ text(card, 'description') }}</p>
                                <div v-if="text(card, 'badge')" class="mt-2">
                                    <KoreBadge :label="text(card, 'badge')" :color="(read(card, 'badgeColor') as KoreTone | undefined) ?? 'muted'" size="sm" />
                                </div>
                            </slot>
                        </div>
                    </div>
                </template>
                <template v-if="$slots.empty" #empty><slot name="empty" :column="lane.column" /></template>
            </KoreSortable>
            <footer v-if="$slots.footer" class="px-2 pb-2"><slot name="footer" :column="lane.column" :count="lane.cards.length" /></footer>
        </section>
    </div>
</template>
