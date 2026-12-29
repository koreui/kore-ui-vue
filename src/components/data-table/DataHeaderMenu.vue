<!-- Lo que se puede hacer con una columna, en su cabecera. -->
<script setup lang="ts">
import { ArrowDown, ArrowUp, ChevronDown, EyeOff, Pin, X } from '@lucide/vue';
import { computed, h } from 'vue';
import { useDataTable } from '../../composables/data-table';
import type { TableColumn } from '../../composables/table-columns';
import KoreDropdown from '../KoreDropdown.vue';
import KoreDropdownItem from '../KoreDropdownItem.vue';
import KoreDropdownSeparator from '../KoreDropdownSeparator.vue';

const props = defineProps<{ column: TableColumn; canHide: boolean }>();
const table = useDataTable();
const { datatable: texts } = table.config.messages;
/** Tumbada, para distinguirla de la de la izquierda. */
const PinRight = () => h(Pin, { class: 'rotate-90' });
const direction = computed(() => table.directionOf(props.column));
const pin = computed(() => table.columns.pinOf(props.column));
/** El botón se va con su columna: el foco pasa a la que queda en su sitio. */
function hide(): void {
    const at = table.columns.visible.value.findIndex(({ key }) => key === props.column.key);
    table.columns.toggleHidden(props.column.key);
    table.rescueFocus((root) => {
        const next = table.columns.visible.value[Math.min(at, table.columns.visible.value.length - 1)];
        return next && root.querySelector<HTMLElement>(`th[data-column="${CSS.escape(next.key)}"] button`);
    });
}
const label = computed(() => `${texts.column_options}: ${props.column.label}`);
</script>

<template>
    <KoreDropdown position="bottom-end" :width="220" :aria-label="label">
        <template #trigger>
            <button
                type="button"
                :aria-label="label"
                class="relative after:absolute after:-inset-1 rounded-kore-sm p-0.5 text-kore-muted-fg opacity-0 group-hover/th:opacity-100 hover:bg-kore-border/60 hover:text-kore-fg focus-visible:opacity-100 aria-expanded:opacity-100 kore-transition kore-focus pointer-coarse:p-1.5 [@media(hover:none)]:opacity-100"
            >
                <ChevronDown class="size-3.5" aria-hidden="true" />
            </button>
        </template>
        <template v-if="column.sortable">
            <KoreDropdownItem :icon="ArrowUp" :label="texts.sort_asc" :color="direction === 'asc' ? 'primary' : undefined" @click="table.setSort(column, 'asc')" />
            <KoreDropdownItem :icon="ArrowDown" :label="texts.sort_desc" :color="direction === 'desc' ? 'primary' : undefined" @click="table.setSort(column, 'desc')" />
            <KoreDropdownItem v-if="direction" :icon="X" :label="texts.clear_sort" @click="table.setSort(column, null)" />
            <KoreDropdownSeparator />
        </template>
        <KoreDropdownItem :icon="Pin" :label="pin === 'left' ? texts.unpin : texts.pin_left" :color="pin === 'left' ? 'primary' : undefined" @click="table.columns.togglePin(column.key, 'left')" />
        <KoreDropdownItem :icon="PinRight" :label="pin === 'right' ? texts.unpin : texts.pin_right" :color="pin === 'right' ? 'primary' : undefined" @click="table.columns.togglePin(column.key, 'right')" />
        <template v-if="canHide && column.hideable !== false">
            <KoreDropdownSeparator />
            <KoreDropdownItem :icon="EyeOff" :label="texts.hide_column" @click="hide" />
        </template>
    </KoreDropdown>
</template>
