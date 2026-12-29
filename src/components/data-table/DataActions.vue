<!-- Lo que se puede hacer con una fila: un menú, o los iconos a la vista. -->
<script setup lang="ts">
import { EllipsisVertical } from '@lucide/vue';
import { computed } from 'vue';
import { useDataTable, type DataRow } from '../../composables/data-table';
import { useLinkTag } from '../../composables/link';
import type { TableColumn } from '../../composables/table-columns';
import type { KoreRowAction } from '../../utils/table-types';
import { safeHref } from '../../utils/table-values';
import KoreDropdown from '../KoreDropdown.vue';
import KoreDropdownItem from '../KoreDropdownItem.vue';
import KoreDropdownSeparator from '../KoreDropdownSeparator.vue';
import KoreIcon from '../KoreIcon.vue';
import KoreSpinner from '../KoreSpinner.vue';

const props = defineProps<{ item: DataRow; column: TableColumn }>();
const table = useDataTable();
const linkTag = useLinkTag();

const actions = computed<readonly KoreRowAction[]>(() => {
    const { column, item } = props;
    if (column.type !== 'actions') return [];
    const list = typeof column.actions === 'function' ? column.actions(item.row) : column.actions;
    return list.filter(({ hidden }) => !(typeof hidden === 'function' ? hidden(item.row) : hidden));
});
const isInline = computed(() => props.column.type === 'actions' && props.column.display === 'inline');
const hrefOf = (action: KoreRowAction): string | undefined => safeHref(action.href?.(props.item.row));
/** Un enlace sin dirección a la que ir tampoco se puede pulsar. */
const isOff = (action: KoreRowAction): boolean => (action.href && !hrefOf(action)) || Boolean(typeof action.disabled === 'function' ? action.disabled(props.item.row) : action.disabled);
const isBusy = (action: KoreRowAction): boolean => table.running.has(`${String(props.item.id)}:${action.label}`);
const isAnyBusy = computed(() => actions.value.some(isBusy));

function onSelect(action: KoreRowAction): void {
    if (!action.href && !isOff(action)) void table.runRowAction(action, props.item);
}

const COLOR = {
    primary: 'text-kore-primary-text hover:bg-kore-primary/10',
    destructive: 'text-kore-destructive-text hover:bg-kore-destructive/10',
    success: 'text-kore-success-text hover:bg-kore-success/10',
    warning: 'text-kore-warning-text hover:bg-kore-warning/10',
    info: 'text-kore-info-text hover:bg-kore-info/10',
};
</script>

<template>
    <span v-if="isInline" class="inline-flex items-center gap-1 align-middle">
        <component
            :is="action.href && !isOff(action) ? linkTag(hrefOf(action), action.newTab ? '_blank' : undefined) : 'button'"
            v-for="action in actions"
            :key="action.label"
            :type="action.href && !isOff(action) ? undefined : 'button'"
            :href="isOff(action) ? undefined : hrefOf(action)"
            :target="action.newTab ? '_blank' : undefined"
            :rel="action.newTab ? 'noopener noreferrer' : undefined"
            :aria-disabled="isOff(action) || isBusy(action) || undefined"
            :title="action.icon ? action.label : undefined"
            class="inline-flex min-h-6 min-w-6 items-center justify-center gap-1 rounded-kore-md p-1 text-sm kore-transition kore-focus pointer-coarse:min-h-9 pointer-coarse:min-w-9"
            :class="[action.color ? COLOR[action.color] : 'text-kore-muted-fg hover:bg-kore-muted hover:text-kore-fg', isOff(action) && 'cursor-not-allowed opacity-50']"
            @click="onSelect(action)"
        >
            <KoreSpinner v-if="isBusy(action)" class="size-4" />
            <KoreIcon v-else-if="action.icon" :name="action.icon" size="md" />
            <span :class="action.icon && 'sr-only'">{{ action.label }}</span>
        </component>
    </span>
    <KoreDropdown v-else-if="actions.length" position="bottom-end" width="auto" :aria-label="column.label || table.config.messages.datatable.actions" class="align-middle">
        <template #trigger>
            <button type="button" :aria-label="column.label || table.config.messages.datatable.actions" :aria-busy="isAnyBusy || undefined" class="rounded-kore-md p-1 text-kore-muted-fg hover:bg-kore-muted kore-transition kore-focus pointer-coarse:p-2.5">
                <KoreSpinner v-if="isAnyBusy" class="size-4" />
                <KoreIcon v-else :name="(column.type === 'actions' && column.icon) || EllipsisVertical" size="md" />
            </button>
        </template>
        <template v-for="action in actions" :key="action.label">
            <KoreDropdownSeparator v-if="action.separator" />
            <KoreDropdownItem
                :icon="action.icon"
                :label="action.label"
                :color="action.color"
                :href="hrefOf(action)"
                :target="action.newTab ? '_blank' : undefined"
                :rel="action.newTab ? 'noopener noreferrer' : undefined"
                :disabled="isOff(action) || isBusy(action)"
                @click="onSelect(action)"
            />
        </template>
    </KoreDropdown>
</template>
