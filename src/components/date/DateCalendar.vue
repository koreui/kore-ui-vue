<!-- La rejilla de días, meses o años. No sabe de v-model: enseña lo que le dicen y avisa de lo que se pulsa. -->
<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue';
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, useId, useTemplateRef, watch } from 'vue';
import { useKoreConfig } from '../../config';
import {
    addDays,
    addMonths,
    addUnits,
    formatDate,
    isOutside,
    monthGrid,
    UNIT_LENGTH,
    weekdayOf,
    weekNumber,
    type DateUnit,
} from '../../utils/date';
import type { KoreDaySlot } from '../../composables/date-value';

const props = defineProps<{
    unit: DateUnit;
    selected: string[];
    range: boolean;
    multiple: boolean;
    /** En un rango, ya está el inicio y falta el final. */
    picking: boolean;
    today: string;
    /** Por dónde se abre si no hay nada elegido. */
    initial?: string;
    min?: string;
    max?: string;
    isDisabled: (value: string) => boolean;
    locale: string;
    startOfWeek: number;
    months: number;
    responsive: boolean;
    showWeekNumbers: boolean;
    disabled?: boolean;
    readonly?: boolean;
    /** Reparte los días por todo el ancho. */
    fluid?: boolean;
}>();

const emit = defineEmits<{ pick: [value: string] }>();
defineSlots<{ day?(props: KoreDaySlot): unknown }>();

const { messages } = useKoreConfig();
const id = useId();
const root = useTemplateRef('root');

const LEVELS: DateUnit[] = ['date', 'month', 'year'];
const level = shallowRef<DateUnit>(props.unit);
const limits = computed(() => ({ min: props.min, max: props.max }));

function within(value: string): string {
    if (!isOutside(value, limits.value)) return value;
    const { length } = value;
    const low = props.min?.slice(0, length);
    return low && value < low ? low : props.max!.slice(0, length);
}

/**
 * Hoy, salvo que caiga fuera de los límites: abrirse siempre por hoy dejaba al
 * usuario ante un mes entero deshabilitado y sin pista de hacia dónde ir.
 */
const opening = (): string => within((props.selected[0] ?? (props.initial || props.today)).padEnd(10, '-01').slice(0, 10));

/** El día, mes o año al que llegan las flechas. Siempre está a la vista. */
const cursor = shallowRef(opening());
/** El primer mes que se ve. */
const view = shallowRef(cursor.value.slice(0, 7));
const hovered = shallowRef<string | null>(null);
/** «Hoy» depende de la zona del usuario, que el servidor no conoce. */
const mounted = shallowRef(false);
let moved = false;

onMounted(() => (mounted.value = true));
watch(() => props.unit, reset);
watch([() => props.min, () => props.max], () => isOutside(cursor.value, limits.value) && show(within(cursor.value)));
watch(() => props.today, () => moved || props.selected.length || show(opening()));

// ── Lo que se pinta ─────────────────────────────────────────────────────────

const months = computed(() => (level.value === 'date' ? props.months : 1));
const decade = computed(() => Number(view.value.slice(0, 4)) - (Number(view.value.slice(0, 4)) % 10) - 1);

const inRows = (values: string[]): string[][] => [0, 3, 6, 9].map((at) => values.slice(at, at + 3));

const panels = computed(() => {
    if (level.value === 'month') {
        const year = view.value.slice(0, 4);
        const values = Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`);
        return [{ key: year, title: year, rows: inRows(values) }];
    }
    if (level.value === 'year') {
        const values = Array.from({ length: 12 }, (_, i) => String(decade.value + i).padStart(4, '0'));
        return [{ key: values[0]!, title: `${values[0]} – ${values[11]}`, rows: inRows(values) }];
    }
    return Array.from({ length: months.value }, (_, i) => {
        const month = addMonths(view.value, i);
        return { key: month, title: formatDate(month, props.locale), rows: monthGrid(month, props.startOfWeek) };
    });
});

const weekdays = computed(() =>
    monthGrid('2026-03', props.startOfWeek)[0]!.map((day) => ({
        short: formatDate(day, props.locale, { weekday: 'narrow' }),
        long: formatDate(day, props.locale, { weekday: 'long' }),
    })),
);

const span = computed<[string, string] | null>(() => {
    if (!props.range || level.value !== props.unit) return null;
    const [from, to = props.picking ? hovered.value : null] = props.selected;
    return from && to && to > from ? [from, to] : null;
});

function describe(value: string, month: string) {
    const picks = level.value === props.unit;
    const selected = picks ? props.selected.includes(value) : value === view.value.slice(0, value.length);
    return {
        date: value,
        label: level.value === 'date' ? String(Number(value.slice(8))) : level.value === 'month' ? formatDate(value, props.locale, { month: 'short' }) : value,
        selected,
        disabled: Boolean(props.disabled) || (picks ? props.isDisabled(value) : isOutside(value, limits.value)),
        today: mounted.value && value === props.today.slice(0, value.length),
        outside: level.value === 'date' && value.slice(0, 7) !== month,
        inRange: Boolean(span.value && value >= span.value[0] && value <= span.value[1]),
    };
}

type Cell = ReturnType<typeof describe>;

const slotProps = (cell: Cell): KoreDaySlot => {
    const { label, ...rest } = cell;
    return { ...rest, day: label };
};

const fullName = (value: string): string =>
    formatDate(value, props.locale, level.value === 'date' ? { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' } : 'long');

/** La franja es de la celda y no del círculo: así no se corta entre un día y el siguiente. */
function bandClass(cell: Cell): string {
    if (!cell.inRange || !span.value) return '';
    const edges = `${cell.date === span.value[0] ? 'rounded-l-full' : ''} ${cell.date === span.value[1] ? 'rounded-r-full' : ''}`;
    return `bg-kore-primary/10 forced-colors:bg-[Highlight] first:rounded-l-full last:rounded-r-full ${edges}`;
}

function cellClass(cell: Cell): string[] {
    return [
        level.value === 'date' ? 'size-9 pointer-coarse:size-10 rounded-full' : 'w-full py-2 pointer-coarse:py-3 rounded-kore-sm capitalize',
        cell.selected ? 'bg-kore-primary text-kore-primary-fg font-medium' : cell.outside ? 'text-kore-muted-fg' : 'text-kore-fg',
        cell.today && !cell.selected ? 'ring-1 ring-inset ring-kore-primary' : '',
        // El inicio de un rango con estancia mínima está elegido y no se puede volver a pulsar.
        cell.disabled ? (cell.selected ? 'cursor-not-allowed' : 'opacity-30 cursor-not-allowed') : props.readonly && level.value === props.unit ? 'cursor-default' : 'cursor-pointer',
        !cell.disabled && !cell.selected && !props.readonly ? 'hover:bg-kore-muted' : '',
    ];
}

// ── Moverse ─────────────────────────────────────────────────────────────────

/** En pantallas estrechas solo se ve el primer mes: los demás los oculta el CSS, que sirve también en el servidor. */
const narrow = shallowRef(false);
const visibleMonths = computed(() => (props.responsive && narrow.value ? 1 : months.value));
let screen: MediaQueryList | undefined;
const onScreen = (): void => void (narrow.value = screen?.matches === false);

onMounted(() => {
    screen = window.matchMedia?.('(min-width: 48rem)');
    screen?.addEventListener?.('change', onScreen);
    onScreen();
});
onBeforeUnmount(() => screen?.removeEventListener?.('change', onScreen));

const monthIndex = (value: string): number => Number(value.slice(0, 4)) * 12 + Number(value.slice(5, 7) || 1);

/** Lleva el calendario hasta una fecha. */
function show(value: string): void {
    cursor.value = value.padEnd(10, '-01').slice(0, 10);
    const at = monthIndex(cursor.value) - monthIndex(view.value);
    if (at < 0 || at >= visibleMonths.value) view.value = cursor.value.slice(0, 7);
}

const PAGE: Record<DateUnit, number> = { date: 1, month: 12, year: 120 };

const pageLimits = computed(() => {
    const shown = panels.value[0]!.rows.flat();
    const first = level.value === 'date' ? view.value : shown[0]!;
    const last = level.value === 'date' ? addMonths(view.value, visibleMonths.value - 1) : shown[11]!;
    return { back: isOutside(addUnits(first, -1), { min: props.min }), forward: isOutside(addUnits(last, 1), { max: props.max }) };
});

/** Con las flechas de arriba: se mueve la vista y el cursor va con ella. */
function turn(direction: 1 | -1): void {
    moved = true;
    const amount = direction * PAGE[level.value];
    view.value = addMonths(view.value, amount);
    cursor.value = within(addMonths(cursor.value, amount));
    const at = monthIndex(cursor.value) - monthIndex(view.value);
    // El límite cae en otro mes: el tabulador entra por el primer día que se ve.
    if (level.value === 'date' && (at < 0 || at >= visibleMonths.value)) cursor.value = `${view.value}-01`;
}

/** Desde el título de un mes: con dos a la vista, el segundo puede ser de otro año. */
function climb(shown: string): void {
    const next = LEVELS[LEVELS.indexOf(level.value) + 1];
    if (!next) return;
    if (level.value === 'date') {
        view.value = shown;
        cursor.value = addMonths(cursor.value, monthIndex(shown) - monthIndex(cursor.value));
    }
    level.value = next;
    void focusLater();
}

function moveTo(value: string): void {
    moved = true;
    show(within(value));
    if (props.picking) hovered.value = cursor.value.slice(0, UNIT_LENGTH[props.unit]);
    void nextTick(() => focus(false));
}

function onKeydown(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const days = level.value === 'date';
    const columns = days ? 7 : 3;
    const move = (amount: number): string =>
        days ? addDays(cursor.value, amount) : addMonths(cursor.value, amount * (level.value === 'month' ? 1 : 12));
    const column = days
        ? (weekdayOf(cursor.value) - props.startOfWeek + 7) % 7
        : (level.value === 'month' ? Number(cursor.value.slice(5, 7)) - 1 : Number(cursor.value.slice(0, 4)) - decade.value) % 3;

    const forward = getComputedStyle(event.currentTarget as Element).direction === 'rtl' ? -1 : 1;
    let target: string;
    switch (event.key) {
        case 'ArrowLeft': target = move(-forward); break;
        case 'ArrowRight': target = move(forward); break;
        case 'ArrowUp': target = move(-columns); break;
        case 'ArrowDown': target = move(columns); break;
        case 'Home': target = move(-column); break;
        case 'End': target = move(columns - 1 - column); break;
        case 'PageUp': target = addMonths(cursor.value, -PAGE[level.value] * (days && event.shiftKey ? 12 : 1)); break;
        case 'PageDown': target = addMonths(cursor.value, PAGE[level.value] * (days && event.shiftKey ? 12 : 1)); break;
        default: return;
    }
    event.preventDefault();
    moveTo(target);
}

// ── Elegir ──────────────────────────────────────────────────────────────────

/** El cambio de selección viene de aquí: el calendario ya está donde tiene que estar. */
let own = false;

function choose(cell: Cell, panel: number): void {
    if (cell.disabled) return;
    if (level.value !== props.unit) {
        level.value = LEVELS[LEVELS.indexOf(level.value) - 1]!;
        const month = cell.date.length === UNIT_LENGTH.year ? `${cell.date}${view.value.slice(4)}` : cell.date;
        view.value = month;
        cursor.value = within(`${month}-01`);
        moved = true;
        void focusLater();
        return;
    }
    if (props.readonly) return;
    own = true;
    void nextTick(() => (own = false));
    // El día de otro mes solo se ve con un mes; con varios, el cursor ya está a la vista.
    if (panel === 0 || !cell.outside) show(cell.date);
    if (props.range) hovered.value = cell.date;
    emit('pick', cell.date);
}

watch(() => props.selected.join(), () => own || !props.selected[0] || show(props.selected[0]));

/** Escape sube desde los meses o los años a los días. Devuelve si había algo que deshacer. */
function back(): boolean {
    if (level.value === props.unit) return false;
    level.value = props.unit;
    void focusLater();
    return true;
}

function focus(preventScroll = true): void {
    root.value?.querySelector<HTMLElement>('[role="grid"] [tabindex="0"]')?.focus({ preventScroll });
}

const focusLater = (): Promise<void> => nextTick(() => focus());

function reset(): void {
    level.value = props.unit;
    hovered.value = null;
    moved = false;
    show(opening());
}

const previousName = computed(() => ({ date: messages.form.previous_month, month: messages.vue.previous_year, year: messages.form.previous_decade })[level.value]);
const nextName = computed(() => ({ date: messages.form.next_month, month: messages.vue.next_year, year: messages.form.next_decade })[level.value]);

const ARROW = 'absolute top-0 p-1.5 pointer-coarse:p-2.5 rounded-kore-sm text-kore-muted-fg enabled:hover:bg-kore-muted enabled:hover:text-kore-fg kore-transition kore-focus disabled:opacity-30';

defineExpose({ focus, show, back, reset });
</script>

<template>
    <div ref="root" class="relative" @pointerleave="hovered = null">
        <button type="button" :aria-label="previousName" :disabled="disabled || pageLimits.back" :class="[ARROW, 'left-0']" @click="turn(-1)">
            <ChevronLeft class="size-4" aria-hidden="true" />
        </button>
        <button type="button" :aria-label="nextName" :disabled="disabled || pageLimits.forward" :class="[ARROW, 'right-0']" @click="turn(1)">
            <ChevronRight class="size-4" aria-hidden="true" />
        </button>

        <div class="flex justify-center gap-4">
            <div
                v-for="(panel, index) in panels"
                :key="index"
                class="min-w-[252px]"
                :class="[index > 0 && responsive && 'max-md:hidden', fluid ? 'flex-1' : level !== 'date' && 'w-[252px] pointer-coarse:w-[280px]']"
            >
                <div class="flex h-7 pointer-coarse:h-9 items-center justify-center mb-2">
                    <component
                        :is="level === 'year' ? 'span' : 'button'"
                        :type="level === 'year' ? undefined : 'button'"
                        :disabled="level === 'year' ? undefined : disabled"
                        class="text-sm font-medium text-kore-fg px-2 py-1 rounded-kore-sm first-letter:uppercase"
                        :class="level !== 'year' && 'hover:bg-kore-muted kore-transition kore-focus'"
                        @click="climb(panel.key)"
                    >
                        <span :id="`${id}-${index}`" :aria-live="index === 0 ? 'polite' : undefined">{{ panel.title }}</span>
                        <span v-if="level !== 'year'" class="sr-only">, {{ level === 'date' ? messages.vue.choose_month : messages.vue.choose_year }}</span>
                    </component>
                </div>

                <table
                    role="grid"
                    class="w-full border-collapse"
                    :class="level !== 'date' && 'table-fixed'"
                    :aria-labelledby="`${id}-${index}`"
                    :aria-readonly="readonly || undefined"
                    :aria-multiselectable="range || multiple || undefined"
                    @keydown="onKeydown"
                >
                    <thead v-if="level === 'date'">
                        <tr>
                            <th v-if="showWeekNumbers" scope="col" class="w-8 text-[10px] font-normal text-kore-muted-fg text-center">
                                <span aria-hidden="true">#</span><span class="sr-only">{{ messages.vue.week }}</span>
                            </th>
                            <th v-for="weekday in weekdays" :key="weekday.long" scope="col" class="w-9 h-9 text-xs font-normal text-kore-muted-fg text-center">
                                <span aria-hidden="true">{{ weekday.short }}</span><span class="sr-only">{{ weekday.long }}</span>
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="(row, at) in panel.rows" :key="at">
                            <th v-if="showWeekNumbers && level === 'date'" scope="row" class="text-[10px] font-normal text-kore-muted-fg text-center">
                                {{ weekNumber(row.find((day) => weekdayOf(day) === 4)!) }}
                            </th>
                            <template v-for="cell in row.map((value) => describe(value, panel.key))" :key="cell.date">
                                <!-- Con varios meses, un día de relleno saldría dos veces. -->
                                <td v-if="cell.outside && months > 1" class="p-0"><div class="h-9 pointer-coarse:h-10" /></td>
                                <td v-else role="gridcell" class="p-0 text-center" :class="bandClass(cell)" :aria-selected="cell.selected">
                                    <!-- `aria-disabled` y no `disabled`: las flechas pasan por encima de los días apagados. -->
                                    <button
                                        type="button"
                                        :data-date="cell.date"
                                        :tabindex="cell.date === cursor.slice(0, cell.date.length) ? 0 : -1"
                                        :aria-disabled="cell.disabled || undefined"
                                        :aria-pressed="cell.selected"
                                        :aria-current="cell.today ? 'date' : undefined"
                                        class="inline-flex flex-col items-center justify-center text-sm leading-tight kore-transition kore-focus"
                                        :class="cellClass(cell)"
                                        @click="choose(cell, index)"
                                        @pointerenter="hovered = cell.date"
                                    >
                                        <span class="sr-only">{{ fullName(cell.date) }}</span>
                                        <slot v-if="$slots.day && level === 'date'" name="day" v-bind="slotProps(cell)" />
                                        <span v-else aria-hidden="true">{{ cell.label }}</span>
                                    </button>
                                </td>
                            </template>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
    </div>
</template>
