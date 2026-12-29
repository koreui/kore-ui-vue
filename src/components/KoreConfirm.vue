<script setup lang="ts">
/** Dónde salen las preguntas de `useConfirm()`. Se pone UNA vez, en el layout. */
import { CircleCheck, CircleQuestionMark, CircleX, Info, TriangleAlert } from '@lucide/vue';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, useTemplateRef, watch } from 'vue';
import { useConfirmHost, type KoreConfirmOptions } from '../composables/confirm';
import { onNavigate } from '../composables/navigation';
import { useLiveSlots } from '../composables/live-slots';
import { useKoreConfig } from '../config';
import { replaceText } from '../utils/text';
import KoreConfirmScope from './confirm/KoreConfirmScope.vue';
import KoreButton from './KoreButton.vue';
import KoreIcon from './KoreIcon.vue';
import KoreInput from './KoreInput.vue';
import KoreModal from './KoreModal.vue';

const slots = defineSlots<{
    /** Entre el título y los botones, en lugar de la descripción. */
    default?(props: { options: KoreConfirmOptions; loading: boolean; error: string | null; confirm: () => void; cancel: () => void }): unknown;
}>();

const config = useKoreConfig();
const store = useConfirmHost();
const { current, open, busy, error, nested } = store;
const id = useId();
const host = Symbol('kore-confirm-host');

onMounted(() => store.attach(host));
onBeforeUnmount(() => store.detach(host));
onNavigate(store.cancelStale);

const TYPES = {
    question: { icon: CircleQuestionMark, badge: 'bg-kore-primary/10', color: 'text-kore-primary-text' },
    info: { icon: Info, badge: 'bg-kore-info/10', color: 'text-kore-info-text' },
    success: { icon: CircleCheck, badge: 'bg-kore-success/10', color: 'text-kore-success-text' },
    warning: { icon: TriangleAlert, badge: 'bg-kore-warning/10', color: 'text-kore-warning-text' },
    destructive: { icon: CircleX, badge: 'bg-kore-destructive/10', color: 'text-kore-destructive-text' },
} satisfies Record<NonNullable<KoreConfirmOptions['type']>, unknown>;

const options = computed(() => current.value?.options);
const look = computed(() => TYPES[options.value?.type ?? 'question']);
const dangerous = computed(() => options.value?.type === 'warning' || options.value?.type === 'destructive');
const has = useLiveSlots(slots);
const describedBy = computed(() => (options.value?.description || has.default ? `${id}-description` : undefined));

const written = ref('');
watch(current, () => (written.value = ''));
const locked = computed(() => Boolean(options.value?.requireText) && written.value.trim() !== options.value?.requireText?.trim());

const body = useTemplateRef('body');
const confirmButton = useTemplateRef('confirmButton');

async function confirm(): Promise<void> {
    if (locked.value) return;
    const hecho = store.accept();
    // El botón que tenía el foco se desactiva: que no se pierda fuera del diálogo.
    if (busy.value) body.value?.closest<HTMLElement>('[role="alertdialog"]')?.focus({ preventScroll: true });
    await hecho;
    if (!error.value) return;
    await nextTick();
    (confirmButton.value?.$el as HTMLElement | undefined)?.focus();
}

function onEnter(event: KeyboardEvent): void {
    if (event.key !== 'Enter' || event.isComposing) return;
    event.preventDefault();
    void confirm();
}
</script>

<template>
    <KoreModal
        :open="store.isActive(host) && open"
        role="alertdialog"
        :size="options?.size ?? config.confirm.size"
        :closable="false"
        :persistent="options?.persistent || busy"
        :close-on-escape="config.confirm.closeOnEscape"
        :close-on-click-away="config.confirm.closeOnClickAway"
        :aria-labelledby="`${id}-title`"
        :aria-describedby="describedBy"
        :aria-busy="busy ? 'true' : undefined"
        @update:open="store.cancel()"
        @closed="store.next()"
    >
        <div v-if="options" ref="body" class="wrap-anywhere">
            <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-full" :class="look.badge">
                <KoreIcon :name="options.icon ?? look.icon" size="xl" :class="look.color" />
            </div>

            <div class="mt-3 text-center sm:mt-5">
                <h2 :id="`${id}-title`" class="text-base font-semibold text-kore-fg">{{ options.title }}</h2>
                <div v-if="describedBy" :id="describedBy" class="mt-2 text-sm text-kore-muted-fg">
                    <slot :options :loading="busy" :error :confirm :cancel="store.cancel">{{ options.description }}</slot>
                </div>
            </div>

            <div v-if="options.requireText" class="mt-4">
                <KoreInput
                    v-model="written"
                    :label="replaceText(config.messages.vue.type_to_confirm, { text: options.requireText })"
                    :disabled="busy"
                    autocomplete="off"
                    autocapitalize="off"
                    spellcheck="false"
                    autofocus
                    @keydown="onEnter"
                />
            </div>

            <p v-if="error" role="alert" class="mt-4 text-center text-sm text-kore-destructive-text">{{ error }}</p>

            <!-- Si lo que se confirma no tiene vuelta atrás, un Enter de más debe cancelar. -->
            <div class="mt-5 flex flex-col-reverse gap-3 sm:mt-6 sm:flex-row sm:justify-center">
                <KoreButton
                    variant="outline"
                    color="secondary"
                    size="md"
                    class="w-full whitespace-normal! sm:w-auto"
                    :label="options.cancelText ?? config.messages.confirm.cancel"
                    :disabled="busy"
                    :autofocus="(dangerous && !options.requireText) || undefined"
                    @click="store.cancel()"
                />
                <KoreButton
                    ref="confirmButton"
                    variant="solid"
                    :color="dangerous ? 'destructive' : 'primary'"
                    size="md"
                    class="w-full whitespace-normal! sm:w-auto"
                    :label="options.confirmText ?? config.messages.confirm.confirm"
                    :loading="busy"
                    :disabled="locked"
                    :autofocus="(!dangerous && !options.requireText) || undefined"
                    @click="confirm"
                />
            </div>
        </div>
    </KoreModal>

    <KoreConfirmScope v-if="nested && store.isActive(host)" :store="nested">
        <KoreConfirm>
            <template v-if="$slots.default" #default="datos"><slot v-bind="datos" /></template>
        </KoreConfirm>
    </KoreConfirmScope>
</template>
