<script setup lang="ts">
import { X } from '@lucide/vue';
import { computed, nextTick, useTemplateRef } from 'vue';
import { useKoreConfig, type KoreIconSource } from '../config';
import { BADGE, CHIP_MUTED, type KoreBadgeVariant, type KoreTone } from '../utils/palette';
import KoreIcon from './KoreIcon.vue';

const props = withDefaults(
    defineProps<{
        label?: string;
        icon?: KoreIconSource;
        image?: string;
        color?: KoreTone;
        size?: 'sm' | 'md';
        variant?: KoreBadgeVariant;
        removable?: boolean;
        /** Se puede pulsar para marcarla: un filtro. Usa `v-model:selected`. */
        selectable?: boolean;
        disabled?: boolean;
        animated?: boolean;
    }>(),
    { color: 'muted', size: 'md', animated: true },
);

const emit = defineEmits<{ remove: [] }>();
defineSlots<{ default?(): unknown }>();

/** Se quita sola. Con `v-model:open` lo decide el padre. */
const open = defineModel<boolean>('open', { default: true });
const selected = defineModel<boolean>('selected');

const config = useKoreConfig();
const root = useTemplateRef<HTMLElement>('root');

// Marcada, coge el color de la marca aunque la etiqueta sea gris.
const tone = computed<KoreTone>(() => (props.selectable && selected.value && props.color === 'muted' ? 'primary' : props.color));
const classes = computed(() => {
    const variant = props.selectable && !selected.value ? 'outline' : (props.variant ?? config.ui.chip.variant);
    return [
        tone.value === 'muted' ? CHIP_MUTED[variant] : BADGE[variant][tone.value],
        props.size === 'sm' ? 'text-xs px-2 py-0.5 gap-1' : 'text-sm px-3 py-1 gap-1.5',
        props.disabled && 'opacity-50',
    ];
});
const iconSize = computed(() => (props.size === 'sm' ? 'size-3' : 'size-3.5'));

/** Quien quita varias con el teclado no debe volver al principio de la página en cada una. */
function neighbour(): HTMLElement | null {
    if (!root.value?.contains(document.activeElement)) return null;
    // Cada una puede ir en su `<li>`: se sube hasta donde haya más.
    let list = root.value.parentElement;
    for (let i = 0; i < 3 && list?.parentElement && list.querySelectorAll('[data-kore-chip]').length < 2; i++) list = list.parentElement;
    const chips = Array.from(list?.querySelectorAll<HTMLElement>('[data-kore-chip]') ?? []);
    const at = chips.indexOf(root.value);
    const button = (chip: HTMLElement) => Array.from(chip.querySelectorAll<HTMLElement>('button:not(:disabled)')).at(-1);
    return [...chips.slice(at + 1), ...chips.slice(0, at).reverse()].map(button).find(Boolean) ?? null;
}

async function remove(): Promise<void> {
    if (props.disabled) return;
    const next = neighbour();
    open.value = false;
    emit('remove');
    await nextTick();
    if (!root.value?.isConnected || !open.value) next?.focus();
}

function onKeydown(event: KeyboardEvent): void {
    if (!props.removable || (event.key !== 'Delete' && event.key !== 'Backspace')) return;
    event.preventDefault();
    // Con la tecla mantenida, el foco pasa a la vecina y se irían todas.
    if (!event.repeat) void remove();
}
</script>

<template>
    <span
        v-if="open"
        ref="root"
        data-kore-chip
        class="relative inline-flex items-center rounded-full font-medium"
        :class="classes"
        :data-kore-motion="animated ? undefined : 'off'"
        @keydown="onKeydown"
    >
        <img v-if="image" :src="image" alt="" class="-ms-1 rounded-full object-cover" :class="size === 'sm' ? 'size-4' : 'size-5'" />
        <KoreIcon v-else-if="icon" :name="icon" :class="iconSize" />

        <!-- El botón cubre toda la etiqueta; el de quitar queda por encima. -->
        <button
            v-if="selectable"
            type="button"
            :aria-pressed="Boolean(selected)"
            :disabled
            class="outline-none after:absolute after:inset-0 after:rounded-full focus-visible:after:ring-[length:var(--kore-ring-width)] focus-visible:after:ring-kore-ring"
            @click="selected = !selected"
        >{{ label }}<slot /></button>
        <template v-else>{{ label }}<slot /></template>

        <!-- `size-6`: WCAG 2.2 pide 24×24. El margen negativo evita que la etiqueta crezca. -->
        <button
            v-if="removable"
            type="button"
            :disabled
            :aria-label="label ? `${config.messages.ui.remove}: ${label}` : config.messages.ui.remove"
            class="relative z-10 -me-2 inline-flex size-6 shrink-0 items-center justify-center rounded-full hover:bg-current/15 kore-transition kore-focus"
            @click="remove"
        >
            <X :class="iconSize" aria-hidden="true" />
        </button>
    </span>
</template>
