<!-- Texto con formato. Guarda HTML saneado, o markdown. -->
<script lang="ts">
import type { KoreRichFormat } from '../utils/rich-text';

export type KoreEditorTool =
    | Exclude<KoreRichFormat, 'align'>
    | 'left' | 'center' | 'right' | 'justify'
    | 'indent' | 'outdent' | 'unlink' | 'clear' | 'undo' | 'redo' | 'fullscreen'
    /** Separador. */
    | '|';

export interface KoreEditorImage {
    url: string;
    alt?: string;
}
</script>

<script setup lang="ts">
import {
    AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Code, ExternalLink, Heading2, Heading3, Image, IndentDecrease, IndentIncrease, Italic, Link,
    List, ListOrdered, Maximize, Minimize, Redo2, RemoveFormatting, SquareCode, Strikethrough, TextQuote, Underline, Undo2, Unlink,
} from '@lucide/vue';
import {
    computed, nextTick, onBeforeUnmount, onDeactivated, onMounted, ref, shallowRef, useAttrs, useId, useTemplateRef, watch, type Component,
} from 'vue';
import { CONTROL_SIZE, useField, withError, type KoreFieldProps } from '../composables/field';
import { useRequired } from '../composables/required';
import { useLayer } from '../composables/layers';
import { useRichEditor, type RichFlag } from '../composables/rich-editor';
import { useSelectForm } from '../composables/select-form';
import { useKoreConfig } from '../config';
import { createFocusTrap, type FocusTrap } from '../utils/focus-trap';
import { markdownToHtml, richTextToMarkdown } from '../utils/markdown';
import { isRichTextEmpty, parseRichText, renderRichText, RICH_FORMATS, richTextOf, type RichNode } from '../utils/rich-text';
import { lockScroll, unlockScroll } from '../utils/scroll-lock';
import { replaceText } from '../utils/text';
import { formatBytes, KoreUploadError, matchesAccept, type KoreUploadContext } from '../utils/upload';
import RequiredInput from './form/RequiredInput.vue';
import KoreField from './KoreField.vue';

const props = withDefaults(
    defineProps<
        KoreFieldProps & {
            placeholder?: string;
            /** Qué guarda el v-model. En markdown no hay subrayado ni alineación. */
            format?: 'html' | 'markdown';
            /** Qué botones y en qué orden. `'|'` separa grupos. */
            toolbar?: readonly KoreEditorTool[];
            /** Los formatos que se admiten, también al pegar y con los atajos. De fábrica, todos. */
            formats?: readonly KoreRichFormat[];
            minHeight?: string;
            maxHeight?: string;
            /** Caracteres del texto, sin contar el formato. */
            maxlength?: number;
            counter?: boolean;
            /** Milisegundos que espera para actualizar el v-model. */
            debounce?: number;
            /** Guarda una imagen y devuelve su dirección. Sin ella no hay botón de imagen. */
            upload?: (file: File, context: KoreUploadContext) => Promise<string | KoreEditorImage>;
            /** Como en el navegador: `image/png,image/jpeg`. */
            accept?: string;
            /** En MB, por imagen. */
            maxSize?: number;
        }
    >(),
    { format: 'html', accept: 'image/png,image/jpeg,image/gif,image/webp', showError: true, animated: true },
);

defineOptions({ inheritAttrs: false });

defineSlots<{
    /** Más botones al final de la barra. */
    tools?(props: { run: (command: string) => void; insertText: (text: string) => void; insertHtml: (html: string) => void; flags: Readonly<Record<RichFlag, boolean>> }): unknown;
}>();

const model = defineModel<string | null>();
/** `v-model:uploading`: para no enviar el formulario con una imagen a medias. */
const uploading = defineModel<boolean>('uploading');
const emit = defineEmits<{ failed: [file: File, error: unknown] }>();

const attrs = useAttrs();
const config = useKoreConfig();
const { messages } = config;
const uid = useId();
/** `required`: el control no lo valida el navegador. */
const guard = useRequired({
    required: () => Boolean(props.required && !locked.value),
    empty: () => blank.value,
    shows: () => props.showError !== false,
    focus: () => editor.focus(),
});
const { fieldId, size, errorMessage, hasError, describedBy, motion } = useField(withError(props, () => guard.missing.value));
const frame = useTemplateRef<HTMLElement>('frame');
const area = useTemplateRef<HTMLElement>('area');
const bar = useTemplateRef<HTMLElement>('bar');
const sentinel = useTemplateRef<HTMLElement>('sentinel');
const fileInput = useTemplateRef<HTMLInputElement>('fileInput');
const urlInput = useTemplateRef<HTMLInputElement>('urlInput');

const locked = computed(() => Boolean(props.disabled || props.readonly));
const isMarkdown = computed(() => props.format === 'markdown');
const formats = computed<readonly KoreRichFormat[] | undefined>(() =>
    isMarkdown.value ? (props.formats ?? RICH_FORMATS).filter((f) => f !== 'underline' && f !== 'align') : props.formats,
);

// ── v-model ─────────────────────────────────────────────────────────────────

const initial = model.value;
const nodesOf = (value: string | null | undefined): RichNode[] =>
    parseRichText((isMarkdown.value ? markdownToHtml(value) : value) ?? '', { formats: formats.value });
const serialize = (nodes: RichNode[]): string => (isMarkdown.value ? richTextToMarkdown(nodes) : renderRichText(nodes));

const first = nodesOf(initial);
/** Constante: lo que hay dentro del área es del navegador, y Vue no debe volver a pintarlo. */
const serverHtml = renderRichText(first);
const pristine = serialize(first);

const blank = ref(isRichTextEmpty(first));
const length = ref(richTextOf(first).length);
/** Lo último que ha pasado por el v-model, escrito aquí o recibido. */
let last = initial;
let timer: ReturnType<typeof setTimeout> | undefined;
let latest = first;

const editor = useRichEditor({
    root: area,
    // Un `<fieldset disabled>` no apaga un área editable, como hace con los demás campos.
    editable: () => !locked.value && !area.value?.closest('fieldset:disabled'),
    formats: () => formats.value,
    maxLength: () => props.maxlength,
    onChange() {
        measure();
        clearTimeout(timer);
        const wait = props.debounce ?? config.form.editor.debounce;
        if (wait) timer = setTimeout(commit, wait);
        else commit();
    },
});

function measure(): void {
    latest = editor.read();
    length.value = richTextOf(latest).length;
    // Una lista o un título sin texto ya enseñan algo: el texto de ayuda iría encima.
    blank.value = isRichTextEmpty(latest) && !area.value?.querySelector('ul, ol, blockquote, pre, h2, h3');
}

function commit(): void {
    clearTimeout(timer);
    timer = undefined;
    const text = isRichTextEmpty(latest) ? '' : serialize(latest);
    // Deshacer hasta el principio deja el valor tal como llegó, aunque viniera escrito de otra forma.
    last = text === pristine || (!text && !initial) ? (initial ?? '') : text;
    if (last !== (model.value ?? '') || model.value === undefined) model.value = initial === null && !last ? null : last;
}

/** Al salir o al enviar no puede quedar nada esperando. */
const flush = (): void => void (timer !== undefined && commit());

function show(value: string | null | undefined): void {
    clearTimeout(timer);
    timer = undefined;
    last = value;
    editor.load(renderRichText(nodesOf(value)));
    measure();
}

watch(model, (value) => {
    if ((value ?? '') !== (last ?? '')) show(value);
});
// Por su contenido: una lista escrita en la plantilla es otra en cada pintado.
watch([isMarkdown, () => formats.value?.join()], () => {
    if (area.value) editor.load(renderRichText(latest));
    measure();
    commit();
}, { flush: 'post' });

function reset(value: string | null | undefined): void {
    show(value);
    model.value = value;
}

useSelectForm({
    root: sentinel,
    values: () => [model.value ?? ''],
    multiple: () => false,
    onWrite: ([value]) => reset((value ?? '') === (initial ?? '') ? initial : value),
    onReset: () => reset(initial),
});

onMounted(() => {
    editor.load(serverHtml);
    measure();
    syncBar();
    isMac.value = /Mac|iP(hone|ad|od)/.test(navigator.platform);
});
onBeforeUnmount(() => {
    flush();
    leaveFullscreen();
});
onDeactivated(() => {
    leaveFullscreen();
    hideLink();
});
// Sin barra no habría por dónde salir, y una imagen a medias no tendría dónde ponerse.
watch(locked, (now) => {
    if (!now) return;
    leaveFullscreen();
    hideLink();
    dropUploads();
});

// ── Barra ───────────────────────────────────────────────────────────────────

const isMac = ref(false);
const TOOLS: Record<Exclude<KoreEditorTool, '|'>, { icon: Component; label: string; format?: KoreRichFormat; key?: string }> = {
    bold: { icon: Bold, label: messages.form.editor_bold, format: 'bold', key: 'B' },
    italic: { icon: Italic, label: messages.form.editor_italic, format: 'italic', key: 'I' },
    underline: { icon: Underline, label: messages.form.editor_underline, format: 'underline', key: 'U' },
    strike: { icon: Strikethrough, label: messages.form.editor_strike, format: 'strike', key: 'Shift+X' },
    code: { icon: Code, label: messages.vue.editor_code, format: 'code', key: 'E' },
    h2: { icon: Heading2, label: messages.form.editor_h2, format: 'h2', key: 'Alt+2' },
    h3: { icon: Heading3, label: messages.form.editor_h3, format: 'h3', key: 'Alt+3' },
    ul: { icon: List, label: messages.form.editor_ul, format: 'ul', key: 'Shift+8' },
    ol: { icon: ListOrdered, label: messages.form.editor_ol, format: 'ol', key: 'Shift+7' },
    quote: { icon: TextQuote, label: messages.form.editor_quote, format: 'quote', key: 'Shift+9' },
    pre: { icon: SquareCode, label: messages.form.editor_pre, format: 'pre' },
    link: { icon: Link, label: messages.form.editor_link, format: 'link', key: 'K' },
    unlink: { icon: Unlink, label: messages.form.editor_unlink, format: 'link' },
    image: { icon: Image, label: messages.form.editor_image, format: 'image' },
    left: { icon: AlignLeft, label: messages.form.editor_left, format: 'align' },
    center: { icon: AlignCenter, label: messages.form.editor_center, format: 'align' },
    right: { icon: AlignRight, label: messages.form.editor_right, format: 'align' },
    justify: { icon: AlignJustify, label: messages.vue.editor_justify, format: 'align' },
    indent: { icon: IndentIncrease, label: messages.vue.editor_indent },
    outdent: { icon: IndentDecrease, label: messages.vue.editor_outdent },
    clear: { icon: RemoveFormatting, label: messages.form.editor_clear },
    undo: { icon: Undo2, label: messages.form.editor_undo, key: 'Z' },
    redo: { icon: Redo2, label: messages.form.editor_redo, key: 'Shift+Z' },
    fullscreen: { icon: Maximize, label: messages.form.editor_fullscreen },
};
/** Los que se quedan encendidos. Los demás hacen algo una vez. */
const TOGGLES = new Set<string>(['bold', 'italic', 'underline', 'strike', 'code', 'h2', 'h3', 'ul', 'ol', 'quote', 'pre', 'link', 'left', 'center', 'right', 'justify']);

/** Por grupos, sin los que no sirven aquí ni los separadores que se quedan sin nada al lado. */
const groups = computed(() => {
    const result: Exclude<KoreEditorTool, '|'>[][] = [[]];
    for (const tool of props.toolbar ?? config.form.editor.toolbar) {
        if (tool === '|') result.push([]);
        else if (TOOLS[tool] && (tool !== 'image' || props.upload) && (!TOOLS[tool].format || editor.allows(TOOLS[tool].format))) result.at(-1)!.push(tool);
    }
    return result.filter((group) => group.length);
});

const isOn = (tool: string): boolean => (tool === 'fullscreen' ? fullscreen.value : editor.flags[tool as RichFlag]);
const isOff = (tool: string): boolean =>
    tool === 'undo' ? !editor.canUndo.value
    : tool === 'redo' ? !editor.canRedo.value
    : tool === 'unlink' ? !editor.flags.link
    : (tool === 'indent' || tool === 'outdent') && !editor.flags.ul && !editor.flags.ol;

function titleOf(tool: Exclude<KoreEditorTool, '|'>): string {
    const { label, key } = TOOLS[tool];
    if (!key) return label;
    return `${label} (${isMac.value ? `${key.replace('Shift+', '⇧').replace('Alt+', '⌥').replace(/(.)$/, '⌘$1')}` : `Ctrl+${key}`})`;
}

function use(tool: string): void {
    if (tool === 'link') openLink();
    else if (tool === 'image') pickImage();
    else if (tool === 'fullscreen') toggleFullscreen();
    else editor.run(tool);
}

/** Una sola parada del tabulador: dentro se va con las flechas. */
let stop: HTMLButtonElement | undefined;
const barButtons = (): HTMLButtonElement[] => Array.from(bar.value?.querySelectorAll('button') ?? []);

function syncBar(): void {
    const all = barButtons();
    const enabled = all.filter((b) => !b.disabled);
    if (!stop || !enabled.includes(stop)) stop = enabled[0];
    for (const button of all) button.tabIndex = button === stop ? 0 : -1;
}

function onBarFocusin(event: FocusEvent): void {
    stop = (event.target as Element).closest('button') ?? stop;
    syncBar();
}

function onBarKeydown(event: KeyboardEvent): void {
    const enabled = barButtons().filter((b) => !b.disabled);
    const at = enabled.indexOf(event.target as HTMLButtonElement);
    const forward = getComputedStyle(bar.value!).direction === 'rtl' ? -1 : 1;
    const to = { ArrowRight: at + forward, ArrowLeft: at - forward, Home: 0, End: enabled.length - 1 }[event.key];
    if (to === undefined || at === -1) return;
    event.preventDefault();
    enabled.at(to % enabled.length)?.focus();
}

/** Pulsar un botón se llevaría el foco, y con él la selección. */
function onBarMousedown(event: MouseEvent): void {
    if ((event.target as Element).closest('button')) event.preventDefault();
}

watch([groups, editor.canUndo, editor.canRedo, () => editor.flags.link, () => editor.flags.ul || editor.flags.ol], syncBar, { flush: 'post' });

// ── Enlace ──────────────────────────────────────────────────────────────────

const linking = ref(false);
const url = ref('');
const badUrl = ref(false);
/** El enlace que se está cambiando. Con el foco en el panel ya no se puede preguntar. */
const linkedTo = ref('');
const linkLayer = useLayer((event) => {
    event.preventDefault();
    closeLink();
});

function openLink(): void {
    if (locked.value || !editor.allows('link') || editor.isIn('pre')) return;
    editor.saveSelection();
    url.value = linkedTo.value = editor.currentLink();
    badUrl.value = false;
    linking.value = true;
    linkLayer.open();
    void nextTick(() => {
        urlInput.value?.focus();
        urlInput.value?.select();
    });
}

function hideLink(): void {
    if (!linking.value) return;
    linking.value = false;
    linkLayer.close();
}

function closeLink(): void {
    const here = document.activeElement;
    hideLink();
    // Con Escape desde otro campo, el foco se queda allí.
    if (here && here !== document.body && !frame.value?.contains(here)) return;
    editor.focus();
    // La barra del enlace puede haber desplazado la página.
    editor.selection()?.startContainer.parentElement?.scrollIntoView?.({ block: 'nearest' });
}

function applyLink(): void {
    const typed = url.value.trim();
    if (!typed) {
        closeLink();
        if (linkedTo.value) editor.run('unlink');
        return;
    }
    badUrl.value = !editor.normalizeUrl(typed);
    if (badUrl.value) return void urlInput.value?.focus();
    closeLink();
    editor.setLink(typed);
}

// ── Imágenes ────────────────────────────────────────────────────────────────

const progress = ref<number | null>(null);
const imageError = shallowRef('');
let aborter: AbortController | null = null;

const canUpload = (): boolean => Boolean(props.upload) && !locked.value && editor.allows('image');
const imagesIn = (data: DataTransfer | null): File[] => Array.from(data?.files ?? []).filter((f) => f.type.startsWith('image/'));

function pickImage(): void {
    editor.saveSelection();
    fileInput.value?.click();
}

function onPicked(): void {
    const files = Array.from(fileInput.value?.files ?? []);
    // Elegir dos veces el mismo archivo no avisaría la segunda.
    fileInput.value!.value = '';
    uploadImages(files);
}

function rejection(file: File): string | null {
    if (!matchesAccept(file, props.accept)) return messages.form.editor_image_type;
    const max = props.maxSize ?? config.form.upload.maxSize;
    if (!max || file.size <= max * 1024 * 1024) return null;
    return replaceText(messages.vue.editor_image_too_big, { max: formatBytes(max * 1024 * 1024) });
}

interface Upload {
    file: File;
    /** El sitio del texto en el que irá. Los que llegan juntos lo comparten. */
    place: string | null;
}
let queue: Upload[] = [];
let current: File | null = null;

function uploadImages(files: readonly File[]): void {
    if (!files.length || !canUpload()) return;
    const place = editor.keepPlace();
    queue.push(...files.map((file) => ({ file, place })));
    if (!aborter) void work();
}

/** De una en una: así quedan en el orden en que se pusieron. */
async function work(): Promise<void> {
    imageError.value = '';
    const mine = (aborter = new AbortController());
    uploading.value = true;
    for (let next = queue.shift(); next && !mine.signal.aborted; next = queue.shift()) {
        const { file, place } = next;
        current = file;
        try {
            const reason = rejection(file);
            if (reason) throw new KoreUploadError(reason);
            progress.value = 0;
            const saved = await props.upload!(file, { onProgress: (p) => (progress.value = Math.round(p)), signal: mine.signal });
            if (mine.signal.aborted) return;
            const { url: src, alt } = typeof saved === 'string' ? { url: saved } : saved;
            // Sin otro texto, el nombre del archivo dice más que nada.
            if (!editor.insertImage(src, alt ?? file.name.replace(/\.[^.]*$/, ''), place)) throw new KoreUploadError(messages.form.editor_image_error);
        } catch (error) {
            if (mine.signal.aborted) return;
            imageError.value = (error instanceof KoreUploadError && error.message) || messages.form.editor_image_error;
            emit('failed', file, error);
        }
        if (place && !queue.some((u) => u.place === place)) editor.dropPlace(place);
    }
    endUploads();
}

function endUploads(): void {
    for (const { place } of queue) if (place) editor.dropPlace(place);
    queue = [];
    current = null;
    aborter = null;
    progress.value = null;
    uploading.value = false;
}

function cancelUpload(): void {
    aborter?.abort();
    endUploads();
}

/** El campo se ha bloqueado: lo que faltaba no se va a poner, y hay que decirlo. */
function dropUploads(): void {
    const lost = [...(current ? [current] : []), ...queue.map((u) => u.file)];
    cancelUpload();
    for (const file of lost) emit('failed', file, new KoreUploadError(messages.form.editor_image_error));
}
onBeforeUnmount(() => aborter?.abort());

// ── Pantalla completa ───────────────────────────────────────────────────────

const fullscreen = ref(false);
const lockKey = Symbol('kore-editor');
let trap: FocusTrap | null = null;
const fullLayer = useLayer((event) => {
    event.preventDefault();
    leaveFullscreen();
}, 'screen');

function toggleFullscreen(): void {
    if (fullscreen.value) return leaveFullscreen();
    editor.saveSelection();
    fullscreen.value = true;
    fullLayer.open();
    lockScroll(lockKey);
    trap = createFocusTrap(frame.value!);
    trap.activate(() => area.value);
    void nextTick(() => editor.focus());
}

function leaveFullscreen(): void {
    if (!fullscreen.value) return;
    fullscreen.value = false;
    fullLayer.close();
    unlockScroll(lockKey);
    trap?.deactivate(false);
    trap = null;
}

// ── Eventos del área ────────────────────────────────────────────────────────

const KEYS: Record<string, string> = {
    KeyB: 'bold', KeyI: 'italic', KeyU: 'underline', KeyE: 'code', KeyK: 'link', KeyZ: 'undo',
    'Shift+KeyZ': 'redo', 'Shift+KeyX': 'strike', 'Shift+Digit7': 'ol', 'Shift+Digit8': 'ul', 'Shift+Digit9': 'quote',
    'Alt+Digit2': 'h2', 'Alt+Digit3': 'h3', 'Alt+Digit0': 'p',
};

function onKeydown(event: KeyboardEvent): void {
    if (locked.value || event.isComposing) return;
    // En Windows, AltGr llega como Ctrl+Alt: es como se escriben `@` y `#`.
    if (!isMac.value && event.getModifierState('AltGraph')) return;
    if (event.key === 'Tab' && !event.ctrlKey && !event.metaKey && !event.altKey) {
        // Solo si hay algo que mover: si no, el teclado se quedaría encerrado aquí.
        if (editor.isIn('li') && editor.indent(event.shiftKey)) event.preventDefault();
        return;
    }
    if (event.key === 'Enter' && event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) {
        event.preventDefault();
        editor.lineBreak();
        return;
    }
    // En un Mac, Ctrl+B, Ctrl+E o Ctrl+K mueven el cursor o borran.
    if (isMac.value ? !event.metaKey || event.ctrlKey : !event.ctrlKey || event.metaKey) return;
    // Por la posición de la tecla solo en los números: Mayús+8 no es un 8 en ningún teclado.
    const key = /^[a-z]$/i.test(event.key) ? `Key${event.key.toUpperCase()}` : event.code;
    const command = !isMac.value && key === 'KeyY' && !event.shiftKey ? 'redo' : KEYS[`${event.shiftKey ? 'Shift+' : ''}${event.altKey ? 'Alt+' : ''}${key}`];
    if (!command) return;
    event.preventDefault();
    use(command);
}

function onPaste(event: ClipboardEvent): void {
    const data = event.clipboardData;
    if (locked.value || !data) return;
    event.preventDefault();
    const html = data.getData('text/html');
    const text = data.getData('text/plain');
    const files = imagesIn(data);
    // Word manda el texto y además una foto de él: la imagen solo cuenta si viene sola.
    if (files.length && canUpload() && !text.trim()) uploadImages(files);
    else if (html || text) paste(html, text);
}

function paste(html: string, text: string): void {
    const link = /^\S+$/.test(text.trim()) && /^(https?:\/\/|mailto:)/i.test(text.trim()) ? text.trim() : null;
    if (link && editor.hasSelection() && !editor.isIn('pre') && editor.setLink(link)) return;
    if (html && !editor.isIn('pre')) editor.insertHtml(html);
    else editor.insertText(text);
}

/** Lo que se arrastra dentro del propio texto lo mueve el navegador. */
let dragging = false as boolean;

function onDrop(event: DragEvent): void {
    const data = event.dataTransfer;
    // El repintado quita de la página lo que se arrastraba, y su `dragend` no llega.
    const own = dragging;
    dragging = false;
    if (own || locked.value || !data) return;
    // Lo de fuera se sanea antes de entrar en la página, no después.
    event.preventDefault();
    const point = editor.rangeAt(event.clientX, event.clientY);
    if (point) editor.select(point);
    const files = imagesIn(data);
    if (files.length) {
        uploadImages(files);
    } else if (!data.files.length) {
        area.value?.focus({ preventScroll: true });
        paste(data.getData('text/html'), data.getData('text/plain'));
    }
}

const counterText = computed(() => {
    if (!props.counter && props.maxlength === undefined) return '';
    return props.maxlength === undefined ? String(length.value) : `${length.value}/${props.maxlength}`;
});

defineExpose({
    focus: () => editor.focus(),
    run: use,
    insertText: editor.insertText,
    insertHtml: editor.insertHtml,
    insertImage: ({ url: src, alt = '' }: KoreEditorImage) => void editor.insertImage(src, alt),
    /** El texto sin formato. */
    text: () => richTextOf(latest),
});
</script>

<template>
    <KoreField :label :hint :error-message :field-id :required :labelable="false" :data-kore-motion="motion" @label-click="locked || editor.focus()">
        <div
            ref="frame"
            class="kore-control flex flex-col"
            :class="[hasError && 'kore-invalid', fullscreen && 'fixed inset-0 rounded-none border-0']"
            :style="fullscreen ? { zIndex: fullLayer.z.value } : undefined"
            :data-disabled="disabled ? '' : undefined"
            :data-fullscreen="fullscreen ? '' : undefined"
            :role="fullscreen ? 'dialog' : undefined"
            :aria-modal="fullscreen ? 'true' : undefined"
            :aria-label="fullscreen ? (label ?? messages.form.editor_fullscreen) : undefined"
        >
            <RequiredInput :guard :form="(attrs.form as string | undefined)" />
            <span ref="sentinel" hidden>
                <input v-if="name" type="hidden" :name :value="model ?? ''" :disabled :form="(attrs.form as string | undefined)" />
            </span>

            <div
                v-if="!locked && (groups.length || $slots.tools)"
                ref="bar"
                role="toolbar"
                :aria-label="messages.form.editor_toolbar"
                :aria-controls="fieldId"
                class="flex shrink-0 flex-nowrap items-center gap-0.5 overflow-x-auto max-sm:contain-inline-size rounded-t-[inherit] border-b border-kore-border bg-kore-muted/30 px-1.5 py-1 sm:flex-wrap sm:overflow-x-visible"
                @mousedown="onBarMousedown"
                @focusin="onBarFocusin"
                @keydown="onBarKeydown"
            >
                <template v-for="(group, i) in groups" :key="i">
                    <span v-if="i" class="mx-1 h-5 w-px shrink-0 bg-kore-border" aria-hidden="true" />
                    <button
                        v-for="tool in group"
                        :key="tool"
                        type="button"
                        :data-tool="tool"
                        :aria-label="TOOLS[tool].label"
                        :title="titleOf(tool)"
                        :aria-pressed="TOGGLES.has(tool) || tool === 'fullscreen' ? isOn(tool) : undefined"
                        :disabled="isOff(tool) || (tool === 'image' && progress !== null)"
                        class="inline-flex size-8 pointer-coarse:size-9 shrink-0 items-center justify-center rounded-kore-sm kore-transition kore-focus disabled:opacity-40"
                        :class="TOGGLES.has(tool) && isOn(tool) ? 'bg-kore-primary/10 text-kore-primary-text' : 'text-kore-muted-fg enabled:hover:bg-kore-muted enabled:hover:text-kore-fg'"
                        @click="use(tool)"
                    >
                        <component :is="tool === 'fullscreen' && fullscreen ? Minimize : TOOLS[tool].icon" class="size-4" aria-hidden="true" />
                    </button>
                </template>
                <slot name="tools" :run="use" :insert-text="editor.insertText" :insert-html="editor.insertHtml" :flags="editor.flags" />
            </div>

            <!-- Junto a la barra: debajo de un texto largo no se vería. -->
            <div v-if="linking" class="flex shrink-0 flex-wrap items-center gap-2 border-b border-kore-border bg-kore-muted/30 px-3 py-2" @keydown.enter.prevent="applyLink">
                <label :for="`${uid}-url`" class="shrink-0 text-xs text-kore-muted-fg">{{ messages.form.editor_url }}</label>
                <!-- `text` y no `url`: se admite `ejemplo.com` y `/ruta`. -->
                <input
                    :id="`${uid}-url`"
                    ref="urlInput"
                    v-model="url"
                    type="text"
                    inputmode="url"
                    autocapitalize="off"
                    autocomplete="off"
                    spellcheck="false"
                    :placeholder="messages.form.editor_url_placeholder"
                    :aria-invalid="badUrl ? 'true' : undefined"
                    :aria-describedby="badUrl ? `${uid}-url-error` : undefined"
                    class="min-w-0 flex-1 basis-40 rounded-kore-sm px-2 py-1 text-sm pointer-coarse:text-base kore-control"
                    @input="badUrl = false"
                />
                <a
                    v-if="linkedTo"
                    :href="linkedTo"
                    target="_blank"
                    rel="noopener noreferrer"
                    :aria-label="messages.vue.editor_open_link"
                    :title="messages.vue.editor_open_link"
                    class="rounded-kore-sm p-1.5 text-kore-muted-fg hover:text-kore-fg kore-transition kore-focus"
                >
                    <ExternalLink class="size-4" aria-hidden="true" />
                </a>
                <button type="button" class="min-h-7 rounded-kore-sm bg-kore-primary px-3 py-1.5 text-xs font-medium text-kore-primary-fg kore-focus" @click="applyLink">{{ messages.form.editor_apply }}</button>
                <button type="button" class="min-h-7 rounded-kore-sm px-2 py-1.5 text-xs text-kore-muted-fg hover:text-kore-fg kore-focus" @keydown.enter.stop @click="closeLink">{{ messages.ui.close }}</button>
                <p v-if="badUrl" :id="`${uid}-url-error`" role="alert" class="basis-full text-xs text-kore-destructive-text">{{ messages.vue.editor_bad_url }}</p>
            </div>

            <div class="relative" :class="fullscreen && 'flex min-h-0 flex-1 flex-col'">
                <!-- eslint-disable vue/no-v-html -- saneado en `parseRichText` -->
                <div
                    v-bind="$attrs"
                    :id="fieldId"
                    ref="area"
                    role="textbox"
                    aria-multiline="true"
                    :contenteditable="locked ? 'false' : 'true'"
                    :tabindex="disabled ? undefined : 0"
                    spellcheck="true"
                    :aria-labelledby="label ? `${fieldId}-label` : ($attrs['aria-labelledby'] as string | undefined)"
                    :aria-describedby="describedBy"
                    :aria-placeholder="placeholder"
                    :aria-required="required || undefined"
                    :aria-invalid="hasError ? 'true' : undefined"
                    :aria-readonly="readonly || undefined"
                    :aria-disabled="disabled || undefined"
                    class="kore-prose overflow-y-auto wrap-anywhere outline-none"
                    :class="[CONTROL_SIZE[size], fullscreen && 'mx-auto w-full max-w-3xl flex-1']"
                    :style="fullscreen ? undefined : { minHeight: minHeight ?? config.form.editor.minHeight, maxHeight: maxHeight ?? config.form.editor.maxHeight ?? undefined }"
                    @beforeinput="editor.onBeforeInput($event as InputEvent)"
                    @input="editor.onInput"
                    @compositionstart="editor.onCompositionStart"
                    @compositionend="editor.onCompositionEnd"
                    @keydown="onKeydown"
                    @paste="onPaste"
                    @dragstart="dragging = true"
                    @dragend="dragging = false"
                    @drop="onDrop"
                    @blur="flush"
                    v-html="serverHtml"
                />
                <!-- eslint-enable vue/no-v-html -->
                <div
                    v-if="placeholder && blank"
                    aria-hidden="true"
                    data-kore-placeholder
                    class="pointer-events-none absolute inset-x-0 top-0 text-kore-muted-fg"
                    :class="[CONTROL_SIZE[size], fullscreen && 'mx-auto w-full max-w-3xl']"
                >{{ placeholder }}</div>
            </div>

            <template v-if="upload && !locked">
                <input ref="fileInput" type="file" :accept multiple hidden tabindex="-1" aria-hidden="true" @change.stop="onPicked" @input.stop />
                <div v-if="progress !== null" role="status" class="flex shrink-0 items-center gap-3 border-t border-kore-border px-3 py-1.5 text-xs text-kore-muted-fg">
                    <span>{{ messages.form.editor_image_uploading }}</span>
                    <span class="h-1 flex-1 overflow-hidden rounded-full bg-kore-muted" aria-hidden="true">
                        <span class="block h-full bg-kore-primary transition-[width] kore-duration-base" :style="{ width: `${progress}%` }" />
                    </span>
                    <button type="button" class="min-h-6 rounded-kore-sm px-1 hover:text-kore-fg kore-focus" @click="cancelUpload">{{ messages.confirm.cancel }}</button>
                </div>
                <p v-if="imageError" role="alert" class="shrink-0 border-t border-kore-border px-3 py-1.5 text-xs text-kore-destructive-text">{{ imageError }}</p>
            </template>

            <div v-if="counterText" class="flex shrink-0 justify-end border-t border-kore-border px-3 py-1">
                <span data-kore-counter class="text-xs tabular-nums" :class="maxlength !== undefined && length > maxlength ? 'text-kore-destructive-text' : 'text-kore-muted-fg'">{{ counterText }}</span>
            </div>
        </div>
    </KoreField>
</template>
