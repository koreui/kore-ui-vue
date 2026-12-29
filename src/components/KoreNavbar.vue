<script setup lang="ts">
import { computed } from 'vue';
import { useKoreConfig } from '../config';
import KoreSidebarToggle from './KoreSidebarToggle.vue';
import KoreToolbar from './KoreToolbar.vue';

const props = withDefaults(
    defineProps<{
        /** Se queda arriba al bajar por la página. */
        sticky?: boolean;
        bordered?: boolean;
        /** El botón que abre la barra lateral. */
        toggle?: boolean;
        /** El `id` de esa barra. */
        toggleFor?: string;
        animated?: boolean;
    }>(),
    { sticky: undefined, bordered: undefined, toggle: true, toggleFor: 'main', animated: true },
);

defineSlots<{ start?(): unknown; default?(): unknown; end?(): unknown }>();

const { shell: { navbar }, ui } = useKoreConfig();
const isBordered = computed(() => props.bordered ?? navbar.bordered ?? ui.look.bordered ?? true);
</script>

<template>
    <header class="kore-navbar" :class="isBordered && 'border-b border-kore-border'" :data-sticky="sticky ?? navbar.sticky" :data-kore-motion="animated ? undefined : 'off'">
        <KoreToolbar :role="false" :wrap="false" variant="default" class="w-full gap-3 px-4">
            <template v-if="toggle || $slots.start" #start>
                <KoreSidebarToggle v-if="toggle" :for="toggleFor" />
                <slot name="start" />
            </template>
            <template v-if="$slots.default" #default><slot /></template>
            <template v-if="$slots.end" #end><slot name="end" /></template>
        </KoreToolbar>
    </header>
</template>
