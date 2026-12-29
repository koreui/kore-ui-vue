<!-- Una diapositiva. `KoreCarousel` le da el ancho, la posición y si participa. -->
<script setup lang="ts">
import { useKoreConfig } from '../config';

const { messages } = useKoreConfig();
</script>

<template>
    <div role="group" :aria-roledescription="messages.ui.slide_role" class="min-w-0 shrink-0"><slot /></div>
</template>
