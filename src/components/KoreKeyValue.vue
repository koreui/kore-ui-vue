<script lang="ts">
export type { KorePair } from '../utils/pairs';
</script>

<script setup lang="ts" generic="F extends 'object' | 'list' = 'object'">
import { GripVertical, Plus } from '@lucide/vue';
import { computed, shallowRef, useId, useTemplateRef, type PropType } from 'vue';
import { useKoreErrors } from '../composables/errors';
import { CONTROL_SIZE, useField, type KoreFieldProps } from '../composables/field';
import { useReorder } from '../composables/reorder';
import { useRows } from '../composables/rows';
import { useKoreConfig } from '../config';
import { parsePairs, toObject, toPairs, withKey, type KorePair } from '../utils/pairs';
import { equalPlain } from '../utils/plain';
import { replaceText } from '../utils/text';
import RowActions from './form/RowActions.vue';
import KoreButton from './KoreButton.vue';
import KoreField from './KoreField.vue';

type Model = NoInfer<F extends 'list' ? KorePair[] : Record<string, string>>;

const props = withDefaults(
    defineProps<
        KoreFieldProps & {
            /**
             * `object` guarda `{ clave: valor }`. `list` guarda `[{ key, value }]`: conserva
             * el orden también con claves numéricas y admite claves repetidas.
             */
            format?: F;
            keyPlaceholder?: string;
            valuePlaceholder?: string;
            addLabel?: string;
            addable?: boolean;
            deletable?: boolean;
            reorderable?: boolean;
            max?: number;
            /** Claves que se sugieren al escribir. */
            suggestions?: readonly string[];
        }
    >(),
    { addable: true, deletable: true, showError: true, animated: true },
);

defineOptions({ inheritAttrs: false });

/** Al leer acepta los dos formatos; al escribir, el de `format`. */
const model = defineModel({ type: null as unknown as PropType<Model | null>, default: undefined });

const config = useKoreConfig();
const { fieldId, size, errorMessage, hasError, describedBy, motion } = useField(props);
const errorOf = useKoreErrors();
const listId = useId();
const root = useTemplateRef<HTMLElement>('root');
const list = useTemplateRef<HTMLElement>('list');
const sentinel = useTemplateRef<HTMLElement>('sentinel');

const locked = computed(() => Boolean(props.disabled || props.readonly));
const isList = computed(() => props.format === 'list');

const blank = (): KorePair => ({ key: '', value: '' });
const output = (pairs: KorePair[]) => (isList.value ? withKey(pairs) : toObject(pairs));
/** El orden de las claves también cuenta. */
const same = (a: KorePair[], b: KorePair[]): boolean => equalPlain(toPairs(output(a)), toPairs(output(b)));

/** Siempre hay una fila donde escribir. */
function read(): KorePair[] {
    const pairs = toPairs(model.value);
    return pairs.length ? pairs : [blank()];
}

const { rows, count, canAdd, announcement, add, insert, remove, move, focusRow } = useRows<KorePair>({
    root, list, sentinel, read, same, blank,
    write: (pairs) => (model.value = output(pairs) as Model),
    synced: (pairs) => same(pairs, read()),
    min: () => 0,
    max: () => props.max,
});
const reorder = useReorder({ list, count: () => count.value, enabled: () => !locked.value, move });

async function removeRow(index: number): Promise<void> {
    if (rows.length > 1) return remove(index);
    rows[0]!.data = blank();
    focusRow(0);
}

const sent = computed(() => {
    const pairs = withKey(rows.map((r) => r.data));
    if (!isList.value) return Object.entries(toObject(pairs)).map(([key, value]) => ({ name: `${props.name}[${key}]`, value }));
    return pairs.flatMap((p, i) => [
        { name: `${props.name}.${i}.key`, value: p.key },
        { name: `${props.name}.${i}.value`, value: p.value },
    ]);
});

// ── Avisos por fila ─────────────────────────────────────────────────────────

/** La fila en la que se está escribiendo no avisa hasta salir de ella. */
const editing = shallowRef<number | null>(null);

function onFocusout(event: FocusEvent, id: number): void {
    const row = event.currentTarget as HTMLElement;
    if (editing.value === id && !row.contains(event.relatedTarget as Node | null)) editing.value = null;
}

interface Problem {
    text: string;
    /** Cuál de los dos campos se marca. */
    at: 'key' | 'value';
}

function serverProblem(index: number, key: string): Problem | null {
    if (!props.name || !props.showError) return null;
    const find = (path: string | number, at: Problem['at']): Problem | null => {
        const text = errorOf(`${props.name}.${path}`);
        return text ? { text, at } : null;
    };
    // Un mapa solo tiene errores de valor: `meta.origen`.
    if (!isList.value) return key ? find(key, 'value') : null;
    // En el servidor no están las filas sin clave: la posición se cuenta sin ellas.
    const sentAt = rows.slice(0, index).filter((r) => r.data.key.trim()).length;
    return key ? (find(`${sentAt}.key`, 'key') ?? find(`${sentAt}.value`, 'value')) : null;
}

const problems = computed(() =>
    rows.map(({ id, data }, index): Problem | null => {
        const key = data.key.trim();
        const server = serverProblem(index, key);
        if (server || editing.value === id || locked.value) return server;
        if (!key) return data.value ? { text: config.messages.vue.key_missing, at: 'key' } : null;
        const repeated = !isList.value && rows.some((r, i) => i < index && r.data.key.trim() === key);
        return repeated ? { text: config.messages.vue.key_duplicate, at: 'key' } : null;
    }),
);

// ── Pegar ───────────────────────────────────────────────────────────────────

/** Pegar un `.env`, unas cabeceras o un JSON en una fila vacía crea una fila por par. */
function onPaste(event: ClipboardEvent, index: number): void {
    const row = rows[index]!;
    if (locked.value || row.data.key || row.data.value) return;
    const pairs = parsePairs(event.clipboardData?.getData('text') ?? '');
    if (!pairs || (pairs.length > 1 && !props.addable)) return;
    event.preventDefault();
    row.data = pairs[0]!;
    void insert(index + 1, pairs.slice(1), false).then(() => focusRow(Math.min(index + pairs.length, rows.length) - 1));
}

defineExpose({ add: (pair?: Partial<KorePair>): Promise<void> => add(pair), remove: removeRow, move, focus: (index = 0): void => focusRow(index) });
</script>

<template>
    <KoreField :label :hint :error-message :field-id :required :labelable="false" :data-kore-motion="motion" @label-click="focusRow(0)">
        <fieldset
            :id="fieldId"
            v-bind="$attrs"
            ref="root"
            class="min-w-0 space-y-2"
            :class="disabled && 'opacity-60'"
            :disabled
            :aria-labelledby="label ? `${fieldId}-label` : ($attrs['aria-labelledby'] as string | undefined)"
            :aria-describedby="describedBy"
        >
            <template v-if="name">
                <input v-for="s in sent" :key="s.name" type="hidden" :name="s.name" :value="s.value" :form="($attrs.form as string | undefined)" />
            </template>
            <span ref="sentinel" hidden>
                <input type="checkbox" hidden disabled data-kore-sentinel aria-hidden="true" :name :form="($attrs.form as string | undefined)" />
            </span>
            <datalist v-if="suggestions?.length" :id="listId"><option v-for="s in suggestions" :key="s" :value="s" /></datalist>

            <div ref="list" role="list" class="space-y-2">
                <div
                    v-for="({ id, data }, index) in rows"
                    :key="id"
                    role="listitem"
                    :class="reorder.drag.value && reorder.drag.value.from !== index && 'transition-transform kore-duration-fast'"
                    :style="reorder.styleOf(index)"
                    @focusin="editing = id"
                    @focusout="onFocusout($event, id)"
                >
                    <div class="flex items-center gap-2">
                        <button
                            v-if="reorderable && !locked"
                            type="button"
                            data-kore-grip
                            class="kore-grip touch-none pointer-coarse:size-9"
                            :aria-label="replaceText(config.messages.vue.reorder_row, { n: index + 1 })"
                            @pointerdown="reorder.onPointerdown($event, index)"
                            @keydown="reorder.onKeydown($event, index)"
                        >
                            <GripVertical class="size-4" aria-hidden="true" />
                        </button>
                        <input
                            v-model="data.key"
                            type="text"
                            autocapitalize="off"
                            autocomplete="off"
                            spellcheck="false"
                            class="w-full min-w-0 kore-control"
                            :class="CONTROL_SIZE[size]"
                            :list="suggestions?.length ? listId : undefined"
                            :placeholder="keyPlaceholder ?? config.messages.ui.key"
                            :aria-label="`${keyPlaceholder ?? config.messages.ui.key} ${index + 1}`"
                            :aria-invalid="hasError || problems[index]?.at === 'key' ? 'true' : undefined"
                            :aria-describedby="problems[index]?.at === 'key' ? `${listId}-${id}` : undefined"
                            :readonly
                            @paste="onPaste($event, index)"
                        />
                        <input
                            v-model="data.value"
                            type="text"
                            autocapitalize="off"
                            autocomplete="off"
                            spellcheck="false"
                            class="w-full min-w-0 kore-control"
                            :class="CONTROL_SIZE[size]"
                            :placeholder="valuePlaceholder ?? config.messages.ui.value"
                            :aria-label="`${valuePlaceholder ?? config.messages.ui.value} ${index + 1}`"
                            :aria-invalid="hasError || problems[index]?.at === 'value' ? 'true' : undefined"
                            :aria-describedby="problems[index]?.at === 'value' ? `${listId}-${id}` : undefined"
                            :readonly
                            @paste="onPaste($event, index)"
                        />
                        <RowActions
                            v-if="deletable && !locked"
                            :position="index + 1"
                            removable
                            can-add
                            :can-remove="count > 1 || Boolean(data.key || data.value)"
                            @remove="removeRow(index)"
                        />
                    </div>
                    <p
                        v-if="problems[index]"
                        :id="`${listId}-${id}`"
                        class="mt-1 text-xs text-kore-destructive-text"
                        :class="reorderable && !locked && 'ps-7 pointer-coarse:ps-10'"
                    >
                        {{ problems[index].text }}
                    </p>
                </div>
            </div>

            <KoreButton
                v-if="addable && !locked && canAdd"
                data-kore-add
                :label="addLabel ?? config.messages.ui.add"
                :icon="Plus"
                variant="outline"
                size="sm"
                :animated
                @click="add()"
            />
            <p class="sr-only" role="status">{{ announcement }}</p>
        </fieldset>
    </KoreField>
</template>
