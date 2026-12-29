<script setup lang="ts">
import { Check, Eye, EyeOff, X } from '@lucide/vue';
import { computed, shallowRef, useAttrs, useId, useTemplateRef } from 'vue';
import { CONTROL_ICON_SIZE, type KoreFieldProps } from '../composables/field';
import { passwordLevel, passwordRules, type KorePasswordRule } from '../composables/password';
import { useKoreConfig, type KoreIconSource } from '../config';
import KoreInput from './KoreInput.vue';

const props = withDefaults(
    defineProps<
        KoreFieldProps & {
            icon?: KoreIconSource;
            /** Botón para ver lo escrito. */
            toggleable?: boolean;
            /** Medidor de seguridad. */
            strength?: boolean;
            /** Longitud mínima que pide el medidor. */
            minLength?: number;
            /** Lista de reglas bajo el medidor. */
            showRules?: boolean;
            /** Sustituyen a las cinco de fábrica. */
            rules?: KorePasswordRule[];
        }
    >(),
    // `undefined`: sin declararla, Vue la daría por `false` y nunca se leería la configuración.
    { toggleable: undefined, strength: undefined, showRules: true, showError: true, animated: true },
);

defineOptions({ inheritAttrs: false });

const model = defineModel<string | null>();

const config = useKoreConfig();
const attrs = useAttrs();
const field = useTemplateRef('field');
const rulesId = `kore-${useId()}-rules`;

const visible = shallowRef(false);
const capsLock = shallowRef(false);

const toggleable = computed(() => props.toggleable ?? config.form.password.toggleable);
const measured = computed(() => props.strength ?? config.form.password.strength);
const value = computed(() => model.value ?? '');
const size = computed(() => props.size ?? config.form.size);

const rules = computed(() =>
    (props.rules ?? passwordRules(config.messages.form, props.minLength ?? config.form.password.minLength)).map((rule) => ({
        ...rule,
        passed: rule.test(value.value),
    })),
);
const passed = computed(() => rules.value.filter((rule) => rule.passed).length);
const level = computed(() => passwordLevel(passed.value, rules.value.length));
const valid = computed(() => passed.value === rules.value.length);

const LEVEL_BAR = ['bg-kore-muted', 'bg-kore-destructive', 'bg-kore-warning', 'bg-kore-info', 'bg-kore-success'];
const LEVEL_TEXT = ['text-kore-muted-fg', 'text-kore-destructive-text', 'text-kore-warning-text', 'text-kore-info-text', 'text-kore-success-text'];
const levelLabel = computed(() => {
    const m = config.messages.form;
    return ['', m.password_weak, m.password_fair, m.password_good, m.password_strong][level.value];
});

const metered = computed(() => measured.value && value.value !== '');
const describedBy = computed(
    () => [attrs['aria-describedby'], metered.value && props.showRules && rulesId].filter(Boolean).join(' ') || undefined,
);

function onKey(event: KeyboardEvent): void {
    capsLock.value = event.getModifierState?.('CapsLock') ?? false;
}

defineExpose({
    focus: () => field.value?.focus(),
    select: () => field.value?.select(),
    /** De 0 a 4. */
    level,
    /** Se cumplen todas las reglas. */
    valid,
});
</script>

<template>
    <KoreInput
        ref="field"
        v-model="model"
        :type="visible ? 'text' : 'password'"
        :autocomplete="measured ? 'new-password' : 'current-password'"
        autocapitalize="off"
        spellcheck="false"
        v-bind="$attrs"
        :label
        :hint
        :name
        :id
        :error
        :size
        :icon
        :disabled
        :readonly
        :required
        :show-error
        :animated
        :aria-describedby="describedBy"
        @keydown="onKey"
        @keyup="onKey"
        @blur="capsLock = false"
    >
        <template v-if="toggleable" #end>
            <button
                type="button"
                :aria-label="visible ? config.messages.form.password_hide : config.messages.form.password_show"
                class="relative after:absolute after:-inset-y-1.5 after:-left-0.5 after:-right-1.5 rounded-kore-sm text-kore-muted-fg hover:text-kore-fg kore-transition kore-focus"
                @click="visible = !visible"
            >
                <component :is="visible ? EyeOff : Eye" :class="CONTROL_ICON_SIZE[size]" aria-hidden="true" />
            </button>
        </template>

        <template #below>
            <!-- Siempre presentes: una región que aparece ya llena no se anuncia. -->
            <div role="status">
                <p v-if="capsLock" class="mt-1 text-xs text-kore-warning-text">{{ config.messages.vue.caps_lock }}</p>
            </div>
            <p v-if="measured" role="status" class="sr-only">{{ metered ? `${config.messages.vue.strength} ${levelLabel}` : '' }}</p>

            <div v-if="metered" data-kore-strength class="mt-2 space-y-2">
                <div class="flex gap-1" aria-hidden="true">
                    <div v-for="i in 4" :key="i" class="h-1.5 flex-1 rounded-full kore-transition-slow" :class="i <= level ? LEVEL_BAR[level] : 'bg-kore-muted'" />
                </div>
                <p aria-hidden="true" class="text-xs font-medium" :class="LEVEL_TEXT[level]">{{ levelLabel }}</p>
                <ul v-if="showRules" :id="rulesId" class="space-y-1">
                    <li v-for="rule in rules" :key="rule.id" class="flex items-center gap-1.5 text-xs" :class="rule.passed ? 'text-kore-success-text' : 'text-kore-muted-fg'">
                        <component :is="rule.passed ? Check : X" class="size-3 shrink-0" aria-hidden="true" />
                        <span>{{ rule.label }}<span class="sr-only">, {{ rule.passed ? config.messages.vue.rule_passed : config.messages.vue.rule_pending }}</span></span>
                    </li>
                </ul>
            </div>
        </template>
    </KoreInput>
</template>
