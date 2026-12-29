<script setup lang="ts">
import { useKoreConfig } from '../../config';
import { replaceText } from '../../utils/text';

/** `12/280` a la vista; un lector de pantalla oye la frase entera. */
defineProps<{ count: number; max?: number | null }>();

const { messages } = useKoreConfig();
</script>

<template>
    <span data-kore-counter class="text-xs text-kore-muted-fg tabular-nums">
        <template v-if="max"><span aria-hidden="true">{{ count }}/{{ max }}</span><span class="sr-only">{{ replaceText(messages.vue.characters, { count, max }) }}</span></template>
        <template v-else>{{ count }}</template>
    </span>
</template>
