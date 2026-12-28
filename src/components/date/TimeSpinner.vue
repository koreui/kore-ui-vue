<!-- Hora y minutos con flechas, teclado o escribiendo las cifras. -->
<script setup lang="ts">
import { ChevronDown, ChevronUp } from '@lucide/vue';
import { computed, nextTick, shallowRef, useTemplateRef, watch } from 'vue';
import { useHold } from '../../composables/hold';
import { useSelectOnFocus } from '../../composables/select-on-focus';
import { useKoreConfig } from '../../config';
import {
    clampTime,
    hoursIn,
    minutesIn,
    periodOf,
    startingTime,
    stepHour,
    stepMinute,
    timeOf,
    type TimeFormat,
    type TimeRules,
} from '../../utils/time';
import { latinDigits } from '../../utils/number';

const props = defineProps<{
    /** `HH:mm`, siempre en 24 horas; `null` si aún no se ha elegido. */
    time: string | null;
    format: TimeFormat;
    rules: TimeRules;
    /** La hora que pone la primera pulsación. */
    start?: string;
    label?: string;
    large?: boolean;
    disabled?: boolean;
}>();

const emit = defineEmits<{ change: [time: string]; done: [] }>();

const { messages } = useKoreConfig();
const hold = useHold();
const selection = useSelectOnFocus();
const root = useTemplateRef('root');

type Part = 'hour' | 'minute';
const PARTS = [
    { part: 'hour', up: messages.form.increment_hour, down: messages.form.decrement_hour, name: messages.vue.hour },
    { part: 'minute', up: messages.form.increment_minute, down: messages.form.decrement_minute, name: messages.vue.minute },
] as const;

const pad = (value: number): string => String(value).padStart(2, '0');

function figure(part: Part): number | null {
    if (!props.time) return null;
    if (part === 'minute') return minutesIn(props.time);
    return props.format === '12' ? hoursIn(props.time) % 12 || 12 : hoursIn(props.time);
}

const draft = shallowRef<{ part: Part; text: string } | null>(null);
const shown = (part: Part): string => {
    if (draft.value?.part === part) return draft.value.text;
    const value = figure(part);
    return value === null ? '' : pad(value);
};

/** Devuelve si ha cambiado: al mantener pulsado, se para al no poder seguir. */
function change(time: string): boolean {
    draft.value = null;
    if (props.disabled || time === props.time) return false;
    emit('change', time);
    return true;
}

function step(part: Part, direction: 1 | -1): boolean {
    if (!props.time) return change(startingTime(props.start, props.rules));
    return change((part === 'hour' ? stepHour : stepMinute)(props.time, direction, props.rules));
}

function togglePeriod(): void {
    const time = props.time ?? startingTime(props.start, props.rules);
    const other = clampTime(timeOf((hoursIn(time) + 12) % 24, minutesIn(time)), props.rules);
    // Si la otra mitad del día está fuera de los límites, cambiaría la hora y no la mitad.
    if (periodOf(other) !== periodOf(time)) change(other);
}

// ── Escribir las cifras ─────────────────────────────────────────────────────

function settle(): void {
    const typed = draft.value;
    draft.value = null;
    if (!typed || !/^\d{1,2}$/.test(typed.text)) return;
    const value = Number(typed.text);
    const time = props.time ?? startingTime(props.start, props.rules);

    if (typed.part === 'minute') {
        if (value > 59) return;
        const every = props.rules.step ?? 1;
        const last = Math.floor(59 / every) * every;
        change(clampTime(timeOf(hoursIn(time), Math.min(last, Math.round(value / every) * every)), props.rules));
        return;
    }
    if (value > 23) return;
    // «3» con PM son las 15:00; «15» no deja dudas aunque el reloj sea de 12 horas.
    const twelve = props.format === '12' && value >= 1 && value <= 12;
    const hours = twelve ? (value % 12) + (periodOf(time) === 'PM' ? 12 : 0) : value;
    change(clampTime(timeOf(hours, minutesIn(time)), props.rules));
}

function onInput(event: Event, part: Part): void {
    if ((event as InputEvent).isComposing) return;
    // Teclear sobre una cifra ya puesta la empieza de nuevo, esté donde esté el cursor.
    const { data } = event as InputEvent;
    const fresh = draft.value?.part !== part && data ? data : (event.target as HTMLInputElement).value;
    const text = latinDigits(fresh).replace(/\D/g, '').slice(-2);
    draft.value = { part, text };
    // Ninguna hora empieza por 3 ni ningún minuto por 6: ya está completa.
    const complete = text.length === 2 || Number(text) > (part === 'minute' ? 5 : props.format === '12' ? 1 : 2);
    if (!complete) return void repaint(event.target as HTMLInputElement, part);
    settle();
    void repaint(event.target as HTMLInputElement, part);
    if (part === 'hour') focusPart('minute');
}

/** Si el valor no ha cambiado Vue no repinta, y se quedaría lo tecleado. */
async function repaint(input: HTMLInputElement, part: Part): Promise<void> {
    await nextTick();
    if (input.value !== shown(part)) input.value = shown(part);
}

function onBlur(event: Event, part: Part): void {
    if (draft.value?.part !== part) return;
    settle();
    void repaint(event.target as HTMLInputElement, part);
}

function onKeydown(event: KeyboardEvent, part: Part): void {
    if (event.key === 'Enter') {
        settle();
        emit('done');
    } else if (event.key === 'ArrowUp') step(part, 1);
    else if (event.key === 'ArrowDown') step(part, -1);
    else return;
    // Enter no debe enviar el formulario desde un reloj empotrado.
    event.preventDefault();
}

watch(() => props.time, () => (draft.value = null));

/** Con el dedo se usan las flechas: enfocar la cifra sacaría el teclado por encima. */
function focus(): void {
    if (window.matchMedia?.('(pointer: coarse)').matches) root.value?.focus({ preventScroll: true });
    else focusPart('hour');
}

function focusPart(part: Part): void {
    const input = root.value?.querySelector<HTMLInputElement>(`[data-part="${part}"]`);
    input?.focus({ preventScroll: true });
    input?.select();
}

// ── Botones ─────────────────────────────────────────────────────────────────

const BUTTON = 'p-1 pointer-coarse:p-2 touch-manipulation select-none text-kore-muted-fg rounded-kore-sm kore-transition enabled:hover:text-kore-fg enabled:hover:bg-kore-muted disabled:opacity-50';
const figureClass = computed(() => (props.large ? 'text-2xl w-14 py-1.5' : 'text-lg w-11 py-0.5'));
const iconClass = computed(() => (props.large ? 'size-5' : 'size-4'));

defineExpose({ focus });
</script>

<template>
    <div ref="root" role="group" tabindex="-1" :aria-label="label" class="flex items-center justify-center gap-2 outline-none">
        <span v-if="label" class="min-w-12 text-xs text-kore-muted-fg" aria-hidden="true">{{ label }}</span>
        <template v-for="{ part, up, down, name } in PARTS" :key="part">
            <span v-if="part === 'minute'" class="font-medium text-kore-fg" :class="large ? 'text-2xl' : 'text-lg'" aria-hidden="true">:</span>
            <div class="flex flex-col items-center">
                <!-- Fuera del tabulador: con el teclado se usan las flechas dentro de la cifra. -->
                <button
                    type="button"
                    tabindex="-1"
                    :aria-label="up"
                    :disabled
                    :class="BUTTON"
                    @mousedown.prevent
                    @contextmenu.prevent
                    @pointerdown="hold.press($event, () => step(part, 1))"
                    @pointerup="hold.release"
                    @pointerleave="hold.cancel"
                    @pointercancel="hold.cancel"
                    @click="hold.click(() => step(part, 1))"
                >
                    <ChevronUp :class="iconClass" aria-hidden="true" />
                </button>
                <input
                    type="text"
                    inputmode="numeric"
                    autocomplete="off"
                    role="spinbutton"
                    :data-part="part"
                    :aria-label="name"
                    :aria-valuenow="figure(part) ?? undefined"
                    :aria-valuetext="figure(part) === null ? undefined : pad(figure(part)!)"
                    :aria-valuemin="part === 'hour' && format === '12' ? 1 : 0"
                    :aria-valuemax="part === 'minute' ? 59 : format === '12' ? 12 : 23"
                    :value="shown(part)"
                    :disabled
                    placeholder="--"
                    class="text-center font-medium tabular-nums text-kore-fg placeholder:text-kore-muted-fg rounded-kore-md bg-kore-muted/60 kore-focus"
                    :class="figureClass"
                    @focus="selection.onFocus"
                    @mouseup="selection.onMouseup"
                    @click="($event.target as HTMLInputElement).select()"
                    @blur="onBlur($event, part)"
                    @input="onInput($event, part)"
                    @compositionend="onInput($event, part)"
                    @keydown="onKeydown($event, part)"
                />
                <button
                    type="button"
                    tabindex="-1"
                    :aria-label="down"
                    :disabled
                    :class="BUTTON"
                    @mousedown.prevent
                    @contextmenu.prevent
                    @pointerdown="hold.press($event, () => step(part, -1))"
                    @pointerup="hold.release"
                    @pointerleave="hold.cancel"
                    @pointercancel="hold.cancel"
                    @click="hold.click(() => step(part, -1))"
                >
                    <ChevronDown :class="iconClass" aria-hidden="true" />
                </button>
            </div>
        </template>

        <!-- «AM» es el estado, no la acción: con un `aria-label` dejaría de leerse. -->
        <button
            v-if="format === '12'"
            type="button"
            :disabled
            class="ml-1 px-2.5 py-1.5 text-sm font-medium rounded-kore-md border border-kore-input bg-kore-bg text-kore-fg enabled:hover:bg-kore-muted kore-transition kore-focus disabled:opacity-50"
            @click="togglePeriod"
        >
            {{ periodOf(time ?? startingTime(start, rules)) }}
            <span class="sr-only">{{ messages.form.toggle_period }}</span>
        </button>
    </div>
</template>
