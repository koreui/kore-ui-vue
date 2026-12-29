<script setup lang="ts" generic="O extends KoreSelectList = never[], K extends string = 'value'">
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from '@lucide/vue';
import { computed, shallowRef, useAttrs, useTemplateRef, watch, type PropType, type Ref } from 'vue';
import { useField, withError, type KoreFieldProps } from '../composables/field';
import { useSelectForm } from '../composables/select-form';
import { normalizeOptions, type KoreSelectItem, type KoreSelectList, type KoreSelectModel, type SelectOption } from '../composables/select-options';
import { useRequired } from '../composables/required';
import { useKoreConfig } from '../config';
import HiddenValues from './form/HiddenValues.vue';
import RequiredInput from './form/RequiredInput.vue';
import KoreField from './KoreField.vue';
import TransferList from './transfer/TransferList.vue';

type Item = NoInfer<KoreSelectItem<O>>;
type Model = NoInfer<KoreSelectModel<KoreSelectItem<O>, K, true>>;

const props = withDefaults(
    defineProps<
        KoreFieldProps & {
            /** Los mismos formatos que las opciones de `KoreSelect`. */
            items?: O;
            optionValue?: K;
            optionLabel?: string;
            optionDisabled?: string;
            searchable?: boolean;
            /** El nombre de las dos listas. */
            titles?: readonly [string, string];
        }
    >(),
    { optionLabel: 'label', optionDisabled: 'disabled', searchable: undefined, showError: true, animated: true },
);

defineOptions({ inheritAttrs: false });
defineSlots<{ item?(props: { item: Item; label: string; selected: boolean }): unknown }>();

/** Los valores de la lista de la derecha. */
const typedModel = defineModel({ type: null as unknown as PropType<Model | null>, default: undefined });
const model = typedModel as unknown as Ref<unknown[] | null | undefined>;
const emit = defineEmits<{ transfer: [values: Model, to: 'source' | 'target'] }>();

const { messages, ui } = useKoreConfig();
const attrs = useAttrs();
const root = useTemplateRef('root');
const source = useTemplateRef('source');
const target = useTemplateRef('target');
const guard = useRequired({
    required: () => Boolean(props.required && !props.disabled && !props.readonly),
    empty: () => !model.value?.length,
    shows: () => props.showError !== false,
    focus: () => focus(),
});
const { fieldId, size, errorMessage, describedBy, motion } = useField(withError(props, () => guard.missing.value));
const locked = computed(() => Boolean(props.disabled || props.readonly));
const canSearch = computed(() => props.searchable ?? ui.transfer.searchable);
const names = computed(() => props.titles ?? [messages.vue.transfer_available, messages.vue.transfer_selected]);

const options = computed(() =>
    normalizeOptions(props.items, { optionLabel: props.optionLabel, optionValue: props.optionValue ?? 'value', optionDisabled: props.optionDisabled }));
const chosen = computed(() => new Set((model.value ?? []).map(String)));
const left = computed(() => options.value.filter((option) => !chosen.value.has(option.key)));
const right = computed(() => options.value.filter((option) => chosen.value.has(option.key)));

const checkedLeft = shallowRef<string[]>([]);
const checkedRight = shallowRef<string[]>([]);
// Lo marcado que ya no está en su lista (se movió, o el servidor la cambió) deja de estar marcado.
watch([left, right], () => {
    const [inLeft, inRight] = [new Set(keysOf(left.value)), new Set(keysOf(right.value))];
    checkedLeft.value = checkedLeft.value.filter((key) => inLeft.has(key));
    checkedRight.value = checkedRight.value.filter((key) => inRight.has(key));
});

function send(keys: string[], to: 'source' | 'target'): void {
    const wanted = new Set(keys);
    const moved = options.value.filter((option) => wanted.has(option.key) && chosen.value.has(option.key) === (to === 'source'));
    if (locked.value || moved.length === 0) return;
    const values = moved.map((option) => option.value);
    const gone = new Set(keysOf(moved));
    const own = model.value ?? [];
    // Un valor guardado que no está entre las opciones se conserva.
    model.value = to === 'target' ? [...own, ...values] : own.filter((value) => !gone.has(String(value)));
    emit('transfer', values as unknown as Model, to);
}

const keysOf = (list?: readonly SelectOption[]): string[] => (list ?? []).map((option) => option.key);

const buttons = computed(() => [
    { icon: ChevronsRight, label: messages.ui.transfer_move_all, off: !source.value?.free.length, run: () => send(keysOf(source.value?.free), 'target') },
    { icon: ChevronRight, label: messages.ui.transfer_move, off: !checkedLeft.value.length, run: () => send(checkedLeft.value, 'target') },
    { icon: ChevronLeft, label: messages.ui.transfer_take, off: !checkedRight.value.length, run: () => send(checkedRight.value, 'source') },
    { icon: ChevronsLeft, label: messages.ui.transfer_take_all, off: !target.value?.free.length, run: () => send(keysOf(target.value?.free), 'source') },
]);

const initial = model.value;
useSelectForm({
    root,
    values: () => (props.name ? (model.value ?? []).map(String) : []),
    multiple: () => true,
    onWrite: (values) => (model.value = values.map((value) => options.value.find((option) => option.key === value)?.value ?? value)),
    onReset: () => (model.value = initial),
});

const focus = (): void => source.value?.focus();
defineExpose({ focus });
</script>

<template>
    <KoreField :label :hint :error-message :field-id :required :labelable="false" :data-kore-motion="motion" @label-click="focus">
        <div
            :id="fieldId"
            v-bind="$attrs"
            ref="root"
            role="group"
            :aria-labelledby="label ? `${fieldId}-label` : ($attrs['aria-labelledby'] as string | undefined)"
            :aria-describedby="describedBy"
            :aria-disabled="disabled || undefined"
            class="relative grid items-stretch gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]"
            :class="disabled && 'opacity-50'"
        >
            <RequiredInput :guard :form="(attrs.form as string | undefined)" />
            <TransferList ref="source" v-model="checkedLeft" :title="names[0]!" :items="left" :searchable="canSearch" :size :disabled :locked @send="send($event, 'target')">
                <template #item="{ option }"><slot name="item" :item="option.raw as Item" :label="option.label" :selected="false">{{ option.label }}</slot></template>
            </TransferList>
            <div class="flex justify-center gap-2 sm:flex-col">
                <button
                    v-for="button in buttons"
                    :key="button.label"
                    type="button"
                    :aria-label="button.label"
                    :aria-disabled="locked || button.off || undefined"
                    class="inline-flex size-8 items-center justify-center rounded-kore-md border border-kore-border text-kore-muted-fg kore-transition kore-focus hover:bg-kore-muted hover:text-kore-fg aria-disabled:pointer-events-none aria-disabled:opacity-40 pointer-coarse:size-10"
                    @click="button.run"
                >
                    <component :is="button.icon" class="size-4 max-sm:rotate-90 sm:rtl:rotate-180" aria-hidden="true" />
                </button>
            </div>
            <TransferList ref="target" v-model="checkedRight" :title="names[1]!" :items="right" :searchable="canSearch" :size :disabled :locked @send="send($event, 'source')">
                <template #item="{ option }"><slot name="item" :item="option.raw as Item" :label="option.label" :selected="true">{{ option.label }}</slot></template>
            </TransferList>
            <HiddenValues :name :values="(model ?? []).map(String)" list :disabled :form="(attrs.form as string | undefined)" />
        </div>
    </KoreField>
</template>
