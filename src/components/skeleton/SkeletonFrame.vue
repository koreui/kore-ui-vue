<!-- Lo que tienen en común las siluetas: se anuncian una vez, y no por cada barra. -->
<script setup lang="ts">
import { useKoreConfig } from '../../config';

const { messages } = useKoreConfig();
</script>

<template>
    <div role="status" aria-busy="true"><span class="sr-only">{{ messages.ui.loading }}</span><slot /></div>
</template>
