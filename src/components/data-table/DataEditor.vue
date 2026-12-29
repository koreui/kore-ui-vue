<!-- Una celda que se está editando. Intro guarda, Escape lo deja como estaba y salir también guarda. -->
<script setup lang="ts">
import { ChevronDown } from '@lucide/vue';
import { computed, nextTick, onBeforeUnmount, onMounted, useId, useTemplateRef } from 'vue';
import { useDataTable, type DataRow } from '../../composables/data-table';
import type { TableColumn } from '../../composables/table-columns';
import { decimalsOf, latinDigits, roundTo } from '../../utils/number';
import { replaceText } from '../../utils/text';

const props = defineProps<{ item: DataRow; column: TableColumn }>();
const table = useDataTable();
const { messages } = table.config;
const control = useTemplateRef<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('control');
const errorId = useId();

const { kind, isRetry } = table.editing.value!;
const draft = computed(() => table.editing.value?.draft ?? '');
const options = computed(() => table.editorOf(props.column)?.options ?? []);
/** El valor de ahora no está entre las opciones: sin la suya, parecería vacío. */
const isUnknown = computed(() => draft.value !== '' && !options.value.some((o) => String(o.value) === draft.value));
const error = computed(() => table.cellErrorOf(props.item, props.column));
let isDone = false;
const numbers = table.numberFormat(props.column);

onMounted(() => {
    // Si el servidor lo rechaza cuando ya se está escribiendo en otro sitio, no se lleva el foco.
    if (isRetry && document.activeElement !== document.body) return;
    control.value?.focus({ preventScroll: true });
    if (control.value && 'select' in control.value) control.value.select();
});
// Al quitarla, el navegador le hace perder el foco, y eso no es salir de ella.
onBeforeUnmount(() => (isDone = true));

function onInput(event: Event): void {
    if (table.editing.value) table.editing.value.draft = (event.target as HTMLInputElement).value;
}

/** Chrome descarta la letra, pero antes borra lo seleccionado: al salir se guardaría la celda vacía. */
function onBeforeInput(event: Event): void {
    const { data } = event as InputEvent;
    if (kind === 'number' && data?.length === 1 && !/[\d.,\s+\-eE]/.test(latinDigits(data))) event.preventDefault();
}

function read(text: string): unknown {
    if (kind === 'select') return options.value.find((o) => String(o.value) === text)?.value ?? text;
    if (kind === 'number') return text.trim() === '' ? null : numbers.parseStrict(text);
    return text;
}

/** El foco vuelve a la celda, salvo que se haya ido a otro sitio. */
async function backToCell(cell: HTMLElement | null | undefined): Promise<void> {
    await nextTick();
    if (document.activeElement === document.body) cell?.querySelector<HTMLElement>('[data-edit]')?.focus({ preventScroll: true });
}

function commit(byKey: boolean): void {
    const el = control.value;
    if (isDone || !el || !table.isEditing(props.item, props.column)) return;
    const value = read(el.value);
    // «1-2» no es un número: guardarlo vacío borraría el que había.
    if (el.validity?.badInput || (kind === 'number' && value === null && el.value.trim() !== '')) return table.failCell(props.item, props.column, messages.vue.table_bad_number);
    const cell = el.closest<HTMLElement>('[data-cell]');
    if (table.editing.value!.draft === table.editing.value!.original) table.cancelEdit();
    else void table.saveCell(props.item, props.column, value);
    if (table.isEditing(props.item, props.column)) return;
    isDone = true;
    if (byKey) void backToCell(cell);
}

function onBlur(): void {
    // Se ha ido a otra ventana, o Vue está moviendo la fila.
    if (document.activeElement === control.value || table.patch.isOn) return;
    commit(false);
}

function cancel(): void {
    isDone = true;
    const cell = control.value?.closest<HTMLElement>('[data-cell]');
    table.cancelEdit();
    void backToCell(cell);
}

/** En Windows, cada flecha sobre una lista cerrada ya la cambia: solo se guarda sola si se ha elegido con el puntero. */
let isByPointer = false;
function onChange(event: Event): void {
    onInput(event);
    if (isByPointer) commit(true);
}

function onKeydown(event: KeyboardEvent): void {
    isByPointer = false;
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === 'Escape') {
        // Dentro de un modal, solo se cierra la celda.
        event.preventDefault();
        event.stopPropagation();
        cancel();
    } else if (event.key === 'Enter' && !event.shiftKey) {
        // Dentro de un formulario, lo enviaría.
        event.preventDefault();
        commit(true);
    } else if (kind === 'number' && (event.key === 'ArrowUp' || event.key === 'ArrowDown') && table.editing.value) {
        const now = numbers.parseStrict(draft.value) ?? 0;
        event.preventDefault();
        table.editing.value.draft = numbers.edit(roundTo(now + (event.key === 'ArrowUp' ? 1 : -1), decimalsOf(now)));
    }
}
const shared = computed(() => ({
    'aria-label': replaceText(messages.vue.table_edit, { column: props.column.label }),
    'aria-invalid': error.value ? true : undefined,
    'aria-describedby': error.value ? errorId : undefined,
    // Sin ancho propio: abrirla no puede mover las columnas. Un número necesita sitio para sus cifras.
    class: `w-full ${kind === 'number' ? 'min-w-16' : 'min-w-0'} px-2 py-1 text-sm pointer-coarse:text-base kore-control`,
}));
</script>

<template>
    <div>
        <textarea v-if="kind === 'textarea'" ref="control" rows="2" :value="draft" v-bind="shared" @input="onInput" @keydown="onKeydown" @blur="onBlur" />
        <div v-else-if="kind === 'select'" class="relative">
            <select ref="control" :value="draft" v-bind="shared" class="appearance-none pe-7" @pointerdown="isByPointer = true" @keydown="onKeydown" @change="onChange" @blur="onBlur">
                <option v-if="isUnknown" :value="draft">{{ draft }}</option>
                <option v-for="option in options" :key="option.value" :value="String(option.value)">{{ option.label }}</option>
            </select>
            <ChevronDown class="pointer-events-none absolute end-2 top-1/2 size-3.5 -translate-y-1/2 text-kore-muted-fg" aria-hidden="true" />
        </div>
        <input v-else ref="control" :type="kind === 'number' ? 'text' : kind" :inputmode="kind === 'number' ? 'decimal' : undefined" :value="draft" v-bind="shared" @beforeinput="onBeforeInput" @input="onInput" @keydown="onKeydown" @blur="onBlur" />
        <p v-if="error" :id="errorId" role="alert" class="mt-1 text-xs whitespace-normal text-kore-destructive-text">{{ error }}</p>
    </div>
</template>
