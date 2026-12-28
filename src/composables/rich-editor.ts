/**
 * El área editable: une el DOM que escribe el navegador con las operaciones de `rich-edit`.
 *
 * Escribir, borrar y la negrita los hace el navegador. Los bloques, el pegado y deshacer,
 * no: se lee el DOM, se opera sobre el árbol y se vuelve a pintar. Por eso el historial
 * también es propio, con copias del contenido; el del navegador no sabría de esos cambios.
 */
import { onBeforeUnmount, onMounted, reactive, ref, type Ref } from 'vue';
import {
    alignBlock, autoformat, breakBlock, clearFormats, editRichText, END, eraseBlock, indentList, insertBlocks, outdentList, setBlock, START, toggleBlock,
    toggleInline, toggleList, toggleQuote, withoutMarkers, type RichOperation,
} from '../utils/rich-edit';
import { ALIGN_CLASS, BLOCK, escapeHtml, parseRichText, renderRichText, richTextOf, safeUrl, type KoreRichFormat, type RichAlign, type RichNode } from '../utils/rich-text';

const FLAGS = ['bold', 'italic', 'underline', 'strike', 'code', 'h2', 'h3', 'ul', 'ol', 'quote', 'pre', 'link', 'left', 'center', 'right', 'justify'] as const;
export type RichFlag = (typeof FLAGS)[number];

interface Snapshot {
    html: string;
    /** Con qué se hizo: teclear seguido es un solo paso. */
    kind: string;
    at: number;
}

const TYPING_PAUSE = 700;
const MAX_HISTORY = 100;

/** `ejemplo.com` es una página y `ana@ejemplo.com` un correo, aunque no lleven esquema. */
export function normalizeUrl(typed: string): string | null {
    const url = typed.trim();
    if (/^[^\s@/:]+@[^\s@/]+\.[^\s@/]+$/.test(url)) return `mailto:${url}`;
    const guessed = /^(?:[a-z][a-z\d+.-]*:(?!\d)|[/#?.])/i.test(url) || !/^[^\s/]+\.[a-z]{2,}(?::\d+)?(?:[/?#]|$)/i.test(url) ? url : `https://${url}`;
    return /\s/.test(guessed) ? null : safeUrl(guessed);
}

export function useRichEditor(settings: {
    root: Readonly<Ref<HTMLElement | null>>;
    editable: () => boolean;
    formats: () => readonly KoreRichFormat[] | undefined;
    maxLength: () => number | undefined;
    onChange: () => void;
}) {
    const allows = (format: KoreRichFormat): boolean => settings.formats()?.includes(format) ?? true;
    const options = () => ({ formats: settings.formats() });
    const flags = reactive(Object.fromEntries(FLAGS.map((f) => [f, false])) as Record<RichFlag, boolean>);
    const canUndo = ref(false);
    const canRedo = ref(false);

    let history: Snapshot[] = [];
    let position = -1;
    let composing = false;
    /** Safari avisa con `beforeinput` también de los comandos que lanza este código. */
    let commanding = false;
    /** Una dirección pegada o el nombre de un botón, mientras el foco está en otro sitio. */
    let saved: Range | null = null;

    const el = (): HTMLElement => settings.root.value!;

    // ── Selección ───────────────────────────────────────────────────────────

    function selection(): Range | null {
        const root = settings.root.value;
        const current = root && window.getSelection();
        if (!current || !current.rangeCount) return null;
        const range = current.getRangeAt(0);
        return root.contains(range.commonAncestorContainer) ? range : null;
    }

    function select(range: Range): void {
        const current = window.getSelection();
        current?.removeAllRanges();
        current?.addRange(range);
    }

    const hasFocus = (): boolean => document.activeElement === settings.root.value;

    function focus(): void {
        if (!hasFocus()) el().focus({ preventScroll: true });
        if (saved) select(saved);
        else if (!selection()) caretAtEnd();
        saved = null;
    }

    function caretAtEnd(): void {
        const range = document.createRange();
        range.selectNodeContents(el());
        // Dentro del último bloque, no detrás de él.
        let last: Node = el();
        while (last.lastChild && !(last.lastChild instanceof HTMLBRElement) && !(last.lastChild instanceof HTMLImageElement)) last = last.lastChild;
        range.setStart(last, last instanceof Text ? last.length : last.lastChild instanceof HTMLBRElement ? 0 : last.childNodes.length);
        range.collapse(true);
        select(range);
    }

    /** El HTML del área, con la selección metida como dos caracteres. No toca el DOM. */
    function markedHtml(range = selection()): string {
        const root = el();
        if (!range) return root.innerHTML;
        const copy = root.cloneNode(true) as HTMLElement;
        const twin = (node: Node): Node => {
            const path: number[] = [];
            for (let n = node; n !== root; n = n.parentNode!) path.push([...n.parentNode!.childNodes].indexOf(n as ChildNode));
            return path.reduceRight<Node>((n, i) => n.childNodes[i]!, copy);
        };
        const put = (node: Node, offset: number, mark: string): void => {
            if (node instanceof Text) node.insertData(offset, mark);
            else node.insertBefore(document.createTextNode(mark), node.childNodes[offset] ?? null);
        };
        const [start, end] = [twin(range.startContainer), twin(range.endContainer)];
        // El final primero: poner el inicio correría su posición.
        put(end, range.endOffset, END);
        put(start, range.startOffset, START);
        return copy.innerHTML;
    }

    /** Pinta un HTML con marcas y deja la selección donde estén. */
    function paint(html: string, withSelection = true): void {
        const root = el();
        root.innerHTML = html;
        const points: Partial<Record<string, [Text, number]>> = {};
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let text = walker.nextNode() as Text | null; text; text = walker.nextNode() as Text | null) {
            for (const mark of [START, END]) {
                const at = text.data.indexOf(mark);
                if (at === -1) continue;
                text.deleteData(at, 1);
                points[mark] = [text, at];
            }
        }
        root.querySelectorAll<HTMLElement>('p, h2, h3, li, pre').forEach(fill);
        const start = points[START];
        const end = points[END];
        if (!withSelection || !start || !end) return;
        const range = document.createRange();
        range.setStart(...start);
        range.setEnd(...end);
        select(range);
    }

    /** Un bloque vacío mide cero y el cursor no se ve: necesita un `<br>`. Igual tras un salto al final. */
    function fill(block: HTMLElement): void {
        const inline = [...block.childNodes].filter((n) => !(n instanceof HTMLUListElement || n instanceof HTMLOListElement));
        const real = inline.filter((n) => !(n instanceof Text) || n.data !== '');
        const last = real.at(-1);
        const open = !last || last instanceof HTMLBRElement || (last instanceof Text && block.tagName === 'PRE' && last.data.endsWith('\n'));
        if (open && !(real.length === 1 && last instanceof HTMLBRElement)) {
            block.insertBefore(document.createElement('br'), (inline.at(-1)?.nextSibling as ChildNode | null) ?? (inline.length ? null : block.firstChild));
        }
    }

    /** Para el área no hay `<code>` dentro de `<pre>`, y el primer salto de un `<pre>` se lo come el navegador. */
    const toEditable = (nodes: readonly RichNode[]): string =>
        renderRichText(nodes).replaceAll('<pre><code>', '<pre>\n').replaceAll('</code></pre>', '</pre>') || '<p></p>';

    const read = (html = el().innerHTML): RichNode[] => parseRichText(html, options());

    // ── Historial ───────────────────────────────────────────────────────────

    function updateHistory(): void {
        canUndo.value = position > 0;
        canRedo.value = position < history.length - 1;
    }

    function record(kind: string): void {
        const html = markedHtml();
        const current = history[position];
        const now = Date.now();
        if (current && withoutMarkers(current.html) === withoutMarkers(html)) {
            current.html = html;
            return;
        }
        const same = kind !== '' && current?.kind === kind && now - current.at < TYPING_PAUSE && position > 0;
        history.length = position + 1;
        if (same) history[position] = { html, kind, at: now };
        else history.push({ html, kind, at: now });
        if (history.length > MAX_HISTORY) history.shift();
        position = history.length - 1;
        updateHistory();
    }

    function travel(step: number): void {
        const target = history[position + step];
        if (!target || !settings.editable()) return;
        position += step;
        if (!hasFocus()) el().focus({ preventScroll: true });
        paint(target.html);
        updateHistory();
        changed();
    }

    // ── Cambios ─────────────────────────────────────────────────────────────

    function changed(): void {
        settings.onChange();
        readFlags();
    }

    /** Aplica una operación de bloque. `false` si no había nada que hacer. */
    function edit(operation: RichOperation): boolean {
        if (!settings.editable()) return false;
        focus();
        record('');
        const nodes = editRichText(read(markedHtml()), operation);
        if (!nodes) return false;
        paint(toEditable(nodes));
        record('');
        changed();
        return true;
    }

    /** Un comando del navegador, para el formato dentro de una línea. */
    function native(command: string, value?: string): void {
        if (!settings.editable()) return;
        focus();
        record('');
        // La bandera es de todo el documento. Con ella puesta, escribe estilos en vez de etiquetas.
        document.execCommand('styleWithCSS', false, 'false');
        commanding = true;
        document.execCommand(command, false, value);
        commanding = false;
        record('');
        changed();
    }

    /** Pone el contenido desde fuera. Deshacer no lo atraviesa. */
    function load(html: string): void {
        const range = hasFocus() ? selection() : null;
        const before = range?.cloneRange();
        before?.selectNodeContents(el());
        if (range) before!.setEnd(range.endContainer, range.endOffset);
        const offset = before?.toString().length;
        paint(toEditable(read(html)), false);
        saved = null;
        if (offset !== undefined) caretAt(offset);
        history = [];
        position = -1;
        record('');
        updateHistory();
        readFlags();
    }

    function caretAt(offset: number): void {
        const walker = document.createTreeWalker(el(), NodeFilter.SHOW_TEXT);
        let left = offset;
        for (let text = walker.nextNode() as Text | null; text; text = walker.nextNode() as Text | null) {
            if (left <= text.length) {
                const range = document.createRange();
                range.setStart(text, left);
                range.collapse(true);
                return select(range);
            }
            left -= text.length;
        }
        caretAtEnd();
    }

    // ── Estado de la barra ──────────────────────────────────────────────────

    function closest(selector: string): HTMLElement | null {
        const node = selection()?.startContainer;
        const from = node instanceof Element ? node : node?.parentElement;
        const found = from?.closest<HTMLElement>(selector) ?? null;
        return found && found !== el() && el().contains(found) ? found : null;
    }

    const state = (command: string): boolean => {
        try {
            return document.queryCommandState(command);
        } catch {
            return false;
        }
    };

    function readFlags(): void {
        if (!settings.root.value || !selection()) return;
        const block = closest('p, h2, h3, li, blockquote, div');
        const align = (Object.keys(ALIGN_CLASS) as RichAlign[]).find((a) => a !== 'left' && block?.classList.contains(ALIGN_CLASS[a])) ?? 'left';
        const heading = closest('h2, h3');
        const list = closest('ul, ol')?.tagName;
        Object.assign(flags, {
            // Un título ya es grueso: el navegador diría que siempre está en negrita.
            bold: state('bold') && (!heading || !!closest('b, strong')),
            italic: state('italic'), underline: state('underline') && !closest('a'), strike: state('strikeThrough'),
            code: !!closest('code'), h2: heading?.tagName === 'H2', h3: heading?.tagName === 'H3',
            ul: list === 'UL', ol: list === 'OL', quote: !!closest('blockquote'), pre: !!closest('pre'), link: !!closest('a'),
            left: align === 'left', center: align === 'center', right: align === 'right', justify: align === 'justify',
        } satisfies Record<RichFlag, boolean>);
    }

    // ── Órdenes ─────────────────────────────────────────────────────────────

    /** El enlace del cursor, entero. */
    function selectLink(): boolean {
        const link = closest('a');
        if (!link || !selection()?.collapsed) return !!link;
        const range = document.createRange();
        range.selectNodeContents(link);
        select(range);
        return true;
    }

    function setLink(typed: string): boolean {
        const url = normalizeUrl(typed);
        if (!url || !settings.editable() || !allows('link')) return false;
        focus();
        const link = closest('a');
        // Firefox no cambia con `createLink` la dirección de un enlace que ya existe.
        if (link?.contains(selection()!.endContainer)) {
            record('');
            link.setAttribute('href', url);
            selection()?.collapse(false);
            record('');
            changed();
            return true;
        }
        const range = selection();
        // Sin nada elegido, el texto del enlace es lo que se ha escrito.
        if (range?.collapsed) insertHtml(`<a href="${escapeHtml(url)}">${escapeHtml(typed.trim())}</a>`);
        else {
            native('createLink', url);
            selection()?.collapse(false);
        }
        return true;
    }

    function unlink(): void {
        focus();
        if (selectLink() || !selection()?.collapsed) native('unlink');
        selection()?.collapse(false);
    }

    function removeSelected(): void {
        if (selection()?.collapsed === false) {
            commanding = true;
            document.execCommand('delete');
            commanding = false;
        }
    }

    /** Un salto dentro del párrafo. */
    function lineBreak(): void {
        if (!settings.editable()) return;
        if (closest('pre')) {
            removeSelected();
            edit(breakBlock);
        } else insertHtml('<br>');
    }

    /** Mete HTML saneado donde está el cursor. */
    function insertHtml(html: string): void {
        if (!settings.editable()) return;
        focus();
        const nodes = read(html);
        const limit = settings.maxLength();
        record('');
        removeSelected();
        if (limit !== undefined) {
            const room = limit - textLength();
            const text = richTextOf(nodes);
            // Lo que no cabe se corta, y para cortarlo tiene que ser texto.
            if ([...text].length > 0 && text.length > room) return void edit(insertBlocks([{ tag: 'p', attrs: {}, children: [escapeHtml(text.slice(0, Math.max(0, room)))] }]));
        }
        edit(insertBlocks(nodes));
    }

    const insertText = (text: string): void =>
        insertHtml(
            text.replace(/\r\n?/g, '\n').replace(/\n+$/, '').split(/\n{2,}/).map((p) => `<p>${p.split('\n').map(escapeHtml).join('<br>')}</p>`).join(''),
        );

    const textLength = (): number => (el().textContent ?? '').length;

    const COMMANDS: Record<string, { format: KoreRichFormat | null; run: () => unknown }> = {
        bold: { format: 'bold', run: () => closest('h2, h3') || native('bold') },
        italic: { format: 'italic', run: () => native('italic') },
        underline: { format: 'underline', run: () => native('underline') },
        strike: { format: 'strike', run: () => native('strikeThrough') },
        code: { format: 'code', run: () => edit(toggleInline('code')) },
        h2: { format: 'h2', run: () => edit(toggleBlock('h2')) },
        h3: { format: 'h3', run: () => edit(toggleBlock('h3')) },
        pre: { format: 'pre', run: () => edit(toggleBlock('pre')) },
        p: { format: null, run: () => edit(setBlock('p')) },
        ul: { format: 'ul', run: () => edit(toggleList('ul')) },
        ol: { format: 'ol', run: () => edit(toggleList('ol')) },
        quote: { format: 'quote', run: () => edit(toggleQuote) },
        left: { format: 'align', run: () => edit(alignBlock('left')) },
        center: { format: 'align', run: () => edit(alignBlock('center')) },
        right: { format: 'align', run: () => edit(alignBlock('right')) },
        justify: { format: 'align', run: () => edit(alignBlock('justify')) },
        indent: { format: null, run: () => edit(indentList) },
        outdent: { format: null, run: () => edit(outdentList) },
        unlink: { format: 'link', run: unlink },
        clear: { format: null, run: () => (selection()?.collapsed ? native('removeFormat') : edit(clearFormats)) },
        undo: { format: null, run: () => travel(-1) },
        redo: { format: null, run: () => travel(1) },
    };

    function run(command: string): void {
        const found = COMMANDS[command];
        if (!found || !settings.editable() || (found.format && !allows(found.format))) return;
        focus();
        // Dentro del código no hay formato.
        if (closest('pre') && ['bold', 'italic', 'underline', 'strike', 'code'].includes(command)) return;
        found.run();
        // En la barra se ha pulsado un botón: la escritura que siga es otro paso.
        const current = history[position];
        if (current) current.kind = '';
    }

    // ── Eventos del área ────────────────────────────────────────────────────

    function onBeforeInput(event: InputEvent): void {
        if (event.isComposing || commanding) return;
        const { inputType: type } = event;
        const own: Record<string, () => unknown> = {
            historyUndo: () => travel(-1),
            historyRedo: () => travel(1),
            // Vienen del menú del sistema o de la barra del teclado en iOS.
            formatBold: () => run('bold'), formatItalic: () => run('italic'), formatUnderline: () => run('underline'),
        };
        if (own[type]) {
            event.preventDefault();
            own[type]();
            return;
        }
        const collapsed = selection()?.collapsed ?? true;
        if (type === 'insertParagraph') {
            if (!collapsed) {
                record('');
                removeSelected();
            }
            if (edit(breakBlock) || !collapsed) event.preventDefault();
            if (!collapsed && !event.defaultPrevented) return;
        } else if (type === 'insertLineBreak' && closest('pre')) {
            event.preventDefault();
            lineBreak();
        } else if (type === 'deleteContentBackward' && collapsed) {
            if (edit(eraseBlock)) event.preventDefault();
        } else if (type.startsWith('insertText') && collapsed) {
            const limit = settings.maxLength();
            // Borrar y moverse siguen valiendo; si no, no habría forma de corregir.
            if (limit !== undefined && textLength() + (event.data?.length ?? 1) > limit) event.preventDefault();
        }
    }

    function onInput(event: Event): void {
        if (composing) return;
        const { inputType: type = '', data } = event as InputEvent;
        const root = el();
        // Lo soltado trae sus estilos, y al borrarlo todo el navegador deja el texto sin párrafo.
        const loose = [...root.childNodes].some((n) => !(n instanceof HTMLElement && BLOCK.has(n.tagName.toLowerCase()))) || !root.firstChild;
        if (loose || type === 'insertFromDrop') paint(toEditable(read(markedHtml())), hasFocus());
        if (type === 'insertText' && data) softenSpace(data.length);
        record(/^(insertText|insertCompositionText|deleteContent)/.test(type) ? type.slice(0, 7) : '');
        if (data && /\s$/.test(data) && /^(insertText|insertCompositionText)$/.test(type)) tryAutoformat();
        changed();
    }

    /**
     * Un espacio al final de la línea se escribe duro para que se vea. Chrome y Safari lo
     * ablandan al seguir escribiendo; Firefox no, y esa línea ya no se partiría por ahí.
     */
    function softenSpace(typed: number): void {
        const range = selection();
        const block = closest('p, h2, h3, li, pre');
        if (!range?.collapsed || !(range.startContainer instanceof Text) || !block) return;
        const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
        walker.currentNode = range.startContainer;
        let text: Text | null = range.startContainer;
        let at = range.startOffset - typed - 1;
        if (/^\s/.test(text.data.slice(at + 1))) return;
        while (text && at < 0) {
            text = walker.previousNode() as Text | null;
            at += text?.length ?? 0;
        }
        if (text?.data[at] === '\u00a0' && /\S/.test(text.data[at - 1] ?? '')) text.replaceData(at, 1, ' ');
    }

    function tryAutoformat(): void {
        const range = selection();
        const text = range?.collapsed && range.startContainer instanceof Text ? range.startContainer.data.slice(0, range.startOffset) : '';
        if (/^(#{1,3}|[-*+>]|1[.)])\s$/.test(text)) edit(autoformat((format) => allows(format as KoreRichFormat)));
    }

    function onCompositionEnd(event: CompositionEvent): void {
        composing = false;
        record('insertT');
        if (/\s$/.test(event.data)) tryAutoformat();
        changed();
    }

    /** Un área vacía no tiene dónde escribir: sin párrafo, cada navegador inventa el suyo. */
    const onSelectionChange = (): void => {
        if (!composing && hasFocus()) readFlags();
    };

    onMounted(() => {
        // Lo que crea el navegador al pulsar Intro. Sin esto, Chrome escribe `<div>`.
        // jsdom no lo tiene, y los tests de quien use la librería montan esto.
        document.execCommand?.('defaultParagraphSeparator', false, 'p');
        document.addEventListener('selectionchange', onSelectionChange);
    });
    onBeforeUnmount(() => document.removeEventListener('selectionchange', onSelectionChange));

    return {
        flags, canUndo, canRedo, allows, load, read, run, focus, lineBreak, setLink, insertHtml, insertText, normalizeUrl,
        /** El enlace en el que está el cursor. */
        currentLink: (): string => closest('a')?.getAttribute('href') ?? '',
        isIn: (selector: string): boolean => !!closest(selector),
        hasSelection: (): boolean => selection()?.collapsed === false,
        /** Guarda la selección antes de llevar el foco a otro sitio. Un `Range` se corrige solo si el texto cambia. */
        saveSelection: (): Range | null => (saved = selection()?.cloneRange() ?? saved),
        select, selection, textLength,
        /** Un nivel más o menos en una lista. `false` si no hay nada que mover. */
        indent: (back: boolean): boolean => edit(back ? outdentList : indentList),
        /** El hueco del texto que hay en un punto de la pantalla. */
        rangeAt(x: number, y: number): Range | null {
            const range = document.caretRangeFromPoint?.(x, y) ?? null;
            const position = range ? null : document.caretPositionFromPoint?.(x, y);
            if (!position) return range && el().contains(range.startContainer) ? range : null;
            if (!el().contains(position.offsetNode)) return null;
            const made = document.createRange();
            made.setStart(position.offsetNode, position.offset);
            return made;
        },
        onBeforeInput, onInput, onCompositionEnd,
        onCompositionStart: (): void => void (composing = true),
    };
}

export type RichEditor = ReturnType<typeof useRichEditor>;
