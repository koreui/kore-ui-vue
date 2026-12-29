<script setup lang="ts">
import { ChevronDown } from '@lucide/vue';
import { computed, useTemplateRef } from 'vue';
import { useDomValue } from '../../composables/dom-value';
import { CONTROL_ICON_SIZE, CONTROL_SIZE } from '../../composables/field';
import { toFormValue, type SelectOption } from '../../composables/select-options';
import type { KoreSize } from '../../config';

/** El `<select>` del navegador. Trabaja con cadenas; KoreSelect las traduce a los valores originales. */
const props = defineProps<{
    options: SelectOption[];
    selectedKeys: Set<string>;
    size: KoreSize;
    placeholder?: string;
    multiple?: boolean;
    readonly?: boolean;
}>();

defineOptions({ inheritAttrs: false });

const model = defineModel<string | string[]>({ required: true });
const select = useTemplateRef('select');

const HEIGHT = {
    sm: 'min-h-(--kore-control-sm)',
    md: 'min-h-(--kore-control-md)',
    lg: 'min-h-(--kore-control-lg)',
};

const groups = computed(() => {
    const map = new Map<string | undefined, SelectOption[]>();
    for (const option of props.options) {
        const group = map.get(option.group);
        if (group) group.push(option);
        else map.set(option.group, [option]);
    }
    return [...map].map(([label, options]) => ({ label, options }));
});

/** Se ve el marcador de posición, y se pinta como en los demás campos. */
const isBlank = computed(() => Boolean(props.placeholder) && !props.multiple && (props.selectedKeys.size === 0 || props.selectedKeys.has('')));

/** HTML no tiene `readonly` para un <select>, y uno deshabilitado no se envía: se bloquea la interacción. */
function block(event: Event): void {
    if (props.readonly && !(event instanceof KeyboardEvent && event.key === 'Tab')) event.preventDefault();
}

const selectedIn = (el: HTMLSelectElement): string[] => Array.from(el.selectedOptions, (o) => o.value);
const initial = model.value;
const vDomValue = useDomValue<HTMLSelectElement>({
    state: () => JSON.stringify([model.value].flat()),
    // Sin nada elegido, un select simple equivale a la cadena vacía.
    read: (el) => JSON.stringify(selectedIn(el).length || props.multiple ? selectedIn(el) : ['']),
    adopt: (el) => (model.value = props.multiple ? selectedIn(el) : (selectedIn(el)[0] ?? '')),
    restore: () => (model.value = initial),
});

defineExpose({ focus: () => select.value?.focus() });
</script>

<template>
    <!-- Flecha propia: con la del navegador, Safari ignora el alto y lo deja en 22px. -->
    <div class="relative">
        <select
            v-bind="$attrs"
            ref="select"
            v-model="model"
            v-dom-value
            :multiple
            :aria-readonly="readonly ? 'true' : undefined"
            class="peer w-full kore-control"
            :class="[CONTROL_SIZE[size], HEIGHT[size], !multiple && 'appearance-none pr-9', isBlank && 'text-kore-muted-fg [&_:is(option,optgroup)]:text-kore-fg']"
            @mousedown="block"
            @keydown="block"
        >
            <!-- `:selected` es para el HTML del servidor: v-model no lo escribe. -->
            <option v-if="placeholder && !multiple" value="" :selected="selectedKeys.size === 0 || selectedKeys.has('')">{{ placeholder }}</option>
            <template v-for="group in groups" :key="group.label ?? ''">
                <optgroup v-if="group.label !== undefined" :label="group.label">
                    <option v-for="o in group.options" :key="o.id" :value="toFormValue(o.value)" :disabled="o.disabled" :selected="selectedKeys.has(o.key)">{{ o.label }}</option>
                </optgroup>
                <template v-else>
                    <option v-for="o in group.options" :key="o.id" :value="toFormValue(o.value)" :disabled="o.disabled" :selected="selectedKeys.has(o.key)">{{ o.label }}</option>
                </template>
            </template>
        </select>
        <ChevronDown
            v-if="!multiple"
            class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-kore-muted-fg peer-disabled:opacity-50"
            :class="CONTROL_ICON_SIZE[size]"
            aria-hidden="true"
        />
    </div>
</template>
