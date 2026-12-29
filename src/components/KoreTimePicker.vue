<script setup lang="ts">
import { Clock } from '@lucide/vue';
import { computed, useTemplateRef } from 'vue';
import { fieldPropsOf, type KoreFieldProps } from '../composables/field';
import { useKoreConfig } from '../config';
import { clampTime, formatTime, isTimeAllowed, minutesIn, parseTime, stepMinute, type TimeFormat } from '../utils/time';
import PickerField from './date/PickerField.vue';
import TimeSpinner from './date/TimeSpinner.vue';

const props = withDefaults(
    defineProps<
        KoreFieldProps & {
            placeholder?: string;
            clearable?: boolean;
            timeFormat?: TimeFormat;
            minuteStep?: number;
            /** `HH:mm`. */
            minTime?: string;
            maxTime?: string;
            /** La hora que pone la primera pulsación. */
            defaultTime?: string;
            /** Un botón que pone la hora actual. */
            now?: boolean;
            /** Permite escribir la hora: `9:05`, `0905`, `9:05 pm`. */
            manualInput?: boolean;
        }
    >(),
    { minuteStep: 1, showError: true, animated: true },
);

defineOptions({ inheritAttrs: false });

/** `HH:mm` en 24 horas, se enseñe como se enseñe. También se entiende `HH:mm:ss`. */
const model = defineModel<string | null>();

const { messages, form } = useKoreConfig();
const field = useTemplateRef('field');
const spinner = useTemplateRef('spinner');

const format = computed(() => props.timeFormat ?? form.datepicker.timeFormat);
const time = computed(() => parseTime(model.value));
const rules = computed(() => ({ min: parseTime(props.minTime) ?? undefined, max: parseTime(props.maxTime) ?? undefined, step: props.minuteStep }));

const initial = model.value;
/** Al limpiar se devuelve el mismo vacío que había: si no, `isDirty` daría el formulario por tocado. */
const empty = initial === '' ? '' : null;

const typed = computed(() =>
    props.manualInput
        ? {
              value: time.value ?? '',
              edit: time.value ? formatTime(time.value, format.value) : '',
              pattern: 'hh:mm',
              parse(text: string) {
                  const value = parseTime(text);
                  return value !== null && isTimeAllowed(value, rules.value) ? value : null;
              },
          }
        : undefined,
);

/** La hora actual, en el paso y dentro de los límites. */
function setNow(): void {
    const now = new Date();
    let value = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    if (minutesIn(value) % props.minuteStep !== 0) value = stepMinute(value, -1, { step: props.minuteStep });
    model.value = clampTime(value, rules.value);
    field.value?.hide(true);
}

defineExpose({
    focus: () => field.value?.focus(),
    open: () => field.value?.show(),
    close: () => field.value?.hide(),
});
</script>

<template>
    <PickerField
        v-bind="{ ...$attrs, ...fieldPropsOf(props) }"
        ref="field"
        :placeholder
        :clearable
        :text="time ? formatTime(time, format) : ''"
        :values="[time ?? '']"
        :icon="Clock"
        :panel-label="messages.form.choose_time"
        :typed
        wide
        @clear="model = empty"
        @typed="model = $event"
        @written="model = $event[0] || empty"
        @reset="model = initial"
        @enter="spinner?.focus()"
    >
        <template #panel>
            <TimeSpinner ref="spinner" large :time :format :rules :start="defaultTime" @change="model = $event" @done="field?.hide(true)" />
            <div v-if="now" class="flex justify-center mt-3 pt-3 border-t border-kore-border">
                <button
                    type="button"
                    class="px-2.5 py-1 text-xs rounded-kore-sm border border-kore-input text-kore-fg hover:bg-kore-muted kore-transition kore-focus"
                    @click="setNow"
                >
                    {{ messages.vue.now }}
                </button>
            </div>
        </template>
    </PickerField>
</template>
