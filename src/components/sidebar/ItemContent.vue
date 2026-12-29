<!-- Icono, nombre y aviso de una entrada. Lo comparten el enlace y el botón que despliega. -->
<script setup lang="ts">
import { computed } from 'vue';
import type { KoreSidebarLink } from '../../composables/sidebar-context';
import { useKoreConfig } from '../../config';
import { FILL } from '../../utils/palette';
import KoreIcon from '../KoreIcon.vue';

const props = defineProps<Pick<KoreSidebarLink, 'label' | 'icon' | 'badge' | 'badgeVariant' | 'badgeColor' | 'badgeMax'> & { active: boolean }>();

const { shell } = useKoreConfig();

const PILL = {
    soft: {
        primary: 'bg-kore-primary/15 text-kore-primary-text', success: 'bg-kore-success/15 text-kore-success-text', warning: 'bg-kore-warning/15 text-kore-warning-text',
        destructive: 'bg-kore-destructive/15 text-kore-destructive-text', info: 'bg-kore-info/15 text-kore-info-text',
    },
    solid: {
        primary: 'bg-kore-primary text-kore-primary-fg', success: 'bg-kore-success text-kore-success-fg', warning: 'bg-kore-warning text-kore-warning-fg',
        destructive: 'bg-kore-destructive text-kore-destructive-fg', info: 'bg-kore-info text-kore-info-fg',
    },
};

const color = computed(() => props.badgeColor ?? 'primary');
const isDot = computed(() => props.badgeVariant === 'dot');
const hasBadge = computed(() => props.badge !== undefined && props.badge !== null && props.badge !== '');

/** En la esquina del icono caben tres letras: un número grande es `99+`, y lo que no cabe, un punto. */
const compact = computed(() => {
    const text = String(props.badge ?? '');
    const max = props.badgeMax ?? shell.sidebar.badgeMax;
    if (text.trim() !== '' && Number.isFinite(Number(text))) return Number(text) > max ? `${max}+` : String(Math.trunc(Number(text)));
    return [...text].length <= 3 ? text : '';
});
</script>

<template>
    <span v-if="icon" class="relative shrink-0">
        <KoreIcon :name="icon" size="lg" :class="active ? 'text-kore-primary-text' : 'text-kore-muted-fg'" />
        <span v-if="isDot && hasBadge" class="kore-sidebar-dot" :class="FILL[color]" aria-hidden="true" />
        <!-- En una línea: vacío, los estilos lo convierten en un punto. -->
        <span v-else-if="hasBadge" class="kore-sidebar-count" :class="PILL.solid[color]" aria-hidden="true">{{ compact }}</span>
    </span>

    <span class="kore-sidebar-label flex-1 truncate text-start" aria-hidden="true">{{ label }}</span>
    <!-- El nombre y el aviso completos: reducida a iconos, lo de arriba no existe para un lector de pantalla. -->
    <span class="sr-only">{{ label }}</span>
    <span v-if="hasBadge" class="sr-only">{{ badge }}</span>

    <span v-if="hasBadge && !isDot" class="kore-sidebar-label shrink-0 rounded-full px-1.5 py-0.5 text-xs font-medium" :class="PILL[badgeVariant === 'solid' ? 'solid' : 'soft'][color]" aria-hidden="true">{{ badge }}</span>
    <span v-if="hasBadge && !icon" class="kore-sidebar-mini size-2.5 shrink-0 rounded-full" :class="FILL[color]" aria-hidden="true" />
</template>
