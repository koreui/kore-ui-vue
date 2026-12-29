/**
 * El área editable: une el DOM que escribe el navegador con las operaciones de `rich-edit`.
 *
 * Escribir, borrar y la negrita los hace el navegador. Los bloques, el pegado y deshacer,
 * no: se lee el DOM, se opera sobre el árbol y se vuelve a pintar. Por eso el historial
 * también es propio, con copias del contenido; el del navegador no sabría de esos cambios.
 */
import { onBeforeUnmount, onMounted, reactive, ref, type Ref } from 'vue';
import {
    alignBlock, append, autoformat, breakBlock, clearFormats, deleteSelected, editRichText, END, eraseBlock, firstOf, indentList, inOrder, insertAt,
    insertBlocks, linkSelected, outdentList, PLACES, plainIfEmpty, setBlock, splitBlock, START, toggleBlock, toggleInline, toggleList, toggleQuote,
    typeMarked, typeText, withoutMarkers, type RichOperation,
} from '../utils/rich-edit';
import {
    ALIGN_CLASS, BLOCK, characterStart, cutRichText, escapeHtml, parseRichText, renderRichText, richTextOf, safeUrl, type KoreRichFormat, type RichAlign, type RichElement, type RichNode,
} from '../utils/rich-text';

const FLAGS = ['bold', 'italic', 'underline', 'strike', 'code', 'h2', 'h3', 'ul', 'ol', 'quote', 'pre', 'link', 'left', 'center', 'right', 'justify'] as const;
export type RichFlag = (typeof FLAGS)[number];

interface Snapshot {
    html: string;
    /** Con qué se hizo: teclear seguido es un solo paso. */
    kind: string;
    at: number;
}

/** La selección y los sitios guardados, dentro del texto. */
const MARK = /[\ufdd0-\ufde1]/;

const TYPING_PAUSE = 700;
const MAX_HISTORY = 100;

/** `ejemplo.com` es una página y `ana@ejemplo.com` un correo, aunque no lleven esquema. */
export function normalizeUrl(typed: string): string | null {
    const url = typed.trim();
    // Un servidor de pruebas o de la red de casa.
    if (/^(?:localhost|\d{1,3}(?:\.\d{1,3}){3})(?::\d+)?(?:[/?#]\S*)?$/i.test(url)) return safeUrl(`http://${url}`);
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
    /** La selección, mientras el foco está en el panel del enlace o en el selector de archivos. */
    let saved: Range | null = null;
    /** Dónde irá cada imagen que se está subiendo. `null` si ese sitio ya no existe. */
    const places = new Map<string, Range | null>();
    /** Se ha pulsado el botón de código sin nada elegido: lo siguiente que se escriba lo será. */
    let pendingCode: Range | null = null;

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

    const isSame = (a: Range, b: Range): boolean =>
        a.startContainer === b.startContainer && a.startOffset === b.startOffset && a.endContainer === b.endContainer && a.endOffset === b.endOffset;

    /** El área es de derecha a izquierda, y ahí lo normal es alinear a la derecha. */
    const naturalAlign = (): RichAlign => (getComputedStyle(el()).direction === 'rtl' ? 'right' : 'left');

    const blockAt = (node: Node): Element | null => (node instanceof Element ? node : node.parentElement)?.closest('p, h2, h3, li, pre') ?? null;
    const crossesBlocks = (range = selection()): boolean => !!range && !range.collapsed && blockAt(range.startContainer) !== blockAt(range.endContainer);

    const hasFocus = (): boolean => document.activeElement === settings.root.value;

    function focus(): void {
        // Con el foco ya en el texto manda lo que haya elegido ahí: `selectionchange` puede no haber llegado aún.
        const back = hasFocus() ? null : saved;
        if (!hasFocus()) el().focus({ preventScroll: true });
        if (back) select(back);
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

    /** Con «seleccionar todo», Firefox da los bloques enteros. Se baja hasta dentro del primero y del último. */
    function inBlock(node: Node, offset: number, atEnd: boolean): [Node, number] {
        for (;;) {
            const child = node.childNodes[atEnd ? offset - 1 : offset];
            if (!(child instanceof HTMLElement) || !BLOCK.has(child.tagName.toLowerCase())) return [node, offset];
            node = child;
            offset = atEnd ? child.childNodes.length : 0;
        }
    }

    /** El HTML del área, con la selección y los sitios guardados metidos como caracteres. No toca el DOM. */
    function markedHtml(range = selection()): string {
        const root = el();
        const points: { node: Node; offset: number; mark: string }[] = [];
        for (const [mark, place] of places) if (place && root.contains(place.startContainer)) points.push({ node: place.startContainer, offset: place.startOffset, mark });
        if (range) {
            const [endNode, endOffset] = range.collapsed ? [range.endContainer, range.endOffset] : inBlock(range.endContainer, range.endOffset, true);
            const [startNode, startOffset] = range.collapsed ? [endNode, endOffset] : inBlock(range.startContainer, range.startOffset, false);
            points.push({ node: endNode, offset: endOffset, mark: END }, { node: startNode, offset: startOffset, mark: START });
        }
        if (!points.length) return root.innerHTML;

        const copy = root.cloneNode(true) as HTMLElement;
        const twin = (node: Node): Node => {
            const path: number[] = [];
            for (let n = node; n !== root; n = n.parentNode!) path.push([...n.parentNode!.childNodes].indexOf(n as ChildNode));
            return path.reduceRight<Node>((n, i) => n.childNodes[i]!, copy);
        };
        const at = ({ node, offset }: { node: Node; offset: number }): Range => {
            const spot = document.createRange();
            spot.setStart(node, offset);
            return spot;
        };
        // Del último al primero: cada marca correría la posición de las que van detrás.
        // En el mismo punto quedan en el orden inicio, fin y sitio guardado.
        const order = points.map((point, i) => ({ ...point, i, copy: twin(point.node), spot: at(point) }));
        order.sort((x, y) => y.spot.compareBoundaryPoints(Range.START_TO_START, x.spot) || x.i - y.i);
        for (const { copy: node, offset, mark } of order) {
            if (node instanceof Text) node.insertData(offset, mark);
            else node.insertBefore(document.createTextNode(mark), node.childNodes[offset] ?? null);
        }
        return copy.innerHTML;
    }

    /** Pinta un HTML con marcas y deja la selección donde estén. */
    function paint(html: string, withSelection = true): void {
        const root = el();
        root.innerHTML = html;
        const points = new Map<string, [Text, number]>();
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let text = walker.nextNode() as Text | null; text; text = walker.nextNode() as Text | null) {
            for (let at = text.data.search(MARK); at !== -1; at = text.data.search(MARK)) {
                points.set(text.data[at]!, [text, at]);
                text.deleteData(at, 1);
            }
        }
        root.querySelectorAll<HTMLElement>('p, h2, h3, li, pre').forEach(fill);
        for (const mark of places.keys()) {
            const point = points.get(mark);
            const place = point ? document.createRange() : null;
            place?.setStart(...point!);
            places.set(mark, place);
        }
        const start = points.get(START);
        const end = points.get(END);
        const range = start && end ? document.createRange() : null;
        range?.setStart(...start!);
        range?.setEnd(...end!);
        // En un texto vacío, Firefox escribe en el siguiente que encuentra. Los rangos se corrigen solos.
        for (const [text] of points.values()) if (!text.data) text.remove();
        if (!range) return;
        // Elegir algo en Safari trae el foco, y la persona puede estar escribiendo en otro campo.
        if (withSelection) select(range);
        else saved = range;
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

    const read = (html = el().innerHTML): RichNode[] => parseRichText(html, { ...options(), own: true });

    // ── Historial ───────────────────────────────────────────────────────────

    function updateHistory(): void {
        canUndo.value = position > 0;
        canRedo.value = position < history.length - 1;
    }

    function record(kind: string, range = selection()): void {
        const html = markedHtml(range);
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

    /**
     * Aplica una operación. `false` si no había nada que hacer. Con `quiet` no trae el foco:
     * ha pasado algo por su cuenta, como llegar una imagen.
     */
    function edit(operation: RichOperation, quiet = false): boolean {
        if (!settings.editable()) return false;
        if (!quiet) focus();
        const range = selection() ?? (quiet ? saved : null);
        record('', range);
        const nodes = editRichText(read(markedHtml(range)), operation);
        if (!nodes) return false;
        paint(toEditable(nodes), !quiet || hasFocus());
        record('', selection() ?? (quiet ? saved : null));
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
        // Lo que se estuviera componiendo ya no está.
        composing = false;
        pendingCode = null;
        paint(toEditable(parseRichText(html, options())), false);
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
        const align = (Object.keys(ALIGN_CLASS) as RichAlign[]).find((a) => block?.classList.contains(ALIGN_CLASS[a])) ?? naturalAlign();
        const heading = closest('h2, h3');
        const list = closest('ul, ol')?.tagName;
        Object.assign(flags, {
            // Un título ya es grueso: el navegador diría que siempre está en negrita.
            bold: state('bold') && (!heading || !!closest('b, strong')),
            italic: state('italic'), underline: state('underline') && !closest('a'), strike: state('strikeThrough'),
            code: !!closest('code') || !!pendingCode, h2: heading?.tagName === 'H2', h3: heading?.tagName === 'H3',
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
            edit(linkSelected(url));
            selection()?.collapse(false);
        }
        return true;
    }

    function unlink(): void {
        focus();
        if (selectLink() || !selection()?.collapsed) native('unlink');
        selection()?.collapse(false);
    }

    /** Un salto dentro del párrafo. */
    function lineBreak(): void {
        if (closest('pre')) edit(inOrder(deleteSelected, breakBlock));
        else insertHtml('<br>');
    }

    /** Lo que cabe, contando con que lo elegido ya se ha borrado. */
    const roomIn = (root: RichElement): number => (settings.maxLength() ?? Infinity) - withoutMarkers(richTextOf(root.children)).length;

    /** Mete HTML saneado en lugar de lo elegido. */
    function insertHtml(html: string): void {
        const nodes = parseRichText(html, { ...options(), pasted: true });
        edit(inOrder(deleteSelected, (root) => {
            const room = roomIn(root);
            return insertBlocks(richTextOf(nodes).length > room ? cutRichText(nodes, room) : nodes)(root);
        }));
    }

    function insertText(text: string): void {
        const plain = text.replace(/\r\n?/g, '\n');
        focus();
        if (closest('pre')) {
            edit(inOrder(deleteSelected, (root) => {
                const room = roomIn(root);
                return typeText(plain.length > room ? plain.slice(0, characterStart(plain, Math.max(0, room))) : plain)(root);
            }));
            return;
        }
        let end = plain.length;
        while (plain[end - 1] === '\n') end--;
        insertHtml(plain.slice(0, end).split(/\n{2,}/).map((p) => `<p>${p.split('\n').map(escapeHtml).join('<br>')}</p>`).join(''));
    }

    // ── Sitios guardados ────────────────────────────────────────────────────

    /** Guarda dónde está el cursor para algo que llegará después. Lo que se escriba mientras tanto no lo mueve. */
    function keepPlace(): string | null {
        const mark = PLACES.find((p) => !places.has(p));
        if (!mark) return null;
        const place = (selection() ?? saved)?.cloneRange() ?? null;
        place?.collapse(false);
        places.set(mark, place);
        return mark;
    }

    /** Pone una imagen en un sitio guardado, o donde esté el cursor. No mueve ni el cursor ni el foco. */
    function insertImage(src: string, alt: string, mark: string | null = null): boolean {
        const [paragraph] = read(`<p><img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}"></p>`) as RichElement[];
        if (!paragraph || !allows('image')) return false;
        const content = paragraph.children;
        const spots = mark ? [insertAt(mark, content)] : [];
        return edit(firstOf(...spots, insertAt(START + END, content), append(content)), true);
    }

    const textLength = (): number => (el().textContent ?? '').length;

    const COMMANDS: Record<string, { format: KoreRichFormat | null; run: () => unknown }> = {
        // Si lo elegido pasa por un título, el navegador lo pondría en negrita también a él.
        bold: { format: 'bold', run: () => (crossesBlocks() ? edit(toggleInline('strong')) : closest('h2, h3') || native('bold')) },
        italic: { format: 'italic', run: () => native('italic') },
        underline: { format: 'underline', run: () => native('underline') },
        strike: { format: 'strike', run: () => native('strikeThrough') },
        code: { format: 'code', run: toggleCode },
        h2: { format: 'h2', run: () => edit(toggleBlock('h2')) },
        h3: { format: 'h3', run: () => edit(toggleBlock('h3')) },
        pre: { format: 'pre', run: () => edit(toggleBlock('pre')) },
        p: { format: null, run: () => edit(setBlock('p')) },
        ul: { format: 'ul', run: () => edit(toggleList('ul')) },
        ol: { format: 'ol', run: () => edit(toggleList('ol')) },
        quote: { format: 'quote', run: () => edit(toggleQuote) },
        left: { format: 'align', run: () => edit(alignBlock('left', naturalAlign())) },
        center: { format: 'align', run: () => edit(alignBlock('center', naturalAlign())) },
        right: { format: 'align', run: () => edit(alignBlock('right', naturalAlign())) },
        justify: { format: 'align', run: () => edit(alignBlock('justify', naturalAlign())) },
        indent: { format: null, run: () => edit(indentList) },
        outdent: { format: null, run: () => edit(outdentList) },
        unlink: { format: 'link', run: unlink },
        clear: { format: null, run: () => (selection()?.collapsed ? native('removeFormat') : edit(clearFormats)) },
        undo: { format: null, run: () => travel(-1) },
        redo: { format: null, run: () => travel(1) },
    };

    function toggleCode(): void {
        const range = selection();
        if (!range?.collapsed || closest('code')) return void edit(toggleInline('code'));
        pendingCode = pendingCode ? null : range.cloneRange();
        readFlags();
    }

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
        if (commanding) return;
        if (!settings.editable()) return event.preventDefault();
        if (event.isComposing) return;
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
        const range = selection();
        const collapsed = range?.collapsed ?? true;
        const act = (operation: RichOperation): void => {
            if (edit(operation)) event.preventDefault();
        };
        if (type === 'insertParagraph') {
            // En un elemento con una lista dentro, Firefox lleva el cursor a esa lista.
            const parts = firstOf(breakBlock, splitBlock);
            act(!collapsed ? inOrder(deleteSelected, parts) : closest('li')?.querySelector('ul, ol') ? parts : breakBlock);
        } else if (type === 'insertLineBreak' && (closest('pre') || !collapsed)) {
            event.preventDefault();
            lineBreak();
        } else if (type === 'deleteContentBackward' && collapsed) act(eraseBlock);
        else if (type.startsWith('delete') && type !== 'deleteByDrag' && crossesBlocks(range)) act(inOrder(deleteSelected, plainIfEmpty));
        else if (type.startsWith('insertText')) {
            const data = event.data ?? '';
            const limit = settings.maxLength();
            // Borrar y moverse siguen valiendo; si no, no habría forma de corregir.
            if (limit !== undefined && textLength() - (range?.toString().length ?? 0) + (data.length || 1) > limit) event.preventDefault();
            else if (data && crossesBlocks(range)) act(inOrder(deleteSelected, typeText(data === ' ' ? '\u00a0' : data)));
            else if (data && collapsed && pendingCode) {
                pendingCode = null;
                act(typeMarked('code', data));
            }
        }
    }

    /** Al unir bloques, el navegador mete estilos para que cada trozo se siga viendo como antes. */
    const hasStrayStyles = (): boolean => !!el().querySelector('span, font, [style]');

    function onInput(event: Event): void {
        if (composing) return;
        const { inputType: type = '', data } = event as InputEvent;
        const root = el();
        // Lo soltado trae sus estilos, y al borrarlo todo el navegador deja el texto sin párrafo.
        const loose = [...root.childNodes].some((n) => !(n instanceof HTMLElement && BLOCK.has(n.tagName.toLowerCase()))) || !root.firstChild;
        const limit = settings.maxLength();
        // Una corrección del teclado que no cabe: se deja como estaba.
        const before = history[position];
        if (type === 'insertReplacementText' && limit !== undefined && textLength() > limit && before) return paint(before.html);
        if (loose || type === 'insertFromDrop' || hasStrayStyles()) paint(toEditable(read(markedHtml())), hasFocus());
        if (type === 'insertText' && data) softenSpace(data.length);
        // Arrastrar dentro del texto son dos cambios, quitar y poner, y un solo paso.
        const kind = /^(deleteByDrag|insertFromDrop)$/.test(type) ? 'drag' : /^(insertText|insertCompositionText|deleteContent)/.test(type) ? type.slice(0, 7) : '';
        record(kind);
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

    /** Una composición no se puede frenar mientras se escribe: lo que sobre se quita al acabar. */
    function cutComposed(data: string): void {
        const over = textLength() - (settings.maxLength() ?? Infinity);
        const range = selection();
        if (over <= 0 || !range?.collapsed || !(range.startContainer instanceof Text)) return;
        const { startContainer: text, startOffset: at } = range;
        const from = characterStart(text.data.slice(0, at), Math.max(0, at - Math.min(over, data.length)));
        text.deleteData(from, at - from);
    }

    function onCompositionEnd(event: CompositionEvent): void {
        composing = false;
        cutComposed(event.data);
        if (hasStrayStyles()) paint(toEditable(read(markedHtml())), hasFocus());
        record('insertT');
        if (/\s$/.test(event.data)) tryAutoformat();
        changed();
    }

    const onSelectionChange = (): void => {
        if (!hasFocus()) return;
        const now = selection();
        // Ha vuelto al texto por su cuenta: lo guardado ya no es donde está.
        if (saved && now && !isSame(saved, now)) saved = null;
        if (pendingCode && now && !isSame(pendingCode, now)) pendingCode = null;
        if (!composing) readFlags();
    };

    onMounted(() => {
        // Lo que crea el navegador al pulsar Intro. Sin esto, Chrome escribe `<div>`.
        // jsdom no lo tiene, y los tests de quien use la librería montan esto.
        document.execCommand?.('defaultParagraphSeparator', false, 'p');
        document.addEventListener('selectionchange', onSelectionChange);
    });
    onBeforeUnmount(() => document.removeEventListener('selectionchange', onSelectionChange));

    return {
        flags, canUndo, canRedo, allows, load, read, run, focus, lineBreak, setLink, insertHtml, insertText, insertImage, keepPlace, normalizeUrl,
        dropPlace: (mark: string): void => void places.delete(mark),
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
