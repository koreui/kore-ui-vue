<!-- Una celda que se está editando. Intro guarda, Escape lo deja como estaba y salir también guarda. -->
<script setup lang="ts">
import { computed, nextTick, onMounted, useId, useTemplateRef } from 'vue';
import { useDataTable, type DataRow } from '../../composables/data-table';
import type { TableColumn } from '../../composables/table-columns';
import { replaceText } from '../../utils/text';

const props = defineProps<{ item: DataRow; column: TableColumn }>();
const table = useDataTable();
const { messages } = table.config;
const control = useTemplateRef<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('control');
const errorId = useId();

const editor = computed(() => table.editorOf(props.column)!);
const kind = computed(() => editor.value.input ?? (editor.value.options ? 'select' : props.column.type === 'number' ? 'number' : props.column.type === 'date' ? 'date' : 'text'));
const error = computed(() => table.cellErrorOf(props.item, props.column));
const draft = String(table.editing.value?.draft ?? '');
let isDone = false;

onMounted(() => {
    control.value?.focus({ preventScroll: true });
    if (control.value && 'select' in control.value) control.value.select();
});

function read(): unknown {
    const text = control.value!.value;
    if (kind.value === 'select') return editor.value.options?.find((o) => String(o.value) === text)?.value ?? text;
    if (kind.value === 'number') return text === '' ? null : Number(text);
    return text;
}

/** El foco vuelve a la celda, salvo que se haya ido a otro sitio. */
async function backToCell(cell: HTMLElement | null | undefined): Promise<void> {
    await nextTick();
    if (document.activeElement === document.body) cell?.querySelector<HTMLElement>('[data-edit]')?.focus({ preventScroll: true });
}

function commit(byKey: boolean): void {
    if (isDone || !table.isEditing(props.item, props.column)) return;
    const cell = control.value?.closest<HTMLElement>('[data-cell]');
    void table.saveCell(props.item, props.column, read());
    if (table.isEditing(props.item, props.column)) return;
    isDone = true;
    if (byKey) void backToCell(cell);
}

function cancel(): void {
    isDone = true;
    const cell = control.value?.closest<HTMLElement>('[data-cell]');
    table.cancelEdit();
    void backToCell(cell);
}

function onKeydown(event: KeyboardEvent): void {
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
    }
}
const shared = computed(() => ({
    'aria-label': replaceText(messages.vue.table_edit, { column: props.column.label }),
    'aria-invalid': error.value ? true : undefined,
    'aria-describedby': error.value ? errorId : undefined,
    class: 'w-full min-w-28 px-2 py-1 text-sm pointer-coarse:text-base kore-control',
}));
</script>

<template>
    <div>
        <textarea v-if="kind === 'textarea'" ref="control" rows="2" :value="draft" v-bind="shared" @keydown="onKeydown" @blur="commit(false)" />
        <select v-else-if="kind === 'select'" ref="control" :value="draft" v-bind="shared" @keydown="onKeydown" @change="commit(true)" @blur="commit(false)">
            <option v-for="option in editor.options" :key="option.value" :value="String(option.value)">{{ option.label }}</option>
        </select>
        <input v-else ref="control" :type="kind" :step="kind === 'number' ? 'any' : undefined" :value="kind === 'date' ? draft.slice(0, 10) : draft" v-bind="shared" @keydown="onKeydown" @blur="commit(false)" />
        <p v-if="error" :id="errorId" role="alert" class="mt-1 text-xs whitespace-normal text-kore-destructive-text">{{ error }}</p>
    </div>
</template>
