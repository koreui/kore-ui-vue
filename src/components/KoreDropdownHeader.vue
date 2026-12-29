<script setup lang="ts">
defineProps<{ label?: string }>();
</script>

<template>
    <div role="presentation" class="px-2.5 pt-2 pb-1 text-xs font-medium text-kore-muted-fg">{{ label }}<slot /></div>
</template>
