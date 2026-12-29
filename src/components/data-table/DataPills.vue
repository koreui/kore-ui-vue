<!-- Lo que está filtrado y ordenado ahora mismo, y cómo quitarlo. -->
<script setup lang="ts">
import { ArrowDown, ArrowUp, X } from '@lucide/vue';
import { useDataTable } from '../../composables/data-table';
import type { KoreFilterValue, KoreNumberRange, KoreTableFilter } from '../../utils/table-types';
import { formatDate, formatNumber } from '../../utils/table-values';
import { replaceText } from '../../utils/text';

const table = useDataTable();
const { messages, form } = table.config;
const { datatable: texts } = messages;

const dateText = (value: unknown): string => formatDate(value, { dateStyle: 'medium' }, form.number.locale, 'UTC') ?? String(value);
const numberText = (value: unknown): string => formatNumber(value, {}, form.number.locale);

function textOf(filter: KoreTableFilter, value: KoreFilterValue): string {
    if (filter.pill) return filter.pill(value);
    const range = (from: string | null, to: string | null): string => (from && to ? `${from} – ${to}` : from ? `≥ ${from}` : `≤ ${to}`);
    let text: string;
    switch (filter.type) {
        case 'select':
        case 'multiselect':
            text = [value].flat().map((v) => filter.options.find((o) => o.value === v)?.label ?? String(v)).join(', ');
            break;
        case 'boolean':
            text = value ? (filter.trueLabel ?? messages.ui.yes) : (filter.falseLabel ?? messages.ui.no);
            break;
        case 'number':
            text = `${filter.operator && filter.operator !== '=' ? `${filter.operator} ` : ''}${numberText(value)}`;
            break;
        case 'number-range': {
            const { min, max } = value as KoreNumberRange;
            text = range(min == null ? null : numberText(min), max == null ? null : numberText(max));
            break;
        }
        case 'date':
            text = dateText(value);
            break;
        case 'date-range': {
            const [from, to] = value as readonly (string | null)[];
            text = range(from ? dateText(from) : null, to ? dateText(to) : null);
            break;
        }
        default:
            text = String(value);
    }
    return `${filter.label}: ${text}`;
}
const PILL = 'inline-flex max-w-full items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium';
const ERASE = 'relative ms-0.5 inline-flex size-3.5 shrink-0 items-center justify-center rounded-full after:absolute after:-inset-1.5 kore-transition kore-focus';
</script>

<template>
    <div v-if="table.activeFilters.value.length" class="flex max-h-28 flex-wrap items-center gap-2 overflow-y-auto border-b border-kore-border bg-kore-muted/30 px-4 py-2">
        <span v-for="filter in table.activeFilters.value" :key="filter.key" :class="[PILL, 'bg-kore-primary/10 text-kore-primary-text']">
            <span class="truncate">{{ textOf(filter, table.query.value.filters[filter.key]) }}</span>
            <button type="button" :aria-label="replaceText(texts.remove_filter, { filtro: textOf(filter, table.query.value.filters[filter.key]) })" :class="[ERASE, 'hover:bg-kore-primary/20']" @click="table.setFilter(filter.key, null)"><X class="size-2.5" aria-hidden="true" /></button>
        </span>
        <button type="button" class="rounded-kore-sm text-xs text-kore-muted-fg underline underline-offset-2 hover:text-kore-fg kore-transition kore-focus" @click="table.update({ filters: {} })">{{ texts.clear_filters }}</button>
    </div>
    <div v-if="table.sortPills.value.length" class="flex max-h-28 flex-wrap items-center gap-2 overflow-y-auto border-b border-kore-border bg-kore-muted/30 px-4 py-2">
        <span class="text-xs font-medium text-kore-muted-fg">{{ texts.sorted_by }}:</span>
        <span v-for="sort in table.sortPills.value" :key="sort.key" :class="[PILL, 'bg-kore-info/10 text-kore-info-text']">
            {{ sort.label }}
            <component :is="sort.direction === 'asc' ? ArrowUp : ArrowDown" class="size-3" aria-hidden="true" />
            <button type="button" :aria-label="replaceText(texts.remove_sort, { columna: sort.label })" :class="[ERASE, 'hover:bg-kore-info/20']" @click="table.update({ sorts: table.query.value.sorts.filter((s) => s.key !== sort.key) })"><X class="size-2.5" aria-hidden="true" /></button>
        </span>
        <button type="button" class="rounded-kore-sm text-xs text-kore-muted-fg underline underline-offset-2 hover:text-kore-fg kore-transition kore-focus" @click="table.update({ sorts: [] })">{{ texts.clear_sorts }}</button>
    </div>
</template>
