<script setup lang="ts">
import { Minus, Plus } from '@lucide/vue';
import { computed, nextTick, shallowRef, useTemplateRef, watch } from 'vue';
import { useDomValue } from '../composables/dom-value';
import { CONTROL_SIZE, READONLY, useField, type KoreFieldProps } from '../composables/field';
import { useHold } from '../composables/hold';
import { useSelectOnFocus } from '../composables/select-on-focus';
import { useLiveSlots } from '../composables/live-slots';
import { useKoreConfig } from '../config';
import { createNumberFormat, currencyDecimals, decimalsOf, latinDigits, roundTo } from '../utils/number';
import KoreField from './KoreField.vue';

const props = withDefaults(
    defineProps<
        KoreFieldProps & {
            min?: number;
            max?: number;
            step?: number;
            /** Botones de sumar y restar. */
            controls?: boolean;
            /** Con botones, todo el ancho disponible en lugar del justo. */
            block?: boolean;
            mode?: 'decimal' | 'currency';
            /** Código ISO 4217, con `mode="currency"`. */
            currency?: string;
            /** Etiqueta BCP 47 con la que se escribe el número: `es-MX`. */
            locale?: string;
            /** Decimales. Sin ella salen de la moneda o del `step`. */
            precision?: number;
            /** Separador de miles al salir del campo. En moneda, de fábrica. */
            grouping?: boolean;
            prefix?: string;
            suffix?: string;
        }
    >(),
    { step: 1, controls: true, mode: 'decimal', grouping: undefined, showError: true, animated: true },
);

defineOptions({ inheritAttrs: false });

const slots = defineSlots<{ prefix?(): unknown; suffix?(): unknown }>();

/** Acepta el número como cadena (un `Decimal` del servidor) y devuelve siempre número o `null`. */
const model = defineModel<number | string | null>();

const config = useKoreConfig();
const { fieldId, size, errorMessage, hasError, describedBy, motion } = useField(props);
const input = useTemplateRef('input');
const hold = useHold(announce);
const selection = useSelectOnFocus();

const ICON = { sm: 'size-3', md: 'size-3.5', lg: 'size-4.5' };
const BUTTON = { sm: 'w-7', md: 'w-9', lg: 'w-10' };
const ADDON = { sm: 'px-2 text-xs', md: 'px-3 text-sm', lg: 'px-3.5 text-base' };

const isCurrency = computed(() => props.mode === 'currency');
const currency = computed(() => props.currency ?? config.form.number.currency);

/**
 * Un `step` entero es un contador: sin decimales. En moneda no dice nada: ahí es
 * cuánto mueven los botones, y un euro por clic no quita los céntimos.
 */
const precision = computed(() => {
    const given = props.precision ?? config.form.number.precision;
    if (props.precision !== undefined) return props.precision;
    if (isCurrency.value) return given ?? currencyDecimals(currency.value);
    return Number.isInteger(props.step) ? 0 : Math.max(given ?? 2, decimalsOf(props.step));
});

const number = computed(() => {
    if (model.value === null || model.value === undefined || model.value === '') return null;
    const value = Number(model.value);
    return Number.isNaN(value) ? null : value;
});

/** Un 12,5 del servidor en un contador se ve como 12,5: enseñar 13 sería mentir sobre lo que se guarda. */
const shownPrecision = computed(() =>
    isCurrency.value || props.precision !== undefined ? precision.value : Math.min(20, Math.max(precision.value, decimalsOf(number.value ?? 0))),
);

const format = computed(() =>
    createNumberFormat({
        locale: props.locale ?? config.form.number.locale,
        currency: isCurrency.value ? currency.value : undefined,
        precision: shownPrecision.value,
        grouping: props.grouping ?? isCurrency.value,
    }),
);

/** Con botones ocupa lo justo: con mínimo y máximo se sabe cuántas cifras caben. */
const digits = computed(() =>
    props.controls && !isCurrency.value && props.min !== undefined && props.max !== undefined
        ? Math.max(3, format.value.display(props.min).length, format.value.display(props.max).length)
        : undefined,
);

/** Lo que se está tecleando; `null` fuera del campo, donde se ve el número con su formato. */
const draft = shallowRef<string | null>(null);
/** Pasar por el campo sin teclear no redondea ni recorta lo que mandó el servidor. */
let touched = false;
const shown = computed(() => draft.value ?? (number.value === null ? '' : format.value.display(number.value)));

/** Solo si cambia de verdad: pasar por el campo no debe convertir `'12.50'` en `12.5` y dar el formulario por tocado. */
function write(value: number | null): void {
    if (value !== number.value) model.value = value;
}

const editText = (value: number | null): string => (value === null ? '' : format.value.edit(value));

const clamp = (value: number): number =>
    Math.min(props.max ?? Infinity, Math.max(props.min ?? -Infinity, value));

const typed = (): number | null => {
    const value = format.value.parse(draft.value ?? '');
    return value === null ? null : roundTo(value, precision.value);
};

watch(number, (value) => {
    // El eco de lo tecleado no se reescribe: movería el cursor y borraría la coma de «1,».
    if (draft.value !== null && typed() !== value) draft.value = editText(value);
});

function onFocus(event: Event): void {
    const before = shown.value;
    touched = false;
    draft.value = editText(number.value);
    // El texto cambia al entrar y el cursor se perdería.
    if (draft.value !== before || isCurrency.value) selection.onFocus(event);
}

function onInput(event: Event): void {
    draft.value = (event.target as HTMLInputElement).value;
    touched = true;
    if (!(event as InputEvent).isComposing) write(typed());
}

/** Los límites se aplican al terminar: con mínimo 10, hay que poder teclear el «1». */
function settle(): void {
    if (draft.value === null || !touched) return;
    const value = typed();
    write(value === null ? null : clamp(value));
}

function onBlur(): void {
    settle();
    announce();
    selection.stop();
    draft.value = null;
    // Si el texto escrito no era un número, el valor no ha cambiado y Vue no repinta.
    void nextTick(() => input.value && (input.value.value = shown.value));
}

// Con un campo de texto entraría cualquier letra. Lo que llega de golpe (pegado,
// autocompletado, dictado) se deja: puede traer símbolo y separadores, y se entiende al salir.
function onBeforeInput(event: Event): void {
    const { data, inputType, isComposing } = event as InputEvent;
    if (isComposing || inputType !== 'insertText' || data?.length !== 1) return;
    // También la coma sin decimales: al salir se ve el redondeo. Descartarla haría 95 de un 9,5.
    if (!/^[\d.,\s-]+$/.test(latinDigits(data)) || (data.includes('-') && (props.min ?? -1) >= 0)) event.preventDefault();
}

// ── Sumar y restar ──────────────────────────────────────────────────────────

const locked = computed(() => Boolean(props.disabled || props.readonly));

function next(direction: 1 | -1, times = 1): number {
    if (number.value === null) return clamp(props.min ?? 0);
    const decimals = Math.max(precision.value, decimalsOf(props.step), decimalsOf(number.value));
    return roundTo(number.value + direction * props.step * times, decimals);
}

function canMove(direction: 1 | -1): boolean {
    if (locked.value) return false;
    if (number.value === null) return true;
    return direction === 1 ? next(1) <= (props.max ?? Infinity) : next(-1) >= (props.min ?? -Infinity);
}

/** En el límite se apaga sin `disabled`, que se llevaría el foco. */
const stepClass = (direction: 1 | -1): string =>
    canMove(direction) ? 'hover:bg-kore-muted hover:text-kore-fg' : props.disabled ? 'cursor-not-allowed' : 'cursor-not-allowed opacity-50';

/** Devuelve si se puede seguir en esa dirección. */
function move(direction: 1 | -1): boolean {
    if (!canMove(direction)) return false;
    apply(clamp(next(direction)));
    return canMove(direction);
}

function apply(value: number): void {
    if (value === number.value) return;
    write(value);
    stepped = true;
    if (draft.value === null) return;
    const text = (draft.value = editText(value));
    // Si quien recibe el v-model no lo ha aceptado, no se queda en el campo.
    void nextTick(() => draft.value === text && number.value !== value && (draft.value = editText(number.value)));
}

/** Ha cambiado sin teclear: el navegador no emite `change`, y hay quien valida con él. */
let stepped = false;

function announce(): void {
    if (!stepped) return;
    stepped = false;
    input.value?.dispatchEvent(new Event('change', { bubbles: true }));
}

function onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
        settle();
        if (draft.value !== null) draft.value = editText(number.value);
    }
    if (locked.value || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowUp') move(1);
    else if (event.key === 'ArrowDown') move(-1);
    else if (event.key === 'PageUp') apply(clamp(next(1, 10)));
    else if (event.key === 'PageDown') apply(clamp(next(-1, 10)));
    else return;
    event.preventDefault();
}

// ── Formulario ──────────────────────────────────────────────────────────────

/** Un `Decimal` del servidor puede tener más cifras de las que caben en un número: sin tocarlo, se envía como vino. */
const raw = computed(() => (number.value === null ? '' : String(model.value)));
const initial = model.value;
const vDomValue = useDomValue<HTMLInputElement>({
    state: () => raw.value,
    read: (el) => el.value,
    adopt: (el) => (model.value = el.value === '' ? null : el.value === String(initial) ? initial : Number(el.value)),
    restore(el) {
        draft.value = null;
        model.value = initial;
        // El reinicio del navegador vacía el campo visible aunque el valor no cambie.
        void nextTick(() => {
            el.value = raw.value;
            if (input.value) input.value.value = shown.value;
        });
    },
});

const has = useLiveSlots(slots);
const grouped = computed(() => Boolean(props.controls || props.prefix || props.suffix || has.prefix || has.suffix));

defineExpose({ focus: () => input.value?.focus(), select: () => input.value?.select(), input });
</script>

<template>
    <KoreField :label :hint :error-message :field-id :required :data-kore-motion="motion">
        <!-- El borde y el halo son del GRUPO: en el campo, el botón «+» los taparía por un lado. -->
        <div
            :class="grouped && [controls && !block ? 'inline-flex max-w-full' : 'flex', 'items-stretch overflow-hidden kore-control', hasError && 'kore-invalid', readonly && READONLY]"
            :data-disabled="grouped && disabled ? '' : undefined"
        >
            <input v-dom-value type="hidden" :name :value="raw" :disabled :form="($attrs.form as string | undefined)" />

            <!-- Fuera del orden de tabulación: con el teclado se usan las flechas dentro del campo. -->
            <button
                v-if="controls"
                type="button"
                tabindex="-1"
                :aria-label="config.messages.form.decrement"
                :disabled="locked"
                :aria-disabled="(!locked && !canMove(-1)) || undefined"
                class="inline-flex items-center justify-center shrink-0 touch-manipulation select-none bg-kore-bg text-kore-muted-fg border-r border-kore-input kore-transition"
                :class="[BUTTON[size], stepClass(-1)]"
                @mousedown.prevent
                @contextmenu.prevent
                @pointerdown="hold.press($event, () => move(-1))"
                @pointerup="hold.release"
                @pointerleave="hold.cancel"
                @pointercancel="hold.cancel"
                @click="hold.click(() => move(-1))"
            >
                <Minus :class="ICON[size]" aria-hidden="true" />
            </button>

            <span v-if="prefix || $slots.prefix" :class="ADDON[size]" class="flex items-center shrink-0 bg-kore-muted/60 text-kore-muted-fg border-r border-kore-input select-none whitespace-nowrap"><slot name="prefix">{{ prefix }}</slot></span>

            <input
                autocomplete="off"
                v-bind="$attrs"
                :id="fieldId"
                ref="input"
                type="text"
                role="spinbutton"
                :size="digits"
                :inputmode="(min ?? 0) < 0 ? 'text' : precision > 0 ? 'decimal' : 'numeric'"
                :value="shown"
                :disabled
                :readonly
                :required
                :aria-valuenow="number ?? undefined"
                :aria-valuetext="number === null ? undefined : format.display(number)"
                :aria-valuemin="min"
                :aria-valuemax="max"
                :aria-invalid="hasError ? 'true' : ($attrs['aria-invalid'] as 'true' | undefined)"
                :aria-describedby="describedBy"
                class="block w-full min-w-0 tabular-nums disabled:cursor-not-allowed"
                :class="[
                    isCurrency ? 'text-right' : controls && 'text-center',
                    grouped
                        ? 'flex-1 border-0 rounded-none bg-transparent outline-none text-kore-fg placeholder:text-kore-muted-fg'
                        : ['kore-control', readonly && READONLY],
                    CONTROL_SIZE[size],
                ]"
                @focus="onFocus"
                @blur="onBlur"
                @mouseup="selection.onMouseup"
                @change="stepped = false"
                @beforeinput="onBeforeInput"
                @input="onInput"
                @compositionend="onInput"
                @keydown="onKeydown"
            />

            <span v-if="suffix || $slots.suffix" :class="ADDON[size]" class="flex items-center shrink-0 bg-kore-muted/60 text-kore-muted-fg border-l border-kore-input select-none whitespace-nowrap"><slot name="suffix">{{ suffix }}</slot></span>

            <button
                v-if="controls"
                type="button"
                tabindex="-1"
                :aria-label="config.messages.form.increment"
                :disabled="locked"
                :aria-disabled="(!locked && !canMove(1)) || undefined"
                class="inline-flex items-center justify-center shrink-0 touch-manipulation select-none bg-kore-bg text-kore-muted-fg border-l border-kore-input kore-transition"
                :class="[BUTTON[size], stepClass(1)]"
                @mousedown.prevent
                @contextmenu.prevent
                @pointerdown="hold.press($event, () => move(1))"
                @pointerup="hold.release"
                @pointerleave="hold.cancel"
                @pointercancel="hold.cancel"
                @click="hold.click(() => move(1))"
            >
                <Plus :class="ICON[size]" aria-hidden="true" />
            </button>
        </div>
    </KoreField>
</template>
