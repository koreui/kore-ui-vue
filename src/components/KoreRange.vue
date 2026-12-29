<script setup lang="ts" generic="R extends boolean = false">
import { computed, nextTick, useAttrs, useTemplateRef, type ObjectDirective, type PropType, type Ref } from 'vue';
import { useDomValue } from '../composables/dom-value';
import { useField, type KoreFieldProps } from '../composables/field';
import { useKoreConfig } from '../config';
import { decimalsOf, roundTo } from '../utils/number';
import KoreField from './KoreField.vue';

type Model = NoInfer<(R extends true ? readonly number[] : number | string) | null | undefined>;

const props = withDefaults(
    defineProps<
        KoreFieldProps & {
            min?: number;
            max?: number;
            step?: number;
            /** Dos asas: el v-model es `[desde, hasta]`. `& boolean`: con `R` a secas, Vue no sabría que es booleana. */
            range?: R & boolean;
            /** Lo menos que pueden acercarse las dos asas. De fábrica, un paso. */
            minDistance?: number;
            /** Enseña el valor sobre el deslizador. */
            showValue?: boolean;
            /** Enseña el mínimo y el máximo debajo. */
            showLabels?: boolean;
            /** Marcas en la barra, con texto o sin él. */
            marks?: readonly (number | { value: number; label?: string })[];
            /** Cómo se lee un valor: `(v) => `${v} €``. */
            format?: (value: number) => string;
        }
    >(),
    { min: 0, max: 100, step: 1, showError: true, animated: true },
);

defineOptions({ inheritAttrs: false });

const typedModel = defineModel({ type: null as unknown as PropType<Model>, default: undefined });
const model = typedModel as unknown as Ref<unknown>;

const { messages } = useKoreConfig();
const attrs = useAttrs();
const { fieldId, size, errorMessage, hasError, describedBy, motion } = useField(props);
const track = useTemplateRef('track');

const TRACK = { sm: ['14px', '4px'], md: ['18px', '8px'], lg: ['22px', '12px'] };
const sizing = computed(() => ({ '--kore-thumb-size': TRACK[size.value][0], '--kore-track-height': TRACK[size.value][1] }));

const clamp = (value: number, low = props.min, high = props.max): number => Math.min(high, Math.max(low, value));

const decimals = computed(() => Math.max(decimalsOf(props.step), decimalsOf(props.min)));

/** A un valor donde el asa puede estar: los pasos se cuentan desde `min`, y el último puede no llegar a `max`. */
function snap(value: number, round: (steps: number) => number = Math.round): number {
    if (!(props.step > 0)) return clamp(value);
    // Sin quitar el error de los decimales, 0,3 / 0,1 son 2,9999 pasos.
    const steps = (to: number): number => roundTo((to - props.min) / props.step, 6);
    const last = Math.max(0, Math.floor(steps(props.max)));
    return roundTo(props.min + Math.min(last, Math.max(0, round(steps(value)))) * props.step, decimals.value);
}

const given = computed<unknown[]>(() => (props.range ? (Array.isArray(model.value) ? model.value : []) : [model.value]));

const values = computed<number[]>(() => {
    const read = (value: unknown, fallback: number): number =>
        value === null || value === undefined || value === '' || Number.isNaN(Number(value)) ? snap(fallback) : snap(Number(value));
    if (!props.range) return [read(given.value[0], props.min)];
    return [read(given.value[0], props.min), read(given.value[1], props.max)].sort((a, b) => a - b);
});

const show = (value: number): string => props.format?.(value) ?? String(value);

// ── Mover ───────────────────────────────────────────────────────────────────

const inputs = (): HTMLInputElement[] => [...(track.value?.querySelectorAll('input') ?? [])];

function set(index: number, value: number): void {
    const gap = props.minDistance ?? props.step;
    const [low, high] = values.value;
    let next = snap(value);
    if (props.range && index === 0) next = Math.min(next, snap(high! - gap, Math.floor));
    if (props.range && index === 1) next = Math.max(next, snap(low! + gap, Math.ceil));
    // Un deslizador nativo no tiene `readonly`.
    if (props.readonly) next = values.value[index]!;
    // `33` con pasos de 10 se ve y se envía como 30: al tocarlo, el v-model se pone de acuerdo.
    const stale = typeof given.value[index] === 'number' && given.value[index] !== values.value[index];
    if (next !== values.value[index] || stale) model.value = props.range ? values.value.map((old, i) => (i === index ? next : old)) : next;
    // El asa se queda donde la dejó el ratón si el valor no se ha aceptado.
    void nextTick(() => {
        const el = inputs()[index];
        if (el && Number(el.value) !== values.value[index]) el.value = String(values.value[index]);
    });
}

const share = (value: number): number => (props.max > props.min ? (value - props.min) / (props.max - props.min) : 0);

/** El centro del asa no llega a los bordes de la barra: se queda a medio asa. */
const position = (value: number): string => `calc(${share(value)} * (100% - var(--kore-thumb-size)) + var(--kore-thumb-size) / 2)`;

const fill = computed(() => {
    const [low, high] = values.value;
    if (!props.range) return { insetInlineStart: '0', width: position(low!) };
    return { insetInlineStart: position(low!), width: `calc(${share(high!) - share(low!)} * (100% - var(--kore-thumb-size)))` };
});

/** Con las dos asas juntas en el máximo, solo se puede mover la de abajo: va delante. */
const lowInFront = computed(() => props.range && share(values.value[0]!) > 0.5);

// Con dos asas, la barra no es de ninguna: pulsarla trae la más cercana.

let dragging = -1;
/** Con las dos en el mismo punto no se sabe cuál se ha cogido hasta que se mueve. */
const UNDECIDED = 2;
const together = computed(() => Boolean(props.range) && values.value[0] === values.value[1]);

function valueAt(event: PointerEvent): number {
    const box = track.value!.getBoundingClientRect();
    const thumb = parseFloat(TRACK[size.value][0]!);
    const ratio = clamp((event.clientX - box.left - thumb / 2) / Math.max(1, box.width - thumb), 0, 1);
    const isRtl = getComputedStyle(track.value!).direction === 'rtl';
    return snap(props.min + (isRtl ? 1 - ratio : ratio) * (props.max - props.min));
}

function onTrackDown(event: PointerEvent): void {
    if (!props.range || props.disabled || props.readonly || event.button !== 0 || event.target instanceof HTMLInputElement) return;
    const value = valueAt(event);
    event.preventDefault();
    track.value!.setPointerCapture?.(event.pointerId);
    dragging = UNDECIDED;
    dragTo(value);
    if (dragging === UNDECIDED) inputs()[0]?.focus();
}

function dragTo(value: number): void {
    if (dragging === UNDECIDED) {
        const [low, high] = values.value;
        if (together.value && value === low) return;
        dragging = Math.abs(value - low!) < Math.abs(value - high!) || value < low! ? 0 : 1;
        inputs()[dragging]?.focus();
    }
    set(dragging, value);
}

function onTrackMove(event: PointerEvent): void {
    if (dragging >= 0) dragTo(valueAt(event));
}

function onTrackUp(): void {
    if (dragging < 0) return;
    // Un asa arrastrada por el navegador avisa al soltarla.
    if (dragging !== UNDECIDED) inputs()[dragging]?.dispatchEvent(new Event('change', { bubbles: true }));
    dragging = -1;
}

function onKeydown(event: KeyboardEvent): void {
    // `readonly` no existe en un deslizador nativo.
    if (props.readonly && event.key !== 'Tab') event.preventDefault();
}

// ── Formulario ──────────────────────────────────────────────────────────────

const initial = model.value;
const adopt = (): void => {
    const written = inputs().map((el) => Number(el.value));
    model.value = props.range ? written : written[0];
};
const directives = [0, 1].map((index) =>
    useDomValue<HTMLInputElement>({
        state: () => String(values.value[index]),
        read: (el) => el.value,
        adopt,
        restore(el) {
            model.value = initial;
            void nextTick(() => (el.value = String(values.value[index])));
        },
    }),
);

type Hook = 'mounted' | 'beforeUpdate' | 'updated' | 'beforeUnmount';
const forward =
    (hook: Hook) =>
    (el: HTMLInputElement, { value: index }: { value: number }): void =>
        (directives[index]![hook] as ((el: HTMLInputElement) => void) | undefined)?.(el);

/** Una directiva para las dos asas: cada una lleva su cuenta. */
const vDomValue: ObjectDirective<HTMLInputElement, number> = {
    mounted: forward('mounted'),
    beforeUpdate: forward('beforeUpdate'),
    updated: forward('updated'),
    beforeUnmount: forward('beforeUnmount'),
};

const formName = computed(() => (props.name && props.range && !props.name.endsWith('[]') ? `${props.name}[]` : props.name));

function labelOf(index: number): string | undefined {
    if (!props.range) return attrs['aria-label'] as string | undefined;
    const end = index === 0 ? messages.form.range_min : messages.form.range_max;
    return [props.label ?? attrs['aria-label'], end].filter(Boolean).join(' — ');
}

const ticks = computed(() =>
    (props.marks ?? [])
        .map((mark) => (typeof mark === 'number' ? { value: mark, label: undefined } : mark))
        .filter(({ value }) => value >= props.min && value <= props.max),
);

const inside = (value: number): boolean => value <= values.value.at(-1)! && (!props.range || value >= values.value[0]!);

defineExpose({ focus: () => inputs()[0]?.focus() });
</script>

<template>
    <KoreField :label :hint :error-message :field-id :required :data-kore-motion="motion">
        <div class="w-full" :class="disabled && 'opacity-50'" :style="sizing">
            <div v-if="showValue" class="mb-1 flex text-sm font-medium tabular-nums text-kore-fg" :class="range ? 'justify-between' : 'justify-end'" aria-hidden="true">
                <span v-for="(value, index) in values" :key="index">{{ show(value) }}</span>
            </div>

            <div
                ref="track"
                class="forced-color-adjust-none relative w-full touch-pan-y"
                :class="[readonly && 'pointer-events-none', range && !disabled && 'cursor-pointer']"
                style="height: var(--kore-thumb-size)"
                @pointerdown="onTrackDown"
                @pointermove="onTrackMove"
                @pointerup="onTrackUp"
                @pointercancel="onTrackUp"
            >
                <div class="absolute inset-x-0 top-1/2 h-(--kore-track-height) -translate-y-1/2 rounded-full bg-kore-accent" />
                <div
                    data-kore-fill
                    class="absolute top-1/2 h-(--kore-track-height) -translate-y-1/2 rounded-full"
                    :class="hasError ? 'bg-kore-destructive' : 'bg-kore-primary'"
                    :style="fill"
                />
                <span
                    v-for="{ value } in ticks"
                    :key="value"
                    class="absolute top-1/2 size-1 -translate-1/2 rtl:translate-x-1/2 rounded-full"
                    :class="inside(value) ? 'bg-kore-primary-fg/70' : 'bg-kore-muted-fg/60'"
                    :style="{ insetInlineStart: position(value) }"
                />

                <!-- Con dos asas, cada campo ocupa toda la barra: solo su asa recibe el ratón. -->
                <input
                    v-for="(value, index) in values"
                    :key="index"
                    v-bind="$attrs"
                    :id="index === 0 ? fieldId : `${fieldId}-max`"
                    v-dom-value="index"
                    type="range"
                    :name="formName"
                    :min
                    :max
                    :step
                    :value
                    :disabled
                    :aria-label="labelOf(index)"
                    :aria-valuetext="format ? show(value) : undefined"
                    :aria-readonly="readonly || undefined"
                    :aria-required="required || undefined"
                    :aria-invalid="hasError || undefined"
                    :aria-describedby="describedBy"
                    class="kore-range-input absolute inset-0 w-full"
                    :class="[
                        range && 'pointer-events-none',
                        range && !readonly && !together && '[&::-moz-range-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:pointer-events-auto',
                        index === 0 && lowInFront ? 'z-20' : 'z-10',
                    ]"
                    @input="set(index, Number(($event.target as HTMLInputElement).value))"
                    @keydown="onKeydown"
                />
            </div>

            <div v-if="ticks.some((tick) => tick.label)" class="relative mt-1 h-4 text-xs text-kore-muted-fg" aria-hidden="true">
                <span v-for="tick in ticks" :key="tick.value" class="absolute -translate-x-1/2 rtl:translate-x-1/2 whitespace-nowrap" :style="{ insetInlineStart: position(tick.value) }">{{ tick.label }}</span>
            </div>
            <div v-if="showLabels" class="mt-1 flex justify-between text-xs tabular-nums text-kore-muted-fg" aria-hidden="true">
                <span>{{ show(min) }}</span>
                <span>{{ show(max) }}</span>
            </div>
        </div>
    </KoreField>
</template>
