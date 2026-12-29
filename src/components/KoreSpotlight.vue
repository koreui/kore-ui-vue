<!-- La búsqueda rápida (Ctrl+K). Una vez, en el layout; se abre también con `useSpotlight()`. -->
<script setup lang="ts">
import { ChevronsRight, Clock, Search, X, Zap } from '@lucide/vue';
import { computed, inject, nextTick, onBeforeUnmount, onDeactivated, onMounted, shallowRef, useId, useTemplateRef, watch } from 'vue';
import { useLayer } from '../composables/layers';
import { useLinkTag } from '../composables/link';
import { pushModal, removeModal } from '../composables/modal-inert';
import { onNavigate } from '../composables/navigation';
import { KORE_SPOTLIGHT, type KoreSpotlightItem, type KoreSpotlightSearch } from '../composables/spotlight';
import { addRecent, clearRecent, readRecent, type RecentEntry } from '../composables/spotlight-recent';
import { useSpotlightSearch } from '../composables/spotlight-search';
import { vShown } from '../composables/shown';
import { useKoreConfig } from '../config';
import { createFocusTrap, type FocusTrap } from '../utils/focus-trap';
import { fuzzySearch } from '../utils/fuzzy';
import { lockScroll, unlockScroll } from '../utils/scroll-lock';
import { replaceText } from '../utils/text';
import { plainText } from '../utils/typeahead';
import { safeHref } from '../utils/table-values';
import KoreIcon from './KoreIcon.vue';
import KoreKbd from './KoreKbd.vue';
import KoreSpinner from './KoreSpinner.vue';

const props = withDefaults(
    defineProps<{
        items?: readonly KoreSpotlightItem[];
        /** Buscar también en el servidor: una URL, que recibe `?search=`, o una función. */
        search?: KoreSpotlightSearch;
        /** La tecla que la abre, con Ctrl o ⌘. `false`, ninguna. */
        shortcut?: string | false;
        placeholder?: string;
        showResultsWithoutInput?: boolean;
        showRecent?: boolean;
        recentCount?: number;
        maxHistory?: number;
        maxResults?: number;
        /** Milisegundos de espera antes de preguntar al servidor. */
        debounce?: number;
        animated?: boolean;
    }>(),
    { items: () => [], shortcut: undefined, showResultsWithoutInput: undefined, showRecent: undefined, animated: true },
);

const emit = defineEmits<{ open: []; close: []; select: [item: KoreSpotlightItem, values: string[]] }>();
defineSlots<{ item?(props: { item: KoreSpotlightItem; active: boolean }): unknown; empty?(props: { query: string }): unknown }>();

const { messages, spotlight: defaults } = useKoreConfig();
const injected = inject(KORE_SPOTLIGHT, null);
if (!injected) throw new Error('[kore-ui] KoreSpotlight necesita app.use(createKoreUi()).');
const store = injected;

const linkTag = useLinkTag();
const base = useId();
const root = useTemplateRef('root');
const panel = useTemplateRef('panel');
const input = useTemplateRef('input');
const results = useTemplateRef('results');
const remote = useSpotlightSearch();

const mounted = shallowRef(false);
const query = shallowRef('');
/** La entrada que se está completando, y lo elegido en cada paso. */
const pending = shallowRef<KoreSpotlightItem | null>(null);
const picked = shallowRef<{ label: string; value: string }[]>([]);
const recent = shallowRef<RecentEntry[]>([]);
const inputError = shallowRef('');
const activeKey = shallowRef<string | null>(null);

const step = computed(() => pending.value?.steps?.[picked.value.length] ?? null);
const text = computed(() => query.value.trim());
const recents = computed(() => props.showRecent ?? defaults.showRecent);

/** Un cliente y un pedido pueden tener el mismo `id`, y «Nuevo» puede estar en varios grupos. */
const idOf = (item: KoreSpotlightItem): string => JSON.stringify([item.id === undefined ? `=${plainText(item.name)}` : String(item.id), item.group ?? '', item.href ?? '']);

const local = computed(() => [...props.items, ...[...store.sources.values()].flatMap((get) => [...get()])]);

interface Row {
    key: string;
    item: KoreSpotlightItem;
    isRecent: boolean;
}
interface Group {
    name: string;
    rows: Row[];
}

function grouped(items: readonly KoreSpotlightItem[], prefix: string): Group[] {
    const groups = new Map<string, Row[]>();
    const used = new Set<string>();
    for (const item of items) {
        const id = idOf(item);
        // Lo mismo en la lista y en el servidor sale una vez.
        if (used.has(id)) continue;
        used.add(id);
        const name = item.group ?? '';
        if (!groups.has(name)) groups.set(name, []);
        groups.get(name)!.push({ key: `${prefix}${id}`, item, isRecent: false });
    }
    return [...groups].map(([name, rows]) => ({ name, rows }));
}

const recentRows = computed<Row[]>(() => {
    if (!recents.value || text.value || pending.value) return [];
    const known = new Map(local.value.map((item) => [idOf(item), item]));
    return recent.value
        // Lo que ya no está y no tiene dirección no se podría abrir.
        .flatMap(({ id, name, href, newTab }) => {
            const item = known.get(id) ?? (safeHref(href) ? { id, name, href, newTab } : null);
            return item ? [{ key: `r-${id}`, item, isRecent: true }] : [];
        })
        .slice(0, props.recentCount ?? defaults.recentCount);
});

const groups = computed<Group[]>(() => {
    const max = props.maxResults ?? defaults.maxResults;
    if (step.value?.type === 'select') {
        const { options } = step.value;
        const items = Array.isArray(options) ? (options as readonly KoreSpotlightItem[]) : Object.entries(options as Record<string, string>).map(([id, name]) => ({ id, name }));
        return grouped(fuzzySearch(text.value, items).slice(0, max), 's-');
    }
    if (step.value) return grouped(remote.items.value.slice(0, max), 's-');

    const found = text.value
        ? fuzzySearch(text.value, local.value)
        : (props.showResultsWithoutInput ?? defaults.showResultsWithoutInput) ? local.value.filter((item) => !item.hidden) : [];
    // Lo del servidor tiene siempre su parte, aunque la lista de aquí llene el cupo.
    const kept = found.slice(0, Math.max(max - remote.items.value.length, Math.ceil(max / 2)));
    const main = grouped([...kept, ...remote.items.value].slice(0, max), 'i-');
    return recentRows.value.length > 0 ? [{ name: messages.ui.spotlight_recent, rows: recentRows.value }, ...main] : main;
});
const rows = computed(() => groups.value.flatMap((group) => group.rows));
const activeIndex = computed(() => Math.max(rows.value.findIndex(({ key }) => key === activeKey.value), 0));
const active = computed(() => rows.value[activeIndex.value]);
const optionId = (row: Row): string => `${base}-${rows.value.indexOf(row)}`;

const placeholder = computed(() => step.value?.placeholder ?? props.placeholder ?? defaults.placeholder ?? messages.vue.spotlight_placeholder);

// --- Buscar ---

function ask(): void {
    activeKey.value = null;
    inputError.value = '';
    const source = step.value ? (step.value.type === 'search' ? step.value.search : undefined) : (props.search ?? defaults.search);
    if (source && text.value) remote.request(source, text.value, props.debounce ?? defaults.debounce);
    else remote.cancel();
}
watch(query, ask);

function clear(): void {
    query.value = '';
    input.value?.focus();
}

// --- Abrir y cerrar ---

const lockKey = Symbol('kore-spotlight');
let trap: FocusTrap | null = null;
const layer = useLayer((event) => {
    event.preventDefault();
    store.close();
}, 'modal');

function reset(): void {
    remote.cancel();
    pending.value = null;
    picked.value = [];
    query.value = '';
    activeKey.value = null;
    inputError.value = '';
}

async function enter(): Promise<void> {
    reset();
    query.value = store.query;
    recent.value = readRecent();
    mounted.value = true;
    await nextTick();
    if (!store.isOpen || !panel.value || !root.value || trap) return;
    layer.open();
    lockScroll(lockKey);
    pushModal(root.value);
    trap = createFocusTrap(panel.value);
    trap.activate(() => input.value);
    // En el acto: lo que se teclee mientras aparece ya va al buscador.
    input.value?.focus({ preventScroll: true });
    emit('open');
}

function leave(): void {
    if (!trap) return;
    remote.cancel();
    layer.close();
    unlockScroll(lockKey);
    if (root.value) removeModal(root.value);
    trap.deactivate();
    trap = null;
    emit('close');
}

watch(() => store.isOpen, (now) => (now ? void enter() : leave()));
onNavigate(() => store.close());
onDeactivated(() => store.close());

function onShortcut(event: KeyboardEvent): void {
    const key = props.shortcut ?? defaults.shortcut;
    // El editor usa Ctrl+K para los enlaces: si alguien lo ha atendido, no es para esto.
    if (!key || event.defaultPrevented || event.altKey || !(event.metaKey || event.ctrlKey)) return;
    const isLetter = /^[a-z]$/i.test(key);
    // En un teclado español, «/» ya lleva Mayúsculas.
    if (event.shiftKey && isLetter) return;
    // En uno ruso o griego la tecla da otra letra: cuenta cuál es.
    const isSameKey = isLetter && !/^[ -~]+$/.test(event.key) && event.code === `Key${key.toUpperCase()}`;
    if (event.key.toLowerCase() !== key.toLowerCase() && !isSameKey) return;
    event.preventDefault();
    if (!event.repeat) store.toggle();
}
onMounted(() => {
    window.addEventListener('keydown', onShortcut);
    if (store.isOpen) void enter();
});
onBeforeUnmount(() => {
    window.removeEventListener('keydown', onShortcut);
    leave();
    store.close();
});

// --- Elegir ---

async function run(item: KoreSpotlightItem, values: string[]): Promise<void> {
    if (recents.value) addRecent(idOf(item), item, props.maxHistory ?? defaults.maxHistory);
    emit('select', item, values);
    store.close();
    // Con todo ya cerrado: si abre un modal, el foco y Escape son suyos.
    await nextTick();
    await item.action?.(...values);
}

function advance(label: string, value: string): Promise<void> | undefined {
    picked.value = [...picked.value, { label, value }];
    query.value = '';
    ask();
    if (!pending.value) return;
    // Con el ratón, el foco se lo llevó la opción.
    if (step.value) return void input.value?.focus();
    return run(pending.value, picked.value.map((one) => one.value));
}

/** Puede venir del servidor con lo que escribió otra persona: no puede ejecutar código. */
const hrefOf = (item: KoreSpotlightItem): string | undefined => (item.steps?.length || step.value ? undefined : safeHref(item.href));

function choose(row: Row, event?: MouseEvent): Promise<void> | undefined {
    const { item } = row;
    if (step.value) return advance(item.name, String(item.id ?? item.name));
    if (item.steps?.length) {
        event?.preventDefault();
        pending.value = item;
        query.value = '';
        ask();
        input.value?.focus();
        return;
    }
    // Con dirección navega el propio enlace, también con Ctrl o en otra pestaña.
    return run(item, []);
}

function onEnterKey(event: KeyboardEvent): Promise<void> | undefined {
    // Intro confirma la palabra que se está componiendo en japonés o chino.
    if (event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    // Sin soltar Intro, elegiría también en el paso siguiente.
    if (event.repeat) return;
    if (step.value?.type === 'input') {
        if (!text.value) return;
        const problem = step.value.validate?.(text.value);
        if (problem) return void (inputError.value = problem);
        return advance(text.value, text.value);
    }
    if (active.value) document.getElementById(optionId(active.value))?.click();
}

/** Vuelve a un paso: quita el pulsado y los siguientes. El 0 es la propia entrada. */
function goBack(to: number): void {
    if (to === 0) pending.value = null;
    picked.value = to === 0 ? [] : picked.value.slice(0, to - 1);
    query.value = '';
    ask();
    input.value?.focus();
}

async function move(by: number): Promise<void> {
    const { length } = rows.value;
    if (length === 0) return;
    const next = rows.value[(activeIndex.value + by + length) % length]!;
    activeKey.value = next.key;
    await nextTick();
    // Al llegar arriba, que se vea también el título de la sección.
    if (rows.value[0] === next && results.value) results.value.scrollTop = 0;
    else document.getElementById(optionId(next))?.scrollIntoView({ block: 'nearest' });
}

function onKeydown(event: KeyboardEvent): Promise<void> | undefined {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        return move(event.key === 'ArrowDown' ? 1 : -1);
    }
    if (event.key === 'Enter') return onEnterKey(event);
    if (event.key === 'Backspace' && query.value === '' && pending.value && !event.repeat && !event.isComposing) {
        event.preventDefault();
        goBack(picked.value.length);
    }
}

function forget(): void {
    clearRecent();
    recent.value = [];
    input.value?.focus();
}

const isEmpty = computed(() => rows.value.length === 0 && !remote.isLoading.value);
const status = computed(() => {
    if (!store.isOpen) return '';
    if (inputError.value) return inputError.value;
    if (remote.isLoading.value) return messages.ui.loading;
    if (remote.hasFailed.value) return messages.vue.load_error;
    if (step.value?.type === 'input') return messages.vue.spotlight_continue;
    if (!text.value) return '';
    return isEmpty.value ? replaceText(messages.ui.spotlight_no_results, { query: text.value }) : replaceText(messages.vue.spotlight_count, { count: rows.value.length });
});
const steps = computed(() => (pending.value ? [pending.value.name, ...picked.value.map((one) => one.label)] : []));
</script>

<template>
    <Teleport v-if="mounted" to="body">
        <div ref="root" data-kore-layer="modal" :data-kore-motion="animated ? undefined : 'off'" class="relative z-[70]" :style="{ zIndex: layer.z.value }">
            <div v-shown="store.isOpen" class="kore-fade fixed inset-0 bg-kore-backdrop/50" aria-hidden="true" @click="store.close()" />
            <div
                v-shown="store.isOpen"
                ref="panel"
                role="dialog"
                aria-modal="true"
                :aria-label="messages.ui.spotlight"
                tabindex="-1"
                class="kore-pop pointer-events-none fixed inset-x-0 top-4 mx-auto w-full max-w-2xl px-4 outline-none sm:top-[15%]"
            >
                <div class="pointer-events-auto overflow-hidden rounded-kore-lg border border-kore-border bg-kore-surface text-kore-surface-fg shadow-kore-xl">
                    <div class="flex items-center gap-2 border-b border-kore-border px-4 py-3">
                        <Search class="size-4 shrink-0 text-kore-muted-fg" aria-hidden="true" />
                        <div v-if="steps.length > 0" class="flex max-w-[60%] flex-wrap items-center gap-1">
                            <span v-for="(label, i) in steps" :key="i" class="inline-flex max-w-[min(16rem,100%)] items-center gap-1 rounded-kore-sm border border-kore-primary/20 bg-kore-primary/10 px-2 py-0.5 text-xs font-medium text-kore-primary-text">
                                <span class="truncate">{{ label }}</span>
                                <button type="button" class="shrink-0 rounded-kore-sm kore-focus hover:text-kore-primary/70 pointer-coarse:p-1.5" :aria-label="messages.ui.spotlight_remove_step.replace(':paso', label)" @click="goBack(i)">
                                    <X class="size-3" aria-hidden="true" />
                                </button>
                            </span>
                        </div>
                        <input
                            ref="input"
                            v-model="query"
                            type="text"
                            role="combobox"
                            aria-autocomplete="list"
                            aria-haspopup="listbox"
                            :aria-expanded="rows.length > 0"
                            :aria-controls="`${base}-results`"
                            :aria-activedescendant="active ? optionId(active) : undefined"
                            :aria-label="step?.placeholder ?? messages.ui.spotlight_search"
                            :aria-invalid="inputError ? 'true' : undefined"
                            :placeholder
                            autocomplete="off"
                            autocorrect="off"
                            autocapitalize="off"
                            spellcheck="false"
                            enterkeyhint="go"
                            class="min-w-0 flex-1 bg-transparent text-sm text-kore-fg outline-none placeholder:text-kore-muted-fg pointer-coarse:text-base"
                            @keydown="onKeydown"
                        />
                        <button v-if="query" type="button" class="shrink-0 rounded-kore-sm text-kore-muted-fg kore-transition kore-focus hover:text-kore-fg pointer-coarse:p-1.5" :aria-label="messages.form.clear" @click="clear">
                            <X class="size-4" aria-hidden="true" />
                        </button>
                        <KoreSpinner v-if="remote.isLoading.value" class="size-4 shrink-0 text-kore-muted-fg" />
                        <KoreKbd v-else-if="shortcut ?? defaults.shortcut" variant="flat" size="md" :keys="`mod+${shortcut ?? defaults.shortcut}`" class="shrink-0 max-sm:hidden pointer-coarse:hidden" aria-hidden="true" />
                    </div>

                    <div ref="results" class="max-h-[min(25rem,60dvh)] overflow-y-auto overscroll-contain">
                        <p v-if="inputError || remote.hasFailed.value" class="px-4 py-6 text-center text-sm text-kore-destructive-text">{{ inputError || messages.vue.load_error }}</p>
                        <p v-else-if="step?.type === 'input'" class="px-4 py-6 text-center text-sm text-kore-muted-fg">{{ messages.vue.spotlight_continue }}</p>
                        <div v-else-if="isEmpty" class="px-4 py-12 text-center text-sm text-kore-muted-fg">
                            <slot name="empty" :query="text">
                                <component :is="text ? Search : Zap" class="mx-auto mb-3 size-8 opacity-40" aria-hidden="true" />
                                {{ text ? replaceText(messages.ui.spotlight_no_results, { query: text }) : messages.ui.spotlight_hint }}
                            </slot>
                        </div>

                        <div :id="`${base}-results`" role="listbox" :aria-label="messages.ui.spotlight_results" :class="rows.length > 0 && 'py-2'">
                            <div v-for="(group, g) in groups" :key="`${g}-${group.name}`" role="group" :aria-labelledby="group.name ? `${base}-g${g}` : undefined">
                                <p v-if="group.name" :id="`${base}-g${g}`" class="px-4 pt-2 pb-1 text-xs font-semibold tracking-wider text-kore-muted-fg uppercase">{{ group.name }}</p>
                                <component
                                    :is="hrefOf(row.item) ? linkTag(hrefOf(row.item)!, row.item.newTab ? '_blank' : undefined) : 'div'"
                                    v-for="row in group.rows"
                                    :id="optionId(row)"
                                    :key="row.key"
                                    role="option"
                                    tabindex="-1"
                                    :aria-selected="row === active"
                                    :href="hrefOf(row.item)"
                                    :target="row.item.newTab && hrefOf(row.item) ? '_blank' : undefined"
                                    :rel="row.item.newTab && hrefOf(row.item) ? 'noopener noreferrer' : undefined"
                                    class="flex cursor-pointer items-center gap-3 px-4 py-2.5 outline-none"
                                    :class="row === active ? 'bg-kore-primary/10 text-kore-primary-text' : 'text-kore-fg'"
                                    @click="choose(row, $event)"
                                    @pointermove="activeKey = row.key"
                                >
                                    <slot name="item" :item="row.item" :active="row === active">
                                        <span class="flex size-5 shrink-0 items-center justify-center" :class="row !== active && 'text-kore-muted-fg'">
                                            <KoreIcon v-if="row.item.icon" :name="row.item.icon" size="md" />
                                            <Clock v-else-if="row.isRecent" class="size-4 opacity-50" aria-hidden="true" />
                                            <span v-else class="size-1.5 rounded-full bg-kore-border" />
                                        </span>
                                        <span class="min-w-0 flex-1">
                                            <span class="block truncate text-sm">{{ row.item.name }}</span>
                                            <span v-if="row.item.description" class="block truncate text-xs text-kore-muted-fg">{{ row.item.description }}</span>
                                        </span>
                                        <ChevronsRight v-if="row.item.steps?.length" class="size-3.5 shrink-0 text-kore-muted-fg" aria-hidden="true" />
                                        <KoreKbd v-else-if="row.item.shortcut" variant="flat" size="md" class="shrink-0 max-sm:hidden">{{ row.item.shortcut }}</KoreKbd>
                                    </slot>
                                </component>
                            </div>
                        </div>
                    </div>

                    <div class="flex items-center justify-between gap-3 border-t border-kore-border px-4 py-2 text-xs text-kore-muted-fg" :class="recentRows.length === 0 && 'pointer-coarse:hidden'">
                        <div class="flex items-center gap-3 pointer-coarse:hidden" aria-hidden="true">
                            <span class="flex items-center gap-1"><KoreKbd variant="flat" size="md">↑↓</KoreKbd>{{ messages.ui.spotlight_navigate }}</span>
                            <span class="flex items-center gap-1"><KoreKbd variant="flat" size="md">↵</KoreKbd>{{ messages.ui.spotlight_select }}</span>
                            <span class="flex items-center gap-1"><KoreKbd variant="flat" size="md" keys="escape" />{{ messages.ui.spotlight_close }}</span>
                        </div>
                        <button v-if="recentRows.length > 0" type="button" class="rounded-kore-sm kore-transition kore-focus hover:text-kore-fg pointer-coarse:py-2" @click="forget">{{ messages.ui.spotlight_clear_history }}</button>
                    </div>
                    <p role="status" class="sr-only">{{ status }}</p>
                </div>
            </div>
        </div>
    </Teleport>
</template>
