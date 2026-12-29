<!-- Una fila. Aparte de la tabla para que elegir una no vuelva a pintar las demás. -->
<script setup lang="ts">
import { ChevronDown, ChevronRight } from '@lucide/vue';
import { computed } from 'vue';
import { useDataTable, type DataRow } from '../../composables/data-table';
import { EXPAND, SELECT, type TableColumn } from '../../composables/table-columns';
import { valueAt } from '../../utils/table-values';
import DataContent from './DataContent.vue';
import type { RowLook } from './row-look';

const props = defineProps<{
    item: DataRow;
    index: number;
    look: RowLook;
    isSelected: boolean;
    isExpanded: boolean;
    /** La celda en la que está el teclado, si está en esta fila. */
    cell: number | null;
    slots: Record<string, (data: any) => any>;
}>();
const emit = defineEmits<{ select: [item: DataRow, event: MouseEvent] }>();
const table = useDataTable();
const { messages } = table.config;
const { datatable: texts } = messages;
/** Fijo: un componente nuevo en cada pintado volvería a montar el contenido. */
const Detail = (): unknown => props.slots.detail?.({ row: props.item.row, index: props.index });
const px = (n?: number): string | undefined => (n === undefined ? undefined : `${n}px`);
/** El fondo va en una variable: una celda fija tiene que ser opaca y del mismo color que su fila. */
const tone = computed(() => {
    const { hoverable, striped } = props.look.tone;
    if (props.cell !== null) return '[--kore-row:color-mix(in_oklab,var(--kore-primary)_6%,var(--kore-surface))] ring-2 ring-kore-primary/50 ring-inset';
    if (props.isSelected) return ['[--kore-row:color-mix(in_oklab,var(--kore-primary)_8%,var(--kore-surface))]', hoverable && 'hover:[--kore-row:color-mix(in_oklab,var(--kore-primary)_12%,var(--kore-surface))]'].filter(Boolean).join(' ');
    const base = striped && props.index % 2 === 1 ? '[--kore-row:color-mix(in_oklab,var(--kore-muted)_40%,var(--kore-surface))]' : '[--kore-row:var(--kore-surface)]';
    return `${base}${hoverable ? ' hover:[--kore-row:color-mix(in_oklab,var(--kore-muted)_70%,var(--kore-surface))]' : ''}`;
});
const titleOf = (item: DataRow, column: TableColumn): string | undefined => {
    const value: unknown = column.maxWidth ? valueAt(item.row, column.key) : undefined;
    return typeof value === 'string' || typeof value === 'number' ? String(value) : undefined;
};
</script>

<template>
    <tr data-row class="bg-(--kore-row)" :class="[tone, look.tone.rowClass?.(item.row, index)]" :aria-selected="table.canSelect.value ? isSelected : undefined">
        <td v-if="look.canExpand" class="w-10 text-center" :class="[look.cell, look.pinClass(EXPAND)]" :style="look.pinStyle(EXPAND)">
            <button type="button" :aria-expanded="isExpanded" :aria-label="texts.expand_row" class="inline-flex rounded-kore-sm p-0.5 text-kore-muted-fg hover:text-kore-fg kore-transition kore-focus pointer-coarse:p-2" @click="table.toggleExpanded(item.id)">
                <component :is="isExpanded ? ChevronDown : ChevronRight" class="size-4 rtl:-scale-x-100" aria-hidden="true" />
            </button>
        </td>
        <td v-if="table.canSelect.value" class="w-10 text-center" :class="[look.cell, look.pinClass(SELECT)]" :style="look.pinStyle(SELECT)">
            <input type="checkbox" class="size-4 align-middle kore-checkmark pointer-coarse:size-5" :aria-label="table.selectName(item)" :checked="isSelected" :disabled="!item.canSelect" @click="emit('select', item, $event)" />
        </td>
        <td
            v-for="(column, at) in look.columns"
            :key="column.key"
            data-cell
            class="text-kore-fg"
            :class="[
                look.cell, look.alignOf(column), look.pinClass(column.key), column.class,
                column.maxWidth ? 'truncate' : (column.wrap ?? column.type !== 'date') === false && 'whitespace-nowrap',
                column.type === 'number' && 'tabular-nums',
                cell === at && 'ring-2 ring-kore-primary ring-inset',
            ]"
            :style="{ ...look.pinStyle(column.key), maxWidth: px(column.maxWidth) }"
            :title="titleOf(item, column)"
        >
            <DataContent :item :index :column :render="slots[`cell-${column.key}`]" />
        </td>
    </tr>
    <tr v-if="isExpanded" class="bg-kore-muted/20">
        <td :colspan="look.span" :class="look.cell">
            <dl v-if="look.collapsed.length" class="flex flex-wrap gap-x-4 gap-y-2 text-sm">
                <div v-for="column in look.collapsed" :key="column.key" class="max-w-full basis-[calc(50%-0.5rem)]">
                    <dt class="text-xs text-kore-muted-fg">{{ column.label }}</dt>
                    <dd data-cell class="mt-0.5 break-words text-kore-fg"><DataContent :item :index :column :render="slots[`cell-${column.key}`]" /></dd>
                </div>
            </dl>
            <Detail v-if="slots.detail" />
        </td>
    </tr>
</template>
