<script setup lang="ts">
import { computed, useTemplateRef } from 'vue';
import { useKoreConfig } from '../config';
import { focusableWithin, isEditable } from '../utils/focus-trap';

const props = withDefaults(
    defineProps<{
        variant?: 'default' | 'bordered';
        justify?: 'between' | 'start' | 'center' | 'end';
        /** `false` si no es una barra de herramientas: el rol promete que se recorre con las flechas. */
        role?: string | false;
        /** Lo que no cabe pasa a otra línea. */
        wrap?: boolean;
        ariaLabel?: string;
    }>(),
    { justify: 'between', role: 'toolbar', wrap: true },
);

defineSlots<{ start?(): unknown; default?(): unknown; end?(): unknown }>();

const { ui } = useKoreConfig();
const root = useTemplateRef('root');
const JUSTIFY = { between: 'justify-between', start: 'justify-start', center: 'justify-center', end: 'justify-end' };
const isToolbar = computed(() => props.role === 'toolbar');

function onKeydown(event: KeyboardEvent): void {
    if (!isToolbar.value || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const target = event.target as HTMLElement;
    // Un campo, unas pestañas o un rango dentro de la barra usan sus propias flechas.
    if (isEditable(target) || target.closest('[role="tablist"], [role="radiogroup"], [role="menu"], [role="slider"], [role="listbox"]')) return;
    const list = focusableWithin(root.value!);
    const at = list.indexOf(target);
    if (at === -1) return;
    const isRtl = getComputedStyle(root.value!).direction === 'rtl';
    const next =
        event.key === (isRtl ? 'ArrowLeft' : 'ArrowRight') ? list[(at + 1) % list.length]
        : event.key === (isRtl ? 'ArrowRight' : 'ArrowLeft') ? list.at(at - 1)
        : event.key === 'Home' ? list[0]
        : event.key === 'End' ? list.at(-1)
        : undefined;
    if (!next) return;
    event.preventDefault();
    next.focus();
}
</script>

<template>
    <div
        ref="root"
        :role="role || undefined"
        :aria-label="ariaLabel"
        class="flex items-center gap-2"
        :class="[JUSTIFY[justify], wrap && 'flex-wrap', (variant ?? ui.toolbar.variant) === 'bordered' ? 'rounded-kore-md border border-kore-border bg-kore-surface px-2 py-1.5 shadow-kore-xs' : 'px-1 py-1']"
        @keydown="onKeydown"
    >
        <div v-if="$slots.start" class="flex min-w-0 items-center gap-2" :class="wrap && 'flex-wrap'"><slot name="start" /></div>
        <div v-if="$slots.default" class="flex min-w-0 items-center gap-2" :class="wrap && 'flex-wrap'"><slot /></div>
        <div v-if="$slots.end" class="flex items-center gap-2" :class="wrap ? 'min-w-0 flex-wrap' : 'shrink-0'"><slot name="end" /></div>
    </div>
</template>
