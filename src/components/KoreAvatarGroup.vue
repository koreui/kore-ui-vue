<script lang="ts">
export interface KoreAvatarItem {
    name?: string;
    src?: string | null;
}
</script>

<script setup lang="ts">
import { computed, provide } from 'vue';
import { useKoreConfig } from '../config';
import KoreAvatar, { KORE_AVATARS, type KoreAvatarShape, type KoreAvatarSize } from './KoreAvatar.vue';

const props = withDefaults(
    defineProps<{
        /** El de todos los avatares del grupo. */
        size?: KoreAvatarSize;
        shape?: KoreAvatarShape;
        items?: readonly KoreAvatarItem[];
        /** Cuántos de `items` se ven. Los demás se cuentan: `+3`. */
        max?: number;
        /** Cuántos hay en realidad, si `items` no los trae todos. */
        total?: number;
        label?: string;
    }>(),
    { size: 'md' },
);

defineSlots<{ default?(): unknown; overflow?(props: { count: number }): unknown }>();

const { ui } = useKoreConfig();
const SPACING: Record<KoreAvatarSize, string> = { xs: '-space-x-1.5', sm: '-space-x-2', md: '-space-x-3', lg: '-space-x-4', xl: '-space-x-5' };

const shown = computed(() => (props.max === undefined ? (props.items ?? []) : (props.items ?? []).slice(0, props.max)));
const hidden = computed(() => (props.items ? Math.max(props.total ?? 0, props.items.length) - shown.value.length : 0));

provide(KORE_AVATARS, { size: computed(() => props.size), shape: computed(() => props.shape) });
</script>

<template>
    <div
        role="group"
        :aria-label="label"
        class="flex items-center rtl:space-x-reverse [&>*]:ring-2 [&>*]:ring-kore-surface"
        :class="[SPACING[size], (shape ?? ui.avatar.shape) === 'square' ? '[&>*]:rounded-kore-md' : '[&>*]:rounded-full']"
    >
        <KoreAvatar v-for="(item, i) in shown" :key="i" :name="item.name" :src="item.src" />
        <slot />
        <div v-if="hidden > 0 || (!items && $slots.overflow)" class="relative z-0">
            <slot name="overflow" :count="hidden"><KoreAvatar color="muted">+{{ hidden }}</KoreAvatar></slot>
        </div>
    </div>
</template>
