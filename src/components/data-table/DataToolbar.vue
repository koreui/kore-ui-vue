<!-- Encima de las filas: filtros guardados, búsqueda, filtros, columnas y acciones en bloque. -->
<script setup lang="ts">
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, Columns3, Download, Ellipsis, FunnelX, Funnel, Search, X } from '@lucide/vue';
import { computed, nextTick, shallowRef, useId, useTemplateRef } from 'vue';
import { useDataTable } from '../../composables/data-table';
import { vShown } from '../../composables/shown';
import type { KoreBulkAction } from '../../utils/table-types';
import { replaceText } from '../../utils/text';
import KoreButton from '../KoreButton.vue';
import KoreDropdown from '../KoreDropdown.vue';
import KoreDropdownItem from '../KoreDropdownItem.vue';
import KoreDropdownSeparator from '../KoreDropdownSeparator.vue';
import KoreIcon from '../KoreIcon.vue';
import KoreInput from '../KoreInput.vue';
import KoreModal from '../KoreModal.vue';
import KorePopover from '../KorePopover.vue';
import KoreSpinner from '../KoreSpinner.vue';
import DataFilterFields from './DataFilterFields.vue';
import DataViews from './DataViews.vue';

const props = defineProps<{
    searchable: boolean;
    searchPlaceholder?: string;
    filterLayout: 'popover' | 'slide-down' | 'inline' | 'drawer';
    filtersOpen: boolean;
    perPageOptions: readonly number[];
    columnSelect: boolean;
    savedViews: boolean;
    exportFormats: readonly string[];
    /** En tarjetas no hay cabeceras donde ordenar. */
    showSort: boolean;
}>();

const table = useDataTable();
const { messages, datatable } = table.config;
const { datatable: texts } = messages;

const search = useTemplateRef<{ focus: () => void }>('search');
const panelId = useId();
const perPageId = useId();
const isOpen = shallowRef(props.filtersOpen);
const hasFilters = computed(() => table.filterDefs.value.length > 0);
const presets = computed(() => (table.props.presets ?? []).filter((p) => !p.hidden));
const active = computed(() => table.activeFilters.value.length);
/** La que está puesta tiene que poder verse, aunque no sea una de las opciones. */
const sizes = computed(() => [...new Set([...props.perPageOptions, table.perPage.value])].sort((a, b) => a - b));

const bulk = computed(() => {
    const { count } = table.selection;
    if (!count.value) return [];
    return (table.props.bulkActions ?? []).filter(({ hidden }) => !(typeof hidden === 'function' ? hidden(table.selection.selection()) : hidden));
});
const isBusy = (action: KoreBulkAction): boolean => table.running.has(`bulk:${action.label}`);
const isAnyBulkBusy = computed(() => bulk.value.some(isBusy));
const sortable = computed(() => table.columns.visible.value.filter((c) => c.sortable));
const count = (n: number): string => new Intl.NumberFormat(table.config.form.number.locale.replaceAll('_', '-')).format(n);

/** El navegador ya ha cambiado la lista; manda el `v-model`, que puede no aceptarlo. */
async function setPerPage(event: Event): Promise<void> {
    const select = event.target as HTMLSelectElement;
    const asked = Number(select.value);
    table.update({ perPage: asked });
    await nextTick();
    if (table.query.value.perPage !== asked) select.value = String(table.perPage.value);
}
/** Al salir del buscador se ve lo que se está buscando, también si el padre no lo ha aceptado. */
const searchKey = shallowRef(0);
async function onSearchLeave(event: FocusEvent): Promise<void> {
    const text = (event.target as HTMLInputElement).value?.trim();
    await nextTick();
    if (text !== undefined && event.target instanceof HTMLInputElement && text !== table.query.value.search.trim()) searchKey.value++;
}

/** El botón pulsado desaparece: el foco pasa a la casilla que hace lo mismo. */
const toPageBox = (): void => table.rescueFocus((el) => el.querySelector<HTMLElement>('thead input[type=checkbox]'));

defineExpose({ focusSearch: () => (search.value ? (search.value.focus(), true) : false) });
const COUNT = 'inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-kore-primary px-1 text-xs font-medium text-kore-primary-fg';
</script>

<template>
    <div v-if="presets.length" class="border-b border-kore-border bg-kore-muted/40">
        <div role="group" :aria-label="texts.filters" class="flex items-center gap-1 overflow-x-auto px-4 py-2 max-sm:contain-inline-size">
            <button
                v-for="preset in presets"
                :key="preset.key"
                type="button"
                :aria-pressed="table.query.value.preset === preset.key"
                class="inline-flex items-center gap-1.5 rounded-kore-md border px-2.5 py-1 text-[0.8125rem] font-medium whitespace-nowrap kore-transition kore-focus-inset pointer-coarse:py-2"
                :class="table.query.value.preset === preset.key ? 'border-kore-input bg-kore-field text-kore-fg shadow-kore-xs' : 'border-transparent text-kore-muted-fg hover:bg-kore-muted hover:text-kore-fg'"
                @click="table.applyPreset(preset)"
            >
                <KoreIcon v-if="preset.icon" :name="preset.icon" class="size-3.5" />{{ preset.label }}
                <span
                    v-if="preset.count !== undefined"
                    class="inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs tabular-nums"
                    :class="table.query.value.preset === preset.key ? 'bg-kore-primary/10 text-kore-primary-text' : 'bg-kore-accent text-kore-muted-fg'"
                >{{ count(preset.count) }}</span>
            </button>
            <button v-if="table.query.value.preset" type="button" :aria-label="texts.clear_preset" class="rounded-kore-md p-1.5 text-kore-muted-fg hover:text-kore-fg kore-transition kore-focus-inset pointer-coarse:p-2.5" @click="table.clearPreset"><X class="size-3" aria-hidden="true" /></button>
        </div>
    </div>

    <div class="border-b border-kore-border">
        <div class="flex flex-col items-start justify-between gap-3 px-4 py-3 sm:flex-row sm:items-center">
            <div class="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                <div v-if="searchable" class="min-w-44 flex-1 sm:min-w-65 sm:flex-none" @focusout="onSearchLeave">
                    <KoreInput
                        ref="search"
                        :key="searchKey"
                        type="search"
                        size="sm"
                        :icon="Search"
                        clearable
                        :debounce="datatable.searchDebounce"
                        :placeholder="searchPlaceholder ?? texts.search"
                        :aria-label="searchPlaceholder ?? texts.search"
                        :model-value="table.query.value.search"
                        @update:model-value="($event ?? '') !== table.query.value.search && table.update({ search: String($event ?? '') })"
                    />
                </div>
                <template v-if="hasFilters">
                    <KorePopover v-if="filterLayout === 'popover'" :title="texts.filters" :width="380" position="bottom-start">
                        <template #trigger>
                            <button type="button" class="kore-tool"><Funnel class="size-4" aria-hidden="true" />{{ texts.filters }}<span v-if="active" :class="COUNT">{{ active }}</span></button>
                        </template>
                        <div class="space-y-4"><DataFilterFields><template v-for="(_, name) in $slots" #[name]="data"><slot :name v-bind="data" /></template></DataFilterFields></div>
                    </KorePopover>
                    <button v-else-if="filterLayout === 'slide-down'" type="button" class="kore-tool" :aria-expanded="isOpen" :aria-controls="panelId" @click="isOpen = !isOpen">
                        <Funnel class="size-4" aria-hidden="true" />{{ texts.filters }}<span v-if="active" :class="COUNT">{{ active }}</span><ChevronDown class="size-4 kore-transition-base" :class="isOpen && 'rotate-180'" aria-hidden="true" />
                    </button>
                    <template v-else-if="filterLayout === 'drawer'">
                        <button type="button" class="kore-tool" aria-haspopup="dialog" :aria-expanded="isOpen" @click="isOpen = true"><Funnel class="size-4" aria-hidden="true" />{{ texts.filters }}<span v-if="active" :class="COUNT">{{ active }}</span></button>
                        <KoreModal v-model:open="isOpen" type="drawer" position="right" size="sm" flush :title="texts.filters">
                            <div class="space-y-5 border-t border-kore-border px-6 py-4"><DataFilterFields><template v-for="(_, name) in $slots" #[name]="data"><slot :name v-bind="data" /></template></DataFilterFields></div>
                            <template #footer="{ close }">
                                <div class="flex w-full gap-3 border-t border-kore-border px-6 py-4">
                                    <KoreButton class="flex-1" variant="outline" color="secondary" :icon="FunnelX" :label="texts.clear_filters" @click="table.update({ filters: {} })" />
                                    <KoreButton class="flex-1" :label="texts.apply" @click="close" />
                                </div>
                            </template>
                        </KoreModal>
                    </template>
                </template>
            </div>

            <div class="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
                <KoreDropdown v-if="showSort && sortable.length" :aria-label="messages.vue.table_sort" persistent>
                    <template #trigger><button type="button" class="kore-tool"><ArrowUpDown class="size-4 text-kore-muted-fg" aria-hidden="true" />{{ messages.vue.table_sort }}</button></template>
                    <KoreDropdownItem
                        v-for="column in sortable"
                        :key="column.key"
                        keep-open
                        :label="column.label"
                        :icon="table.directionOf(column) === 'asc' ? ArrowUp : table.directionOf(column) === 'desc' ? ArrowDown : ArrowUpDown"
                        :color="table.directionOf(column) ? 'primary' : undefined"
                        @click="table.toggleSort(column)"
                    />
                </KoreDropdown>
                <template v-if="table.canExport.value">
                    <button v-if="exportFormats.length === 1" type="button" class="kore-tool" :aria-disabled="table.running.has('export') || undefined" @click="table.exportAs(exportFormats[0]!)">
                        <KoreSpinner v-if="table.running.has('export')" class="size-4" /><Download v-else class="size-4" aria-hidden="true" />{{ texts.export }}
                    </button>
                    <KoreDropdown v-else :width="160" :aria-label="texts.export">
                        <template #trigger>
                            <button type="button" class="kore-tool"><KoreSpinner v-if="table.running.has('export')" class="size-4" /><Download v-else class="size-4" aria-hidden="true" />{{ texts.export }}<ChevronDown class="size-3" aria-hidden="true" /></button>
                        </template>
                        <KoreDropdownItem v-for="format in exportFormats" :key="format" :label="format.toUpperCase()" @click="table.exportAs(format)" />
                    </KoreDropdown>
                </template>
                <DataViews v-if="savedViews" />
                <KoreDropdown v-if="columnSelect && table.columns.hideable.value.length" position="bottom-end" :width="220" max-height="70vh" :aria-label="texts.columns">
                    <template #trigger><button type="button" class="kore-tool"><Columns3 class="size-4 text-kore-muted-fg" aria-hidden="true" />{{ texts.columns }}</button></template>
                    <KoreDropdownItem
                        v-for="column in table.columns.hideable.value"
                        :key="column.key"
                        :label="column.label"
                        :checked="!table.columns.isHidden(column)"
                        @update:checked="table.columns.toggleHidden(column.key)"
                    />
                    <template v-if="!table.columns.isDefault.value">
                        <KoreDropdownSeparator />
                        <KoreDropdownItem keep-open color="primary" :label="texts.reset_columns" @click="table.columns.reset" />
                    </template>
                </KoreDropdown>
                <div v-if="table.props.paginated !== false" class="flex items-center gap-2 text-[0.8125rem] text-kore-muted-fg">
                    <label :for="perPageId">{{ texts.per_page }}</label>
                    <!-- Flecha propia: con la suya, Safari ignora el alto. -->
                    <div class="relative">
                        <select :id="perPageId" class="min-h-(--kore-control-sm) appearance-none py-0 ps-2 pe-7 text-[0.8125rem] pointer-coarse:text-base kore-control" :value="table.perPage.value" @change="setPerPage">
                            <option v-for="size in sizes" :key="size" :value="size">{{ size }}</option>
                        </select>
                        <ChevronDown class="pointer-events-none absolute end-2 top-1/2 size-3.5 -translate-y-1/2" aria-hidden="true" />
                    </div>
                </div>
                <slot name="toolbar-end" />
            </div>
        </div>

        <div v-if="table.canSelect.value && table.selection.count.value" class="flex flex-wrap items-center gap-2 border-t border-kore-border bg-kore-primary/5 px-4 py-2">
            <span class="text-sm text-kore-muted-fg" role="status">
                {{ count(table.selection.count.value) }} {{ texts.selected }}
                <span v-if="table.selection.hasOthers.value">{{ messages.vue.table_other_pages }}</span>
            </span>
            <button v-if="table.selection.canSelectAll.value" type="button" class="rounded-kore-sm text-sm font-medium text-kore-primary-text hover:underline kore-focus" @click="table.selection.selectAll(), toPageBox()">{{ replaceText(messages.vue.table_select_matching, { total: count(table.selection.available.value ?? 0) }) }}</button>
            <button type="button" class="rounded-kore-sm text-sm font-medium text-kore-primary-text hover:underline kore-focus" @click="table.selection.clear(), toPageBox()">{{ messages.vue.table_clear_selection }}</button>
            <slot name="bulk" :selection="table.selection.selection()" :clear="table.selection.clear" />
            <KoreDropdown v-if="bulk.length" :width="240" :aria-label="texts.actions">
                <template #trigger><button type="button" class="kore-tool"><KoreSpinner v-if="isAnyBulkBusy" class="size-4" /><Ellipsis v-else class="size-4" aria-hidden="true" />{{ texts.actions }}</button></template>
                <template v-for="action in bulk" :key="action.label">
                    <KoreDropdownSeparator v-if="action.separator" />
                    <KoreDropdownItem :icon="action.icon" :label="action.label" :color="action.color" :disabled="isBusy(action)" @click="table.runBulk(action)" />
                </template>
            </KoreDropdown>
        </div>

        <div v-if="hasFilters && filterLayout === 'slide-down'" v-shown="isOpen" :id="panelId" class="kore-slide-down">
            <div class="grid grid-cols-1 gap-3 border-t border-kore-border bg-kore-muted/20 px-4 py-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"><DataFilterFields><template v-for="(_, name) in $slots" #[name]="data"><slot :name v-bind="data" /></template></DataFilterFields></div>
        </div>
        <div v-else-if="hasFilters && filterLayout === 'inline'" class="flex flex-wrap items-end gap-3 px-4 pb-3"><DataFilterFields item-class="min-w-40 max-sm:w-full"><template v-for="(_, name) in $slots" #[name]="data"><slot :name v-bind="data" /></template></DataFilterFields></div>
    </div>
</template>
