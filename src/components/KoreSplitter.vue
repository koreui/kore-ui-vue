<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, onUpdated, shallowRef, useId, useSlots, watch, type VNode } from 'vue';
import { useKoreConfig } from '../config';
import { isOn, slotItems, type SlotItem } from '../utils/slot-items';
import KoreSplitterPanel from './KoreSplitterPanel.vue';

const props = withDefaults(
    defineProps<{
        orientation?: 'horizontal' | 'vertical';
        /** El ancho de la zona de agarre, en píxeles. */
        gutterSize?: number;
        /** Recuerda los tamaños en este navegador con ese nombre. */
        stateKey?: string;
        disabled?: boolean;
        animated?: boolean;
    }>(),
    { animated: true },
);

/** El tanto por ciento de cada panel. */
const sizes = defineModel<number[]>('sizes');
/** Al soltar la barra, o al moverla con el teclado. */
const emit = defineEmits<{ resized: [sizes: number[]] }>();

const { messages, ui } = useKoreConfig();
const slots = useSlots();
const base = useId();
const root = shallowRef<HTMLElement | null>(null);
const isVertical = computed(() => (props.orientation ?? ui.splitter.orientation) === 'vertical');
const gutter = computed(() => props.gutterSize ?? ui.splitter.gutterSize);

interface Panel {
    key: string;
    /** El `id` que le haya puesto quien lo usa. */
    id: string | undefined;
    min: number;
    max: number;
    collapsible: boolean;
    size: number | undefined;
    node: VNode;
}
let panels: Panel[] = [];

/** Se llama al pintar: ahí es donde el slot dice qué paneles hay. */
function collect(): { panels: Panel[]; sizes: number[] } {
    const { items, nodes } = slotItems(slots.default?.() as VNode[] | undefined, KoreSplitterPanel);
    const own = nodes.filter((node) => node.type === KoreSplitterPanel);
    panels = items.map((item: SlotItem, i) => ({
        key: item.key,
        id: item.props.id === undefined ? undefined : String(item.props.id),
        min: Number(item.props.minSize ?? item.props['min-size'] ?? 0),
        max: Number(item.props.maxSize ?? item.props['max-size'] ?? 100),
        collapsible: isOn(item.props.collapsible),
        size: item.props.size === undefined ? undefined : Number(item.props.size),
        node: own[i]!,
    }));
    const list = current();
    panels.forEach(({ key }, i) => initial.has(key) || initial.set(key, list[i]!));
    return { panels, sizes: list };
}

/** El último tamaño de cada panel: al irse uno con `v-if`, los demás conservan su proporción. */
const known = new Map<string, number>();
/** Con el que empezó cada uno. */
const initial = new Map<string, number>();

const remember = (list: readonly number[]): void => panels.forEach(({ key }, i) => known.set(key, list[i]!));

/** Los del v-model si cuadran con los paneles que hay; si no, los de cada panel. Siempre suman cien. */
function current(): number[] {
    if (sizes.value?.length === panels.length) {
        const list = toHundred(sizes.value);
        remember(list);
        return list;
    }
    const wanted = panels.map(({ key, size }) => known.get(key) ?? size);
    const rest = 100 - wanted.reduce<number>((sum, size) => sum + (size ?? 0), 0);
    const free = wanted.filter((size) => size === undefined).length;
    return toHundred(wanted.map((size) => size ?? (rest > 0 ? rest / free : 100 / panels.length)));
}

function toHundred(list: number[]): number[] {
    const total = list.reduce((sum, size) => sum + size, 0);
    if (Math.abs(total - 100) < 0.01) return list;
    return list.map((size) => (total > 0 ? (size * 100) / total : 100 / list.length));
}

/** Mueve la barra `i`: lo que gana un panel lo pierde el de al lado, sin pasar de los límites de ninguno. */
function resize(i: number, wanted: number, from: number[], canCollapse: boolean): number[] {
    const [a, b] = [panels[i]!, panels[i + 1]!];
    const total = from[i]! + from[i + 1]!;
    // Ya cerrado, moverla hacia el cierre no lo abre.
    if ((from[i] === 0 && wanted <= 0) || (from[i + 1] === 0 && wanted >= total)) return from;
    const low = Math.max(a.min, total - b.max);
    const high = Math.min(a.max, total - b.min);
    let next = low > high ? from[i]! : Math.min(Math.max(wanted, low), high);
    if (canCollapse && a.collapsible && wanted < a.min / 2) next = 0;
    if (canCollapse && b.collapsible && total - wanted < b.min / 2) next = total;
    return from.map((size, j) => (j === i ? next : j === i + 1 ? total - next : size));
}

/** Lo último pedido. El v-model no lo trae hasta el siguiente repintado. */
let latest: number[] = [];

function set(next: number[]): void {
    latest = next;
    if (next.some((size, i) => size !== current()[i])) sizes.value = next;
    remember(next);
}

function save(): void {
    emit('resized', [...latest]);
    if (!props.stateKey) return;
    try {
        localStorage.setItem(`kore-splitter-${props.stateKey}`, JSON.stringify(latest));
    } catch {
        // Sin sitio, o con el almacenamiento bloqueado: no se recuerda y ya está.
    }
}

function restore(): void {
    if (!props.stateKey) return;
    try {
        const saved: unknown = JSON.parse(localStorage.getItem(`kore-splitter-${props.stateKey}`) ?? 'null');
        if (Array.isArray(saved) && saved.length === panels.length && saved.every((size) => Number.isFinite(size) && size >= 0) && Math.abs(saved.reduce((a, b) => a + b, 0) - 100) < 1) sizes.value = saved;
    } catch {
        // Lo guardado no se entiende.
    }
}

let count = 0;
onMounted(() => {
    count = panels.length;
    restore();
});
onUpdated(() => {
    if (panels.length === count) return;
    count = panels.length;
    // La barra que se arrastraba puede no existir ya.
    release();
    restore();
});
watch(() => props.stateKey, restore);

const dragging = shallowRef<number | null>(null);
let start = { pointer: -1, at: 0, sizes: [] as number[] };

const isRtl = (): boolean => !isVertical.value && getComputedStyle(root.value!).direction === 'rtl';

function onPointerdown(event: PointerEvent, i: number): void {
    if (event.button !== 0 || props.disabled || dragging.value !== null) return;
    event.preventDefault();
    const bar = event.currentTarget as HTMLElement;
    bar.focus();
    // Con la captura, un iframe dentro de un panel no se queda los movimientos.
    bar.setPointerCapture?.(event.pointerId);
    start = { pointer: event.pointerId, at: isVertical.value ? event.clientY : event.clientX, sizes: [...current()] };
    latest = start.sizes;
    dragging.value = i;
    document.body.style.cursor = isVertical.value ? 'row-resize' : 'col-resize';
}

function onPointermove(event: PointerEvent): void {
    const i = dragging.value;
    if (i === null || event.pointerId !== start.pointer) return;
    const box = root.value!.getBoundingClientRect();
    const available = (isVertical.value ? box.height : box.width) - gutter.value * (panels.length - 1);
    if (available <= 0) return;
    const moved = ((isVertical.value ? event.clientY : event.clientX) - start.at) * (isRtl() ? -1 : 1);
    set(resize(i, start.sizes[i]! + (moved / available) * 100, start.sizes, true));
}

function release(): void {
    if (dragging.value === null) return;
    dragging.value = null;
    document.body.style.cursor = '';
}

function onPointerup(event: PointerEvent): void {
    if (dragging.value === null || event.pointerId !== start.pointer) return;
    release();
    save();
}
onBeforeUnmount(release);

/** A lo que vuelve un panel cerrado con Intro. */
const before = new Map<string, number>();

function toggleCollapse(i: number): number[] | null {
    const list = current();
    const at = [i, i + 1].find((j) => panels[j]!.collapsible);
    if (at === undefined) return null;
    const total = list[i]! + list[i + 1]!;
    const { key, min, size } = panels[at]!;
    const isClosed = list[at] === 0;
    if (!isClosed) before.set(key, list[at]!);
    const next = isClosed ? Math.min(before.get(key) ?? size ?? Math.max(min, total / 2), total) : 0;
    return list.map((value, j) => (j === at ? next : j === i || j === i + 1 ? total - next : value));
}

function onKeydown(event: KeyboardEvent, i: number): void {
    if (props.disabled) return;
    const list = current();
    const step = event.shiftKey ? 10 : 2;
    const [back, forward] = isVertical.value ? ['ArrowUp', 'ArrowDown'] : isRtl() ? ['ArrowRight', 'ArrowLeft'] : ['ArrowLeft', 'ArrowRight'];
    const next =
        event.key === back ? resize(i, list[i]! - step, list, false)
        : event.key === forward ? resize(i, list[i]! + step, list, false)
        : event.key === 'Home' ? resize(i, 0, list, false)
        : event.key === 'End' ? resize(i, 100, list, false)
        : event.key === 'Enter' ? toggleCollapse(i)
        : null;
    if (!next) return;
    event.preventDefault();
    set(next);
    save();
}

/** Doble clic: los dos paneles de la barra vuelven al reparto con el que empezaron. */
function onDblclick(i: number): void {
    if (props.disabled) return;
    const list = current();
    const total = list[i]! + list[i + 1]!;
    const [a, b] = [initial.get(panels[i]!.key)!, initial.get(panels[i + 1]!.key)!];
    set(resize(i, a + b > 0 ? (total * a) / (a + b) : total / 2, list, false));
    save();
}
</script>

<template>
    <div :ref="(el) => (root = el as HTMLElement | null)" role="group" data-kore-splitter-root class="flex w-full overflow-hidden" :class="isVertical ? 'flex-col' : 'flex-row'" :data-kore-motion="animated ? undefined : 'off'">
        <template v-for="found in [collect()]" :key="0">
            <template v-for="(panel, i) in found.panels" :key="panel.key">
                <component
                    :is="panel.node"
                    :id="panel.id ?? `${base}-${i}`"
                    :style="[
                        { flex: `0 0 calc((100% - ${gutter * (found.panels.length - 1)}px) * ${found.sizes[i]! / 100})` },
                        // Cerrado mide cero también si lleva relleno o borde.
                        found.sizes[i] === 0 && { padding: 0, borderWidth: 0 },
                    ]"
                    :inert="found.sizes[i] === 0 || undefined"
                    :class="dragging !== null && 'select-none'"
                />
                <div
                    v-if="i < found.panels.length - 1"
                    role="separator"
                    :tabindex="disabled ? -1 : 0"
                    :aria-orientation="isVertical ? 'horizontal' : 'vertical'"
                    :aria-label="messages.ui.resize"
                    :aria-controls="panel.id ?? `${base}-${i}`"
                    :aria-valuenow="Math.round(found.sizes[i]!)"
                    :aria-valuemin="panel.collapsible ? 0 : panel.min"
                    :aria-valuemax="panel.max"
                    :aria-disabled="disabled || undefined"
                    class="kore-splitter-gutter"
                    :class="disabled && 'pointer-events-none'"
                    :data-kore-splitter="isVertical ? 'vertical' : 'horizontal'"
                    :data-dragging="dragging === i ? '' : undefined"
                    :style="{ flexBasis: `${gutter}px` }"
                    @pointerdown="onPointerdown($event, i)"
                    @pointermove="onPointermove"
                    @pointerup="onPointerup"
                    @pointercancel="onPointerup"
                    @lostpointercapture="onPointerup"
                    @keydown="onKeydown($event, i)"
                    @dblclick="onDblclick(i)"
                />
            </template>
        </template>
    </div>
</template>
