<!-- El contenido de una celda, según el tipo de su columna. -->
<script setup lang="ts">
import { CircleCheck, CircleX, ExternalLink, Pencil } from '@lucide/vue';
import { computed, getCurrentInstance, onMounted, shallowRef, watch } from 'vue';
import { useDataTable, type DataRow } from '../../composables/data-table';
import type { TableColumn } from '../../composables/table-columns';
import { useLinkTag } from '../../composables/link';
import { valueAt, cellText, formatDate, formatRelative, safeHref } from '../../utils/table-values';
import { replaceText } from '../../utils/text';
import type { KoreTone } from '../../utils/palette';
import KoreAvatar from '../KoreAvatar.vue';
import KoreBadge from '../KoreBadge.vue';
import KoreBoolean from '../KoreBoolean.vue';
import KoreClipboard from '../KoreClipboard.vue';
import KoreIcon from '../KoreIcon.vue';
import KoreProgress from '../KoreProgress.vue';
import KoreProgressCircle from '../KoreProgressCircle.vue';
import KoreTooltip from '../KoreTooltip.vue';
import DataActions from './DataActions.vue';
import DataEditor from './DataEditor.vue';

const props = defineProps<{ item: DataRow; column: TableColumn }>();

const table = useDataTable();
const { config } = table;
const { messages } = config;
const linkTag = useLinkTag();

const row = computed(() => table.shownRow(props.item, props.column));
const value = computed(() => valueAt(row.value, props.column.key));
const isEmpty = computed(() => value.value === null || value.value === undefined || value.value === '');
/** «Hace 3 días» depende de la hora: el servidor escribe la fecha y el navegador la cambia. */
const now = shallowRef<number | null>(null);
onMounted(() => {
    if (props.column.type === 'date' && props.column.relative) now.value = Date.now();
});
const text = computed(() => {
    const { column } = props;
    if (column.type === 'date' && column.relative && !column.format && now.value !== null) {
        return formatRelative(value.value, column.locale ?? config.form.number.locale, now.value) ?? cellText(column, row.value, config);
    }
    return cellText(column, row.value, config);
});
const tooltip = computed(() => {
    const { column } = props;
    if (column.type !== 'date' || isEmpty.value || !(column.tooltipFormat || column.relative)) return null;
    return formatDate(value.value, column.tooltipFormat ?? { dateStyle: 'medium', timeStyle: 'short' }, column.locale ?? config.form.number.locale, column.timezone ?? config.chart.timezone);
});

const badge = computed(() => {
    const { column } = props;
    if (column.type !== 'badge') return null;
    const color: KoreTone | undefined = typeof column.colors === 'function' ? column.colors(value.value, row.value) : column.colors?.[String(value.value)];
    return { color: color ?? 'muted', icon: column.icons?.[String(value.value)], variant: column.variant, size: column.size ?? 'md', dot: column.dot };
});

const LINK = {
    primary: 'text-kore-primary-text hover:text-kore-primary/80',
    secondary: 'text-kore-fg hover:text-kore-muted-fg',
    success: 'text-kore-success-text hover:text-kore-success/80',
    warning: 'text-kore-warning-text hover:text-kore-warning/80',
    destructive: 'text-kore-destructive-text hover:text-kore-destructive/80',
    info: 'text-kore-info-text hover:text-kore-info/80',
};
const href = computed(() => safeHref(props.column.href?.(row.value)));
const target = computed(() => (props.column.newTab ? '_blank' : undefined));

const imageName = computed(() => {
    const { column } = props;
    if (column.type !== 'image' || !column.name) return '';
    return String((typeof column.name === 'function' ? column.name(row.value) : valueAt(row.value, column.name)) ?? '');
});
const PHOTO = { xs: 'size-6', sm: 'size-8', md: 'size-10', lg: 'size-12', xl: 'size-16' };

const SWATCH = { sm: 'size-4', md: 'size-6', lg: 'size-8' };
const SWATCH_SHAPE = { circle: 'rounded-full', rounded: 'rounded-kore-sm', square: 'rounded-none' };
const safeColor = computed(() => {
    const color = String(value.value ?? '').trim();
    return /^(?:#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})|(?:rgba?|hsla?|oklch|oklab|lab|lch)\([\d\s.,%/a-z-]+\)|[a-z]+)$/i.test(color) ? color : undefined;
});

const isEditable = computed(() => table.editorOf(props.column) !== null);
const isEditing = computed(() => table.isEditing(props.item, props.column));
/** Lo que medía la celda: si era la que daba el ancho a su columna, al abrirla se movería la tabla. */
const editorWidth = shallowRef<string>();
const instance = getCurrentInstance();
watch(isEditing, (is) => {
    const cell = is && (instance?.proxy?.$el as Node | undefined)?.parentElement?.closest<HTMLElement>('[data-cell]');
    if (!cell) return;
    const { paddingLeft, paddingRight } = getComputedStyle(cell);
    editorWidth.value = `${cell.clientWidth - (parseFloat(paddingLeft) || 0) - (parseFloat(paddingRight) || 0)}px`;
}, { flush: 'sync' });
const isSaving = computed(() => table.isSaving(props.item, props.column));
const canCopy = computed(() => Boolean(props.column.copyable) && !isEmpty.value);
const error = computed(() => table.cellErrorOf(props.item, props.column));
const editLabel = computed(() => replaceText(messages.vue.table_edit, { column: props.column.label }));
</script>

<template>
    <DataActions v-if="column.type === 'actions'" :item :column />
    <DataEditor v-else-if="isEditing" :item :column :style="{ minWidth: editorWidth }" />
    <!-- Se pulsa para cambiarlo. -->
    <button
        v-else-if="isEditable && column.type === 'boolean'"
        type="button"
        role="switch"
        data-activate
        :aria-checked="Boolean(value)"
        :aria-label="column.label"
        :aria-disabled="isSaving || undefined"
        class="inline-flex rounded-kore-sm hover:opacity-75 kore-transition kore-focus"
        @click="isSaving || table.saveCell(item, column, !value)"
    >
        <KoreBoolean :value="Boolean(value)" :true-icon="column.trueIcon ?? CircleCheck" :false-icon="column.falseIcon ?? CircleX" :true-color="column.trueColor" :false-color="column.falseColor" :size="column.size" aria-hidden="true" />
    </button>
    <span v-else :class="canCopy ? 'inline-flex max-w-full items-center gap-1' : 'contents'">
        <component
            :is="isEditable ? 'button' : href ? linkTag(href, target) : 'span'"
            :type="isEditable ? 'button' : undefined"
            :href="isEditable ? undefined : href"
            :target="isEditable ? undefined : target"
            :rel="!isEditable && href && target ? 'noopener noreferrer' : undefined"
            :data-activate="isEditable || undefined"
            :data-edit="isEditable || undefined"
            :aria-disabled="isSaving || undefined"
            :class="[
                isEditable && 'group/edit relative -mx-1 inline-block min-h-6 min-w-10 rounded-kore-sm ps-1 pe-5 text-inherit hover:bg-kore-accent kore-transition kore-focus',
                isEditable && (column.align === 'right' ? 'text-end' : column.align === 'center' ? 'text-center' : 'text-start'),
                isEditable && column.maxWidth && 'max-w-full truncate align-bottom',
                canCopy && ['min-w-0', column.maxWidth && 'truncate'],
                isSaving && 'opacity-60',
                !isEditable && href && (column.type === 'link' ? ['inline-flex items-center gap-1 rounded-kore-sm font-medium underline-offset-2 hover:underline kore-transition kore-focus', LINK[column.color ?? 'primary']] : 'rounded-kore-sm text-kore-primary-text underline underline-offset-2 hover:text-kore-primary/80 kore-transition kore-focus'),
            ]"
            @click="isEditable && table.startEdit(item, column)"
        >
            <span v-if="isEditable" class="sr-only">{{ editLabel }}: </span>
            <KoreBadge v-if="badge && !isEmpty" :label="text" v-bind="badge" />
            <KoreBoolean
                v-else-if="column.type === 'boolean' && !column.format"
                :value="value === '' ? null : value" :true-icon="column.trueIcon" :false-icon="column.falseIcon" :true-color="column.trueColor" :false-color="column.falseColor"
                :true-label="column.trueLabel" :false-label="column.falseLabel" :show-label="column.showLabel" :size="column.size"
            />
            <template v-else-if="column.type === 'image'">
                <img v-if="column.plain && value" :src="value" :alt="imageName" loading="lazy" decoding="async" class="inline-block object-cover" :class="[PHOTO[column.size ?? 'sm'], column.shape === 'square' ? 'rounded-kore-md' : 'rounded-full']" />
                <KoreAvatar v-else-if="!column.plain" :src="value" :name="imageName" :size="column.size ?? 'sm'" :shape="column.shape" />
            </template>
            <span v-else-if="column.type === 'color' && !isEmpty" class="inline-flex items-center gap-2 align-middle">
                <span class="inline-block shrink-0 border border-kore-border" :class="[SWATCH[column.swatch ?? 'md'], SWATCH_SHAPE[column.shape ?? 'rounded']]" :style="{ backgroundColor: safeColor }" aria-hidden="true" />
                <span :class="column.showLabel === false ? 'sr-only' : 'font-mono text-sm text-kore-muted-fg'">{{ text }}</span>
            </span>
            <template v-else-if="column.type === 'progress' && !isEmpty">
                <KoreProgressCircle v-if="column.circle" :value="Number(value)" :max="column.max" :size="column.size ?? 'sm'" :color="column.color ?? 'auto'" :show-value="column.showValue ?? true" :label="column.label" />
                <KoreProgress v-else class="min-w-24" :value="Number(value)" :max="column.max" :size="column.size ?? 'sm'" :color="column.color ?? 'auto'" :show-value="column.showValue ?? true" :striped="column.striped" :aria-label="column.label" />
            </template>
            <KoreTooltip v-else-if="tooltip" :text="tooltip"><span tabindex="0" class="rounded-kore-sm kore-focus">{{ text }}</span></KoreTooltip>
            <template v-else>
                <KoreIcon v-if="column.type === 'link' && column.icon" :name="column.icon" class="size-3.5" />{{ text }}<ExternalLink v-if="column.type === 'link' && column.newTab" class="size-3" aria-hidden="true" />
            </template>
            <Pencil v-if="isEditable" class="absolute end-1 top-1/2 size-3 -translate-y-1/2 text-kore-muted-fg opacity-0 group-hover/edit:opacity-100 group-focus-visible/edit:opacity-100 kore-transition pointer-coarse:opacity-60" aria-hidden="true" />
        </component>
        <KoreClipboard v-if="canCopy" :text="String(value)" :label="column.label" variant="icon" size="sm" class="shrink-0" />
    </span>
    <p v-if="error && !isEditing" class="mt-0.5 text-xs whitespace-normal text-kore-destructive-text">{{ error }}</p>
</template>
