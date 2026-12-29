<script setup lang="ts">
import { ChevronDown } from '@lucide/vue';
import { computed, inject, nextTick, ref, useId, useTemplateRef, watch } from 'vue';
import { useInvalidReveal, useLazyPanel, type KoreLazy } from '../composables/lazy-panel';
import type { KoreIconSource } from '../config';
import { KORE_ACCORDION, type KoreAccordionId } from './KoreAccordion.vue';
import KoreIcon from './KoreIcon.vue';

const props = defineProps<{
    /** Con el que aparece en el `v-model` del acordeón. */
    id?: KoreAccordionId;
    title?: string;
    icon?: KoreIconSource;
    disabled?: boolean;
    /** Nace abierto. Con `v-model` en el acordeón, manda el modelo. */
    open?: boolean;
    lazy?: KoreLazy;
}>();

defineSlots<{ default?(): unknown; title?(props: { open: boolean }): unknown }>();

const base = useId();
const id = computed(() => props.id ?? base);
const accordion = inject(KORE_ACCORDION, null);
/** Suelto, sin acordeón, se abre y se cierra por su cuenta. */
const own = ref(props.open);
if (props.open) accordion?.seed(id.value);

const isOpen = computed(() => accordion?.isOpen(id.value) ?? own.value);
const isRendered = useLazyPanel(() => props.lazy, () => isOpen.value);

/** Con `lazy="unmount"`, el contenido no se quita hasta que el panel termina de cerrarse. */
const panel = useTemplateRef('panel');
const isLeaving = ref(false);
let turn = 0;
watch(isOpen, async (now) => {
    const mine = ++turn;
    isLeaving.value = !now && props.lazy === 'unmount';
    if (!isLeaving.value) return;
    await nextTick();
    await Promise.allSettled(panel.value?.getAnimations?.().map((animation) => animation.finished) ?? []);
    if (mine === turn) isLeaving.value = false;
});

const onInvalid = useInvalidReveal(() => isOpen.value, toggle);

function toggle(): void {
    if (accordion) accordion.toggle(id.value);
    else own.value = !own.value;
}
</script>

<template>
    <div :class="accordion?.variant.value === 'separated' && 'overflow-hidden rounded-kore-lg border border-kore-border bg-kore-surface shadow-kore-xs'">
        <component :is="`h${accordion?.headingLevel.value ?? 3}`" class="flex">
            <button
                :id="`${base}-header`"
                type="button"
                class="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium text-kore-fg kore-transition kore-focus-inset hover:bg-kore-muted/60 aria-expanded:bg-kore-muted/40 disabled:cursor-not-allowed disabled:opacity-50"
                :aria-expanded="isOpen"
                :aria-controls="`${base}-panel`"
                :disabled
                @click="toggle"
            >
                <span class="flex min-w-0 flex-1 items-center gap-2">
                    <KoreIcon v-if="icon" :name="icon" size="md" class="shrink-0 text-kore-muted-fg" />
                    <span class="min-w-0"><slot name="title" :open="isOpen">{{ title }}</slot></span>
                </span>
                <ChevronDown class="size-4 shrink-0 text-kore-muted-fg kore-transition-base" :class="isOpen && 'rotate-180'" aria-hidden="true" />
            </button>
        </component>

        <!-- `inert`: con cero de alto sigue ahí, y el tabulador entraría en lo que no se ve. -->
        <div
            :id="`${base}-panel`"
            ref="panel"
            role="region"
            :aria-labelledby="`${base}-header`"
            class="grid transition-[grid-template-rows] kore-duration-slow"
            :class="isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'"
            :inert="!isOpen || undefined"
            @invalid.capture="onInvalid"
        >
            <div class="overflow-hidden">
                <div v-if="isRendered || isLeaving" class="px-4 pt-1 pb-3 text-sm text-kore-muted-fg"><slot /></div>
            </div>
        </div>
    </div>
</template>
