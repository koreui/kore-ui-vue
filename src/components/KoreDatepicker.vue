<script setup lang="ts" generic="M extends KoreDateMode = 'single'">
import { Calendar } from '@lucide/vue';
import { computed, onMounted, shallowRef, useTemplateRef, watch, type PropType, type Ref } from 'vue';
import {
    isEmptyValue,
    readEntries,
    writeEntry,
    type DateEntry,
    type KoreDateHelper,
    type KoreDateMode,
    type KoreDateModel,
    type KoreDatePreset,
    type KoreDaySlot,
} from '../composables/date-value';
import { fieldPropsOf, type KoreFieldProps } from '../composables/field';
import { useKoreConfig } from '../config';
import {
    addDays,
    addMonths,
    datePattern,
    daysBetween,
    daysInMonth,
    editDate,
    formatDate,
    isDateDisabled,
    localToday,
    parseDate,
    readTypedDate,
    UNIT_LENGTH,
    utcToday,
    type DateUnit,
    type DisabledDates,
} from '../utils/date';
import { clampTime, formatTime, isTimeAllowed, parseTime, startingTime, type TimeFormat, type TimeRules } from '../utils/time';
import { localeTag, replaceText } from '../utils/text';
import DateCalendar from './date/DateCalendar.vue';
import PickerField from './date/PickerField.vue';
import TimeSpinner from './date/TimeSpinner.vue';

const props = withDefaults(
    defineProps<
        KoreFieldProps & {
            placeholder?: string;
            clearable?: boolean;
            mode?: M;
            /** Qué se elige: un día, un mes (`YYYY-MM`) o un año (`YYYY`). */
            unit?: DateUnit;
            /** Con `mode="multiple"`. */
            multipleMax?: number;
            /** `YYYY-MM-DD`. Con `with-time` puede llevar hora: `YYYY-MM-DD HH:mm`. */
            minDate?: string;
            maxDate?: string;
            /** Días sueltos, tramos `[desde, hasta]` o una función que recibe `YYYY-MM-DD`. */
            disabledDates?: DisabledDates;
            /** 0 es domingo. */
            disabledWeekdays?: readonly number[];
            weekdaysOnly?: boolean;
            weekendsOnly?: boolean;
            /** Longitud de un rango en días, contando los dos extremos. */
            minDays?: number;
            maxDays?: number;
            /** Por dónde se abre si no hay nada elegido. */
            initialDate?: string;
            /** Etiqueta BCP 47: `es-MX`. */
            locale?: string;
            /** 0 es domingo. */
            startOfWeek?: number;
            /** Cómo se escribe la fecha elegida, con las opciones de `Intl.DateTimeFormat`. */
            format?: Intl.DateTimeFormatOptions;
            /** Calendario siempre a la vista. */
            inline?: boolean;
            months?: number;
            /** Un solo mes en pantallas estrechas. */
            responsive?: boolean;
            showWeekNumbers?: boolean;
            /** En un rango, una hora para cada extremo. */
            withTime?: boolean;
            timeFormat?: TimeFormat;
            minuteStep?: number;
            minTime?: string;
            maxTime?: string;
            /** La hora que toma un día recién elegido. */
            defaultTime?: string;
            /** Periodos de un clic, en un rango. */
            presets?: boolean | readonly KoreDatePreset[];
            /** Fechas de un clic, con `mode="single"`. */
            helpers?: boolean | readonly KoreDateHelper[];
            /** Permite escribir la fecha, con `mode="single"`. */
            manualInput?: boolean;
            /** El valor no cambia hasta pulsar «Aplicar». */
            requiresConfirmation?: boolean;
        }
    >(),
    { unit: 'date', months: 1, responsive: true, minuteStep: 1, defaultTime: '00:00', showError: true, animated: true },
);

defineOptions({ inheritAttrs: false });

defineSlots<{
    /** El contenido de un día. */
    day?(props: KoreDaySlot): unknown;
    /** Debajo del calendario. */
    footer?(props: { close: () => void }): unknown;
}>();

const typedModel = defineModel({ type: null as unknown as PropType<KoreDateModel<M>>, default: undefined });
const model = typedModel as unknown as Ref<string | readonly (string | null)[] | null | undefined>;

const { messages, form } = useKoreConfig();
const field = useTemplateRef('field');
const calendar = useTemplateRef('calendar');

const mode = computed<KoreDateMode>(() => props.mode ?? 'single');
const isRange = computed(() => mode.value === 'range');
const timed = computed(() => props.withTime && props.unit === 'date' && mode.value !== 'multiple');
const locale = computed(() => localeTag(props.locale ?? form.datepicker.locale));
const timeFormat = computed(() => props.timeFormat ?? form.datepicker.timeFormat);

const today = shallowRef(utcToday());
onMounted(() => (today.value = localToday()));

// ── Valor ───────────────────────────────────────────────────────────────────

const entries = computed(() => readEntries(model.value, mode.value, props.unit));
/** Lo elegido que aún no ha salido: medio rango, o todo mientras falte confirmar. */
const draft = shallowRef<DateEntry[] | null>(null);
const current = computed(() => draft.value ?? entries.value);
const picking = computed(() => isRange.value && current.value.length === 1);

const initial = model.value;
/** Al limpiar se devuelve el mismo vacío que se recibió: si no, `isDirty` daría el formulario por tocado. */
let empty: unknown = null;
watch(model, (value) => isEmptyValue(value) && (empty = value ?? null), { immediate: true });
const nothing = (): unknown => (mode.value === 'multiple' && !Array.isArray(empty) ? [] : Array.isArray(empty) ? [...empty] : empty);

/** Las horas de los dos extremos: se pueden poner antes de elegir el día. */
const times = shallowRef<(string | null)[]>([null, null]);
const readTimes = (): void => void (times.value = [entries.value[0]?.time ?? null, entries.value[1]?.time ?? null]);
watch(entries, readTimes, { immediate: true });

/** Lo que no se ha confirmado no vuelve: tampoco la hora que se había puesto. */
function discard(): void {
    draft.value = null;
    readTimes();
}

const serialize = (list: DateEntry[]): string[] => list.map((entry) => writeEntry(timed.value ? entry : { ...entry, time: null }));

function write(list: DateEntry[]): void {
    draft.value = null;
    // Pasar por el calendario sin cambiar nada no reescribe el formato del servidor.
    const values = serialize(list);
    if (values.join() === serialize(entries.value).join()) return;
    model.value = (values.length === 0 ? nothing() : mode.value === 'single' ? values[0] : values) as typeof model.value;
}

function propose(list: DateEntry[]): boolean {
    const incomplete = isRange.value && list.length === 1;
    if (!incomplete && !props.requiresConfirmation) {
        write(list);
        return true;
    }
    draft.value = list;
    return false;
}

// ── Límites ─────────────────────────────────────────────────────────────────

const rules = computed(() => ({
    min: props.minDate,
    max: props.maxDate,
    disabledDates: props.disabledDates,
    disabledWeekdays: props.disabledWeekdays,
    weekdaysOnly: props.weekdaysOnly,
    weekendsOnly: props.weekendsOnly,
}));

const fits = (start: string, end: string): boolean => {
    if (props.unit !== 'date') return true;
    const length = daysBetween(start, end) + 1;
    return length >= (props.minDays ?? 0) && length <= (props.maxDays ?? Infinity);
};

/** Con hora, un día puede quedarse sin ninguna: desde las 19:00 si se cierra a las 18:00. */
function hasNoTime(day: string): boolean {
    if (!timed.value) return false;
    const { min, max } = timeRules(day);
    return Boolean(min && max && min > max);
}

function isDisabled(value: string): boolean {
    // Lo ya elegido siempre se puede quitar.
    if (mode.value === 'multiple' && current.value.some((entry) => entry.unit === value)) return false;
    if (isDateDisabled(value, rules.value) || hasNoTime(value)) return true;
    if (mode.value === 'multiple') return Boolean(props.multipleMax && current.value.length >= props.multipleMax);
    // Antes del inicio no hay límite: pulsar ahí empieza otro rango. Y en el propio inicio se anula.
    const start = current.value[0]?.unit;
    return Boolean(picking.value && start && value > start && !fits(start, value));
}

/** Los límites de hora de un día: los suyos y, si es el primero o el último, los de la fecha. */
function timeRules(day?: string): TimeRules {
    const edge = (limit: string | undefined): string | undefined => {
        const parts = parseDate(limit);
        return parts && parts.unit === day ? (parts.time ?? undefined) : undefined;
    };
    const mins = [parseTime(props.minTime), edge(props.minDate)].filter((time) => typeof time === 'string');
    const maxs = [parseTime(props.maxTime), edge(props.maxDate)].filter((time) => typeof time === 'string');
    return { min: mins.sort().at(-1), max: maxs.sort()[0], step: props.minuteStep };
}

// ── Elegir ──────────────────────────────────────────────────────────────────

function entryFor(unit: string, index: number): DateEntry {
    if (!timed.value) return { unit, time: null };
    const limits = timeRules(unit);
    const time = times.value[index];
    return { unit, time: time ? clampTime(time, limits) : startingTime(props.defaultTime, limits) };
}

/** En el mismo día, el final no puede ir antes que el inicio. */
function ordered(list: DateEntry[]): DateEntry[] {
    const [start, end] = list;
    if (!isRange.value || !start?.time || !end?.time || start.unit !== end.unit || end.time >= start.time) return list;
    return [start, { ...end, time: start.time }];
}

const locked = computed(() => Boolean(props.disabled || props.readonly));

function closeIfDone(done: boolean): void {
    // Con hora se queda abierto: falta ajustarla.
    if (done && !timed.value && mode.value !== 'multiple') field.value?.hide(true);
}

function pick(unit: string): void {
    if (locked.value || isDisabled(unit)) return;

    if (mode.value === 'multiple') {
        const rest = current.value.filter((entry) => entry.unit !== unit);
        const list = rest.length < current.value.length ? rest : [...rest, { unit, time: null }];
        propose([...list].sort((a, b) => (a.unit < b.unit ? -1 : 1)));
        return;
    }
    const start = current.value[0];
    if (picking.value && start?.unit === unit && !fits(unit, unit)) return discard();
    const ends = picking.value && start && unit >= start.unit;
    closeIfDone(propose(ordered(ends ? [start, entryFor(unit, 1)] : [entryFor(unit, 0)])));
}

function setTime(index: number, time: string): void {
    times.value = times.value.map((old, i) => (i === index ? time : old));
    if (!current.value[index]) return;
    propose(ordered(current.value.map((entry, i) => (i === index ? { ...entry, time } : entry))));
}

function clear(): void {
    times.value = [null, null];
    write([]);
}

const canApply = computed(() => draft.value !== null && !picking.value);

function apply(): void {
    if (draft.value && canApply.value) write(draft.value);
    field.value?.hide(true);
}

function cancel(): void {
    discard();
    field.value?.hide(true);
}

// ── Fechas y periodos de un clic ────────────────────────────────────────────

const presetList = computed<readonly KoreDatePreset[]>(() => {
    if (!props.presets || !isRange.value) return [];
    if (props.presets !== true) return props.presets;
    const day = today.value;
    const month = day.slice(0, 7);
    const before = addMonths(month, -1);
    const whole = (value: string) => ({ start: `${value}-01`, end: `${value}-${daysInMonth(value)}` });
    return [
        { label: messages.form.date_today, start: day, end: day },
        { label: messages.form.date_last_7, start: addDays(day, -6), end: day },
        { label: messages.form.date_last_30, start: addDays(day, -29), end: day },
        { label: messages.form.date_this_month, ...whole(month) },
        { label: messages.form.date_last_month, ...whole(before) },
        { label: messages.form.date_this_year, start: `${day.slice(0, 4)}-01-01`, end: `${day.slice(0, 4)}-12-31` },
    ];
});

const presetRows = computed(() =>
    presetList.value.flatMap((preset) => {
        const [start, end] = [preset.start, preset.end].map((value) => parseDate(value, props.unit));
        if (!start || !end) return [];
        const [from, to] = current.value;
        const possible = start.unit <= end.unit && fits(start.unit, end.unit) && ![start, end].some(({ unit }) => isDateDisabled(unit, rules.value) || hasNoTime(unit));
        return {
            label: preset.label,
            start,
            end,
            active: from?.unit === start.unit && to?.unit === end.unit,
            disabled: locked.value || !possible,
        };
    }),
);

/** Días enteros: «Últimos 7 días» hasta hoy a las 00:00 dejaría fuera el día de hoy. */
function applyPreset({ start, end }: { start: DateEntry; end: DateEntry }): void {
    const at = ({ unit, time }: DateEntry, preferred: string): DateEntry => ({ unit, time: timed.value ? clampTime(time ?? preferred, timeRules(unit)) : null });
    closeIfDone(propose(ordered([at(start, '00:00'), at(end, '23:59')])));
}

const helperRows = computed(() => {
    if (!props.helpers || mode.value !== 'single') return [];
    const list: readonly KoreDateHelper[] =
        props.helpers === true
            ? [
                  { label: messages.form.date_yesterday, date: addDays(today.value, -1) },
                  { label: messages.form.date_today, date: today.value },
                  { label: messages.form.date_tomorrow, date: addDays(today.value, 1) },
              ]
            : props.helpers;
    return list.flatMap(({ label, date }) => {
        const unit = parseDate(date, props.unit)?.unit;
        return unit && !isDateDisabled(unit, rules.value) ? { label, unit } : [];
    });
});

// ── Lo que se lee y lo que se escribe ───────────────────────────────────────

function display(entry: DateEntry, style: 'long' | 'short'): string {
    const date = formatDate(entry.unit, locale.value, props.format ?? style);
    return timed.value && entry.time ? `${date}, ${formatTime(entry.time, timeFormat.value)}` : date;
}

const shownText = computed(() => {
    // Sin confirmar, el campo sigue diciendo lo que vale.
    const list = props.requiresConfirmation ? entries.value : current.value;
    if (list.length === 0) return '';
    if (isRange.value) return `${display(list[0]!, 'short')} – ${list[1] ? display(list[1], 'short') : '…'}`;
    if (list.length === 1) return display(list[0]!, 'long');
    const names = list.slice(0, 3).map((entry) => display(entry, 'short'));
    if (list.length > 3) names.push(replaceText(messages.vue.more, { count: list.length - 3 }));
    return names.join(', ');
});

const typed = computed(() => {
    if (!props.manualInput || mode.value !== 'single') return undefined;
    const entry = entries.value[0];
    const { day_letters: day, month_letters: month, year_letters: year } = messages.vue;
    const pattern = datePattern(props.unit, locale.value, { day, month, year });
    return {
        value: serialize(entries.value)[0] ?? '',
        edit: entry ? `${editDate(entry.unit, locale.value)}${timed.value && entry.time ? ` ${formatTime(entry.time, timeFormat.value)}` : ''}` : '',
        pattern: timed.value ? `${pattern} hh:mm` : pattern,
        parse: readTyped,
    };
});

function readTyped(written: string): string | null {
    const clean = written.trim();
    const whole = readTypedDate(clean, props.unit, locale.value);
    if (whole) {
        if (isDateDisabled(whole, rules.value) || hasNoTime(whole)) return null;
        return timed.value ? writeEntry(entryFor(whole, 0)) : whole;
    }
    if (!timed.value) return null;
    // «5/3/2026 14:30» o «5 3 2026 2:30 pm»: la hora es lo último, tras la fecha entera.
    for (const { index, 0: gap } of clean.matchAll(/[\sT,]+/g)) {
        const unit = readTypedDate(clean.slice(0, index), props.unit, locale.value);
        const time = parseTime(clean.slice(index + gap.length));
        if (unit && time) return isDateDisabled(unit, rules.value) || !isTimeAllowed(time, timeRules(unit)) ? null : writeEntry({ unit, time });
    }
    return null;
}

const formValues = computed(() => {
    const values = serialize(entries.value);
    return mode.value === 'single' ? [values[0] ?? ''] : values;
});

/** Los valores que otro ha puesto en los inputs del formulario. */
function written(values: string[]): void {
    if (mode.value === 'single') {
        write(readEntries(values[0], 'single', props.unit));
        return;
    }
    const before = serialize(readEntries(initial, mode.value, props.unit));
    // Un reinicio con menos inputs que valores iniciales los escribe a medias.
    if (values.every((value) => before.includes(value))) restore();
    // Un rango de un solo día llega como un valor.
    else write(readEntries(isRange.value && values.length === 1 ? [values[0], values[0]] : values, mode.value, props.unit));
}

function restore(): void {
    model.value = initial;
    discard();
}

// ── Panel ───────────────────────────────────────────────────────────────────

function onShown(): void {
    // La página puede llevar abierta desde ayer.
    today.value = localToday();
    calendar.value?.reset();
}

const spinners = computed(() =>
    !timed.value
        ? []
        : (isRange.value ? [messages.vue.range_start, messages.vue.range_end] : [undefined]).map((label, index) => ({
              label,
              index,
              time: current.value[index]?.time ?? times.value[index] ?? null,
              rules: timeRules(current.value[index]?.unit),
          })),
);

const limit = (value: string | undefined): string | undefined => value?.slice(0, UNIT_LENGTH.date);

defineExpose({
    focus: () => (props.inline ? calendar.value?.focus() : field.value?.focus()),
    open: () => field.value?.show(),
    close: () => field.value?.hide(),
    /** Lleva el calendario hasta una fecha sin elegirla. */
    show: (date: string) => calendar.value?.show(date),
});

const CHIP = 'px-2.5 py-1 pointer-coarse:py-2 text-xs rounded-kore-sm border border-kore-input text-kore-fg enabled:hover:bg-kore-muted kore-transition kore-focus disabled:opacity-50';
</script>

<template>
    <PickerField
        v-bind="{ ...$attrs, ...fieldPropsOf(props) }"
        ref="field"
        :placeholder
        :clearable
        :inline
        :text="shownText"
        :values="formValues"
        :list="mode !== 'single'"
        :icon="Calendar"
        :panel-label="messages.form.choose_date"
        :typed
        :escape="() => calendar?.back() ?? false"
        @clear="clear"
        @peek="calendar?.show($event.slice(0, UNIT_LENGTH[unit]))"
        @typed="write(readEntries($event, 'single', unit))"
        @written="written"
        @reset="restore()"
        @shown="onShown"
        @enter="calendar?.focus()"
        @hidden="discard"
    >
        <template #panel>
            <div class="flex flex-col sm:flex-row">
                <!-- En el móvil, encima: al lado no caben. -->
                <div
                    v-if="presetRows.length"
                    role="group"
                    :aria-label="messages.vue.presets"
                    class="flex flex-wrap gap-1 max-w-[17.5rem] pb-2 mb-3 border-b border-kore-border sm:flex-col sm:flex-nowrap sm:max-w-none sm:min-w-[130px] sm:border-b-0 sm:border-r sm:pb-0 sm:mb-0 sm:pr-3 sm:mr-3"
                >
                    <button
                        v-for="preset in presetRows"
                        :key="preset.label"
                        type="button"
                        :disabled="preset.disabled"
                        :aria-pressed="preset.active"
                        class="shrink-0 text-left text-sm px-2 py-1.5 rounded-kore-sm whitespace-nowrap kore-transition kore-focus disabled:opacity-50"
                        :class="preset.active ? 'bg-kore-primary/10 text-kore-primary-text font-medium' : 'text-kore-fg enabled:hover:bg-kore-muted'"
                        @click="applyPreset(preset)"
                    >
                        {{ preset.label }}
                    </button>
                </div>

                <div class="flex-1">
                    <DateCalendar
                        ref="calendar"
                        :unit
                        :selected="current.map((entry) => entry.unit)"
                        :range="isRange"
                        :multiple="mode === 'multiple'"
                        :picking
                        :today
                        :initial="initialDate"
                        :min="limit(minDate)"
                        :max="limit(maxDate)"
                        :is-disabled="isDisabled"
                        :locale
                        :start-of-week="startOfWeek ?? form.datepicker.startOfWeek"
                        :months="Math.max(1, months)"
                        :responsive
                        :show-week-numbers="showWeekNumbers"
                        :disabled
                        :readonly
                        :fluid="inline"
                        @pick="pick"
                    >
                        <template v-if="$slots.day" #day="day"><slot name="day" v-bind="day" /></template>
                    </DateCalendar>

                    <div v-if="spinners.length" class="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 mt-3 pt-3 border-t border-kore-border">
                        <TimeSpinner
                            v-for="spinner in spinners"
                            :key="spinner.index"
                            :label="spinner.label"
                            :time="spinner.time"
                            :rules="spinner.rules"
                            :format="timeFormat"
                            :start="defaultTime"
                            :disabled="locked"
                            @change="setTime(spinner.index, $event)"
                        />
                    </div>

                    <div v-if="helperRows.length || (inline && clearable && current.length && !locked)" class="flex flex-wrap items-center justify-center gap-2 mt-3 pt-3 border-t border-kore-border">
                        <button v-for="helper in helperRows" :key="helper.label" type="button" :disabled="locked" :class="CHIP" @click="pick(helper.unit)">
                            {{ helper.label }}
                        </button>
                        <button v-if="inline && clearable && current.length && !locked" type="button" :class="CHIP" @click="clear">
                            {{ messages.form.clear }}
                        </button>
                    </div>

                    <div v-if="$slots.footer" class="mt-3 pt-3 border-t border-kore-border">
                        <slot name="footer" :close="() => field?.hide(true)" />
                    </div>

                    <div v-if="requiresConfirmation" class="flex items-center justify-end gap-2 mt-3 pt-3 border-t border-kore-border">
                        <button
                            type="button"
                            class="px-3 py-1.5 text-sm rounded-kore-md border border-kore-input text-kore-fg hover:bg-kore-muted kore-transition kore-focus"
                            @click="cancel"
                        >
                            {{ messages.form.cancel }}
                        </button>
                        <button
                            type="button"
                            :disabled="!canApply"
                            class="px-3 py-1.5 text-sm rounded-kore-md bg-kore-primary text-kore-primary-fg enabled:hover:bg-kore-primary-hover kore-transition kore-focus disabled:opacity-50"
                            @click="apply"
                        >
                            {{ messages.form.apply }}
                        </button>
                    </div>
                </div>
            </div>
        </template>
    </PickerField>
</template>
