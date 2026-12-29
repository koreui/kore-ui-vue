<!-- Un panel. Su pestaña la pinta `KoreTab`, que lee estas props del slot. -->
<script setup lang="ts">
import { computed, inject } from 'vue';
import { domId, useInvalidReveal, useLazyPanel, type KoreLazy } from '../composables/lazy-panel';
import type { KoreIconSource } from '../config';
import { KORE_TAB, type KoreTabId } from './KoreTab.vue';

const props = defineProps<{
    id?: KoreTabId;
    label?: string;
    icon?: KoreIconSource;
    badge?: string | number | null;
    disabled?: boolean;
    lazy?: KoreLazy;
    closeable?: boolean;
}>();

defineSlots<{ default?(): unknown; label?(props: { active: boolean }): unknown }>();

const tab = inject(KORE_TAB, null);
const key = computed(() => String(props.id));
if (process.env.NODE_ENV !== 'production' && (!tab || props.id === undefined)) {
    console.warn('[kore-ui] Un KoreTabItem tiene que estar directamente en el slot de su KoreTab, no dentro de otro componente.');
}

const isActive = computed(() => !tab || tab.current.value === key.value);
const isRendered = useLazyPanel(() => props.lazy, () => isActive.value);
const onInvalid = useInvalidReveal(() => isActive.value, () => tab?.reveal(key.value));
</script>

<template>
    <div v-show="isActive" :id="tab ? domId(tab.base, 'panel', key) : undefined" role="tabpanel" :aria-labelledby="tab ? domId(tab.base, 'tab', key) : undefined" @invalid.capture="onInvalid">
        <slot v-if="isRendered" />
    </div>
</template>
