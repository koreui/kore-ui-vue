<script lang="ts">
import type { InjectionKey, Ref } from 'vue';

export type KoreAvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
export type KoreAvatarShape = 'circle' | 'square';
export const KORE_AVATARS: InjectionKey<{ size: Ref<KoreAvatarSize>; shape: Ref<KoreAvatarShape | undefined> }> = Symbol('kore-avatars');
</script>

<script setup lang="ts">
import { User } from '@lucide/vue';
import { computed, inject, onMounted, shallowRef, useTemplateRef, watch } from 'vue';
import { useKoreConfig, type KoreIconSource } from '../config';
import { crc32 } from '../utils/hash';
import { FILL, type KoreTone } from '../utils/palette';
import KoreIcon from './KoreIcon.vue';

const props = defineProps<{
    src?: string | null;
    /** De aquí salen las iniciales, su color y el texto alternativo. */
    name?: string;
    /** Otro texto alternativo. Vacío si el nombre ya está escrito al lado. */
    alt?: string;
    icon?: KoreIconSource;
    size?: KoreAvatarSize;
    shape?: KoreAvatarShape;
    /** El color de las iniciales. De fábrica, uno fijo para cada nombre. */
    color?: Exclude<KoreTone, 'secondary'>;
    presence?: 'online' | 'offline' | 'busy' | 'away';
    presencePulse?: boolean;
}>();

/** Otro contenido en lugar de las iniciales: `+3`. */
defineSlots<{ default?(): unknown }>();

const { ui, messages } = useKoreConfig();
const group = inject(KORE_AVATARS, null);
const image = useTemplateRef<HTMLImageElement>('image');

const size = computed(() => props.size ?? group?.size.value ?? 'md');
const shape = computed(() => props.shape ?? group?.shape.value ?? ui.avatar.shape);
const corners = computed(() => (shape.value === 'square' ? 'rounded-kore-md' : 'rounded-full'));

const BOX: Record<KoreAvatarSize, string> = {
    xs: 'size-6 text-[10px]', sm: 'size-8 text-xs', md: 'size-10 text-sm', lg: 'size-12 text-lg', xl: 'size-16 text-xl',
};
const ICON: Record<KoreAvatarSize, string> = { xs: 'size-3', sm: 'size-4', md: 'size-5', lg: 'size-6', xl: 'size-8' };
const DOT: Record<KoreAvatarSize, string> = { xs: 'size-1.5', sm: 'size-2', md: 'size-3', lg: 'size-3.5', xl: 'size-4' };
const PRESENCE = { online: 'success', offline: 'muted', busy: 'destructive', away: 'warning' } as const;
const COLOR = {
    primary: 'bg-kore-primary/20 text-kore-primary-text',
    success: 'bg-kore-success/20 text-kore-success-text',
    warning: 'bg-kore-warning/20 text-kore-warning-text',
    info: 'bg-kore-info/20 text-kore-info-text',
    destructive: 'bg-kore-destructive/20 text-kore-destructive-text',
    muted: 'bg-kore-muted text-kore-muted-fg',
};
const BY_NAME = ['primary', 'success', 'warning', 'info', 'destructive'] as const;

/** Lo que se ve como un carácter: una bandera o un emoji compuesto son varios códigos. */
const charactersOf = (word: string): string[] =>
    typeof Intl.Segmenter === 'undefined' ? Array.from(word) : Array.from(new Intl.Segmenter().segment(word), (s) => s.segment);

const initials = computed(() => {
    const words = props.name?.trim().split(/\s+/).filter(Boolean) ?? [];
    const first = (word?: string): string => {
        const [letter = ''] = charactersOf(word ?? '');
        const upper = letter.toUpperCase();
        // La mayúscula de «ß» son dos letras.
        return charactersOf(upper).length > 1 ? letter : upper;
    };
    return first(words[0]) + (words.length > 1 ? first(words.at(-1)) : '');
});
// Va sobre un fondo opaco: en un grupo se leerían las iniciales del de atrás.
const tint = computed(() => COLOR[props.color ?? (props.name ? BY_NAME[crc32(props.name) % BY_NAME.length]! : 'muted')]);
const text = computed(() => props.alt ?? props.name ?? '');

/** Una foto que no carga deja paso a las iniciales. */
const failed = shallowRef(false);
watch(() => props.src, () => (failed.value = false));
onMounted(() => {
    // Con SSR pudo fallar antes de que hubiera quien lo escuchara.
    if (image.value?.complete && image.value.naturalWidth === 0) failed.value = true;
});
</script>

<template>
    <span class="relative inline-flex shrink-0 bg-kore-surface" :class="[corners, BOX[size]]">
        <img v-if="src && !failed" ref="image" :src :alt="text" loading="lazy" decoding="async" class="size-full object-cover" :class="corners" @error="failed = true" />
        <span v-else class="flex size-full items-center justify-center font-medium select-none" :class="[corners, tint]">
            <slot>
                <span v-if="initials" aria-hidden="true">{{ initials }}</span>
                <KoreIcon v-else :name="icon ?? User" :class="ICON[size]" />
                <span v-if="text" class="sr-only">{{ text }}</span>
            </slot>
        </span>

        <span
            v-if="presence"
            class="absolute end-0 bottom-0 block ring-2 ring-kore-surface"
            :class="[DOT[size], FILL[PRESENCE[presence]], shape === 'square' ? 'rounded-kore-sm' : 'rounded-full']"
        >
            <span class="sr-only">{{ messages.ui[`presence_${presence}`] }}</span>
            <span v-if="presencePulse && presence === 'online'" class="absolute inset-0 rounded-full animate-ping kore-anim-suave opacity-75" :class="FILL.success" />
        </span>
    </span>
</template>
