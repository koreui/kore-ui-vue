<!--
    Dos maneras de usarlo. Sin `upload`, el v-model son los `File` y viajan con el
    formulario. Con `upload`, cada archivo se manda al elegirlo y el v-model es lo
    que devolvió el servidor: una ruta, un id.
-->
<script setup lang="ts" generic="T = File, M extends boolean = false">
import { CircleAlert, CircleCheck, CloudUpload, File as FileIcon, RefreshCw, Trash2, TriangleAlert, Upload, X } from '@lucide/vue';
import { onBeforeUnmount, computed, nextTick, onMounted, shallowReactive, shallowRef, toRaw, useAttrs, useTemplateRef, watch, type PropType, type Ref } from 'vue';
import { useField, withError, type KoreFieldProps } from '../composables/field';
import { useRequired } from '../composables/required';
import { useSelectForm } from '../composables/select-form';
import { useUploadQueue, type KoreUploadItem } from '../composables/upload-queue';
import { useKoreConfig } from '../config';
import { errorText, isAbort } from '../utils/error-text';
import { equalPlain } from '../utils/plain';
import { replaceText } from '../utils/text';
import { acceptText, formatBytes, formatRemaining, matchesAccept, type KoreUploadContext } from '../utils/upload';
import HiddenValues from './form/HiddenValues.vue';
import RequiredInput from './form/RequiredInput.vue';
import KoreField from './KoreField.vue';
import { safeHref } from '../utils/table-values';
import KoreSpinner from './KoreSpinner.vue';

/** Un archivo que ya estaba en el servidor. */
export interface KoreExistingFile {
    name: string;
    size?: number;
    type?: string;
    /** Para descargarlo y, si es una imagen, para la miniatura. */
    url?: string;
    [key: string]: unknown;
}

type Model = NoInfer<(M extends true ? readonly T[] : T) | null | undefined>;

const props = withDefaults(
    defineProps<
        KoreFieldProps & {
            variant?: 'dropzone' | 'button';
            /** `& boolean`: con `M` a secas, Vue no sabría que es booleana. */
            multiple?: M & boolean;
            /** Como en el navegador: `image/*,.pdf`. */
            accept?: string;
            /** En MB, por archivo. */
            maxSize?: number;
            maxFiles?: number;
            /** Miniatura de las imágenes. */
            preview?: boolean;
            /** Botón para quitar cada archivo. */
            deletable?: boolean;
            clearable?: boolean;
            /** Pegar archivos con el foco en el campo. */
            pasteable?: boolean;
            /** Solo la lista: sin zona para añadir. */
            static?: boolean;
            /** Los que ya están en el servidor. No forman parte del v-model. */
            existing?: readonly KoreExistingFile[];
            /** Borra uno de `existing`. Mientras espera, se ve ocupado; si falla, se queda. */
            // Como método, admite una función con el tipo propio del archivo, que tendrá más campos.
            removeExisting?(file: KoreExistingFile): Promise<unknown> | void;
            /** Devuelve `false`, o el motivo, para no admitir un archivo. */
            validate?: (file: File) => boolean | string;
            invalidSizeMessage?: string;
            invalidTypeMessage?: string;
            /** Sube cada archivo por su cuenta. `createUploader(url)` lo hace contra Laravel. */
            upload?: (file: File, context: KoreUploadContext) => Promise<T>;
            /** `false`: se suben al pulsar el botón, o con `uploadPending()`. */
            autoUpload?: boolean;
            /** Cuántos se suben a la vez. */
            parallel?: number;
            /** Reintenta solo cuando falla la red o el servidor. */
            retryable?: boolean;
            maxRetries?: number;
            /** Milisegundos. */
            retryDelay?: number;
            /** Avance del formulario que lleva los archivos: `form.progress?.percentage`. */
            progress?: number | null;
            /** Abre la cámara del móvil: la frontal (`user`) o la trasera (`environment`). */
            capture?: boolean | 'user' | 'environment';
        }
    >(),
    {
        variant: 'dropzone',
        preview: true,
        deletable: true,
        pasteable: true,
        autoUpload: undefined,
        retryable: undefined,
        capture: undefined,
        showError: true,
        animated: true,
    },
);

defineOptions({ inheritAttrs: false });

defineSlots<{
    /** Dentro de la zona de soltar. */
    dropzone?(props: { dragging: boolean; open: () => void }): unknown;
    /** El nombre y el tamaño de un archivo. */
    file?(props: { file: KoreUploadItem<T> | KoreExistingFile }): unknown;
}>();

const typedModel = defineModel({ type: null as unknown as PropType<Model>, default: undefined });
const model = typedModel as unknown as Ref<unknown>;
/** `v-model:uploading`: para no enviar el formulario a medias. */
const uploading = defineModel<boolean>('uploading');

const emit = defineEmits<{
    uploaded: [value: T, file: File];
    failed: [file: File, error: unknown];
    rejected: [file: File, reason: string];
}>();

const { messages, form: defaults } = useKoreConfig();
const attrs = useAttrs();
/** `required`: el control no lo valida el navegador. */
const guard = useRequired({
    required: () => Boolean(props.required && !props.static && !locked.value),
    // Lo que se va a enviar: una subida pendiente o fallida no cuenta.
    empty: () => !listOf(model.value).length && !props.existing?.length,
    shows: () => props.showError !== false,
    focus: () => input.value?.focus(),
});
const { fieldId, size, errorMessage, hasError, describedBy, motion } = useField(withError(props, () => guard.missing.value), () => (limitsText.value ? [`${fieldId.value}-limits`] : []));
const root = useTemplateRef('root');
const input = useTemplateRef('input');

const locked = computed(() => Boolean(props.disabled || props.readonly));
const maxSize = computed(() => props.maxSize ?? defaults.upload.maxSize ?? undefined);
const auto = computed(() => props.autoUpload ?? defaults.upload.autoUpload);

// ── v-model ─────────────────────────────────────────────────────────────────

const listOf = (value: unknown): T[] => (Array.isArray(value) ? [...toRaw(value)] : value === null || value === undefined || value === '' ? [] : [value]).map(toRaw) as T[];

/** Lo que vale el campo. Aparte del v-model porque dos subidas pueden acabar antes de que el padre repinte. */
let values = listOf(model.value);
const initial = model.value;

/** Lo que se ve cambiar en el v-model lo ha escrito este campo. */
let own = false;

function write(next: T[]): void {
    values = next;
    own = true;
    // Una copia: si quien la recibe la modifica, se nota en la comparación.
    model.value = props.multiple ? [...next] : (next[0] ?? null);
    void nextTick(() => (own = false));
}

const queue = useUploadQueue<T>({
    send: () => props.upload,
    parallel: () => props.parallel ?? defaults.upload.parallel,
    retries: () => ((props.retryable ?? defaults.upload.retryable) ? (props.maxRetries ?? defaults.upload.maxRetries) : 0),
    retryDelay: () => props.retryDelay ?? defaults.upload.retryDelay,
    fallbackError: messages.vue.upload_error,
    onDone(item) {
        const value = toRaw(item.value) as T;
        // Hasta aquí seguía el anterior, por si este fallaba.
        if (!props.multiple) items.filter((other) => other !== item).forEach(queue.drop);
        write(props.multiple ? [...values, value] : [value]);
        announcement.value = replaceText(messages.vue.upload_done, { name: item.name });
        emit('uploaded', value, item.file);
    },
    onFail(item, error) {
        announcement.value = `${item.name}: ${item.error}`;
        emit('failed', item.file, error);
    },
});
const { items } = queue;

const valueOf = (item: KoreUploadItem<T>): T => (props.upload ? (toRaw(item.value) as T) : (item.file as T));
const isSettled = (item: KoreUploadItem<T>): boolean => item.status === 'complete' || item.status === 'ready';
const isFile = (value: unknown): value is File => typeof File !== 'undefined' && value instanceof File;

/** Quien usa el campo lo ha vaciado, tras enviar por ejemplo, o le ha puesto otros archivos. */
function follow(): void {
    const next = listOf(model.value);
    const same = equalPlain(next, values);
    if (same && (own || next.length > 0)) return;
    values = next;
    // Dos archivos pueden valer lo mismo: cada valor justifica una sola fila.
    const left = [...next];
    for (const item of [...items]) {
        const at = isSettled(item) ? left.findIndex((value) => equalPlain(value, valueOf(item))) : -1;
        if (at !== -1) left.splice(at, 1);
        // Vaciado, se va todo: tampoco debe acabar llegando lo que estaba a medias.
        else if (next.length === 0 || isSettled(item)) queue.drop(item);
    }
    adoptFiles();
    if (next.length === 0) problems.length = 0;
    void syncInput(false);
}

function adoptFiles(): void {
    if (props.upload) return;
    for (const value of values) if (isFile(value) && !items.some((item) => item.file === value)) items.push(queue.create(value, 'ready', true));
}

watch(model, follow, { deep: 1 });
onMounted(adoptFiles);

watch(
    () => items.some((item) => ['queued', 'uploading', 'retrying'].includes(item.status)),
    (busy) => (uploading.value = busy),
    { flush: 'sync' },
);
// Quitado a media subida, nadie más avisaría de que ha terminado.
onBeforeUnmount(() => uploading.value && (uploading.value = false));

// ── Añadir ──────────────────────────────────────────────────────────────────

const problems = shallowReactive<{ key: number; text: string }[]>([]);
let lastProblem = 0;
const announcement = shallowRef('');

const fillIn = (text: string, file: File): string =>
    text.replaceAll('{name}', file.name).replaceAll('{size}', formatBytes(file.size)).replaceAll('{maxSize}', `${maxSize.value} MB`);

function problemWith(file: File): string {
    if (!matchesAccept(file, props.accept)) return fillIn(props.invalidTypeMessage ?? messages.form.invalid_type, file);
    if (maxSize.value && file.size > maxSize.value * 1024 * 1024) return fillIn(props.invalidSizeMessage ?? messages.form.invalid_size, file);
    const verdict = props.validate?.(file) ?? true;
    return verdict === true ? '' : verdict || replaceText(messages.vue.file_invalid, { name: file.name });
}

const isSame = (item: KoreUploadItem<T>, file: File): boolean => item.name === file.name && item.size === file.size && item.file.lastModified === file.lastModified;

/** Los fallidos no ocupan sitio. */
const isFull = (): boolean =>
    Boolean(props.multiple && props.maxFiles && items.filter((item) => item.status !== 'error').length + (props.existing?.length ?? 0) >= props.maxFiles);

function retry(item: KoreUploadItem<T>): void {
    problems.length = 0;
    if (isFull()) reject(item.file, tooMany());
    else queue.retry(item);
}

function reject(file: File, reason: string): void {
    // Diez archivos de más son un aviso, no diez.
    if (!problems.some((problem) => problem.text === reason)) problems.push({ key: ++lastProblem, text: reason });
    emit('rejected', file, reason);
}

function add(list: Iterable<File>): void {
    if (locked.value) return;
    problems.length = 0;
    const accepted: KoreUploadItem<T>[] = [];
    // Uno solo sustituye al que hubiera: de varios soltados, el primero.
    for (const file of props.multiple ? list : [...list].slice(0, 1)) {
        const reason = problemWith(file);
        if (reason) {
            reject(file, reason);
            continue;
        }
        // Elegir otra vez el que falló es reintentarlo.
        items.filter((item) => item.status === 'error' && isSame(item, file)).forEach(queue.drop);
        if (props.multiple && items.some((item) => isSame(item, file))) continue;
        if (isFull()) {
            reject(file, tooMany());
            continue;
        }
        // El ya subido se queda hasta que lo sustituya este: puede fallar.
        if (!props.multiple) items.filter((item) => !props.upload || item.status !== 'complete').forEach(queue.drop);
        const item = queue.create(file, props.upload ? 'pending' : 'ready', true);
        items.push(item);
        accepted.push(item);
    }
    if (accepted.length === 0) return void syncInput();

    if (!props.upload) write(props.multiple ? [...values, ...accepted.map((item) => item.file as T)] : [accepted[0]!.file as T]);
    else if (auto.value) accepted.forEach(queue.enqueue);
    void syncInput();
}

function onPicked(event: Event): void {
    add([...((event.target as HTMLInputElement).files ?? [])]);
}

/**
 * El `<input>` lleva lo mismo que la lista: es lo que envía un formulario sin
 * v-model, y si se quedara el archivo quitado, volver a elegirlo no avisaría.
 */
async function syncInput(notify = true): Promise<void> {
    await nextTick();
    if (!input.value || typeof DataTransfer === 'undefined') return;
    const transfer = new DataTransfer();
    if (!props.upload) items.forEach((item) => transfer.items.add(item.file));
    input.value.files = transfer.files;
    // Cambiar `files` no avisa a nadie: `<Form>` de Inertia no sabría que hay cambios.
    if (notify) input.value.dispatchEvent(new Event('input', { bubbles: true }));
}

// Los hijos de la zona no reciben el ratón: si no, `dragleave` saltaría al pasar por encima de cada uno.

const dragging = shallowRef(false);
const hasFiles = (event: DragEvent): boolean => Boolean(event.dataTransfer?.types.includes('Files'));

function onDragOver(event: DragEvent): void {
    if (!hasFiles(event)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = locked.value ? 'none' : 'copy';
    dragging.value = !locked.value;
}

function onDrop(event: DragEvent): void {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dragging.value = false;
    const { items: entries, files } = event.dataTransfer!;
    // Una carpeta llega como un archivo que luego no se puede leer.
    const loose = [...(entries ?? [])].filter((entry) => entry.kind === 'file' && entry.webkitGetAsEntry?.()?.isDirectory !== true).map((entry) => entry.getAsFile());
    add(entries?.length ? loose.filter((file) => file !== null) : [...files]);
}

function onPaste(event: ClipboardEvent): void {
    const files = [...(event.clipboardData?.files ?? [])];
    if (!props.pasteable || locked.value || files.length === 0) return;
    event.preventDefault();
    add(files);
}

// ── Quitar ──────────────────────────────────────────────────────────────────

const removing = shallowReactive(new Set<KoreExistingFile>());

function remove(item: KoreUploadItem<T>): void {
    const value = valueOf(item);
    const at = isSettled(item) ? values.indexOf(value) : -1;
    queue.drop(item);
    if (at !== -1) write(values.toSpliced(at, 1));
    announcement.value = replaceText(messages.vue.upload_removed, { name: item.name });
    problems.length = 0;
    void syncInput();
    // El botón pulsado ha desaparecido.
    void nextTick(focus);
}

/** El de `existing` que se está quitando: quien lo quita de la lista es el padre, cuando quiera. */
let leaving = -1;
const fileList = useTemplateRef<HTMLElement>('fileList');
watch(() => props.existing?.length, () => {
    const at = leaving;
    leaving = -1;
    if (at === -1 || (document.activeElement && document.activeElement !== document.body)) return;
    const buttons = fileList.value?.querySelectorAll<HTMLElement>('[data-remove-existing]') ?? [];
    const next = buttons[at] ?? buttons[at - 1];
    // Fijo no tiene campo al que volver: el foco se queda en la lista, y no al principio de la página.
    const box = root.value;
    if (next) next.focus();
    else if (input.value) focus();
    else if (box) {
        box.tabIndex = -1;
        box.focus({ preventScroll: true });
    }
}, { flush: 'post' });

async function dropExisting(file: KoreExistingFile): Promise<void> {
    if (removing.has(file)) return;
    leaving = props.existing?.indexOf(file) ?? -1;
    removing.add(file);
    try {
        await props.removeExisting?.(file);
        announcement.value = replaceText(messages.vue.upload_removed, { name: file.name });
    } catch (error) {
        leaving = -1;
        if (!isAbort(error)) problems.push({ key: ++lastProblem, text: errorText(error, messages.vue.action_error) });
    } finally {
        removing.delete(file);
    }
}

function clear(): void {
    [...items].forEach(queue.drop);
    problems.length = 0;
    write([]);
    void syncInput();
    void nextTick(focus);
}

const pending = computed(() => items.filter((item) => item.status === 'pending'));
const uploadPending = (): void => pending.value.forEach(queue.enqueue);

// ── Textos ──────────────────────────────────────────────────────────────────

const tooMany = (): string => replaceText(messages.vue.too_many_files, { max: props.maxFiles! });
const limitText = (count: number): string =>
    count === 1 ? messages.form.upload_max_files_one : messages.form.upload_max_files_many.replace('{count}', String(count));

const limitsText = computed(() => {
    if (props.static || props.readonly) return '';
    const parts = [
        maxSize.value && messages.form.upload_max_size.replace('{size}', String(maxSize.value)),
        props.accept && acceptText(props.accept),
        props.multiple && props.maxFiles && limitText(props.maxFiles),
    ].filter(Boolean);
    return parts.length ? `${parts.join('. ')}.` : '';
});

const invitation = computed(() => messages.form.upload_dropzone.split(':browse'));

/** Lo que lleva subido un archivo; `null` si ahora no se está subiendo. */
function progressOf(item: KoreUploadItem<T>): number | null {
    if (item.status === 'uploading') return item.progress;
    return item.status === 'ready' && typeof props.progress === 'number' ? props.progress : null;
}

const speedText = (item: KoreUploadItem<T>): string =>
    item.status !== 'uploading' || item.speed <= 0
        ? ''
        : [`${formatBytes(item.speed)}/s`, item.remaining !== null && item.remaining >= 1 && `~${formatRemaining(item.remaining)}`].filter(Boolean).join(' • ');

const isImage = (file: KoreExistingFile): boolean => Boolean(file.url && matchesAccept({ name: file.name, type: file.type ?? '' }, 'image/*'));

// ── Formulario ──────────────────────────────────────────────────────────────

/** Lo que devolvió el servidor, si cabe en un campo oculto. */
const hiddenValues = computed(() => {
    if (!props.upload) return [];
    const texts = listOf(model.value).filter((value) => ['string', 'number'].includes(typeof value)).map(String);
    return texts.length || props.multiple ? texts : [''];
});

const formName = computed(() => (props.name && props.multiple && !props.name.endsWith('[]') ? `${props.name}[]` : props.name));

function restore(): void {
    [...items].forEach(queue.drop);
    problems.length = 0;
    values = listOf(initial);
    model.value = initial;
    adoptFiles();
    void syncInput(false);
}

useSelectForm({
    root,
    values: () => hiddenValues.value,
    multiple: () => true,
    onWrite: restore,
    onReset: restore,
});

// No solo al montar: con `readonly` el `<input>` desaparece y luego vuelve otro.
watch(
    input,
    (el) => {
        if (!el) return;
        if (items.length) void syncInput(false);
        // `reset('archivo')` de Inertia no avisa: solo vacía el `value`.
        const native = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!;
        Object.defineProperty(el, 'value', {
            configurable: true,
            get: () => native.get!.call(el),
            set(value: string) {
                native.set!.call(el, value);
                queueMicrotask(restore);
            },
        });
    },
    { flush: 'post' },
);

function open(): void {
    if (!locked.value) input.value?.click();
}

const focus = (): void => input.value?.focus();

defineExpose({ open, focus, clear, uploadPending });

const ROW = 'flex items-center gap-3 rounded-kore-md border border-kore-border bg-kore-surface p-3';
const ICON_BUTTON = 'shrink-0 rounded-kore-sm text-kore-muted-fg kore-transition kore-focus pointer-coarse:-m-2 pointer-coarse:p-2';
</script>

<template>
    <KoreField :label :hint :error-message :field-id :required :labelable="!static && !readonly" :data-kore-motion="motion">
        <div v-bind="$attrs" ref="root" class="relative outline-none" @paste="onPaste">
            <RequiredInput :guard :form="(attrs.form as string | undefined)" />
            <template v-if="!static && !readonly">
                <!-- El control de verdad, invisible pero con foco: así es un «botón de archivo» para el teclado y los lectores. -->
                <input
                    :id="fieldId"
                    ref="input"
                    type="file"
                    class="peer sr-only"
                    :name="upload ? undefined : formName"
                    :accept
                    :multiple
                    :disabled
                    :capture="(capture === true ? '' : capture || undefined) as 'user' | undefined"
                    :form="(attrs.form as string | undefined)"
                    :aria-label="label ? undefined : messages.form.choose_file"
                    :aria-required="required || undefined"
                    :aria-invalid="hasError || undefined"
                    :aria-describedby="describedBy"
                    @change="onPicked"
                />

                <label
                    v-if="variant === 'button'"
                    :for="fieldId"
                    class="inline-flex items-center gap-2 rounded-kore-md border bg-kore-bg text-kore-fg kore-transition peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-kore-ring"
                    :class="[
                        { sm: 'px-2.5 py-1.5 text-xs', md: 'px-3 py-2 text-sm', lg: 'px-3.5 py-2.5 text-base' }[size],
                        hasError ? 'border-kore-destructive' : 'border-kore-input',
                        disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:bg-kore-muted',
                    ]"
                >
                    <Upload class="size-4" aria-hidden="true" />
                    {{ messages.form.choose_file }}
                </label>

                <label
                    v-else
                    :for="fieldId"
                    data-kore-dropzone
                    class="block rounded-kore-lg border border-dashed text-center kore-transition peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-kore-ring"
                    :class="[
                        { sm: 'p-4', md: 'p-6', lg: 'p-8' }[size],
                        dragging ? 'border-kore-primary bg-kore-primary/5' : ['bg-kore-field', hasError ? 'border-kore-destructive' : 'border-kore-input'],
                        disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer hover:border-kore-primary/60 hover:bg-kore-primary/5',
                    ]"
                    @dragenter="onDragOver"
                    @dragover="onDragOver"
                    @dragleave="dragging = false"
                    @drop="onDrop"
                >
                    <span class="pointer-events-none block">
                        <slot name="dropzone" :dragging :open>
                            <span class="mx-auto mb-3 flex size-10 items-center justify-center rounded-kore-lg border border-kore-border bg-kore-surface shadow-kore-xs">
                                <CloudUpload class="size-5 text-kore-muted-fg" aria-hidden="true" />
                            </span>
                            <span class="block text-sm font-medium text-kore-fg">
                                {{ invitation[0] }}<span class="text-kore-primary-text underline underline-offset-2">{{ messages.form.upload_browse }}</span>{{ invitation[1] }}
                            </span>
                        </slot>
                        <!-- Dentro para la vista; al control lo describe el de abajo, que no entra en su nombre. -->
                        <span v-if="limitsText" class="mt-1 block text-xs text-kore-muted-fg" aria-hidden="true">{{ limitsText }}</span>
                    </span>
                </label>
                <p v-if="limitsText" :id="`${fieldId}-limits`" :class="variant === 'dropzone' ? 'sr-only' : 'mt-1.5 text-xs text-kore-muted-fg'">{{ limitsText }}</p>
            </template>

            <HiddenValues v-if="upload" :name :values="hiddenValues" :list="multiple" :disabled :form="(attrs.form as string | undefined)" />

            <ul v-if="items.length || existing?.length" ref="fileList" role="list" class="mt-3 space-y-2" :aria-label="messages.vue.files">
                <li v-for="file in existing" :key="`${file.name}-${file.url}`" :class="[ROW, removing.has(file) && 'opacity-60']">
                    <img v-if="preview && isImage(file)" :src="file.url" class="size-10 shrink-0 rounded-kore-sm object-cover" alt="" />
                    <span v-else class="flex size-10 shrink-0 items-center justify-center rounded-kore-sm bg-kore-muted">
                        <FileIcon class="size-5 text-kore-muted-fg" aria-hidden="true" />
                    </span>
                    <div class="min-w-0 flex-1">
                        <slot name="file" :file>
                            <a v-if="safeHref(file.url)" :href="safeHref(file.url)" target="_blank" rel="noopener" class="block truncate rounded-kore-sm text-sm text-kore-fg hover:underline kore-focus">{{ file.name }}</a>
                            <p v-else class="truncate text-sm text-kore-fg">{{ file.name }}</p>
                            <p v-if="file.size !== undefined" class="text-xs text-kore-muted-fg">{{ formatBytes(file.size) }}</p>
                        </slot>
                    </div>
                    <CircleCheck class="size-5 shrink-0 text-kore-success-text" aria-hidden="true" />
                    <button
                        v-if="removeExisting && deletable && !locked"
                        type="button"
                        data-remove-existing
                        :aria-label="`${messages.form.remove_file}: ${file.name}`"
                        :aria-disabled="removing.has(file) || undefined"
                        :class="[ICON_BUTTON, 'hover:text-kore-destructive-text']"
                        @click="dropExisting(file)"
                    >
                        <KoreSpinner v-if="removing.has(file)" class="size-4" />
                        <Trash2 v-else class="size-4" aria-hidden="true" />
                    </button>
                </li>

                <li v-for="item in items" :key="item.key" :data-status="item.status" :class="ROW">
                    <img v-if="preview && item.preview" :src="item.preview" class="size-10 shrink-0 rounded-kore-sm object-cover" alt="" />
                    <span v-else class="flex size-10 shrink-0 items-center justify-center rounded-kore-sm bg-kore-muted">
                        <FileIcon class="size-5 text-kore-muted-fg" aria-hidden="true" />
                    </span>

                    <div class="min-w-0 flex-1">
                        <slot name="file" :file="item">
                            <p class="truncate text-sm text-kore-fg">{{ item.name }}</p>
                            <p class="text-xs text-kore-muted-fg">{{ [formatBytes(item.size), speedText(item)].filter(Boolean).join(' • ') }}</p>
                        </slot>
                        <p v-if="item.error" class="text-xs text-kore-destructive-text">{{ item.error }}</p>
                        <div
                            v-if="progressOf(item) !== null"
                            role="progressbar"
                            :aria-label="item.name"
                            :aria-valuenow="Math.round(progressOf(item)!)"
                            aria-valuemin="0"
                            aria-valuemax="100"
                            class="mt-1.5 h-1.5 overflow-hidden rounded-full bg-kore-muted"
                        >
                            <div class="h-full rounded-full bg-kore-primary transition-[width] kore-duration-slow" :style="{ width: `${progressOf(item)}%` }" />
                        </div>
                    </div>

                    <CircleCheck v-if="item.status === 'complete'" class="size-5 shrink-0 text-kore-success-text" aria-hidden="true" />
                    <span v-else-if="item.status === 'retrying'" class="flex shrink-0 items-center gap-1.5 text-xs text-kore-muted-fg">
                        <KoreSpinner class="size-4 text-kore-warning-text" />
                        {{ messages.form.retry }} {{ item.retries }}/{{ maxRetries ?? defaults.upload.maxRetries }}
                    </span>
                    <template v-else-if="item.status === 'error'">
                        <CircleAlert class="size-5 shrink-0 text-kore-destructive-text" aria-hidden="true" />
                        <button
                            v-if="!locked"
                            type="button"
                            :aria-label="`${messages.form.retry_upload}: ${item.name}`"
                            :class="[ICON_BUTTON, 'hover:text-kore-fg']"
                            @click="retry(item)"
                        >
                            <RefreshCw class="size-4" aria-hidden="true" />
                        </button>
                    </template>

                    <button
                        v-if="deletable && !locked"
                        type="button"
                        :aria-label="`${messages.form.remove_file}: ${item.name}`"
                        :class="[ICON_BUTTON, 'hover:text-kore-destructive-text']"
                        @click="remove(item)"
                    >
                        <Trash2 class="size-4" aria-hidden="true" />
                    </button>
                </li>
            </ul>

            <ul v-if="problems.length" class="mt-2 space-y-1" role="alert">
                <li v-for="problem in problems" :key="problem.key" class="flex items-center gap-2 text-sm text-kore-destructive-text">
                    <TriangleAlert class="size-4 shrink-0" aria-hidden="true" />
                    <span class="min-w-0 flex-1 break-words">{{ problem.text }}</span>
                    <button
                        type="button"
                        :aria-label="messages.form.dismiss_error"
                        :class="[ICON_BUTTON, 'hover:text-kore-fg']"
                        @click="problems.splice(problems.indexOf(problem), 1)"
                    >
                        <X class="size-3.5" aria-hidden="true" />
                    </button>
                </li>
            </ul>

            <div v-if="!locked && ((pending.length && upload) || (clearable && items.length))" class="mt-2 flex items-center gap-3">
                <button
                    v-if="pending.length && upload"
                    type="button"
                    class="inline-flex items-center gap-1 rounded-kore-sm text-sm font-medium text-kore-primary-text hover:text-kore-primary/80 kore-transition kore-focus"
                    @click="uploadPending"
                >
                    <Upload class="size-3.5" aria-hidden="true" />
                    {{ pending.length === 1 ? messages.form.upload_pending_one : replaceText(messages.form.upload_pending_many, { count: pending.length }) }}
                </button>
                <button
                    v-if="clearable && items.length"
                    type="button"
                    class="inline-flex items-center gap-1 rounded-kore-sm text-sm text-kore-muted-fg hover:text-kore-fg kore-transition kore-focus"
                    @click="clear"
                >
                    <X class="size-3.5" aria-hidden="true" />
                    {{ messages.form.upload_clear_all }}
                </button>
            </div>
            <p class="sr-only" role="status">{{ announcement }}</p>
        </div>
    </KoreField>
</template>
