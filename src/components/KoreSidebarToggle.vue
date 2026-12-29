<script setup lang="ts">
import { PanelLeft } from '@lucide/vue';
import { useSidebar } from '../composables/shell';
import { useKoreConfig, type KoreIconSource } from '../config';
import KoreIcon from './KoreIcon.vue';

const props = withDefaults(
    defineProps<{
        /** El `id` de la barra que maneja. */
        for?: string;
        /** Su nombre, para quien no ve el icono. */
        label?: string;
        icon?: KoreIconSource;
    }>(),
    { for: 'main' },
);

const { messages } = useKoreConfig();
const sidebar = useSidebar(() => props.for);
</script>

<template>
    <button
        type="button"
        :aria-expanded="sidebar.isMobile ? sidebar.isOpen : !sidebar.isCollapsed"
        :aria-controls="`kore-sidebar-${props.for}`"
        :aria-label="label ?? messages.ui.sidebar_toggle"
        class="inline-flex size-9 items-center justify-center rounded-kore-md text-kore-muted-fg kore-transition kore-focus hover:bg-kore-muted hover:text-kore-fg pointer-coarse:size-11"
        @click="sidebar.toggle()"
    >
        <KoreIcon :name="icon ?? PanelLeft" size="lg" />
    </button>
</template>
