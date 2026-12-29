<script setup lang="ts">
import { computed, getCurrentInstance, shallowRef, useSlots, type Component } from 'vue';
import { useLinkTag } from '../composables/link';
import { useKoreConfig, type KoreButtonVariant, type KoreColor, type KoreIconSource, type KoreSize } from '../config';
import { linkHref } from '../utils/table-values';
import KoreIcon from './KoreIcon.vue';
import KoreSpinner from './KoreSpinner.vue';

const props = withDefaults(
    defineProps<{
        label?: string;
        icon?: KoreIconSource;
        iconRight?: KoreIconSource;
        href?: string;
        target?: string;
        /** Con qué se pinta en lugar de un `<button>` o del enlace de `createKoreUi({ link })`. */
        as?: string | Component;
        size?: KoreSize;
        variant?: KoreButtonVariant;
        color?: KoreColor;
        loading?: boolean;
        disabled?: boolean;
        block?: boolean;
        type?: 'button' | 'submit' | 'reset';
        /**
         * Función al pulsar. Si devuelve una promesa, el botón se pone en carga y
         * no admite otra pulsación hasta que termine: evita el doble envío.
         */
        action?: (event: MouseEvent) => unknown;
        animated?: boolean;
    }>(),
    { type: 'button', animated: true },
);

const emit = defineEmits<{ actionError: [error: unknown] }>();

const config = useKoreConfig();
const slots = useSlots();
const instance = getCurrentInstance();
const running = shallowRef(false);
const isLoading = computed(() => props.loading || running.value);

/**
 * Un enlace no tiene `disabled`. Se corta en la fase de captura porque el `Link` de
 * Inertia pone sus propios oyentes en el mismo elemento, y se ejecutan antes.
 */
function block(event: Event): void {
    if (!isDisabled.value) return;
    const isKey = event instanceof KeyboardEvent;
    if (isKey && event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    event.stopImmediatePropagation();
}

async function onClick(event: MouseEvent): Promise<void> {
    if (isLoading.value) {
        // Tampoco envía el formulario ni llega a quien escucha `@click`.
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
    }
    if (!props.action) return;

    const resultado = props.action(event) as Promise<unknown> | undefined;
    if (typeof resultado?.then !== 'function') return;

    running.value = true;
    try {
        await resultado;
    } catch (error) {
        emit('actionError', error);
        // Sin nadie escuchando, que llegue al `errorHandler` de Vue y no se pierda.
        if (!instance?.vnode.props?.onActionError) throw error;
    } finally {
        running.value = false;
    }
}

// Las variantes que pintan el color COMO TEXTO usan el token `-text`: el color
// base está pensado para ser un fondo y sobre su propio tinte no llega a AA.
const COLORS: Record<KoreButtonVariant, Record<KoreColor, string>> = {
    solid: {
        primary: 'border-transparent bg-kore-primary text-kore-primary-fg shadow-kore-solid hover:bg-kore-primary-hover',
        secondary: 'border-kore-border bg-kore-secondary text-kore-secondary-fg hover:bg-kore-accent',
        destructive: 'border-transparent bg-kore-destructive text-kore-destructive-fg shadow-kore-solid hover:bg-kore-destructive-hover',
        success: 'border-transparent bg-kore-success text-kore-success-fg shadow-kore-solid hover:bg-kore-success-hover',
        warning: 'border-transparent bg-kore-warning text-kore-warning-fg shadow-kore-solid hover:bg-kore-warning-hover',
        info: 'border-transparent bg-kore-info text-kore-info-fg shadow-kore-solid hover:bg-kore-info-hover',
    },
    outline: {
        primary: 'border-kore-primary/45 text-kore-primary-text hover:bg-kore-primary/10 hover:border-kore-primary/70',
        secondary: 'border-kore-input bg-kore-field text-kore-fg shadow-kore-xs hover:bg-kore-muted hover:border-kore-input-hover',
        destructive: 'border-kore-destructive/45 text-kore-destructive-text hover:bg-kore-destructive/10 hover:border-kore-destructive/70',
        success: 'border-kore-success/45 text-kore-success-text hover:bg-kore-success/10 hover:border-kore-success/70',
        warning: 'border-kore-warning/55 text-kore-warning-text hover:bg-kore-warning/10 hover:border-kore-warning/80',
        info: 'border-kore-info/45 text-kore-info-text hover:bg-kore-info/10 hover:border-kore-info/70',
    },
    ghost: {
        primary: 'border-transparent text-kore-primary-text hover:bg-kore-primary/10',
        secondary: 'border-transparent text-kore-fg hover:bg-kore-muted',
        destructive: 'border-transparent text-kore-destructive-text hover:bg-kore-destructive/10',
        success: 'border-transparent text-kore-success-text hover:bg-kore-success/10',
        warning: 'border-transparent text-kore-warning-text hover:bg-kore-warning/10',
        info: 'border-transparent text-kore-info-text hover:bg-kore-info/10',
    },
    soft: {
        primary: 'border-transparent bg-kore-primary/10 text-kore-primary-text hover:bg-kore-primary/20',
        secondary: 'border-transparent bg-kore-secondary text-kore-secondary-fg hover:bg-kore-accent',
        destructive: 'border-transparent bg-kore-destructive/10 text-kore-destructive-text hover:bg-kore-destructive/20',
        success: 'border-transparent bg-kore-success/10 text-kore-success-text hover:bg-kore-success/20',
        warning: 'border-transparent bg-kore-warning/10 text-kore-warning-text hover:bg-kore-warning/20',
        info: 'border-transparent bg-kore-info/10 text-kore-info-text hover:bg-kore-info/20',
    },
    link: {
        primary: 'border-transparent text-kore-primary-text underline-offset-4 hover:underline',
        secondary: 'border-transparent text-kore-fg underline-offset-4 hover:underline',
        destructive: 'border-transparent text-kore-destructive-text underline-offset-4 hover:underline',
        success: 'border-transparent text-kore-success-text underline-offset-4 hover:underline',
        warning: 'border-transparent text-kore-warning-text underline-offset-4 hover:underline',
        info: 'border-transparent text-kore-info-text underline-offset-4 hover:underline',
    },
};

const SIZES = {
    sm: { base: 'text-xs py-1.5 gap-1', text: 'px-3', icon: 'px-1.5', svg: 'size-4 p-px' },
    md: { base: 'text-sm py-2 gap-1.5', text: 'px-4', icon: 'px-2', svg: 'size-5 p-0.5' },
    lg: { base: 'text-base py-2.5 gap-2', text: 'px-5', icon: 'px-2.5', svg: 'size-6 p-0.5' },
};

const linkTag = useLinkTag();
const url = computed(() => linkHref(props.href));
const tag = computed(() => props.as ?? (url.value ? linkTag(url.value, props.target) : 'button'));
const isDisabled = computed(() => props.disabled || isLoading.value);
const sizing = computed(() => SIZES[props.size ?? config.ui.size]);
// Un botón que solo lleva icono es cuadrado.
const iconOnly = computed(
    () =>
        !props.label &&
        !slots.default &&
        Boolean(props.icon || slots.icon || isLoading.value) &&
        !props.iconRight &&
        !slots.iconRight,
);

const classes = computed(() => [
    'inline-flex items-center justify-center border font-medium rounded-kore-md select-none whitespace-nowrap kore-transition kore-focus kore-press disabled:opacity-50 disabled:pointer-events-none',
    COLORS[props.variant ?? config.ui.button.variant][props.color ?? config.ui.button.color],
    sizing.value.base,
    iconOnly.value ? sizing.value.icon : sizing.value.text,
    props.block && 'w-full',
    isDisabled.value && 'opacity-50 pointer-events-none',
]);

const native = computed(() =>
    tag.value === 'button'
        ? // En carga no se deshabilita: el navegador le quitaría el foco y no se lo devolvería.
          { type: props.type, disabled: props.disabled, 'aria-disabled': isLoading.value && !props.disabled ? ('true' as const) : undefined }
        : {
              href: url.value,
              target: props.target,
              // Solo aquí: un <button> deshabilitado ya no emite eventos, y con dos
              // oyentes Vue descarta un clic que llegue en el milisegundo en que se pinta.
              onClickCapture: block,
              onMousedownCapture: block,
              onMouseupCapture: block,
              onKeydownCapture: block,
              onKeyupCapture: block,
              ...(isDisabled.value ? { 'aria-disabled': 'true' as const, tabindex: -1 } : {}),
          },
);
</script>

<template>
    <component
        :is="tag"
        v-bind="native"
        :class="classes"
        :aria-busy="isLoading ? 'true' : undefined"
        :data-kore-motion="animated ? undefined : 'off'"
        @click="onClick"
    >
        <KoreSpinner v-if="isLoading" :class="sizing.svg" />
        <slot v-else name="icon">
            <KoreIcon v-if="icon" :name="icon" :class="sizing.svg" />
        </slot>
        <span v-if="label">{{ label }}</span>
        <slot />
        <slot v-if="!isLoading" name="iconRight">
            <KoreIcon v-if="iconRight" :name="iconRight" :class="sizing.svg" />
        </slot>
    </component>
</template>
