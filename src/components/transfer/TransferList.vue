<!-- Una de las dos listas de `KoreTransfer`: buscar y marcar. -->
<script setup lang="ts">
import { computed, nextTick, shallowRef, useId, useTemplateRef } from 'vue';
import type { SelectOption } from '../../composables/select-options';
import { useKoreConfig, type KoreSize } from '../../config';
import { replaceText } from '../../utils/text';
import { createTypeahead, plainText } from '../../utils/typeahead';

const props = defineProps<{ title: string; items: SelectOption[]; searchable: boolean; disabled?: boolean; locked: boolean; size: KoreSize; describedBy?: string }>();
/** Las claves marcadas. */
const checked = defineModel<string[]>({ required: true });
const emit = defineEmits<{ send: [keys: string[]] }>();
defineSlots<{ item(props: { option: SelectOption }): unknown }>();

const { messages } = useKoreConfig();
const ROW = { sm: 'px-2.5 py-1.5 text-xs', md: 'px-3 py-2 text-sm', lg: 'px-3.5 py-2.5 text-base' };
const id = useId();
const list = useTemplateRef('list');
const query = shallowRef('');

const shown = computed(() => {
    const text = plainText(query.value);
    return text ? props.items.filter((option) => plainText(option.label).includes(text)) : props.items;
});
const free = computed(() => shown.value.filter((option) => !option.disabled));
const marked = computed(() => new Set(checked.value));
const isChecked = (option: SelectOption): boolean => marked.value.has(option.key);
const all = computed(() => free.value.length > 0 && free.value.every(isChecked));
const some = computed(() => free.value.some(isChecked));

function toggle(option: SelectOption): void {
    if (props.locked || option.disabled) return;
    checked.value = isChecked(option) ? checked.value.filter((key) => key !== option.key) : [...checked.value, option.key];
}

function toggleAll(): void {
    const keys = new Set(free.value.map((option) => option.key));
    checked.value = all.value ? checked.value.filter((key) => !keys.has(key)) : [...new Set([...checked.value, ...keys])];
}

/** El que entra en el tabulador; con las flechas se va a los demás. */
const active = shallowRef<string | null>(null);
const stop = computed(() => (shown.value.some((option) => option.key === active.value) ? active.value : shown.value[0]?.key));

function focusAt(index: number): void {
    const option = shown.value[Math.min(Math.max(index, 0), shown.value.length - 1)];
    if (!option) return void list.value?.focus();
    active.value = option.key;
    (list.value?.children[shown.value.indexOf(option)] as HTMLElement | undefined)?.focus();
}

async function send(keys: string[], index: number): Promise<void> {
    if (props.locked || keys.length === 0) return;
    const sent = new Set(keys);
    const above = shown.value.slice(0, index).filter((option) => sent.has(option.key)).length;
    emit('send', keys);
    await nextTick();
    // Lo enviado ya no está: el foco pasa al que ocupa su sitio.
    focusAt(index - above);
}

const search = createTypeahead();

function onKeydown(event: KeyboardEvent): void {
    const at = shown.value.findIndex((option) => option.key === active.value);
    const option = shown.value[at];
    if (!option) return;
    const { key } = event;
    if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === 'a') {
        if (!props.locked) toggleAll();
    } else if (event.ctrlKey || event.metaKey || event.altKey) return;
    else if (key === 'ArrowDown' || key === 'ArrowUp') {
        const next = at + (key === 'ArrowDown' ? 1 : -1);
        focusAt(next);
        const reached = shown.value[next];
        if (event.shiftKey && reached && !isChecked(reached)) toggle(reached);
    } else if (key === 'Home') focusAt(0);
    else if (key === 'End') focusAt(shown.value.length - 1);
    else if (key === ' ' && !search.isActive()) toggle(option);
    // Todo lo marcado, como el botón: también lo que el buscador no enseña.
    else if (key === 'Enter') void send(checked.value.length ? checked.value : option.disabled ? [] : [option.key], at);
    else if (key.length === 1) {
        const found = search(key, shown.value.map((o) => o.label), at);
        if (found >= 0) focusAt(found);
    } else return;
    event.preventDefault();
}

defineExpose({ free, focus: () => focusAt(shown.value.findIndex((option) => option.key === stop.value)) });
</script>

<template>
    <!-- Con un mínimo: al vaciarse, los botones de en medio se irían de debajo del ratón. -->
    <div class="flex min-h-64 min-w-0 flex-col overflow-hidden rounded-kore-lg border border-kore-border bg-kore-surface">
        <div class="flex items-center gap-2 border-b border-kore-border bg-kore-muted/40 px-3 py-2 text-xs text-kore-muted-fg">
            <input
                type="checkbox"
                class="size-4 kore-checkmark"
                :aria-label="`${messages.vue.select_all}: ${title}`"
                :checked="all"
                :indeterminate="some && !all"
                :disabled="locked || free.length === 0"
                @change="toggleAll"
            />
            <span :id class="min-w-0 flex-1 truncate font-medium">{{ title }}</span>
            <span class="tabular-nums">{{ checked.length ? `${checked.length} / ${items.length}` : items.length }}</span>
        </div>
        <input
            v-if="searchable"
            v-model="query"
            type="search"
            :disabled
            :placeholder="messages.ui.transfer_search_placeholder"
            :aria-label="replaceText(messages.ui.transfer_search, { panel: title })"
            class="w-full border-0 border-b border-kore-border bg-transparent px-3 [&::-webkit-search-cancel-button]:hidden py-2 text-sm text-kore-fg outline-none kore-transition placeholder:text-kore-muted-fg focus:border-kore-ring pointer-coarse:text-base"
            @keydown.enter.prevent
            @keydown.down.prevent="focusAt(0)"
        />
        <ul
            ref="list"
            role="listbox"
            aria-multiselectable="true"
            :aria-labelledby="id"
            :aria-describedby="describedBy"
            :aria-disabled="locked || undefined"
            :tabindex="shown.length ? undefined : -1"
            class="max-h-64 divide-y divide-kore-border overflow-y-auto outline-none"
            :class="{ 'flex-1': shown.length }"
            @keydown="onKeydown"
        >
            <li
                v-for="(option, index) in shown"
                :key="option.key"
                role="option"
                :tabindex="option.key === stop && !disabled ? 0 : -1"
                :aria-selected="isChecked(option)"
                :aria-disabled="option.disabled || undefined"
                class="flex items-center gap-2 text-kore-fg kore-transition kore-focus-inset select-none pointer-coarse:py-3"
                :class="[ROW[size], isChecked(option) && 'bg-kore-primary/5', option.disabled ? 'opacity-50' : !locked && 'cursor-pointer hover:bg-kore-muted/50']"
                @click="toggle(option)"
                @dblclick="option.disabled || send([option.key], index)"
                @focus="active = option.key"
            >
                <!-- Decorativa: el estado lo dice la fila, que es quien recibe el foco. -->
                <input type="checkbox" tabindex="-1" aria-hidden="true" class="pointer-events-none size-4 kore-checkmark" :checked="isChecked(option)" :disabled="locked || option.disabled" />
                <span class="min-w-0 flex-1 wrap-anywhere"><slot name="item" :option /></span>
            </li>
        </ul>
        <p v-if="shown.length === 0" role="status" class="px-3 py-4 text-center text-xs text-kore-muted-fg">{{ query.trim() ? messages.form.no_options : messages.ui.transfer_empty }}</p>
    </div>
</template>
