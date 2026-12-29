<!-- Un campo por filtro. Los que se escriben esperan a que se deje de teclear. -->
<script setup lang="ts">
import { Search } from '@lucide/vue';
import { onBeforeUnmount, shallowReactive, watch } from 'vue';
import { useDataTable } from '../../composables/data-table';
import type { KoreFilterValue, KoreNumberRange, KoreTableFilter } from '../../utils/table-types';
import KoreDatepicker from '../KoreDatepicker.vue';
import KoreInput from '../KoreInput.vue';
import KoreNumber from '../KoreNumber.vue';
import KoreSelect from '../KoreSelect.vue';

defineProps<{ itemClass?: string }>();
const table = useDataTable();
const { messages, datatable } = table.config;

/** Lo que se está escribiendo y todavía no se ha pedido. */
const drafts = shallowReactive<Record<string, KoreFilterValue>>({});
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const valueOf = (filter: KoreTableFilter): any => (filter.key in drafts ? drafts[filter.key] : (table.query.value.filters[filter.key] ?? null));
const rangeOf = (filter: KoreTableFilter): KoreNumberRange => (valueOf(filter) as KoreNumberRange | null) ?? { min: null, max: null };

function commit(key: string): void {
    clearTimeout(timers.get(key));
    timers.delete(key);
    if (!(key in drafts)) return;
    const value = drafts[key];
    delete drafts[key];
    table.setFilter(key, value);
}
function later(filter: KoreTableFilter, value: KoreFilterValue): void {
    drafts[filter.key] = value;
    clearTimeout(timers.get(filter.key));
    timers.set(filter.key, setTimeout(() => commit(filter.key), datatable.searchDebounce));
}
function now(filter: KoreTableFilter, value: KoreFilterValue): void {
    drafts[filter.key] = value;
    commit(filter.key);
}
/** Con un solo extremo elegido todavía no hay nada que pedir. */
function setDates(filter: KoreTableFilter, value: unknown): void {
    const dates = ((value ?? []) as (string | null)[]).filter(Boolean);
    if (dates.length === 1) drafts[filter.key] = [dates[0]!, null];
    else now(filter, dates.length ? dates : null);
}
function discard(): void {
    timers.forEach(clearTimeout);
    timers.clear();
    for (const key of Object.keys(drafts)) delete drafts[key];
}
// Quitar los filtros gana a lo que estuviera a medio escribir.
watch(table.filterResets, discard, { flush: 'sync' });
watch(() => table.query.value.filters, () => {
    for (const key of Object.keys(drafts)) if (!timers.has(key)) delete drafts[key];
});
// Al cerrar el panel se pide lo escrito. Al irse la tabla con su página, ya no.
onBeforeUnmount(() => (table.isAlive() ? [...timers.keys()].forEach(commit) : discard()));

const LABEL = '[&_.kore-field>label]:text-xs [&_.kore-field>label]:text-kore-muted-fg';
const yesNo = (filter: KoreTableFilter): { value: string; label: string }[] =>
    filter.type === 'boolean' ? [{ value: '1', label: filter.trueLabel ?? messages.ui.yes }, { value: '0', label: filter.falseLabel ?? messages.ui.no }] : [];
</script>

<template>
    <div v-for="filter in table.filterDefs.value" :key="filter.key" :class="[LABEL, itemClass]">
        <slot :name="`filter-${filter.key}`" :filter :value="table.query.value.filters[filter.key]" :set="(value: KoreFilterValue) => table.setFilter(filter.key, value)">
            <KoreSelect
                v-if="filter.type === 'select' || filter.type === 'multiselect'"
                size="sm"
                :label="filter.label"
                :options="filter.options"
                :multiple="filter.type === 'multiselect'"
                :max="filter.type === 'multiselect' ? filter.max : undefined"
                :searchable="filter.searchable"
                :placeholder="filter.placeholder ?? messages.vue.filter_any"
                clearable
                :model-value="filter.type === 'multiselect' ? (valueOf(filter) ?? []) : valueOf(filter)"
                @update:model-value="now(filter, $event as KoreFilterValue)"
            />
            <KoreSelect
                v-else-if="filter.type === 'boolean'"
                size="sm"
                :label="filter.label"
                :options="yesNo(filter)"
                :placeholder="filter.placeholder ?? messages.vue.filter_any"
                clearable
                :model-value="valueOf(filter) === null ? null : valueOf(filter) ? '1' : '0'"
                @update:model-value="now(filter, $event === '1' ? true : $event === '0' ? false : null)"
            />
            <KoreNumber
                v-else-if="filter.type === 'number'"
                size="sm"
                :controls="false"
                :label="filter.label"
                :min="filter.min"
                :max="filter.max"
                :step="filter.step"
                :precision="filter.step === undefined ? 6 : undefined"
                :placeholder="filter.placeholder"
                :model-value="valueOf(filter)"
                @update:model-value="later(filter, $event as number | null)"
            />
            <div v-else-if="filter.type === 'number-range'" role="group" :aria-label="filter.label">
                <span class="mb-1 block text-xs font-medium text-kore-muted-fg" aria-hidden="true">{{ filter.label }}</span>
                <div class="flex items-center gap-2">
                    <template v-for="side in (['min', 'max'] as const)" :key="side">
                        <span v-if="side === 'max'" class="shrink-0 text-sm text-kore-muted-fg" aria-hidden="true">—</span>
                        <div class="min-w-0 flex-1">
                            <KoreNumber
                                size="sm"
                                :controls="false"
                                :min="filter.min"
                                :max="filter.max"
                                :step="filter.step"
                                :precision="filter.step === undefined ? 6 : undefined"
                                :aria-label="`${filter.label}: ${side === 'min' ? messages.vue.filter_min : messages.vue.filter_max}`"
                                :placeholder="side === 'min' ? messages.form.range_from : messages.form.range_to"
                                :model-value="rangeOf(filter)[side]"
                                @update:model-value="later(filter, { ...rangeOf(filter), [side]: $event })"
                            />
                        </div>
                    </template>
                </div>
            </div>
            <KoreDatepicker
                v-else-if="filter.type === 'date'"
                size="sm"
                :label="filter.label"
                :min-date="filter.minDate"
                :max-date="filter.maxDate"
                :placeholder="filter.placeholder ?? messages.vue.filter_any"
                clearable
                :model-value="valueOf(filter)"
                @update:model-value="now(filter, $event ?? null)"
            />
            <KoreDatepicker
                v-else-if="filter.type === 'date-range'"
                mode="range"
                size="sm"
                :label="filter.label"
                :min-date="filter.minDate"
                :max-date="filter.maxDate"
                :placeholder="filter.placeholder ?? messages.vue.filter_any"
                clearable
                :model-value="valueOf(filter)"
                @update:model-value="setDates(filter, $event)"
            />
            <KoreInput
                v-else
                size="sm"
                :icon="Search"
                :label="filter.label"
                :placeholder="filter.placeholder"
                clearable
                :model-value="valueOf(filter) ?? ''"
                @update:model-value="later(filter, $event as string)"
            />
        </slot>
    </div>
</template>
