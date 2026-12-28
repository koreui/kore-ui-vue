<script setup lang="ts">
import { ChevronRight } from '@lucide/vue';
import { computed, useId } from 'vue';
import { useLinkTag } from '../composables/link';
import { useLook } from '../composables/look';
import KoreLoading from './KoreLoading.vue';
import KoreSkeletonCard from './KoreSkeletonCard.vue';

const props = withDefaults(
    defineProps<{
        title?: string;
        subtitle?: string;
        image?: string;
        imageAlt?: string;
        imagePosition?: 'top' | 'left' | 'bottom';
        /** Toda la tarjeta lleva ahí. Los botones de `action` y `footer` siguen siendo suyos. */
        href?: string;
        target?: string;
        /** Se pliega pulsando el título. Usa `v-model:open`. */
        collapsible?: boolean;
        /** Un velo sobre lo que ya está pintado. */
        loading?: boolean;
        /** La silueta de lo que aún no ha llegado. Un número, sus líneas. */
        skeleton?: boolean | number;
        bordered?: boolean;
        shadow?: boolean;
        padding?: boolean;
        titleAs?: string;
        animated?: boolean;
    }>(),
    { imagePosition: 'top', imageAlt: '', titleAs: 'h3', bordered: undefined, shadow: undefined, padding: undefined, animated: true },
);

const slots = defineSlots<{ default?(): unknown; header?(): unknown; action?(): unknown; footer?(): unknown; image?(): unknown }>();
const open = defineModel<boolean>('open', { default: true });

const linkTag = useLinkTag();
const bodyId = useId();
const bordered = useLook('card', 'bordered', () => props.bordered, true);
const shadow = useLook('card', 'shadow', () => props.shadow, true);
const padding = useLook('card', 'padding', () => props.padding, true);

const hasImage = computed(() => Boolean(props.image || slots.image));
/**
 * Con título, el enlace es el título y se estira sobre la tarjeta. Un `<a>` que lo
 * envolviera todo no puede llevar botones dentro, y un lector lo leería entero.
 */
const wholeLink = computed(() => Boolean(props.href) && (!props.title || Boolean(slots.header)));
const stretched = computed(() => Boolean(props.href) && !wholeLink.value);
const folds = computed(() => props.collapsible && Boolean(props.title) && !slots.header);
const pad = computed(() => (padding.value ? 'px-6 py-4' : 'px-4 py-3'));
</script>

<template>
    <KoreSkeletonCard
        v-if="skeleton !== false"
        :lines="typeof skeleton === 'number' ? skeleton : 3"
        :image="hasImage"
        :image-position="imagePosition"
        :header="Boolean(title || $slots.header)"
        :footer="Boolean($slots.footer)"
        :bordered
        :shadow
        :padding
    />
    <component
        :is="wholeLink ? linkTag(href, target) : 'div'"
        v-else
        :href="wholeLink ? href : undefined"
        :target="wholeLink ? target : undefined"
        :aria-busy="loading || undefined"
        :data-kore-motion="animated ? undefined : 'off'"
        class="relative overflow-hidden rounded-kore-lg bg-kore-surface"
        :class="[
            bordered && 'border border-kore-border',
            shadow && 'shadow-kore-sm',
            href && 'hover:shadow-kore-md kore-transition',
            wholeLink && 'block kore-focus',
            hasImage && imagePosition === 'left' && 'flex',
        ]"
    >
        <div v-if="hasImage && imagePosition !== 'bottom'" class="overflow-hidden" :class="imagePosition === 'left' && 'w-28 shrink-0 sm:w-48'">
            <slot name="image"><img :src="image" :alt="imageAlt" class="size-full object-cover" /></slot>
        </div>

        <div class="min-w-0" :class="imagePosition === 'left' && 'flex-1'" :inert="loading || undefined">
            <div v-if="title || $slots.header || $slots.action" class="flex items-start justify-between gap-4" :class="folds ? pad : padding ? 'px-6 pt-6' : 'px-4 pt-4'">
                <div class="min-w-0 flex-1">
                    <slot name="header">
                        <component :is="titleAs" v-if="title" class="text-base font-semibold text-kore-fg">
                            <button
                                v-if="folds"
                                type="button"
                                :aria-expanded="open"
                                :aria-controls="bodyId"
                                class="flex w-full items-center gap-2 rounded-kore-sm text-start kore-focus"
                                @click="open = !open"
                            >
                                <ChevronRight class="size-4 shrink-0 kore-transition-base" :class="open ? 'rotate-90' : 'rtl:rotate-180'" aria-hidden="true" />
                                {{ title }}
                            </button>
                            <component
                                :is="linkTag(href, target)"
                                v-else-if="stretched"
                                :href
                                :target
                                class="outline-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:after:ring-[length:var(--kore-ring-width)] focus-visible:after:ring-kore-ring focus-visible:after:ring-inset"
                            >{{ title }}</component>
                            <template v-else>{{ title }}</template>
                        </component>
                        <p v-if="subtitle" class="mt-1 text-sm text-kore-muted-fg" :class="folds && 'ms-6'">{{ subtitle }}</p>
                    </slot>
                </div>
                <div v-if="$slots.action" class="relative z-10 shrink-0"><slot name="action" /></div>
            </div>

            <!-- Plegado mide cero pero sigue ahí: sin `inert`, el tabulador entraría. -->
            <div
                v-if="folds"
                :id="bodyId"
                class="grid transition-[grid-template-rows] kore-duration-slow"
                :class="open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'"
                :inert="!open || undefined"
            >
                <div class="overflow-hidden"><div v-if="$slots.default" :class="pad"><slot /></div></div>
            </div>
            <div v-else-if="$slots.default" :class="pad"><slot /></div>

            <div v-if="$slots.footer" class="relative z-10 border-t border-kore-border bg-kore-muted/30" :class="pad"><slot name="footer" /></div>
        </div>

        <div v-if="hasImage && imagePosition === 'bottom'" class="overflow-hidden"><slot name="image"><img :src="image" :alt="imageAlt" class="h-auto w-full object-cover" /></slot></div>

        <KoreLoading v-if="loading" overlay />
    </component>
</template>
