<script setup lang="ts" generic="O extends KoreSelectList = never[], K extends string = 'value'">
import { ChevronDown, ChevronUp } from '@lucide/vue';
import { computed, nextTick, useAttrs, useTemplateRef, type PropType, type Ref } from 'vue';
import { useField, type KoreFieldProps } from '../composables/field';
import { useSelectForm } from '../composables/select-form';
import { normalizeOptions, type KoreSelectItem, type KoreSelectList, type KoreSelectModel, type SelectOption } from '../composables/select-options';
import { useKoreConfig } from '../config';
import { announce } from '../utils/announce';
import { replaceText } from '../utils/text';
import HiddenValues from './form/HiddenValues.vue';
import KoreField from './KoreField.vue';
import KoreSortable from './KoreSortable.vue';

type Item = NoInfer<KoreSelectItem<O>>;
type Model = NoInfer<KoreSelectModel<KoreSelectItem<O>, K, true>>;

const props = withDefaults(
    defineProps<
        KoreFieldProps & {
            /** Los mismos formatos que las opciones de `KoreSelect`. */
            items?: O;
            optionValue?: K;
            optionLabel?: string;
            /** Arrastrar. Con `false` quedan los botones de subir y bajar. */
            reorderable?: boolean;
        }
    >(),
    { optionLabel: 'label', reorderable: true, showError: true, animated: true },
);

defineOptions({ inheritAttrs: false });
defineSlots<{ item?(props: { item: Item; label: string; index: number }): unknown }>();

/** Los valores, en orden. */
const typedModel = defineModel({ type: null as unknown as PropType<Model | null>, default: undefined });
const model = typedModel as unknown as Ref<unknown[] | null | undefined>;

const { messages } = useKoreConfig();
const attrs = useAttrs();
const root = useTemplateRef('root');
const { fieldId, size, errorMessage, describedBy, motion } = useField(props);
const TEXT = { sm: 'text-xs', md: 'text-sm', lg: 'text-base' };
const locked = computed(() => Boolean(props.disabled || props.readonly));

const options = computed(() =>
    normalizeOptions(props.items, { optionLabel: props.optionLabel, optionValue: props.optionValue ?? 'value', optionDisabled: 'disabled' }));

/** Primero los del v-model; lo que no esté en él, al final. Lo que ya no existe no se enseña. */
const ordered = computed(() => {
    const pending = new Map(options.value.map((option) => [option.key, option]));
    const known = (model.value ?? []).flatMap((value) => {
        const option = pending.get(String(value));
        pending.delete(String(value));
        return option ? [option] : [];
    });
    return [...known, ...pending.values()];
});

function write(list: readonly SelectOption[] | null | undefined): void {
    model.value = (list ?? []).map((option) => option.value);
}

async function shift(index: number, by: 1 | -1, event: Event): Promise<void> {
    const list = [...ordered.value];
    const to = index + by;
    if (to < 0 || to >= list.length || locked.value) return;
    const button = event.currentTarget as HTMLElement;
    list.splice(to, 0, ...list.splice(index, 1));
    write(list);
    announce(replaceText(messages.vue.row_moved, { to: to + 1, total: list.length }), button);
    await nextTick();
    // Al cambiar de sitio en la página, el botón pierde el foco.
    button.focus();
}

const initial = model.value;
useSelectForm({
    root,
    values: () => (props.name ? ordered.value.map((option) => option.key) : []),
    multiple: () => true,
    onWrite: (values) => (model.value = values.map((value) => options.value.find((option) => option.key === value)?.value ?? value)),
    onReset: () => (model.value = initial),
});

function focus(): void {
    root.value?.querySelector<HTMLElement>('button')?.focus();
}
defineExpose({ focus });

const BUTTON =
    'inline-flex size-6 items-center justify-center rounded-kore-sm text-kore-muted-fg kore-transition kore-focus hover:bg-kore-muted hover:text-kore-fg aria-disabled:pointer-events-none aria-disabled:opacity-30 pointer-coarse:size-9';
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
            :class="disabled && 'opacity-50'"
        >
            <HiddenValues :name :values="ordered.map((option) => option.key)" list :disabled :form="(attrs.form as string | undefined)" />
            <KoreSortable
                :model-value="ordered"
                item-key="key"
                handle
                tag="ul"
                item-tag="li"
                class="gap-1.5!"
                :disabled="locked || !reorderable"
                :animated
                @update:model-value="write"
            >
                <template #default="{ item: option, index }">
                    <span class="min-w-0 flex-1 wrap-anywhere text-kore-fg" :class="TEXT[size]"><slot name="item" :item="option.raw as Item" :label="option.label" :index>{{ option.label }}</slot></span>
                    <div class="flex shrink-0 items-center gap-0.5">
                        <button type="button" :class="BUTTON" :aria-label="`${messages.ui.move_up}: ${option.label}`" :aria-disabled="locked || index === 0 || undefined" @click="shift(index, -1, $event)">
                            <ChevronUp class="size-4" aria-hidden="true" />
                        </button>
                        <button type="button" :class="BUTTON" :aria-label="`${messages.ui.move_down}: ${option.label}`" :aria-disabled="locked || index === ordered.length - 1 || undefined" @click="shift(index, 1, $event)">
                            <ChevronDown class="size-4" aria-hidden="true" />
                        </button>
                    </div>
                </template>
            </KoreSortable>
        </div>
    </KoreField>
</template>
