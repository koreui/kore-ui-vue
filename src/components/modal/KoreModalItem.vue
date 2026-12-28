<script setup lang="ts">
import { provide, useTemplateRef } from 'vue';
import { KORE_MODAL_INSTANCE, useModalHost, type ModalEntry } from '../../composables/modal';
import type { KoreModalGuard } from '../../composables/modal-layout';
import KoreModal from '../KoreModal.vue';

const props = defineProps<{ entry: ModalEntry }>();

const store = useModalHost();
const modal = useTemplateRef('modal');
let guard: KoreModalGuard | undefined;
/** Con qué se cierra, mientras `beforeClose` lo decide. */
let pending: { value: unknown } | null = null;

async function close(value?: unknown): Promise<boolean> {
    if (pending || !modal.value) return false;
    // `@click="close"` pasa el evento del ratón, que no es una respuesta.
    pending = { value: value instanceof Event ? undefined : value };
    try {
        return await modal.value.close();
    } finally {
        pending = null;
    }
}

provide(KORE_MODAL_INSTANCE, { close, beforeClose: (fn) => (guard = fn) });

const beforeClose: KoreModalGuard = (reason) => (guard ?? props.entry.options.beforeClose)?.(reason);
</script>

<template>
    <KoreModal
        ref="modal"
        v-bind="entry.options"
        :open="entry.open.value"
        :before-close="beforeClose"
        @update:open="store.settle(entry, pending?.value)"
        @closed="store.remove(entry)"
    >
        <component :is="entry.component" v-bind="entry.props" @close="close" />
    </KoreModal>
</template>
