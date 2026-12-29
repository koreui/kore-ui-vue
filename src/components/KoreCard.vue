<script setup lang="ts">
import { ChevronRight } from '@lucide/vue';
import { computed, useAttrs, useId, useTemplateRef } from 'vue';
import { useKeptFocus } from '../composables/kept-focus';
import { useLinkTag } from '../composables/link';
import { LOOSE_BUTTONS, useLook } from '../composables/look';
import { useLiveSlots } from '../composables/live-slots';
import { linkHref } from '../utils/table-values';
import KoreLoading from './KoreLoading.vue';
import KoreSkeletonCard from './KoreSkeletonCard.vue';

defineOptions({ inheritAttrs: false });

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

const has = useLiveSlots(slots);
const hasImage = computed(() => Boolean(props.image || has.image));
/**
 * El enlace es el título, estirado sobre la tarjeta; sin él, uno vacío que la cubre. Un
 * `<a>` que lo envolviera todo no puede llevar botones dentro, y un lector lo leería entero.
 */
const link = computed(() => linkHref(props.href));
const titleLink = computed(() => Boolean(link.value && props.title) && !has.header);
const coverLink = computed(() => Boolean(link.value) && !titleLink.value);

const attrs = useAttrs();
const isOwn = (name: string): boolean => /^(class|style|id|data-.*)$/.test(name);
const pick = (own: boolean) => Object.fromEntries(Object.entries(attrs).filter(([name]) => isOwn(name) === own));
/** Con `href`, lo que no es de la caja es del enlace: `download`, `rel`, `prefetch`, `method`… */
const boxAttrs = computed(() => (link.value ? pick(true) : attrs));
const linkAttrs = computed(() => pick(false));

const root = useTemplateRef<HTMLElement>('root');
useKeptFocus(root, () => props.loading);

const LINK = 'outline-none focus-visible:after:ring-[length:var(--kore-ring-width)] focus-visible:after:ring-kore-ring focus-visible:after:ring-inset after:absolute after:inset-0 after:rounded-[calc(var(--kore-radius-lg)-1px)]';
const headerId = useId();
const folds = computed(() => props.collapsible && Boolean(props.title) && !has.header);
const pad = computed(() => (padding.value ? 'px-6 py-4' : 'px-4 py-3'));
</script>

<template>
    <KoreSkeletonCard
        v-if="skeleton != null && skeleton !== false"
        v-bind="boxAttrs"
        :lines="typeof skeleton === 'number' ? skeleton : 3"
        :image="hasImage"
        :image-position="imagePosition"
        :header="Boolean(title || $slots.header)"
        :footer="Boolean($slots.footer)"
        :bordered
        :shadow
        :padding
    />
    <div
        v-else
        ref="root"
        v-bind="boxAttrs"
        :aria-busy="loading || undefined"
        :data-kore-motion="animated ? undefined : 'off'"
        class="relative overflow-hidden rounded-kore-lg bg-kore-surface"
        :class="[
            bordered && 'border border-kore-border',
            shadow && 'shadow-kore-sm',
            link && 'hover:shadow-kore-md kore-transition',
            hasImage && imagePosition === 'left' && 'flex',
        ]"
    >
        <component
            :is="linkTag(link, target)"
            v-if="coverLink"
            :href="link"
            :target
            :aria-labelledby="'aria-label' in attrs ? undefined : $slots.header || title ? headerId : bodyId"
            v-bind="linkAttrs"
            :class="LINK"
            :inert="loading || undefined"
        />
        <div v-if="hasImage && imagePosition !== 'bottom'" class="overflow-hidden" :class="imagePosition === 'left' && 'w-28 shrink-0 sm:w-48'">
            <slot name="image"><img :src="image" :alt="imageAlt" class="size-full object-cover" /></slot>
        </div>

        <div class="min-w-0" :class="imagePosition === 'left' && 'flex-1'" :inert="loading || undefined">
            <div v-if="title || $slots.header || $slots.action" class="flex items-start justify-between gap-4" :class="folds ? ['relative', pad] : [padding ? 'px-6 pt-6' : 'px-4 pt-4', !$slots.default && (padding ? 'pb-6' : 'pb-4')]">
                <div :id="headerId" class="min-w-0 flex-1 wrap-anywhere">
                    <slot name="header">
                        <component :is="titleAs" v-if="title" class="text-base font-semibold text-kore-fg">
                            <button
                                v-if="folds"
                                type="button"
                                :aria-expanded="open"
                                :aria-controls="bodyId"
                                class="flex w-full items-center gap-2 rounded-kore-sm text-start kore-focus after:absolute after:inset-0"
                                @click="open = !open"
                            >
                                <ChevronRight class="size-4 shrink-0 kore-transition-base" :class="open ? 'rotate-90' : 'rtl:rotate-180'" aria-hidden="true" />
                                {{ title }}
                            </button>
                            <component
                                :is="linkTag(link, target)"
                                v-else-if="titleLink"
                                :href="link"
                                :target
                                v-bind="linkAttrs"
                                :class="LINK"
                            >{{ title }}</component>
                            <template v-else>{{ title }}</template>
                        </component>
                        <p v-if="subtitle" class="mt-1 text-sm text-kore-muted-fg" :class="folds && 'ms-6'">{{ subtitle }}</p>
                    </slot>
                </div>
                <div v-if="$slots.action" class="relative z-10 flex shrink-0 items-center gap-2"><slot name="action" /></div>
            </div>

            <!-- Plegado mide cero pero sigue ahí: sin `inert`, el tabulador entraría. -->
            <div
                v-if="folds"
                :id="bodyId"
                class="grid transition-[grid-template-rows] kore-duration-slow"
                :class="open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'"
                :inert="!open || undefined"
            >
                <div class="overflow-hidden"><div v-if="$slots.default" class="wrap-break-word" :class="pad"><slot /></div></div>
            </div>
            <div v-else-if="$slots.default" :id="bodyId" class="wrap-break-word" :class="pad"><slot /></div>

            <div v-if="$slots.footer" class="relative z-10 border-t border-kore-border bg-kore-muted/30" :class="[pad, LOOSE_BUTTONS]"><slot name="footer" /></div>
        </div>

        <div v-if="hasImage && imagePosition === 'bottom'" class="overflow-hidden"><slot name="image"><img :src="image" :alt="imageAlt" class="h-auto w-full object-cover" /></slot></div>

        <KoreLoading v-if="loading" overlay />
    </div>
</template>
