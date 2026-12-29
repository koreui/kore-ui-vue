<!-- Un panel de un `KoreSplitter`, que es quien lee estas props y le da su tamaño. -->
<script setup lang="ts">
withDefaults(
    defineProps<{
        id?: string | number;
        /** Tanto por ciento al empezar. Sin él, lo que quede a partes iguales. */
        size?: number;
        minSize?: number;
        maxSize?: number;
        /** Arrastrado por debajo de la mitad de su mínimo, o con Intro en la barra, se cierra. */
        collapsible?: boolean;
    }>(),
    { minSize: 0, maxSize: 100 },
);
</script>

<template>
    <div :id="id === undefined ? undefined : String(id)" class="min-h-0 min-w-0 overflow-auto [&>[data-kore-splitter-root]]:h-full"><slot /></div>
</template>
