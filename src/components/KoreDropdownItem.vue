<script setup lang="ts">
import { Check } from '@lucide/vue';
import { computed, inject } from 'vue';
import { useLinkTag } from '../composables/link';
import type { KoreColor, KoreIconSource } from '../config';
import { KORE_MENU } from './KoreDropdown.vue';
import KoreIcon from './KoreIcon.vue';

const props = withDefaults(
    defineProps<{
        icon?: KoreIconSource;
        label?: string;
        description?: string;
        href?: string;
        target?: string;
        disabled?: boolean;
        color?: Exclude<KoreColor, 'secondary'>;
        /** El atajo de teclado que se enseña a la derecha. Solo lo enseña. */
        shortcut?: string;
        /** El menú sigue abierto al pulsarla. De fábrica, solo las que se marcan. */
        keepOpen?: boolean;
    }>(),
    { keepOpen: undefined },
);

/** Con `v-model:checked`, la opción se marca y se desmarca. */
const checked = defineModel<boolean | undefined>('checked', { default: undefined });

const COLORS = {
    primary: 'text-kore-primary-text',
    success: 'text-kore-success-text',
    warning: 'text-kore-warning-text',
    destructive: 'text-kore-destructive-text',
    info: 'text-kore-info-text',
};

const menu = inject(KORE_MENU, null);
const linkTag = useLinkTag();
const tag = computed(() => (props.href ? (props.disabled ? 'a' : linkTag(props.href, props.target)) : 'button'));

function onClick(event: MouseEvent): void {
    if (props.disabled) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
    }
    const isCheckable = checked.value !== undefined;
    if (isCheckable) checked.value = !checked.value;
    if (!(props.keepOpen ?? isCheckable)) menu?.close();
}
</script>

<template>
    <component
        :is="tag"
        :role="checked === undefined ? 'menuitem' : 'menuitemcheckbox'"
        :aria-checked="checked"
        :href="disabled ? undefined : href"
        :target
        :type="tag === 'button' ? 'button' : undefined"
        :disabled="(tag === 'button' && disabled) || undefined"
        :aria-disabled="disabled || undefined"
        tabindex="-1"
        class="kore-option flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-sm pointer-coarse:py-2.5"
        :class="disabled ? 'cursor-not-allowed text-kore-muted-fg opacity-50' : [color ? COLORS[color] : 'text-kore-fg', 'hover:bg-kore-accent focus:bg-kore-accent']"
        @click="onClick"
    >
        <span v-if="checked !== undefined" class="size-4 shrink-0"><Check v-if="checked" class="size-4" aria-hidden="true" /></span>
        <KoreIcon v-if="icon" :name="icon" size="md" class="shrink-0" :class="!color && 'text-kore-muted-fg'" />
        <span class="min-w-0 flex-1">
            <span v-if="label" class="block">{{ label }}</span>
            <slot />
            <span v-if="description" class="block text-xs text-kore-muted-fg">{{ description }}</span>
        </span>
        <span v-if="shortcut" class="ml-4 shrink-0 text-xs text-kore-muted-fg">{{ shortcut }}</span>
    </component>
</template>
