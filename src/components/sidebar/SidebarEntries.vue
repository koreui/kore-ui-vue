<!-- El menú que llega como datos. -->
<script setup lang="ts">
import type { KoreSidebarEntry } from '../../composables/sidebar-context';
import KoreSidebarGroup from '../KoreSidebarGroup.vue';
import KoreSidebarItem from '../KoreSidebarItem.vue';

defineProps<{ items: readonly KoreSidebarEntry[] }>();
</script>

<template>
    <template v-for="(entry, i) in items" :key="'group' in entry ? `g-${entry.group}` : (entry.href ?? `${entry.label}-${i}`)">
        <KoreSidebarGroup v-if="'group' in entry" :label="entry.group" :icon="entry.icon" :collapsible="entry.collapsible" :collapsed="entry.collapsed" :separator="entry.separator" :items="entry.items" />
        <KoreSidebarItem v-else v-bind="entry" />
    </template>
</template>
