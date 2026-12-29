<script lang="ts">
import type { Component } from 'vue';
import type { KoreSelectOptions } from '../composables/select-options';
import type { KoreSize } from '../config';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- así `KoreRepeaterField[]` vale para cualquier fila
export interface KoreRepeaterField<K extends string = any> {
    /** La propiedad de la fila. */
    key: K;
    label?: string;
    type?: 'text' | 'email' | 'tel' | 'url' | 'number' | 'textarea' | 'select' | 'checkbox' | 'toggle';
    placeholder?: string;
    /** Con `type: 'select'`, en cualquiera de los formatos de `KoreSelect`. */
    options?: KoreSelectOptions;
    required?: boolean;
    /** Lo que lleva en una fila nueva. */
    default?: unknown;
    /** Cualquier otro campo con v-model: `KoreDatepicker`, uno propio. */
    component?: Component;
    /** Lo demás que admita el campo: `{ mode: 'currency' }`. */
    props?: Record<string, unknown>;
    /** Clases de la celda: `sm:col-span-2`. */
    class?: string;
}

/** Lo que recibe el slot de una fila. */
export interface KoreRepeaterRow<T> {
    /** La fila, para enlazarla: `v-model="row.producto"`. */
    row: T;
    index: number;
    /** El `name` de un campo de esta fila: con él se envía y encuentra su error. */
    name: (key: string) => string | undefined;
    size: KoreSize;
    disabled: boolean;
    readonly: boolean;
    remove: () => void;
    duplicate: () => void;
    move: (to: number) => void;
    /** Otra fila al final: escribir en la lista a la vez que en la fila perdería una de las dos cosas. */
    add: (row?: Partial<T>) => void;
}
</script>

<script setup lang="ts" generic="T extends object = Record<string, any>">
import { GripVertical, Plus } from '@lucide/vue';
import { computed, useAttrs, useSlots, useTemplateRef, type PropType } from 'vue';
import { provideKoreErrors } from '../composables/errors';
import { useField, withError, type KoreFieldProps } from '../composables/field';
import { useReorder } from '../composables/reorder';
import { useRowErrors } from '../composables/row-errors';
import { useRows } from '../composables/rows';
import { useRequired } from '../composables/required';
import { useKoreConfig } from '../config';
import { clonePlain, equalPlain } from '../utils/plain';
import { replaceText } from '../utils/text';
import RowActions from './form/RowActions.vue';
import KoreButton from './KoreButton.vue';
import KoreCheckbox from './KoreCheckbox.vue';
import RequiredInput from './form/RequiredInput.vue';
import KoreField from './KoreField.vue';
import KoreInput from './KoreInput.vue';
import KoreNumber from './KoreNumber.vue';
import KoreSelect from './KoreSelect.vue';
import KoreTextarea from './KoreTextarea.vue';
import KoreToggle from './KoreToggle.vue';

type Item = NoInfer<T>;

const props = withDefaults(
    defineProps<
        KoreFieldProps & {
            /** Los campos de cada fila. Con el slot `row` no hacen falta. */
            fields?: readonly KoreRepeaterField<Extract<keyof Item, string>>[];
            min?: number;
            max?: number;
            addLabel?: string;
            /** Reordenar con el asa, arrastrando o con las flechas. */
            reorderable?: boolean;
            /** Botón de copiar en cada fila. */
            duplicable?: boolean;
            addable?: boolean;
            deletable?: boolean;
            /** Las filas del principio si el v-model llega vacío. */
            defaultRows?: readonly Item[];
            /** Cómo es una fila nueva. De fábrica sale de `fields`. */
            newRow?: Item | (() => Item);
            /** Cómo es la copia de una fila: `(fila) => ({ ...fila, id: null })`. */
            duplicateRow?: (row: Item) => Item;
            /** Columnas de la fila en pantallas anchas. De fábrica, una por campo hasta cuatro. */
            columns?: 1 | 2 | 3 | 4 | 5 | 6;
        }
    >(),
    { addable: true, deletable: true, showError: true, animated: true },
);

defineOptions({ inheritAttrs: false });

defineSlots<{
    /** El contenido de la fila, en lugar de `fields`. */
    row?(props: KoreRepeaterRow<Item>): unknown;
    /** Más botones al final de la fila. */
    actions?(props: KoreRepeaterRow<Item>): unknown;
    empty?(): unknown;
    /** Al lado del botón de añadir: un total, otro botón. */
    footer?(props: { rows: Item[]; add: (row?: Partial<Item>) => void }): unknown;
}>();

const model = defineModel({ type: null as unknown as PropType<T[] | null>, default: undefined });

const attrs = useAttrs();
const slots = useSlots();
const config = useKoreConfig();
const guard = useRequired({
    required: () => Boolean(props.required && !props.disabled && !props.readonly),
    empty: () => !rows.length,
    shows: () => props.showError !== false,
    focus: () => (rows.length ? focusRow(0) : root.value?.querySelector<HTMLElement>('button:enabled')?.focus()),
});
const { fieldId, size, errorMessage, describedBy, motion } = useField(withError(props, () => guard.missing.value));
const root = useTemplateRef<HTMLElement>('root');
const list = useTemplateRef<HTMLElement>('list');
const sentinel = useTemplateRef<HTMLElement>('sentinel');

const locked = computed(() => Boolean(props.disabled || props.readonly));
const min = computed(() => props.min ?? config.form.repeater.min);

const EMPTY: Partial<Record<NonNullable<KoreRepeaterField['type']>, unknown>> = {
    number: null, select: null, checkbox: false, toggle: false,
};

function blank(): Item {
    const given = typeof props.newRow === 'function' ? (props.newRow as () => Item)() : props.newRow;
    if (given) return clonePlain(given);
    const empty = (f: KoreRepeaterField): unknown =>
        f.default !== undefined ? clonePlain(f.default) : f.component ? null : f.type && f.type in EMPTY ? EMPTY[f.type] : '';
    return Object.fromEntries((props.fields ?? []).map((f) => [f.key, empty(f)])) as Item;
}

/** Las filas que faltan para llegar al mínimo. Son las mismas hasta que el v-model las tiene: `newRow` puede dar un id distinto cada vez. */
let fillers: Item[] = [];

function padded(rows: readonly Item[]): Item[] {
    const missing = Math.max(0, min.value - rows.length);
    if (!missing) fillers = [];
    while (fillers.length < missing) fillers.push(blank());
    return clonePlain([...rows, ...fillers.slice(0, missing)]);
}

/** PHP manda un objeto si a la lista le faltan posiciones: `filter()` sin `values()`. */
function current(): Item[] {
    const value = model.value as unknown;
    const rows = Array.isArray(value) ? value : value && typeof value === 'object' ? Object.values(value) : [];
    return rows.map((row: unknown) => (row && typeof row === 'object' ? row : {}) as Item);
}

const read = (): Item[] => padded(current());

const { rows, count, ids, epoch, setDefaults, canAdd, canRemove, announcement, add, insert, duplicate, remove, move, focusRow } = useRows<Item>({
    root, list, sentinel, read, blank,
    copy: (row) => props.duplicateRow?.(row) ?? row,
    seed: () => (current().length ? read() : padded(props.defaultRows ?? [])),
    write: (value) => (model.value = value as T[]),
    synced: (value) => equalPlain(value, current()),
    same: equalPlain,
    min: () => min.value,
    max: () => props.max ?? config.form.repeater.max,
});

const reorder = useReorder({ list, count: () => count.value, version: () => `${epoch.value}:${ids.value}`, enabled: () => !locked.value, move });

provideKoreErrors(useRowErrors(() => props.name, () => ids.value));

const COLUMNS = ['sm:grid-cols-1', 'sm:grid-cols-2', 'sm:grid-cols-3', 'sm:grid-cols-4', 'sm:grid-cols-5', 'sm:grid-cols-6'];
const columns = computed(() => {
    const total = props.fields?.length ?? 1;
    return COLUMNS[(props.columns ?? (total > 4 ? 2 : Math.max(1, total))) - 1];
});
/** Baja el asa y los botones hasta la altura del primer campo cuando lleva la etiqueta encima. */
const offset = computed(() => (props.fields?.some((f) => f.label && !isBox(f)) ? 'mt-6 pointer-coarse:mt-5.5' : 'mt-1.5 pointer-coarse:mt-1'));

const COMPONENTS: Record<string, Component> = {
    number: KoreNumber, textarea: KoreTextarea, select: KoreSelect, checkbox: KoreCheckbox, toggle: KoreToggle,
};
const isBox = (f: KoreRepeaterField): boolean => !f.component && (f.type === 'checkbox' || f.type === 'toggle');
const componentOf = (f: KoreRepeaterField): Component => f.component ?? COMPONENTS[f.type ?? 'text'] ?? KoreInput;

function propsOf(f: KoreRepeaterField, index: number): Record<string, unknown> {
    const type = f.type ?? 'text';
    return {
        name: nameOf(index, f.key),
        form: attrs.form,
        label: f.label,
        'aria-label': f.label ? undefined : (f.placeholder ?? f.key),
        size: size.value,
        disabled: props.disabled,
        readonly: props.readonly,
        required: f.required,
        animated: props.animated,
        ...(isBox(f) ? {} : { placeholder: f.placeholder ?? (type === 'select' ? '—' : f.label) }),
        ...(f.component || type in COMPONENTS ? {} : { type }),
        ...(!f.component && type === 'select' ? { options: f.options } : {}),
        ...(!f.component && type === 'number' ? { controls: false, // En moneda, la precisión es también cuántos decimales se ven.
            ...(f.props?.step === undefined && f.props?.mode !== 'currency' && { precision: 6 }) } : {}),
        ...f.props,
    };
}

const nameOf = (index: number, key: string): string | undefined => (props.name ? `${props.name}.${index}.${key}` : undefined);

/** Lo que lleva la fila sin campo que lo enseñe, como un `id`: el formulario también tiene que mandarlo. */
function hiddenOf(row: Item, index: number): { name: string; value: string | number }[] {
    if (!props.name || slots.row) return [];
    return Object.entries(row).flatMap(([key, value]) => {
        if (props.fields?.some((f) => f.key === key)) return [];
        const sent = value === true ? 1 : (value as unknown);
        return typeof sent === 'string' || typeof sent === 'number' ? [{ name: `${props.name}.${index}.${key}`, value: sent }] : [];
    });
}

const slotProps = (row: Item, index: number): KoreRepeaterRow<Item> => ({
    row,
    index,
    name: (key) => nameOf(index, key),
    size: size.value,
    disabled: Boolean(props.disabled),
    readonly: Boolean(props.readonly),
    remove: () => void remove(index),
    duplicate: () => void duplicate(index),
    move: (to) => void move(index, to),
    add: (added) => void add(added),
});

const addRow = (row?: Partial<Item>): void => void add(row);

defineExpose({
    add: (row?: Partial<Item>): Promise<void> => add(row),
    insert: (index: number, row?: Partial<Item>): Promise<void> => insert(index, [{ ...blank(), ...row }]),
    remove,
    duplicate,
    move,
    /** Las filas de ahora pasan a ser las del reinicio del formulario. */
    setDefaults,
    focus: (index = 0): void => focusRow(index),
});
</script>

<template>
    <KoreField :label :hint :error-message :field-id :required :labelable="false" :data-kore-motion="motion" @label-click="focusRow(0)">
        <fieldset
            :id="fieldId"
            v-bind="$attrs"
            ref="root"
            data-kore-rows
            class="relative min-w-0 space-y-3"
            :class="disabled && 'opacity-60'"
            :disabled
            :aria-labelledby="label ? `${fieldId}-label` : ($attrs['aria-labelledby'] as string | undefined)"
            :aria-describedby="describedBy"
        >
            <RequiredInput :guard :form="(attrs.form as string | undefined)" />
            <!-- Lo primero: al final, `space-y` separaría del borde el botón de añadir. -->
            <p class="sr-only" role="status">{{ announcement }}</p>
            <span ref="sentinel" hidden>
                <input type="checkbox" hidden disabled data-kore-sentinel aria-hidden="true" :name :form="($attrs.form as string | undefined)" />
            </span>

            <div ref="list" role="list" class="space-y-3">
                <div
                    v-for="(item, index) in rows"
                    :key="item.id"
                    role="listitem"
                    :aria-label="replaceText(config.messages.vue.row, { n: index + 1 })"
                    class="flex items-start gap-2 kore-row p-3"
                    :class="reorder.drag.value && (reorder.drag.value.from === index ? 'shadow-kore-lg' : 'transition-transform kore-duration-fast')"
                    :style="reorder.styleOf(index)"
                >
                    <input v-for="h in hiddenOf(item.data as Item, index)" :key="h.name" type="hidden" :name="h.name" :value="h.value" :form="($attrs.form as string | undefined)" />
                    <button
                        v-if="reorderable && !locked"
                        type="button"
                        data-kore-grip
                        class="kore-grip touch-none pointer-coarse:size-9"
                        :class="offset"
                        :aria-label="replaceText(config.messages.vue.reorder_row, { n: index + 1 })"
                        @pointerdown="reorder.onPointerdown($event, index)"
                        @keydown="reorder.onKeydown($event, index)"
                    >
                        <GripVertical class="size-4" aria-hidden="true" />
                    </button>

                    <div class="min-w-0 flex-1">
                        <slot name="row" v-bind="slotProps(item.data as Item, index)">
                            <!-- Las etiquetas de la fila, más discretas que la del campo entero. -->
                            <div class="grid grid-cols-1 gap-2 [&_.kore-field>label]:text-xs [&_.kore-field>label]:text-kore-muted-fg" :class="columns">
                                <div v-for="f in fields" :key="f.key" class="min-w-0" :class="[f.class, isBox(f) && 'self-center']">
                                    <component
                                        :is="componentOf(f)"
                                        v-bind="propsOf(f, index)"
                                        v-model="(item.data as Record<string, unknown>)[f.key]"
                                    />
                                </div>
                            </div>
                        </slot>
                    </div>

                    <slot name="actions" v-bind="slotProps(item.data as Item, index)" />
                    <RowActions
                        v-if="!locked"
                        :position="index + 1"
                        :duplicable="duplicable && addable"
                        :removable="deletable"
                        :can-add
                        :can-remove
                        :class="offset"
                        @duplicate="duplicate(index)"
                        @remove="remove(index)"
                    />
                </div>
            </div>

            <div v-if="!count" class="text-sm text-kore-muted-fg py-2">
                <slot name="empty">{{ config.messages.ui.repeater_empty }}</slot>
            </div>

            <div v-if="(addable && !locked && canAdd) || $slots.footer" class="flex flex-wrap items-center gap-3">
                <KoreButton
                    v-if="addable && !locked && canAdd"
                    data-kore-add
                    :label="addLabel ?? config.messages.ui.add"
                    :icon="Plus"
                    variant="outline"
                    :size="size === 'lg' ? 'md' : 'sm'"
                    :animated
                    @click="add()"
                />
                <slot name="footer" :rows="rows.map((r) => r.data as Item)" :add="addRow" />
            </div>

        </fieldset>
    </KoreField>
</template>
