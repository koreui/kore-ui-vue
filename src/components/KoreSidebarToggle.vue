<script setup lang="ts">
import { PanelLeft } from '@lucide/vue';
import { computed, nextTick, onMounted } from 'vue';
import { useShellStore, useSidebar } from '../composables/shell';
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
const shell = useShellStore('KoreSidebarToggle');
const exists = computed(() => Boolean(shell.entries[props.for]));
onMounted(() => nextTick(() => {
    if (process.env.NODE_ENV !== 'production' && !exists.value) console.warn(`[kore-ui] KoreSidebarToggle: no hay ninguna barra con el id «${props.for}». Dilo en \`for\`, o en \`toggle-for\` de KoreNavbar.`);
}));
const HIDDEN = { sm: 'sm:hidden', md: 'md:hidden', lg: 'lg:hidden', xl: 'xl:hidden' };
/** En ancho, un botón que no puede reducir nada sobra. Con CSS, que el servidor no sabe el ancho. */
const hidden = computed(() => !sidebar.canCollapse && HIDDEN[shell.entries[props.for]!.options().breakpoint]);
</script>

<template>
    <button
        type="button"
        :aria-expanded="exists ? (sidebar.isMobile ? sidebar.isOpen : !sidebar.isCollapsed) : undefined"
        :aria-controls="exists ? `kore-sidebar-${props.for}` : undefined"
        :aria-label="label ?? messages.ui.sidebar_toggle"
        class="inline-flex size-9 items-center justify-center rounded-kore-md text-kore-muted-fg kore-transition kore-focus hover:bg-kore-muted hover:text-kore-fg pointer-coarse:size-11"
        :class="hidden"
        @click="sidebar.toggle()"
    >
        <KoreIcon :name="icon ?? PanelLeft" size="lg" />
    </button>
</template>
