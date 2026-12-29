<script setup lang="ts">
import { computed, normalizeClass, useAttrs } from 'vue';
import { useKoreConfig, type KoreColor, type KoreIconSource } from '../config';

const props = withDefaults(
    defineProps<{
        /** Componente de icono, o el nombre con el que se registró en `createKoreUi({ icons })`. */
        name: KoreIconSource;
        size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl';
        color?: KoreColor | 'muted';
        animation?: 'spin' | 'pulse' | 'bounce' | 'ping';
        error?: boolean;
        label?: string;
        labelPosition?: 'left' | 'right';
        strokeWidth?: number | string;
    }>(),
    { labelPosition: 'right' },
);

defineOptions({ inheritAttrs: false });

const config = useKoreConfig();
const attrs = useAttrs();

const SIZES = { xs: 'size-3', sm: 'size-3.5', md: 'size-4', lg: 'size-5', xl: 'size-6', '2xl': 'size-8' };
const COLORS = {
    primary: 'text-kore-primary-text',
    secondary: 'text-kore-secondary-fg',
    success: 'text-kore-success-text',
    warning: 'text-kore-warning-text',
    destructive: 'text-kore-destructive-text',
    info: 'text-kore-info-text',
    muted: 'text-kore-muted-fg',
};
const ANIMATIONS = { spin: 'animate-spin', pulse: 'animate-pulse', bounce: 'animate-bounce', ping: 'animate-ping' };

const component = computed(() => {
    if (typeof props.name !== 'string') return props.name;

    const registrado = config.icons[props.name];
    if (!registrado && process.env.NODE_ENV !== 'production') {
        console.warn(`[kore-ui] El icono «${props.name}» no está registrado. Pásalo en createKoreUi({ icons }) o como componente.`);
    }
    return registrado ?? null;
});

/** Una clase de tamaño manda sobre el de fábrica: con las dos ganaría la que vaya después en el CSS. */
const size = computed(() => (props.size || !/(^|\s)(size|w|h)-/.test(normalizeClass(attrs.class)) ? SIZES[props.size ?? config.ui.icon.size ?? config.ui.size] : undefined));

const svgAttrs = computed(() => ({
    // Decorativo salvo que el consumidor le ponga nombre.
    'aria-hidden': 'aria-label' in attrs ? undefined : ('true' as const),
    ...(props.strokeWidth ? { 'stroke-width': props.strokeWidth } : {}),
    ...attrs,
    class: [
        size.value,
        props.error ? COLORS.destructive : props.color && COLORS[props.color],
        props.animation && ANIMATIONS[props.animation],
        attrs.class,
    ],
}));
</script>

<template>
    <span v-if="label" class="inline-flex items-center gap-1.5">
        <span v-if="labelPosition === 'left'">{{ label }}</span>
        <component :is="component" v-if="component" v-bind="svgAttrs" />
        <span v-if="labelPosition !== 'left'">{{ label }}</span>
    </span>
    <component :is="component" v-else-if="component" v-bind="svgAttrs" />
</template>
