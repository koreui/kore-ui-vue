<script setup lang="ts">
import { useTemplateRef } from 'vue';
import { useKoreConfig } from '../config';
import ShellMain from './shell/ShellMain.vue';

withDefaults(
    defineProps<{
        /** Un enlace, lo primero de la página, para saltarse el menú con el teclado. */
        skipLink?: boolean;
        skipLabel?: string;
        /** El `id` del `<main>`. */
        mainId?: string;
    }>(),
    { skipLink: true, mainId: 'kore-contenido' },
);

defineSlots<{
    default?(): unknown;
    /** La barra principal. */
    sidebar?(): unknown;
    /** Otra barra, en el lado contrario. */
    aside?(): unknown;
    navbar?(): unknown;
}>();

const { messages } = useKoreConfig();
const main = useTemplateRef('main');

// Sin cambiar la dirección: un `#` más en el historial sería una pulsación de «atrás» que no hace nada.
function skip(): void {
    main.value?.focus();
    main.value?.scrollIntoView();
}
</script>

<template>
    <div data-kore-shell class="bg-kore-bg text-kore-fg">
        <a
            v-if="skipLink"
            :href="`#${mainId}`"
            class="sr-only kore-focus focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[100] focus:rounded-kore-md focus:bg-kore-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-kore-primary-fg"
            @click.prevent="skip"
        >{{ skipLabel ?? messages.ui.skip_to_content }}</a>

        <slot name="sidebar" />
        <slot name="aside" />

        <ShellMain>
            <slot name="navbar" />
            <!-- Con `tabindex`, el lector de pantalla sigue desde aquí al saltar. -->
            <main :id="mainId" ref="main" tabindex="-1" class="min-w-0 flex-1 outline-none" :class="$slots.navbar && 'scroll-mt-(--kore-navbar-height)'"><slot /></main>
        </ShellMain>
    </div>
</template>
