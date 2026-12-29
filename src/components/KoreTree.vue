<script lang="ts">
import type { KoreIconSource } from '../config';

export type KoreTreeKey = string | number;

export interface KoreTreeNode {
    key: KoreTreeKey;
    label: string;
    children?: KoreTreeNode[];
    icon?: KoreIconSource;
    /** No se puede elegir. Abrirlo, sí. */
    disabled?: boolean;
}

interface Row<T> {
    node: T;
    key: KoreTreeKey;
    id: string;
    label: string;
    level: number;
    parent: Row<T> | null;
    isBranch: boolean;
    isOpen: boolean;
    position: number;
    total: number;
}
</script>

<script setup lang="ts" generic="T extends object = KoreTreeNode">
import { ChevronRight, Search } from '@lucide/vue';
import { computed, getCurrentInstance, nextTick, onMounted, shallowReactive, shallowRef, useId, useTemplateRef, watch } from 'vue';
import { useKoreConfig } from '../config';
import { controlInside } from '../utils/controls';
import { isEditable } from '../utils/focus-trap';
import { createTypeahead, plainText } from '../utils/typeahead';
import KoreIcon from './KoreIcon.vue';
import KoreSpinner from './KoreSpinner.vue';

const props = withDefaults(
    defineProps<{
        nodes: readonly T[];
        /** En qué propiedad está cada cosa: con un modelo de Eloquent, `node-key="id"` y `node-label="name"`. */
        nodeKey?: string;
        nodeLabel?: string;
        nodeChildren?: string;
        selectable?: boolean;
        /** `checkbox` enseña una casilla. */
        selectionMode?: 'single' | 'multiple' | 'checkbox';
        /** Con casillas: elegir una rama elige lo que cuelga de ella. */
        cascade?: boolean;
        /** Pulsar una rama la abre, además de elegirla. */
        expandOnClick?: boolean;
        /** Pide los hijos al abrir una rama. Se llama con los nodos que no traen `children`. */
        loadChildren?: (node: T) => Promise<readonly T[]>;
        filter?: boolean;
        filterPlaceholder?: string;
        ariaLabel?: string;
        animated?: boolean;
    }>(),
    { nodeKey: 'key', nodeLabel: 'label', nodeChildren: 'children', selectionMode: 'single', expandOnClick: true, animated: true },
);

const expanded = defineModel<KoreTreeKey[]>('expanded', { default: () => [] });
const selected = defineModel<KoreTreeKey[]>('selected', { default: () => [] });
const filterText = defineModel<string>('filterText', { default: '' });
const emit = defineEmits<{ nodeClick: [node: T]; loadError: [error: unknown, node: T] }>();

defineSlots<{
    node?(props: { node: T; label: string; level: number; expanded: boolean; selected: boolean }): unknown;
    empty?(): unknown;
}>();

const { messages } = useKoreConfig();
const base = useId();
const tree = useTemplateRef('tree');

const read = (node: T, name: string): unknown => (node as Record<string, unknown>)[name];
const keyOf = (node: T): KoreTreeKey => read(node, props.nodeKey) as KoreTreeKey;
const labelOf = (node: T): string => String(read(node, props.nodeLabel) ?? '');

/** Lo pedido con `loadChildren`, por clave. */
const loaded = shallowReactive(new Map<string, readonly T[]>());
const loading = shallowReactive(new Set<string>());
const failed = shallowReactive(new Set<string>());

const ownChildren = (node: T): readonly T[] | undefined => read(node, props.nodeChildren) as readonly T[] | undefined;
const childrenOf = (node: T): readonly T[] => ownChildren(node) ?? loaded.get(String(keyOf(node))) ?? [];
const isPending = (node: T): boolean => props.loadChildren !== undefined && !ownChildren(node) && !loaded.has(String(keyOf(node)));

const query = computed(() => plainText(props.filter ? filterText.value : ''));
/** Mientras se filtra, las ramas con resultados se abren solas; estas las ha cerrado el usuario. */
const folded = shallowReactive(new Set<string>());
watch(query, () => folded.clear());

const expandedIds = computed(() => new Set(expanded.value.map(String)));

/** Los nodos que coinciden, y los que tienen dentro alguno que coincide. */
const matches = computed(() => {
    const own = new Set<T>();
    const inside = new Set<T>();
    if (!query.value) return { own, inside };
    const visit = (node: T): boolean => {
        if (plainText(labelOf(node)).includes(query.value)) own.add(node);
        // Sin cortar al primero: hay que visitarlos todos.
        if (childrenOf(node).map(visit).some(Boolean)) inside.add(node);
        return own.has(node) || inside.has(node);
    };
    props.nodes.forEach(visit);
    return { own, inside };
});

/** Solo lo que se ve, en orden. */
const rows = computed(() => {
    const list: Row<T>[] = [];
    const { own, inside } = matches.value;
    const visit = (nodes: readonly T[], level: number, parent: Row<T> | null, isParentMatch: boolean): void => {
        const shown = query.value && !isParentMatch ? nodes.filter((node) => own.has(node) || inside.has(node)) : nodes;
        shown.forEach((node, i) => {
            const id = String(keyOf(node));
            const isOpen = inside.has(node) ? !folded.has(id) : expandedIds.value.has(id);
            const isBranch = childrenOf(node).length > 0 || isPending(node);
            const row: Row<T> = { node, key: keyOf(node), id, label: labelOf(node), level, parent, isBranch, isOpen: isBranch && isOpen, position: i + 1, total: shown.length };
            list.push(row);
            if (row.isOpen) visit(childrenOf(node), level + 1, row, isParentMatch || own.has(node));
        });
    };
    visit(props.nodes, 0, null, false);
    return list;
});

/** La petición que vale de cada rama: `reload()` descarta las que estén en curso. */
const requests = new Map<string, symbol>();
const instance = getCurrentInstance();

async function load(node: T): Promise<void> {
    const id = String(keyOf(node));
    if (loading.has(id)) return;
    const request = Symbol(id);
    requests.set(id, request);
    loading.add(id);
    failed.delete(id);
    try {
        const children = await props.loadChildren!(node);
        // `{ message: 'Server Error' }` haría de la rama una hoja sin decir nada.
        if (children && !Array.isArray(children)) throw new TypeError('`loadChildren` tiene que devolver una lista.');
        if (requests.get(id) === request) loaded.set(id, children);
    } catch (error) {
        if (requests.get(id) !== request) return;
        failed.add(id);
        // Sin nadie que lo recoja, que al menos se sepa por qué.
        if (!instance?.vnode.props?.onLoadError) console.error('[kore-ui] KoreTree no pudo cargar los hijos:', error);
        emit('loadError', error, node);
    } finally {
        if (requests.get(id) === request) loading.delete(id);
    }
}
const wanted = computed(() => rows.value.filter((row) => row.isOpen && isPending(row.node) && !failed.has(row.id)));
const loadWanted = (): void => wanted.value.forEach((row) => void load(row.node));
// Se abra como se abra: con un clic, con el teclado o desde `v-model:expanded`. Al montar y
// no antes, para que lo primero que se pinta sea lo que mandó el servidor.
onMounted(() => {
    loadWanted();
    watch(wanted, loadWanted);
});

/** El botón de reintentar se va: el foco pasa a su rama. */
function retry(row: Row<T>): void {
    focus(row);
    void load(row.node);
}

function setOpen(row: Row<T>, open: boolean): void {
    if (matches.value.inside.has(row.node)) {
        if (open) folded.delete(row.id);
        else folded.add(row.id);
        return;
    }
    failed.delete(row.id);
    expanded.value = open ? [...expanded.value, row.key] : expanded.value.filter((key) => String(key) !== row.id);
}

type Check = 'all' | 'some' | 'none';
const isCascade = computed(() => props.selectionMode === 'checkbox' && props.cascade);

/** El estado de cada nodo. En cascada, el de una rama sale del de sus hojas. */
const checks = computed(() => {
    const states = new Map<string, Check>();
    const chosen = new Set(selected.value.map(String));
    if (!isCascade.value) {
        for (const id of chosen) states.set(id, 'all');
        return states;
    }
    const visit = (node: T, isInherited: boolean): Check => {
        const id = String(keyOf(node));
        const children = childrenOf(node);
        const isOn = isInherited || chosen.has(id);
        let state: Check = isOn ? 'all' : 'none';
        if (children.length > 0) {
            const inner = children.map((child) => visit(child, isOn && !isDisabled(child)));
            state = inner.every((s) => s === 'all') ? 'all' : inner.some((s) => s !== 'none') ? 'some' : 'none';
        }
        states.set(id, state);
        return state;
    };
    props.nodes.forEach((node) => visit(node, false));
    return states;
});
const stateOf = (id: string): Check => checks.value.get(id) ?? 'none';
const isDisabled = (node: T): boolean => Boolean(read(node, 'disabled'));

function select(row: Row<T>): void {
    if (!props.selectable || isDisabled(row.node)) return;
    const isOn = isCascade.value ? leavesOf(row.node).every((leaf) => stateOf(String(keyOf(leaf))) === 'all') : stateOf(row.id) === 'all';
    const without = selected.value.filter((key) => String(key) !== row.id);

    if (props.selectionMode === 'single') selected.value = isOn ? [] : [row.key];
    else if (!isCascade.value) selected.value = isOn ? without : [...without, row.key];
    else selected.value = cascadeFrom(row.node, !isOn);
}

/** Las hojas que cambia una rama: lo que cuelga de algo deshabilitado no lo toca. */
const leavesOf = (node: T): readonly T[] =>
    childrenOf(node).length > 0 ? childrenOf(node).filter((child) => !isDisabled(child)).flatMap(leavesOf) : [node];

/**
 * Todo lo que queda completo tras marcar o desmarcar una rama, en el orden del árbol.
 * Delante, lo elegido que no está en él: puede ser de una rama que aún no se ha pedido.
 */
function cascadeFrom(target: T, turnOn: boolean): KoreTreeKey[] {
    const keys: KoreTreeKey[] = [];
    const known = new Set<string>();
    const visit = (node: T, isInside: boolean): boolean => {
        const inside = node === target || (isInside && !isDisabled(node));
        known.add(String(keyOf(node)));
        const at = keys.length;
        const children = childrenOf(node);
        const isFull = children.length > 0
            ? children.map((child) => visit(child, inside)).every(Boolean)
            : inside ? turnOn : stateOf(String(keyOf(node))) === 'all';
        if (isFull) keys.splice(at, 0, keyOf(node));
        return isFull;
    };
    props.nodes.forEach((node) => visit(node, false));
    return [...selected.value.filter((key) => !known.has(String(key))), ...keys];
}

/** El que entra en el tabulador. Un árbol tiene una sola parada; dentro se va con las flechas. */
const focusId = shallowRef<string | null>(null);
const stop = computed(() => (rows.value.some((row) => row.id === focusId.value) ? focusId.value : (rows.value[0]?.id ?? null)));

const elementOf = (id: string): HTMLElement | undefined =>
    [...(tree.value?.querySelectorAll<HTMLElement>('[role=treeitem]') ?? [])].find((el) => el.dataset.koreTreeKey === id);

function focus(row: Row<T> | undefined | null): void {
    if (!row) return;
    focusId.value = row.id;
    elementOf(row.id)?.focus();
}

async function toggle(row: Row<T>): Promise<void> {
    const active = document.activeElement;
    const hadFocus = tree.value?.contains(active);
    setOpen(row, !row.isOpen);
    await nextTick();
    // El foco estaba en algo que se acaba de guardar dentro.
    if (hadFocus && !active?.isConnected) focus(row);
}

function onClick(row: Row<T>, event?: Event): void {
    // Un botón o un campo del slot hace lo suyo, y nada más.
    if (event && controlInside(event.target, event.currentTarget as Element, ', a[href], label')) return;
    focusId.value = row.id;
    select(row);
    emit('nodeClick', row.node);
    if (row.isBranch && props.expandOnClick) void toggle(row);
}

const search = createTypeahead();

function onKeydown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target as HTMLElement;
    const own = target.closest<HTMLElement>('[data-kore-tree-key]');
    // En un botón de la fila solo valen las teclas de moverse; en un campo, ninguna.
    if (own !== target && (isEditable(target) || !/^(Arrow|Home|End)/.test(event.key))) return;
    const list = rows.value;
    const at = list.findIndex((row) => row.id === own?.dataset.koreTreeKey);
    const row = list[at];
    if (!row) return;
    const isRtl = getComputedStyle(tree.value!).direction === 'rtl';
    const key = isRtl ? ({ ArrowLeft: 'ArrowRight', ArrowRight: 'ArrowLeft' }[event.key] ?? event.key) : event.key;

    if (key === 'ArrowDown') focus(list[at + 1]);
    else if (key === 'ArrowUp') focus(list[at - 1]);
    else if (key === 'Home') focus(list[0]);
    else if (key === 'End') focus(list.at(-1));
    else if (key === 'ArrowRight') {
        if (row.isBranch && !row.isOpen) setOpen(row, true);
        else if (row.isOpen && list[at + 1]?.parent === row) focus(list[at + 1]);
    } else if (key === 'ArrowLeft') {
        if (row.isOpen) setOpen(row, false);
        else focus(row.parent);
    } else if (key === 'Enter' || (key === ' ' && !search.isActive())) onClick(row);
    else if (key.length === 1) focus(list[search(key, list.map((r) => r.label), at)]);
    else return;
    event.preventDefault();
}

function expandAll(): void {
    const keys: KoreTreeKey[] = [];
    // Sin las que habría que pedir: abrirlas todas lanzaría una petición por rama.
    const visit = (nodes: readonly T[]): void => nodes.forEach((node) => {
        if (childrenOf(node).length === 0) return;
        keys.push(keyOf(node));
        visit(childrenOf(node));
    });
    visit(props.nodes);
    folded.clear();
    expanded.value = keys;
}

function collapseAll(): void {
    // Con el filtro escrito, las ramas con resultados están abiertas por él.
    matches.value.inside.forEach((node) => folded.add(String(keyOf(node))));
    expanded.value = [];
}

/** Olvida los hijos de una rama, o los de todas. Se vuelven a pedir ya si está abierta, y si no, al abrirla. */
function reload(key?: KoreTreeKey): void {
    for (const id of key === undefined ? new Set([...loaded.keys(), ...loading]) : [String(key)]) {
        loaded.delete(id);
        loading.delete(id);
        requests.delete(id);
    }
    failed.clear();
    loadWanted();
}

defineExpose({ expandAll, collapseAll, reload });
</script>

<template>
    <div class="w-full" :data-kore-motion="animated ? undefined : 'off'">
        <div v-if="filter" class="relative mb-3">
            <Search class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-kore-muted-fg" aria-hidden="true" />
            <input
                v-model="filterText"
                type="search"
                :aria-label="filterPlaceholder ?? messages.ui.tree_filter"
                :placeholder="filterPlaceholder ?? messages.ui.tree_filter"
                class="kore-control w-full py-2 pr-3 pl-9 text-sm pointer-coarse:text-base [&::-webkit-search-cancel-button]:hidden"
                @keydown.enter.prevent
            />
        </div>

        <div
            ref="tree"
            role="tree"
            :aria-label="ariaLabel ?? messages.ui.tree"
            :aria-multiselectable="selectable && selectionMode !== 'single' ? true : undefined"
            @keydown="onKeydown"
        >
            <template v-for="(row, at) in rows" :key="row.id">
                <div
                    role="treeitem"
                    :data-kore-tree-key="row.id"
                    :tabindex="row.id === stop ? 0 : -1"
                    :aria-labelledby="`${base}-${at}`"
                    :aria-level="row.level + 1"
                    :aria-setsize="row.total"
                    :aria-posinset="row.position"
                    :aria-expanded="row.isBranch ? row.isOpen : undefined"
                    :aria-selected="selectable && selectionMode !== 'checkbox' ? stateOf(row.id) === 'all' : undefined"
                    :aria-checked="selectable && selectionMode === 'checkbox' ? ({ all: true, some: 'mixed', none: false } as const)[stateOf(row.id)] : undefined"
                    :aria-disabled="(selectable && isDisabled(row.node)) || undefined"
                    :aria-busy="loading.has(row.id) || undefined"
                    class="kore-tree-row flex cursor-pointer items-center gap-1 rounded-kore-sm py-1.5 pr-2 kore-transition kore-focus-inset select-none pointer-coarse:py-2.5"
                    :class="[
                        selectable && stateOf(row.id) === 'all' ? 'bg-kore-primary/10 font-medium text-kore-primary-text hover:bg-kore-primary/15' : 'hover:bg-kore-muted',
                        selectable && isDisabled(row.node) && 'opacity-50',
                    ]"
                    :style="{ '--kore-tree-level': row.level, paddingInlineStart: `${row.level * 20 + 8}px` }"
                    @click="onClick(row, $event)"
                    @focus="focusId = row.id"
                >
                    <button
                        v-if="row.isBranch"
                        type="button"
                        tabindex="-1"
                        :aria-label="`${row.isOpen ? messages.ui.tree_collapse : messages.ui.tree_expand} ${row.label}`"
                        class="inline-flex size-5 shrink-0 items-center justify-center rounded-kore-sm text-kore-muted-fg kore-transition hover:bg-kore-accent hover:text-kore-fg pointer-coarse:size-8"
                        @click.stop="toggle(row)"
                    >
                        <KoreSpinner v-if="loading.has(row.id)" size="xs" />
                        <ChevronRight v-else class="size-3.5 kore-transition" :class="row.isOpen ? 'rotate-90' : 'rtl:rotate-180'" aria-hidden="true" />
                    </button>
                    <span v-else class="size-5 shrink-0 pointer-coarse:size-8" />

                    <!-- Decorativa: el estado lo dice la fila, que es quien recibe el foco. -->
                    <input
                        v-if="selectable && selectionMode === 'checkbox'"
                        type="checkbox"
                        :indeterminate="stateOf(row.id) === 'some'"
                        tabindex="-1"
                        aria-hidden="true"
                        class="pointer-events-none size-4 kore-checkmark"
                        :checked="stateOf(row.id) === 'all'"
                        :disabled="isDisabled(row.node)"
                    />
                    <!-- El nombre de la fila es solo este: sin «Cerrar», que es del botón. -->
                    <span :id="`${base}-${at}`" class="contents">
                        <slot name="node" :node="row.node" :label="row.label" :level="row.level" :expanded="row.isOpen" :selected="stateOf(row.id) === 'all'">
                            <KoreIcon v-if="read(row.node, 'icon')" :name="(read(row.node, 'icon') as KoreIconSource)" size="md" class="shrink-0" />
                            <span class="truncate text-sm">{{ row.label }}</span>
                        </slot>
                    </span>
                </div>
                <div v-if="row.isOpen && failed.has(row.id)" role="alert" class="flex items-center gap-2 py-1.5 text-xs text-kore-destructive-text" :style="{ paddingInlineStart: `${row.level * 20 + 53}px` }">
                    {{ messages.vue.load_error }}
                    <button type="button" class="rounded-kore-sm font-medium underline kore-focus" @click="retry(row)">{{ messages.vue.retry }}</button>
                </div>
            </template>
        </div>
        <p v-if="rows.length === 0" role="status" class="px-2 py-4 text-center text-sm text-kore-muted-fg"><slot name="empty">{{ query ? messages.form.no_options : messages.ui.transfer_empty }}</slot></p>
    </div>
</template>
