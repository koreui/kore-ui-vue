<script setup lang="ts">
import { computed, onMounted, shallowRef } from 'vue';
import { useKoreConfig, type KoreSize } from '../config';

const props = defineProps<{
    size?: KoreSize;
    /** Una combinación: `mod+shift+k`. `mod` es ⌘ en Mac y Ctrl en lo demás. */
    keys?: string;
    /** `raised`, con relieve; `flat`, solo el borde y la combinación en una sola tecla. */
    variant?: 'raised' | 'flat';
}>();

defineSlots<{ default?(): unknown }>();

const { ui } = useKoreConfig();
const SIZE: Record<KoreSize, string> = {
    sm: 'text-[10px] px-1 py-0.5 min-w-[18px]', md: 'text-xs px-1.5 py-0.5 min-w-[22px]', lg: 'text-sm px-2.5 py-1 min-w-[28px]',
};
const FLAT: Record<KoreSize, string> = { sm: 'text-[10px] px-1 py-0.5', md: 'text-xs px-1.5 py-0.5', lg: 'text-sm px-2 py-1' };
const isFlat = computed(() => (props.variant ?? ui.kbd.variant) === 'flat');
const box = computed(() => [
    'inline-flex items-center justify-center rounded-kore-sm border border-kore-border font-mono font-medium',
    isFlat.value ? 'gap-1 text-kore-muted-fg' : 'bg-kore-muted text-kore-fg shadow-[0_1px_0_1px_var(--kore-border)]',
    (isFlat.value ? FLAT : SIZE)[props.size ?? ui.kbd.size],
]);

// El servidor no sabe en qué sistema se verá.
const isMac = shallowRef(false);
onMounted(() => (isMac.value = /Mac|iP(hone|ad|od)/.test(navigator.platform)));

const MAC: Record<string, string> = { mod: '⌘', meta: '⌘', ctrl: '⌃', alt: '⌥', shift: '⇧', enter: '↩', backspace: '⌫' };
const PC: Record<string, string> = { mod: 'Ctrl', meta: 'Win', ctrl: 'Ctrl', alt: 'Alt', shift: '⇧', enter: '↵', backspace: '⌫' };
const COMMON: Record<string, string> = { up: '↑', down: '↓', left: '←', right: '→', escape: 'Esc', esc: 'Esc', tab: 'Tab', space: '␣', plus: '+' };
const parts = computed(() =>
    // La propia tecla `+`: `mod++`.
    (props.keys ?? '').replace(/(^|\+)\+$/, '$1plus').split('+').filter(Boolean).map((key) => {
        const k = key.trim().toLowerCase();
        return (isMac.value ? MAC : PC)[k] ?? COMMON[k] ?? (k.length === 1 ? k.toUpperCase() : key.trim());
    }),
);
</script>

<template>
    <kbd v-if="keys && isFlat" :class="box"><span v-for="(part, i) in parts" :key="i">{{ part }}</span></kbd>
    <kbd v-else-if="keys" class="inline-flex items-center gap-1"><kbd v-for="(part, i) in parts" :key="i" :class="box">{{ part }}</kbd></kbd>
    <kbd v-else :class="box"><slot /></kbd>
</template>
