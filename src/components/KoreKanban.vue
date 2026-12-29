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
import { computed, getCurrentInstance, nextTick, useId, useModel, useTemplateRef } from 'vue';
import { useKoreConfig } from '../config';
import { FILL } from '../utils/palette';
import KoreBadge from './KoreBadge.vue';
import KoreSortable, { type KoreSortMove } from './KoreSortable.vue';

type Move = KoreKanbanMove<T, C['id']>;

const props = withDefaults(
    defineProps<{
        columns: readonly C[];
        /** Todas las tarjetas, en orden. */
        cards?: readonly T[];
        /** En qué propiedad está cada cosa: `card-column="status"`. */
        cardKey?: string;
        cardColumn?: string;
        cardLabel?: string;
        /** Guarda el cambio. Se llama de una en una, y si falla, la tarjeta vuelve a su sitio. */
        action?: (move: Move) => unknown;
        /** Si una tarjeta puede ir a una columna. */
        canMove?: (card: T, column: C) => boolean;
        /** Solo se arrastra desde el asa. */
        handle?: boolean;
        disabled?: boolean;
        columnWidth?: string;
        animated?: boolean;
    }>(),
    { cards: () => [], cardKey: 'id', cardColumn: 'column', cardLabel: 'title', animated: true },
);

const cards = useModel(props, 'cards');
const emit = defineEmits<{ 'update:cards': [value: T[]]; moved: [move: Move]; actionError: [error: unknown, move: Move] }>();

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

/** La lista con una tarjeta puesta en una posición de una columna. */
function withCard(list: readonly T[], key: string, column: string | number, position: number): readonly T[] {
    const card = list.find((c) => keyOf(c) === key);
    if (!card) return list;
    const moved = isIn(card, column) ? card : { ...card, [props.cardColumn]: column };
    const others = list.filter((c) => c !== card);
    const own = others.filter((c) => isIn(c, column));
    const next = own[position];
    const last = own.at(-1);
    const at = next ? others.indexOf(next) : last ? others.indexOf(last) + 1 : others.length;
    return [...others.slice(0, at), moved, ...others.slice(at)];
}

/** Una columna ha cambiado: le ha llegado una tarjeta, o una suya está en otro sitio. */
function onLane({ column, cards: before }: { column: C; cards: T[] }, next: readonly T[]): void {
    const at = next.findIndex((card, i) => !isIn(card, column.id) || (next.length === before.length && card !== before[i]));
    // La que se va la quita la columna a la que llega.
    if (at === -1) return;
    // Al bajar una, la primera que cambia es la que sube a ocupar su sitio.
    const moved = isIn(next[at]!, column.id) && next[at] === before[at + 1] ? before[at]! : next[at]!;
    if (!settled) settled = cards.value;
    cards.value = withCard(cards.value, keyOf(moved), column.id, next.indexOf(moved));
}

const root = useTemplateRef('root');

/** Las tarjetas como las tiene quien guarda, mientras quedan cambios por confirmar. */
let settled: readonly T[] | null = null;
/** El último cambio de cada tarjeta. */
const latest = new Map<string, Move>();
let queue: Promise<void> | null = null;

function onMoved({ item, from, to, fromList, toList }: KoreSortMove<T>): void {
    const card = cards.value.find((c) => keyOf(c) === keyOf(item)) ?? item;
    const move = { card, column: toList!, position: to, fromColumn: fromList!, fromPosition: from } as Move;
    emit('moved', move);
    if (props.action) void save(move);
    else settled = null;
}

const instance = getCurrentInstance();

async function save(move: Move): Promise<void> {
    const key = keyOf(move.card);
    latest.set(key, move);
    const previous = queue;
    let finish = (): void => {};
    const own = (queue = new Promise((resolve) => (finish = resolve)));
    // De una en una y en orden: dos visitas a la vez se cancelarían, y el servidor
    // recibiría cada posición calculada sobre un tablero distinto.
    if (previous) await previous;
    try {
        await props.action!(move);
        settled &&= withCard(settled, key, move.column, move.position);
    } catch (error) {
        // Si se ha vuelto a mover, decide el último cambio.
        if (latest.get(key) === move) await giveBack(key, move);
        if (!instance?.vnode.props?.onActionError) console.error('[kore-ui] KoreKanban no pudo guardar la tarjeta:', error);
        emit('actionError', error, move);
    } finally {
        if (latest.get(key) === move) latest.delete(key);
        if (queue === own) queue = settled = null;
        finish();
    }
}

/** La devuelve a donde la tiene el servidor, delante de las mismas que tenía detrás. */
async function giveBack(key: string, move: Move): Promise<void> {
    const card = cards.value.find((c) => keyOf(c) === key);
    const was = settled?.find((c) => keyOf(c) === key);
    // Puede haber llegado otra lista.
    if (!card || !was || !isIn(card, move.column)) return;
    const column = read(was, props.cardColumn) as string | number;
    const lane = settled!.filter((c) => isIn(c, column)).map(keyOf);
    const behind = lane.slice(lane.indexOf(key) + 1);
    const own = cards.value.filter((c) => c !== card && isIn(c, column));
    const at = own.findIndex((c) => behind.includes(keyOf(c)));

    const rowOf = (): HTMLElement | undefined => [...(root.value?.querySelectorAll<HTMLElement>('[data-kore-sort-key]') ?? [])].find((el) => el.dataset.koreSortKey === key);
    const hadFocus = rowOf()?.contains(document.activeElement);
    cards.value = withCard(cards.value, key, column, at === -1 ? own.length : at);
    await nextTick();
    if (hadFocus) rowOf()?.querySelector<HTMLElement>('[data-kore-grip]')?.focus({ preventScroll: true });
}
</script>

<template>
    <div ref="root" class="flex w-full items-start gap-4 overflow-x-auto pb-3 contain-inline-size" :data-kore-motion="animated ? undefined : 'off'">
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
                    <span class="inline-flex min-w-5 shrink-0 items-center justify-center rounded-full border border-kore-border bg-kore-surface px-1.5 text-xs font-medium text-kore-muted-fg tabular-nums whitespace-nowrap">
                        {{ lane.cards.length }}<template v-if="lane.column.max !== undefined"> / {{ lane.column.max }}</template>
                    </span>
                </slot>
            </header>
            <!-- Cada columna es solo una parte de la lista: los cambios los lleva `onLane` a la entera. -->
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
                @update:model-value="onLane(lane, $event)"
                @moved="onMoved"
            >
                <template #default="{ item: card, index }">
                    <div class="flex items-start gap-2 rounded-kore-md border border-kore-border bg-kore-surface p-3 shadow-kore-xs kore-transition hover:border-kore-input-hover hover:shadow-kore-md" :class="handle && !disabled && !lane.column.disabled && 'ps-9 pointer-coarse:ps-12'">
                        <div class="min-w-0 flex-1 wrap-anywhere">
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
