<!-- El velo de página completa. Una vez, en el layout; se abre con `usePageLoading()`. -->
<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue';
import { useLayer } from '../composables/layers';
import { pushModal, removeModal } from '../composables/modal-inert';
import { KORE_PAGE_LOADING } from '../composables/page-loading';
import { vShown } from '../composables/shown';
import { useKoreConfig } from '../config';
import { focusedOrPressed } from '../utils/pointer-mode';
import { lockScroll, unlockScroll } from '../utils/scroll-lock';
import KoreLoading from './KoreLoading.vue';

const props = withDefaults(
    defineProps<{
        /** Para abrirlo sin `usePageLoading()`. */
        open?: boolean;
        type?: 'spinner' | 'dots' | 'pulse';
        blur?: boolean;
        text?: string;
    }>(),
    { blur: undefined },
);

const { ui, messages } = useKoreConfig();
const store = inject(KORE_PAGE_LOADING, null);
const root = useTemplateRef<HTMLElement>('root');
const mounted = shallowRef(false);
const lockKey = Symbol('kore-page-loading');
let previous: HTMLElement | null = null;

const visible = computed(() => props.open || Boolean(store?.requests.length));
const text = computed(() => store?.requests.at(-1)?.text ?? props.text ?? ui.pageLoading.text);

// Tapa la página: Escape no debe cerrar el modal que haya debajo.
const layer = useLayer((event) => event.preventDefault(), 'modal');

function cover(): void {
    const active = focusedOrPressed();
    previous = active instanceof HTMLElement ? active : null;
    layer.open();
    lockScroll(lockKey);
    pushModal(root.value!);
}

function uncover(): void {
    layer.close();
    unlockScroll(lockKey);
    if (root.value) removeModal(root.value);
    // Lo que queda `inert` pierde el foco, y el navegador no lo devuelve.
    if (previous?.isConnected && document.activeElement === document.body) previous.focus({ preventScroll: true });
    previous = null;
}

onMounted(() => (mounted.value = true));
watch([visible, mounted], ([now, ready], [before, wasReady]) => {
    const was = before && wasReady;
    if (now && ready && !was) cover();
    else if (!now && was) uncover();
}, { flush: 'post' });
onBeforeUnmount(() => {
    if (visible.value && mounted.value) uncover();
});
</script>

<template>
    <Teleport v-if="mounted" to="body">
        <div ref="root" data-kore-layer>
            <div
                v-shown="visible"
                class="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-kore-surface/80 kore-fade"
                :class="(blur ?? ui.pageLoading.blur) && 'backdrop-blur-sm'"
                :style="{ zIndex: layer.z.value }"
                data-kore-page-loading
            >
                <KoreLoading :type="type ?? ui.pageLoading.type" size="lg" :announce="false" />
                <p v-if="text" class="mt-3 text-sm font-medium text-kore-muted-fg" aria-hidden="true">{{ text }}</p>
            </div>
            <!-- Fuera del velo: una región que aparece ya escrita no se anuncia. -->
            <p role="status" aria-live="assertive" class="sr-only">{{ visible ? (text ?? messages.ui.loading) : '' }}</p>
        </div>
    </Teleport>
</template>
