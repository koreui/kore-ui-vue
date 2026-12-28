<script setup lang="ts">
/** Dónde salen los modales de `useModal()`. Se pone UNA vez, en el layout. */
import { onBeforeUnmount, onMounted } from 'vue';
import { useModalHost } from '../composables/modal';
import { onNavigate } from '../composables/navigation';
import KoreModalItem from './modal/KoreModalItem.vue';

const store = useModalHost();
const { entries } = store;
const host = Symbol('kore-modals-host');

onMounted(() => store.attach(host));
onBeforeUnmount(() => store.detach(host));
onNavigate(store.closeStale);
</script>

<template>
    <template v-if="store.isActive(host)">
        <KoreModalItem v-for="entry in entries" :key="entry.id" :entry />
    </template>
</template>
