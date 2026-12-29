<!-- En estrecho, cada fila es una ficha. -->
<script setup lang="ts">
import { computed, useTemplateRef } from 'vue';
import { useDataTable, type DataRow } from '../../composables/data-table';
import { useSteadyFocus } from '../../composables/steady-focus';
import type { TableColumn } from '../../composables/table-columns';

/** Por dónde van las flechas del teclado. */
const props = defineProps<{ row: number; cell: number }>();
const emit = defineEmits<{ select: [item: DataRow, event: MouseEvent] }>();
const table = useDataTable();
const { datatable: texts } = table.config.messages;
const columns = computed(() => table.columns.visible.value);
const title = computed(() => columns.value.find((c) => c.type !== 'actions'));
const actions = computed(() => columns.value.filter((c) => c.type === 'actions'));
const rest = computed(() => columns.value.filter((c) => c !== title.value && c.type !== 'actions'));
const RING = 'rounded-kore-sm ring-2 ring-kore-primary';
const isAt = (index: number, column: TableColumn): boolean => props.row === index && props.cell === [title.value, ...actions.value, ...rest.value].indexOf(column);

const list = useTemplateRef<HTMLElement>('list');
useSteadyFocus(list, table.patch);
</script>

<template>
    <ul ref="list" class="divide-y divide-kore-border">
        <li v-for="(item, index) in table.rows.value" :key="item.key" data-row class="space-y-3 p-4" :class="[table.canSelect.value && item.canSelect && table.selection.isSelected(item.id) && 'bg-kore-primary/5', row === index && 'ring-2 ring-kore-primary/50 ring-inset']">
            <div class="flex items-center justify-between gap-3">
                <div class="flex min-w-0 items-center gap-3">
                    <input
                        v-if="table.canSelect.value"
                        type="checkbox"
                        class="size-4 kore-checkmark pointer-coarse:size-5"
                        :aria-label="texts.select_row"
                        :checked="item.canSelect && table.selection.isSelected(item.id)"
                        :disabled="!item.canSelect"
                        @click="emit('select', item, $event)"
                    />
                    <div v-if="title" data-cell class="min-w-0 font-medium break-words text-kore-fg" :class="isAt(index, title) && RING"><slot :item :column="title" /></div>
                </div>
                <div v-for="column in actions" :key="column.key" data-cell class="shrink-0" :class="isAt(index, column) && RING"><slot :item :column /></div>
            </div>
            <!-- De dos en dos; lo que no cabe en media ficha, como un correo, ocupa la línea entera. -->
            <dl v-if="rest.length" class="flex flex-wrap gap-x-4 gap-y-2 text-sm">
                <div v-for="column in rest" :key="column.key" class="max-w-full basis-[calc(50%-0.5rem)]">
                    <dt class="text-xs text-kore-muted-fg">{{ column.label }}</dt>
                    <dd data-cell class="mt-0.5 break-words text-kore-fg" :class="isAt(index, column) && RING"><slot :item :column /></dd>
                </div>
            </dl>
            <slot name="detail" :item />
        </li>
    </ul>
</template>
