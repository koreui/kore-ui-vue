<!--
    El contenido, con el hueco de las barras. Es un componente aparte para que se pinte
    después que ellas: en el servidor cada una ya ha dicho cuánto ocupa.
-->
<script setup lang="ts">
import { computed } from 'vue';
import { useShellStore, type KoreBreakpoint } from '../../composables/shell';

const shell = useShellStore('KoreShell');

// Los límites de la hoja de estilos, en píxeles: los de Tailwind van en `rem` y se
// separarían de ellos con otro tamaño de letra en el navegador.
const LEFT: Record<KoreBreakpoint, string> = {
    sm: 'min-[640px]:[--kore-shell-left:var(--kore-left)]', md: 'min-[768px]:[--kore-shell-left:var(--kore-left)]',
    lg: 'min-[1024px]:[--kore-shell-left:var(--kore-left)]', xl: 'min-[1280px]:[--kore-shell-left:var(--kore-left)]',
};
const RIGHT: Record<KoreBreakpoint, string> = {
    sm: 'min-[640px]:[--kore-shell-right:var(--kore-right)]', md: 'min-[768px]:[--kore-shell-right:var(--kore-right)]',
    lg: 'min-[1024px]:[--kore-shell-right:var(--kore-right)]', xl: 'min-[1280px]:[--kore-shell-right:var(--kore-right)]',
};

const sides = computed(() => {
    const all = Object.values(shell.entries).map((entry) => ({ entry, options: entry.options() }));
    const reserve = (placement: 'left' | 'right') => {
        const found = all.find(({ options }) => options.placement === placement);
        if (!found) return null;
        const { entry, options } = found;
        // Con `rail` se ensancha por encima: el contenido no se mueve.
        return { breakpoint: options.breakpoint, width: options.rail || entry.collapsed ? options.collapsedWidth : options.width };
    };
    return {
        left: reserve('left'),
        right: reserve('right'),
        isCovered: all.some(({ entry, options }) => entry.isMobile && entry.open && options.overlay),
    };
});
</script>

<template>
    <!-- Un editor a pantalla completa tiene que tapar también las barras: el contenido deja de ser una capa aparte. -->
    <div
        class="kore-shell-main flex min-h-dvh flex-col has-data-fullscreen:isolation-auto!"
        :class="[sides.left && LEFT[sides.left.breakpoint], sides.right && RIGHT[sides.right.breakpoint]]"
        :style="{ '--kore-left': sides.left?.width, '--kore-right': sides.right?.width }"
        :inert="sides.isCovered || undefined"
    >
        <slot />
    </div>
</template>
