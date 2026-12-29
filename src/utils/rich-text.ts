/**
 * El HTML del editor, reducido a una lista blanca.
 *
 * No usa el DOM: `KoreProse` sanea también en el servidor, y con dos saneadores
 * distintos la hidratación no cuadraría. Tampoco hace falta leer el HTML igual que
 * un navegador para que sea seguro: la salida no es la entrada recortada, se
 * escribe de cero con estas etiquetas y con todo el texto escapado.
 */

/** Los formatos, con el nombre de su botón en la barra. */
export const RICH_FORMATS = ['bold', 'italic', 'underline', 'strike', 'code', 'h2', 'h3', 'ul', 'ol', 'quote', 'pre', 'align', 'link', 'image'] as const;
export type KoreRichFormat = (typeof RICH_FORMATS)[number];

export type RichAlign = 'left' | 'center' | 'right' | 'justify';

/** La alineación es el único formato con clase, y solo se admiten estas cuatro. */
export const ALIGN_CLASS: Record<RichAlign, string> = {
    left: 'kore-editor-izquierda',
    center: 'kore-editor-centro',
    right: 'kore-editor-derecha',
    justify: 'kore-editor-justificado',
};

export interface RichElement {
    tag: string;
    attrs: Record<string, string>;
    children: RichNode[];
}
/** El texto se guarda ya escapado, listo para escribirse. */
export type RichNode = string | RichElement;

const FORMAT_OF: Record<string, KoreRichFormat> = {
    strong: 'bold', em: 'italic', u: 'underline', s: 'strike', code: 'code', h2: 'h2', h3: 'h3',
    ul: 'ul', ol: 'ol', blockquote: 'quote', pre: 'pre', a: 'link', img: 'image',
};

const RENAMED: Record<string, string> = {
    b: 'strong', i: 'em', strike: 's', del: 's', ins: 'u', kbd: 'code', samp: 'code', tt: 'code',
    h1: 'h2', h4: 'h3', h5: 'h3', h6: 'h3', menu: 'ul',
    // Bloques que no se conservan: su texto no se puede pegar al de al lado.
    div: 'p', section: 'p', article: 'p', header: 'p', footer: 'p', main: 'p', aside: 'p', nav: 'p', address: 'p',
    figure: 'p', figcaption: 'p', dt: 'p', dd: 'p', tr: 'p', caption: 'p', summary: 'p', details: 'p',
};

export const INLINE = new Set(['strong', 'em', 'u', 's', 'code', 'a']);
export const BLOCK = new Set(['p', 'h2', 'h3', 'ul', 'ol', 'li', 'blockquote', 'pre']);
/** Solo llevan texto dentro. */
export const LEAF = new Set(['p', 'h2', 'h3', 'pre']);
const ALIGNABLE = new Set(['p', 'h2', 'h3', 'li']);
const VOID = new Set(['br', 'img', 'hr', 'input', 'embed', 'wbr', 'meta', 'link', 'col', 'area', 'base', 'source', 'track', 'param']);
/** Dentro hay código y no texto: se tiran enteros. Sin analizar su contenido… */
const RAW = new Set(['script', 'style', 'iframe', 'noscript', 'title', 'textarea', 'xmp', 'noembed', 'noframes', 'plaintext']);
/** …o analizándolo, porque puede llevar otras etiquetas. */
const DROPPED = new Set(['object', 'template', 'svg', 'math', 'select', 'audio', 'video', 'canvas']);

// ── Texto y direcciones ─────────────────────────────────────────────────────

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', colon: ':', tab: '\t', newline: '\n',
    copy: '©', reg: '®', trade: '™', hellip: '…', mdash: '—', ndash: '–', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', bull: '•', middot: '·', euro: '€', pound: '£', yen: '¥', cent: '¢', sect: '§', deg: '°', plusmn: '±', times: '×', divide: '÷', iexcl: '¡', iquest: '¿', ordf: 'ª', ordm: 'º', larr: '←', rarr: '→',
};
/** `&ntilde;` y `&Aacute;`: lo que guardaban los editores de antes. */
const ACCENTS: Record<string, string> = { acute: '\u0301', grave: '\u0300', circ: '\u0302', uml: '\u0308', tilde: '\u0303', cedil: '\u0327' };

export const decodeEntities = (text: string): string =>
    text.replace(/&(?:#(\d{1,7});?|#x([\da-f]{1,6});?|([a-z][a-z\d]*);)/gi, (all, dec?: string, hex?: string, name?: string) => {
        if (name) {
            const [, letter = '', accent = ''] = /^([a-z])(acute|grave|circ|uml|tilde|cedil)$/i.exec(name) ?? [];
            return ENTITIES[name.toLowerCase()] ?? (letter ? (letter + ACCENTS[accent.toLowerCase()]!).normalize('NFC') : all);
        }
        const code = dec ? Number(dec) : parseInt(hex!, 16);
        return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    });

export const escapeHtml = (text: string): string =>
    text.replace(/[&<>"\u00a0]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? '&nbsp;');

/** Un trozo de HTML que es solo texto: conserva sus entidades y escapa lo demás. */
export const safeText = (raw: string): string =>
    raw.replace(/&(?!#\d+;|#x[\da-f]+;|[a-z][a-z\d]*;)/gi, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replaceAll('\u00a0', '&nbsp;');

/** El navegador se salta estos caracteres al leer una dirección, así que `java\nscript:` se ejecuta. */
// eslint-disable-next-line no-control-regex
const IGNORED = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028\u2029\ufeff]/g;

/**
 * `null` si la dirección no se admite. `data:` tampoco vale en una imagen: un
 * `data:image/svg+xml` es un documento entero y puede llevar un `<script>`.
 */
export function safeUrl(raw: string, kind: 'link' | 'image' = 'link'): string | null {
    const url = raw.replace(IGNORED, '').trim();
    if (!url) return null;
    const scheme = /^([^/?#]*):/.exec(url.replace(/\s/g, ''))?.[1]?.toLowerCase();
    const allowed = kind === 'link' ? ['http', 'https', 'mailto', 'tel'] : ['http', 'https'];
    return scheme === undefined || allowed.includes(scheme) ? url : null;
}

// ── Lectura ─────────────────────────────────────────────────────────────────

interface Tag {
    name: string;
    close: boolean;
    attrs: Record<string, string>;
    end: number;
}

/** La etiqueta que empieza en `start`, o `null` si el texto se acaba antes de cerrarla. */
function readTag(html: string, start: number): Tag | null {
    const close = html[start + 1] === '/';
    const nameAt = /[^\s/>]+/y;
    nameAt.lastIndex = start + (close ? 2 : 1);
    const name = nameAt.exec(html)![0].toLowerCase();
    const attrs: Record<string, string> = Object.create(null) as Record<string, string>;
    let i = nameAt.lastIndex;

    while (i < html.length) {
        const c = html[i]!;
        if (c === '>') return { name, close, attrs, end: i + 1 };
        if (/[\s/]/.test(c)) {
            i++;
            continue;
        }
        const attr = /=?[^\s/>=]*/y;
        attr.lastIndex = i;
        const key = attr.exec(html)![0].toLowerCase();
        i = attr.lastIndex;
        let value = '';
        const equals = /\s*=\s*/y;
        equals.lastIndex = i;
        if (equals.test(html)) {
            i = equals.lastIndex;
            const quote = html[i];
            if (quote === '"' || quote === "'") {
                const end = html.indexOf(quote, i + 1);
                if (end === -1) return null;
                value = html.slice(i + 1, end);
                i = end + 1;
            } else {
                const bare = /[^\s>]*/y;
                bare.lastIndex = i;
                value = bare.exec(html)![0];
                i = bare.lastIndex;
            }
        }
        if (!(key in attrs)) attrs[key] = decodeEntities(value);
    }
    return null;
}

/** Google Docs y Word no escriben `<b>`: escriben `<span style="font-weight:700">`. */
function styleFormats(style: string): { bold?: boolean; tags: string[] } {
    const value = (property: string): string => new RegExp(`(?:^|;)\\s*${property}\\s*:\\s*([^;]*)`, 'i').exec(style)?.[1]?.trim().toLowerCase() ?? '';
    const weight = value('font-weight');
    const line = value('text-decoration(?:-line)?');
    const bold = weight ? /^(bold|bolder|[6-9]00)\b/.test(weight) : undefined;
    return {
        bold,
        tags: [
            ...(bold ? ['strong'] : []),
            ...(/^(italic|oblique)/.test(value('font-style')) ? ['em'] : []),
            ...(line.includes('underline') ? ['u'] : []),
            ...(line.includes('line-through') ? ['s'] : []),
        ],
    };
}

function alignOf(attrs: Record<string, string>): string | null {
    const classes = (attrs.class ?? '').split(/\s+/);
    const own = Object.values(ALIGN_CLASS).find((c) => classes.includes(c));
    if (own) return own;
    const inline = (/(?:^|;)\s*text-align\s*:\s*([a-z]+)/i.exec(attrs.style ?? '')?.[1] ?? attrs.align ?? '').toLowerCase();
    // Lo pegado trae `text-align: left` en cada párrafo, y ese ya es el valor de fábrica.
    return inline === 'center' || inline === 'right' || inline === 'justify' ? ALIGN_CLASS[inline] : null;
}

/** Una etiqueta abierta. `nodes` está vacío si la etiqueta no se conserva. */
interface Open {
    source: string;
    nodes: RichElement[];
    kind: 'block' | 'inline' | 'dropped';
    /** Formato que rodeaba al bloque y se ha metido dentro: `<b><p>…</p></b>` no es válido. */
    lifted?: boolean;
}

/** Un párrafo que en Word era un elemento de lista. */
interface WordItem {
    level: number;
    ordered: boolean | null;
}

export interface RichOptions {
    /** Los formatos que se admiten. Sin él, todos. */
    formats?: readonly KoreRichFormat[];
    /** El área del editor. Los estilos que haya los pone el navegador al unir bloques, no son formato. */
    own?: boolean;
    /** Lo que llega del portapapeles: un trozo de otra página, con las manías de Word y Google Docs. */
    pasted?: boolean;
}

/** Más anidado que esto no lo ha escrito una persona, y agotaría la pila del servidor. */
const MAX_DEPTH = 60;

/** Lo que se copia al reabrir formatos en cada bloque. Sin tope, un enlace enorme alrededor de mil párrafos son gigas. */
const MAX_COPIED = 200_000;

export function parseRichText(source: string, { formats, own, pasted }: RichOptions = {}): RichNode[] {
    const html = pasted ? (/<!--StartFragment-->([\s\S]*)<!--EndFragment-->/.exec(source)?.[1] ?? source) : source;
    const wordItems = new Map<RichNode, WordItem>();
    let bullet: WordItem | undefined;
    let copied = 0;
    const root: RichElement = { tag: '', attrs: {}, children: [] };
    const stack: Open[] = [{ source: '', nodes: [root], kind: 'block' }];
    const allows = (format: KoreRichFormat): boolean => !formats || formats.includes(format);
    const element = (tag: string, attrs: Record<string, string> = {}): RichElement => ({ tag, attrs, children: [] });

    const parent = (): RichElement => {
        for (let i = stack.length - 1; ; i--) if (stack[i]!.nodes.length) return stack[i]!.nodes[stack[i]!.nodes.length - 1]!;
    };
    const blockIndex = (): number => stack.findLastIndex((o) => o.kind === 'block' && o.nodes.length > 0);
    const block = (): RichElement => stack[blockIndex()]!.nodes[0]!;
    const inside = (tag: string): boolean => stack.some((o) => o.nodes.some((n) => n.tag === tag));

    function push(source: string, nodes: RichElement[], kind: Open['kind'], lifted = false): void {
        let host = parent();
        for (const node of nodes) {
            host.children.push(node);
            host = node;
        }
        stack.push({ source, nodes, kind, lifted });
    }

    const reopen = (opened: Open[]): void =>
        opened.forEach((o) => {
            copied += o.nodes.reduce((sum, n) => sum + (n.attrs.href?.length ?? 0), 0);
            const nodes = copied > MAX_COPIED ? o.nodes.filter((n) => n.tag !== 'a') : o.nodes;
            push(o.source, nodes.map((n) => element(n.tag, n.attrs)), o.kind, true);
        });

    /** Cierra la entrada `index` y lo que tenga dentro. */
    function closeAt(index: number): void {
        const again = stack[index]!.kind === 'block' ? stack.slice(index + 1).filter((o) => o.lifted) : [];
        stack.length = index;
        reopen(again);
    }

    function openBlock(tag: string, source: string, attrs: Record<string, string> = {}): void {
        const around = stack.splice(blockIndex() + 1);
        const current = block();
        if (LEAF.has(current.tag)) {
            stack.length = blockIndex();
            stack.push(...around);
            openBlock(tag, source, attrs);
            return;
        }
        if (current.tag === 'ul' || current.tag === 'ol') {
            const last = current.children.at(-1) as RichElement | undefined;
            const isList = tag === 'ul' || tag === 'ol';
            if (isList && !last) {
                // Una lista dentro de otra que aún no tiene elementos: es la misma.
                stack.push({ source, nodes: [], kind: 'block' }, ...around);
                return;
            }
            // `<ul><li>a</li><ul>…</ul></ul>`, como anida Chrome: va dentro del elemento anterior.
            if (isList) stack.push({ source: '#li', nodes: [last!], kind: 'block' });
            else if (tag !== 'li') push('#li', [element('li')], 'block');
        }
        push(source, [element(tag, attrs)], 'block');
        reopen(around);
    }

    /** Donde va el texto: en un bloque que lo admita, creándolo si no lo hay. */
    function ensureText(): void {
        const { tag } = block();
        if (tag === '' || tag === 'blockquote') openBlock('p', '#p');
        else if (tag === 'ul' || tag === 'ol') openBlock('li', '#li');
    }

    function addText(raw: string): void {
        if (stack.some((o) => o.kind === 'dropped')) {
            if (bullet?.ordered === null && raw.trim()) bullet.ordered = /^[\da-z]{1,4}[.)]/i.test(raw.trim());
            return;
        }
        if (block().tag === 'pre') {
            parent().children.push(safeText(raw));
            return;
        }
        const text = raw.replace(/[\t\n\r\f ]+/g, ' ');
        if (text === ' ' && !LEAF.has(block().tag) && block().tag !== 'li') return;
        ensureText();
        parent().children.push(safeText(text));
    }

    function open(name: string, attrs: Record<string, string>): void {
        const tag = RENAMED[name] ?? name;
        const inPre = block().tag === 'pre';

        if (tag === 'br' || tag === 'hr') {
            if (inPre) parent().children.push('\n');
            else if (tag === 'br' && attrs.class !== 'Apple-interchange-newline') {
                ensureText();
                parent().children.push(element('br'));
            }
            return;
        }
        if (tag === 'img') {
            const src = safeUrl(attrs.src ?? '', 'image');
            const alt = (attrs.alt ?? '').trim();
            if (src && allows('image') && !inPre) {
                ensureText();
                parent().children.push(element('img', { src, alt, loading: 'lazy' }));
            } else if (alt) addText(escapeHtml(alt));
            return;
        }
        if (VOID.has(name)) return;

        // Dentro del código no hay formato: solo texto y saltos.
        if (inPre) {
            const { children } = block();
            if (BLOCK.has(tag) && children.length && children.at(-1) !== '\n') children.push('\n');
            stack.push({ source: name, nodes: [], kind: 'inline' });
            return;
        }

        if (BLOCK.has(tag)) {
            if (tag === 'li') {
                const list = stack.findLastIndex((o) => o.nodes.some((n) => n.tag === 'ul' || n.tag === 'ol'));
                const item = stack.findLastIndex((o) => o.nodes.some((n) => n.tag === 'li'));
                if (item > list) closeAt(item);
                openBlock(list === -1 ? 'p' : 'li', name, alignment(attrs));
                return;
            }
            const { tag: current } = block();
            if (tag === 'p' && (current === 'h2' || current === 'h3')) {
                stack.push({ source: name, nodes: [], kind: 'inline' });
                return;
            }
            const format = FORMAT_OF[tag];
            if (format && !allows(format)) {
                // Lo que contiene bloques se deshace; lo que contiene texto pasa a párrafo.
                if (tag === 'blockquote' || tag === 'ul' || tag === 'ol') {
                    const leaf = blockIndex();
                    if (LEAF.has(block().tag)) closeAt(leaf);
                    stack.push({ source: name, nodes: [], kind: 'block' });
                } else openBlock('p', name, alignment(attrs));
                return;
            }
            const start = tag === 'ol' && /^\d{1,9}$/.test(attrs.start ?? '') ? Number(attrs.start) : 1;
            openBlock(tag, name, start !== 1 ? { start: String(start) } : ALIGNABLE.has(tag) || tag === 'blockquote' ? alignment(attrs) : {});
            const level = pasted && tag === 'p' ? /mso-list:\s*l\d+\s+level(\d)/i.exec(attrs.style ?? '')?.[1] : undefined;
            if (level) wordItems.set(block(), { level: Number(level), ordered: null });
            return;
        }

        // El número o el punto de una lista de Word, escrito como texto.
        if (pasted && /mso-list:\s*ignore/i.test(attrs.style ?? '')) {
            bullet = wordItems.get(block());
            stack.push({ source: name, nodes: [], kind: 'dropped' });
            return;
        }
        const style = styleFormats(own ? '' : (attrs.style ?? ''));
        const wanted: RichElement[] = [];
        const add = (inline: string, attributes: Record<string, string> = {}): void => {
            if (allows(FORMAT_OF[inline]!) && !inside(inline) && !wanted.some((n) => n.tag === inline)) wanted.push(element(inline, attributes));
        };
        if (tag === 'a') {
            const href = safeUrl(attrs.href ?? '');
            if (href) add('a', { href, ...(attrs.target === '_blank' ? { target: '_blank', rel: 'noopener noreferrer' } : {}) });
        } else if (tag === 'strong') {
            // Google Docs envuelve todo lo copiado en `<b style="font-weight:normal">`.
            if (style.bold !== false) add('strong');
        } else if (INLINE.has(tag)) add(tag);

        const heading = inside('h2') || inside('h3');
        for (const inline of style.tags) {
            // Un título ya es grueso y un enlace ya va subrayado.
            if ((inline === 'strong' && heading) || (inline === 'u' && (tag === 'a' || inside('a')))) continue;
            add(inline);
        }
        push(name, wanted, 'inline');
    }

    const alignment = (attrs: Record<string, string>): Record<string, string> => {
        const align = allows('align') ? alignOf(attrs) : null;
        return align ? { class: align } : {};
    };

    function close(name: string): void {
        const index = stack.findLastIndex((o) => o.source === name);
        if (index > 0) closeAt(index);
        // Las celdas de una fila quedan en el mismo párrafo: que no se peguen sus palabras.
        if (name === 'td' || name === 'th') addText(' ');
    }

    let i = 0;
    while (i < html.length) {
        const lt = html.indexOf('<', i);
        if (lt === -1) {
            addText(html.slice(i));
            break;
        }
        if (lt > i) addText(html.slice(i, lt));

        if (html.startsWith('<!--', lt)) {
            const end = html.indexOf('-->', lt + 4);
            if (end === -1) break;
            i = end + 3;
        } else if (/^<\/?[a-z]/i.test(html.slice(lt, lt + 3))) {
            const tag = readTag(html, lt);
            if (!tag) break;
            i = tag.end;
            if (tag.close) close(tag.name);
            else if (RAW.has(tag.name)) {
                const end = new RegExp(`</${tag.name}(?=[\\s/>])`, 'gi');
                end.lastIndex = i;
                const found = end.exec(html);
                if (!found) break;
                i = readTag(html, found.index)?.end ?? html.length;
            } else if (stack.length < MAX_DEPTH || DROPPED.has(tag.name)) {
                const dropped = stack.find((o) => o.kind === 'dropped');
                if (!dropped && !DROPPED.has(tag.name)) open(tag.name, tag.attrs);
                // Otra igual dentro: que su cierre no termine la de fuera.
                else if (!dropped || (dropped.source === tag.name && stack.length < MAX_DEPTH)) stack.push({ source: tag.name, nodes: [], kind: 'dropped' });
            }
        } else if (/^<[!?/]/.test(html.slice(lt, lt + 2))) {
            const end = html.indexOf('>', lt);
            if (end === -1) break;
            i = end + 1;
        } else {
            addText('<');
            i = lt + 1;
        }
    }

    const edges = pasted && root.children.length === 1 && isElement(root.children[0]) && root.children[0].tag === 'p' ? richTextOf(root.children) : '';
    const lists = allows('ul') && allows('ol') && wordItems.size > 0;
    const result = tidyRichText(lists ? wordLists(root.children, wordItems) : root.children);
    // «dos » pegado delante de «tres»: sin el espacio se juntarían las palabras.
    if (edges && !edges.trim()) return [element('p', {}), ...result].slice(0, 1).map((p) => ({ ...(p as RichElement), children: [' '] }));
    const only = result[0];
    if (result.length === 1 && isElement(only) && only.tag === 'p') {
        if (edges.startsWith(' ')) only.children.unshift(' ');
        if (edges.endsWith(' ')) only.children.push(' ');
    }
    return result;
}

/** Los párrafos con un punto delante que escribe Word, como listas de verdad. */
function wordLists(nodes: readonly RichNode[], items: ReadonlyMap<RichNode, WordItem>): RichNode[] {
    const out: RichNode[] = [];
    /** La lista abierta en cada nivel. */
    const open: RichElement[] = [];
    for (const node of nodes) {
        const item = items.get(node);
        if (!item || !isElement(node)) {
            open.length = 0;
            out.push(node);
            continue;
        }
        const tag = item.ordered ? 'ol' : 'ul';
        const depth = Math.min(item.level, open.length + 1);
        open.length = Math.min(open.length, depth);
        if (open.length === depth && open[depth - 1]!.tag !== tag) open.length--;
        if (open.length < depth) {
            const list: RichElement = { tag, attrs: {}, children: [] };
            (depth === 1 ? out : (open[depth - 2]!.children.at(-1) as RichElement).children).push(list);
            open.push(list);
        }
        open[depth - 1]!.children.push({ ...node, tag: 'li' });
    }
    return out;
}

// ── Orden ───────────────────────────────────────────────────────────────────

export const isElement = (node: RichNode | undefined): node is RichElement => typeof node === 'object';
const isBreak = (node: RichNode | undefined): boolean => isElement(node) && node.tag === 'br';
const sameInline = (a: RichElement, b: RichElement): boolean =>
    a.tag === b.tag && INLINE.has(a.tag) && a.attrs.href === b.attrs.href && a.attrs.target === b.attrs.target;

export const tidyRichText = (nodes: RichNode[]): RichNode[] => tidy({ tag: '', attrs: {}, children: nodes }).children;

/** Quita lo vacío y junta lo que el navegador ha partido, para que el mismo texto dé siempre el mismo HTML. */
function tidy(node: RichElement): RichElement {
    const merged: RichNode[] = [];
    // Los textos seguidos se juntan de una vez: de uno en uno, con miles sería muy lento.
    let texts: string[] = [];
    const flush = (): void => {
        if (texts.length) merged.push(texts.join(''));
        texts = [];
    };
    for (const child of node.children) {
        if (typeof child === 'string') {
            const text = texts.at(-1)?.endsWith(' ') && node.tag !== 'pre' ? child.replace(/^ /, '') : child;
            if (text) texts.push(text);
            continue;
        }
        flush();
        const last = merged.at(-1);
        if (isElement(last) && isElement(child) && (sameInline(last, child) || (last.tag === 'blockquote' && child.tag === 'blockquote'))) {
            for (const inner of child.children) last.children.push(inner);
        } else merged.push(child);
    }
    flush();
    const children = merged
        .map((child) => (isElement(child) ? tidy(child) : child))
        .filter((child) => !isElement(child) || child.children.length > 0 || ['br', 'img', 'li'].includes(child.tag));

    if (node.tag === 'pre') {
        let code = children.join('');
        let end = code.length;
        while (code[end - 1] === '\n') end--;
        code = code.slice(0, end);
        return { ...node, children: code ? [code] : [] };
    }
    if (LEAF.has(node.tag) || node.tag === 'li') return { ...node, ...tidyLines(node, children) };
    if (node.tag === 'ul' || node.tag === 'ol') {
        const filled = children.some((li) => isElement(li) && li.children.length > 0);
        return { ...node, children: filled ? children : [] };
    }
    return { ...node, children };
}

function tidyLines(node: RichElement, children: RichNode[]): Partial<RichElement> {
    // `<li><p>texto</p></li>`, como lo escriben Google Docs y Word.
    const paragraphs = children.filter((c) => isElement(c) && c.tag === 'p') as RichElement[];
    if (node.tag === 'li' && paragraphs.length === 1 && children[0] === paragraphs[0]) {
        const [only] = paragraphs;
        return { attrs: { ...only!.attrs, ...node.attrs }, children: [...only!.children, ...children.slice(1)] };
    }

    const result = children.map((child, i) => {
        if (typeof child !== 'string') return child;
        const edge = (n: RichNode | undefined): boolean => n === undefined || isBreak(n) || (isElement(n) && BLOCK.has(n.tag));
        const start = edge(children[i - 1]) ? child.replace(/^ +/, '') : child;
        return edge(children[i + 1]) ? start.replace(/ +$/, '') : start;
    }).filter((child) => child !== '');

    // El salto que pone el navegador para que se vea la última línea, que no es una línea.
    let end = result.findLastIndex((n) => !(isElement(n) && (n.tag === 'ul' || n.tag === 'ol')));
    for (; isBreak(result[end]) && (end > 0 || node.tag === 'li'); end--) result.splice(end, 1);
    return { children: result };
}

// ── Escritura ───────────────────────────────────────────────────────────────

export function renderRichText(nodes: readonly RichNode[]): string {
    let html = '';
    for (const node of nodes) {
        if (typeof node === 'string') {
            html += node;
            continue;
        }
        const attrs = Object.entries(node.attrs).map(([name, value]) => ` ${name}="${escapeHtml(value)}"`).join('');
        const inner = renderRichText(node.children);
        html += VOID.has(node.tag) ? `<${node.tag}${attrs}>` : `<${node.tag}${attrs}>${node.tag === 'pre' ? `<code>${inner}</code>` : inner}</${node.tag}>`;
    }
    return html;
}

/** El texto sin formato, sin saltos entre bloques: lo que cuenta un límite de caracteres. */
export const richTextOf = (nodes: readonly RichNode[]): string =>
    nodes.map((n) => (typeof n === 'string' ? decodeEntities(n) : richTextOf(n.children))).join('');

/** Los primeros `room` caracteres, con su formato y sin partir un emoji. */
export function cutRichText(nodes: readonly RichNode[], room: number): RichNode[] {
    let left = room;
    const cut = (list: readonly RichNode[]): RichNode[] =>
        list.flatMap((node): RichNode[] => {
            if (left <= 0) return [];
            if (isElement(node)) return [{ ...node, children: cut(node.children) }];
            const text = decodeEntities(node);
            const kept = text.length <= left ? text : text.slice(0, characterStart(text, left));
            left = kept === text ? left - text.length : 0;
            return [escapeHtml(kept)];
        });
    return tidyRichText(cut(nodes));
}

/** El principio del carácter que ocupa la posición `at`: un emoji o una letra con tilde son varias. */
export const characterStart = (text: string, at: number): number =>
    at >= text.length ? text.length : (new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text).containing(at)?.index ?? at);

/** Sin texto ni imágenes: una lista vacía o una línea en blanco no son contenido. */
export const isRichTextEmpty = (nodes: readonly RichNode[]): boolean =>
    nodes.every((n) => (typeof n === 'string' ? !decodeEntities(n).trim() : n.tag !== 'img' && isRichTextEmpty(n.children)));

/** El HTML con solo las etiquetas del editor. Se puede llamar en el servidor. */
export const sanitizeHtml = (html: string | null | undefined, options?: RichOptions): string =>
    html ? renderRichText(parseRichText(html, options)) : '';
