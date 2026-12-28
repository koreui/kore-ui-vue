/**
 * Entre el HTML del editor y markdown. La misma gramática que
 * kore-ui/resources/js/form/editor-markdown.js, más listas anidadas y formato
 * dentro de una palabra.
 *
 * Las dos mitades tienen que coincidir: si una escribe lo que la otra no lee, el
 * texto cambia solo al recargar. Y lo que se escribe es CommonMark, para que el
 * servidor lo convierta con cualquier librería.
 */
import { decodeEntities, escapeHtml, parseRichText, richTextOf, safeUrl, type RichElement, type RichNode } from './rich-text';

// ── HTML → markdown ─────────────────────────────────────────────────────────

const escapeText = (text: string): string =>
    text
        .replaceAll('\u00a0', ' ')
        .replace(/[\\`*[\]~]/g, '\\$&')
        // Entre letras no es formato: `mi_nombre` se queda como está.
        .replace(/(?<![\p{L}\p{N}])_|_(?![\p{L}\p{N}])/gu, '\\_')
        .replace(/<(?=[a-z/!?])/gi, '\\<')
        .replace(/&(?=#?[a-z\d]+;)/gi, '\\&');

/** Lo que al principio de una línea sería un título, una cita o una lista. */
const escapeLine = (line: string): string =>
    line.replace(/^(?:#{1,6}(?=\s|$)|>|[-+](?=\s|$)|-+(?=\s*$)|=+(?=\s*$))/, '\\$&').replace(/^(\d{1,9})([.)])(?=\s|$)/, '$1\\$2');

const DESTINATION = /^(?:\\.|[^\s()\\<>]|\((?:\\.|[^\s()\\<>])*\))*$/;

function destination(url: string): string {
    const safe = url.replace(/\s/g, '%20').replaceAll('<', '%3C').replaceAll('>', '%3E').replaceAll('\\', '%5C');
    return DESTINATION.test(safe) ? safe : safe.replaceAll('(', '%28').replaceAll(')', '%29');
}

function codeSpan(text: string): string {
    const longest = Math.max(0, ...[...text.matchAll(/`+/g)].map(([run]) => run.length));
    const fence = '`'.repeat(longest + 1);
    const pad = /^`|`$/.test(text) ? ' ' : '';
    return text ? `${fence}${pad}${text}${pad}${fence}` : '';
}

/** `**hola **mundo` no es negrita: el espacio va fuera. */
function mark(sign: string, inner: string): string {
    const core = inner.trim();
    if (!core) return inner;
    const at = inner.indexOf(core);
    return inner.slice(0, at) + sign + core + sign + inner.slice(at + core.length);
}

type Italic = '*' | '_' | '';

function inlineMarkdown(nodes: readonly RichNode[], italic: Italic = '*', inStrong = false): string {
    let out = '';
    for (const node of nodes) {
        if (typeof node === 'string') {
            out += escapeText(decodeEntities(node));
            continue;
        }
        const inner = (): string => inlineMarkdown(node.children, italic, node.tag === 'strong');
        if (node.tag === 'br') out += '\n';
        else if (node.tag === 'strong') out += mark('**', inner());
        // `***a***` se lee al revés, la negrita dentro de la cursiva.
        else if (node.tag === 'em') out += mark(italic && inStrong && nodes.length === 1 ? '_' : italic, inner());
        else if (node.tag === 's') out += mark('~~', inner());
        else if (node.tag === 'code') out += codeSpan(decodeEntities(plain(node.children)).trim());
        // `![texto](…)` sería una imagen.
        else if (node.tag === 'a') out = `${out.replace(/!$/, '\\!')}[${inner()}](${destination(node.attrs.href!)})`;
        else if (node.tag === 'img') out += `![${escapeText(node.attrs.alt ?? '')}](${destination(node.attrs.src!)})`;
        // Markdown no tiene subrayado: queda el texto.
        else out += (['p', 'pre'].includes(node.tag) && out ? '\n' : '') + inner();
    }
    return out;
}

const plain = (nodes: readonly RichNode[]): string => nodes.map((n) => (typeof n === 'string' ? n : plain(n.children))).join('');

/**
 * Negrita y cursiva pegadas pueden ser ambiguas en CommonMark, y al recargar saldrían
 * asteriscos sueltos. Se lee lo escrito y, si no coincide, se prueba de otra forma; lo
 * último es perder la cursiva, no estropear el texto.
 */
function inlineText(nodes: readonly RichNode[]): string {
    const words = (text: string): string => text.replace(/\s+/g, '');
    const expected = words(richTextOf(nodes));
    const nested = ((all: string): boolean => all.includes('strong') && all.includes('em'))(tagsIn(nodes));
    for (const italic of ['*', '_'] as const) {
        const text = inlineMarkdown(nodes, italic);
        if (!nested || words(richTextOf(parseRichText(inlineHtml(text)))) === expected) return text;
    }
    return inlineMarkdown(nodes, '');
}

const tagsIn = (nodes: readonly RichNode[]): string => nodes.map((n) => (typeof n === 'string' ? '' : `${n.tag} ${tagsIn(n.children)}`)).join(' ');

/** Las líneas de un bloque. Dos espacios al final son un salto de línea en CommonMark. */
const lines = (nodes: readonly RichNode[]): string[] => {
    const all = inlineText(nodes).split('\n').map((l) => escapeLine(l.trim().replace(/ {2,}/g, ' '))).filter(Boolean);
    return all.map((line, i) => (i < all.length - 1 ? `${line}  ` : line));
};

function listLines(list: RichElement): string[] {
    return list.children.flatMap((item, i) => {
        const { children } = item as RichElement;
        const marker = list.tag === 'ol' ? `${i + 1}. ` : '- ';
        const isList = (n: RichNode): n is RichElement => typeof n === 'object' && (n.tag === 'ul' || n.tag === 'ol');
        const own = lines(children.filter((n) => !isList(n)));
        const nested = children.filter(isList).flatMap(listLines);
        const indent = ' '.repeat(marker.length);
        return [(marker + (own[0] ?? '')).trimEnd() + (own.length > 1 ? '  ' : ''), ...own.slice(1).map((l) => indent + l), ...nested.map((l) => indent + l)];
    });
}

function blockMarkdown(node: RichNode): string {
    if (typeof node === 'string') return lines([node]).join('\n');
    if (node.tag === 'h2' || node.tag === 'h3') {
        const title = inlineText(node.children).replace(/[\n ]+/g, ' ').trim();
        // Una almohadilla suelta al final sería el cierre del título.
        return title && `${node.tag === 'h2' ? '##' : '###'} ${title.replace(/(^|\s)(#+)$/, '$1\\$2')}`;
    }
    if (node.tag === 'ul' || node.tag === 'ol') return listLines(node).join('\n');
    if (node.tag === 'blockquote') {
        const quoted = node.children.map(blockMarkdown).filter(Boolean).join('\n\n');
        return quoted && quoted.split('\n').map((l) => (l ? `> ${l}` : '>')).join('\n');
    }
    if (node.tag === 'pre') {
        const code = decodeEntities(node.children.join(''));
        const fence = '`'.repeat(Math.max(3, ...[...code.matchAll(/^\s*(`{3,})/gm)].map(([, run]) => run!.length + 1)));
        return `${fence}\n${code}\n${fence}`;
    }
    return lines(node.children).join('\n');
}

export const richTextToMarkdown = (nodes: readonly RichNode[]): string => {
    const blocks: string[] = [];
    nodes.forEach((node, i) => {
        const text = blockMarkdown(node);
        if (!text) return;
        const before = nodes[i - 1];
        // Dos listas del mismo tipo seguidas se leerían como una.
        if (typeof before === 'object' && typeof node === 'object' && before.tag === node.tag && (node.tag === 'ul' || node.tag === 'ol')) {
            blocks[blocks.length - 1] += `\n${text}`;
        } else blocks.push(text);
    });
    return blocks.join('\n\n');
};

export const htmlToMarkdown = (html: string): string => richTextToMarkdown(parseRichText(html));

// ── Markdown → HTML ─────────────────────────────────────────────────────────

const FENCE = /^ {0,3}(`{3,}|~{3,})\s*[^`\s]*\s*$/;
const HEADING = /^ {0,3}(#{1,6})\s+(.*)$/;
const QUOTE = /^ {0,3}> ?(.*)$/;
const ITEM = /^( {0,3})([-+*]|\d{1,9}[.)])(?:( +)(.*)|)$/;

/** Más anidado que esto se lee como texto: `> > > >…` agotaría la pila del servidor. */
const MAX_DEPTH = 8;

export function markdownToHtml(markdown: string | null | undefined): string {
    const text = (markdown ?? '').replace(/\r\n?/g, '\n').replaceAll('\t', '    ');
    return text.trim() ? parseBlocks(text.split('\n'), 0) : '';
}

const indentOf = (line: string): number => line.length - line.trimStart().length;

function parseBlocks(source: string[], depth: number): string {
    const out: string[] = [];
    let paragraph: string[] = [];
    const flush = (): void => {
        if (paragraph.length) out.push(`<p>${inlineHtml(paragraph.map((l) => l.trim()).join('\n'))}</p>`);
        paragraph = [];
    };
    const nests = depth < MAX_DEPTH;

    let i = 0;
    while (i < source.length) {
        const raw = source[i]!;
        const line = raw.trimEnd();
        let match: RegExpExecArray | null;

        if (!line) {
            flush();
            i++;
        } else if ((match = FENCE.exec(line))) {
            flush();
            const fence = match[1]!;
            const indent = indentOf(line);
            const code: string[] = [];
            const isEnd = (l: string): boolean => {
                const end = l.trim();
                return end.length >= fence.length && indentOf(l) < 4 && end === fence[0]!.repeat(end.length);
            };
            // Sin cerrar, llega hasta el final: tirarlo sería perder lo escrito.
            for (i++; i < source.length && !isEnd(source[i]!); i++) code.push(source[i]!.slice(Math.min(indent, indentOf(source[i]!))));
            i++;
            out.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);
        } else if ((match = HEADING.exec(line))) {
            flush();
            const tag = match[1]!.length <= 2 ? 'h2' : 'h3';
            const words = match[2]!.trim();
            const title = /^#+$/.test(words) ? '' : words.replace(/\s#+$/, '').trimEnd();
            if (title) out.push(`<${tag}>${inlineHtml(title)}</${tag}>`);
            i++;
        } else if (nests && QUOTE.test(line)) {
            flush();
            const quoted: string[] = [];
            for (; i < source.length && (match = QUOTE.exec(source[i]!)); i++) quoted.push(match[1]!);
            const inner = parseBlocks(quoted, depth + 1);
            if (inner) out.push(`<blockquote>${inner}</blockquote>`);
        } else if (nests && ITEM.test(line)) {
            flush();
            i = parseList(source, i, depth, out);
        } else {
            paragraph.push(raw);
            i++;
        }
    }
    flush();
    return out.join('');
}

/** Lee una lista desde `start` y devuelve la línea en la que acaba. */
function parseList(source: string[], start: number, depth: number, out: string[]): number {
    const kind = (marker: string): 'ul' | 'ol' => (/\d/.test(marker) ? 'ol' : 'ul');
    const type = kind(ITEM.exec(source[start]!.trimEnd())![2]!);
    const items: string[] = [];
    let i = start;

    while (i < source.length) {
        const match = ITEM.exec(source[i]!.trimEnd());
        if (!match || kind(match[2]!) !== type) break;
        const [, before = '', marker = '', gap = ' ', content = ''] = match;
        const width = before.length + marker.length + Math.min(gap.length, 4);
        const inner = [content];
        for (i++; i < source.length; i++) {
            const line = source[i]!;
            if (!line.trim()) {
                // Una línea en blanco no cierra la lista si después sigue.
                let next = i + 1;
                while (next < source.length && !source[next]!.trim()) next++;
                const following = source[next];
                if (following === undefined || (indentOf(following) < 2 && !ITEM.test(following.trimEnd()))) break;
                if (indentOf(following) >= 2) inner.push('');
                continue;
            }
            // Con dos espacios basta, aunque el marcador sea más ancho: así se escribe a mano.
            const indent = indentOf(line);
            if (indent < 2 || (indent < width && !ITEM.test(line.trim()))) break;
            inner.push(line.slice(Math.min(indent, width)));
        }
        const html = parseBlocks(inner, depth + 1);
        // Con un solo párrafo, el texto va directo en el elemento.
        const single = html.startsWith('<p>') && html.lastIndexOf('<p>') === 0;
        items.push(`<li>${single ? html.slice(3).replace('</p>', '') : html}</li>`);
        while (i < source.length && !source[i]!.trim() && ITEM.test(source[i + 1]?.trimEnd() ?? '')) i++;
    }
    out.push(`<${type}>${items.join('')}</${type}>`);
    return i;
}

interface Delimiter {
    char: string;
    count: number;
    length: number;
    opens: boolean;
    closes: boolean;
}
/** Un trozo de HTML ya escrito, o unos asteriscos que aún no se sabe si son formato. */
type Piece = string | Delimiter;

const WORD = /[\p{L}\p{N}]/u;
const LINK_TARGET = /\(\s*(<[^<>\n]*>|(?:\\.|[^\s()\\]|\((?:\\.|[^\s()\\])*\))*)(?:\s+(?:"[^"\n]*"|'[^'\n]*'))?\s*\)/y;
const unescape = (text: string): string => text.replace(/\\([!-/:-@[-`{-~])/g, '$1');

function inlineHtml(text: string): string {
    const pieces: Piece[] = [];
    const brackets: { at: number; image: boolean; textAt: number }[] = [];
    // Dónde hay tramos de acentos graves de cada largo, para no buscar el cierre una y otra vez.
    const runs = new Map<number, number[]>();
    for (const { 0: run, index } of text.matchAll(/`+/g)) {
        if (!runs.has(run.length)) runs.set(run.length, []);
        runs.get(run.length)!.push(index);
    }
    // Un enlace no puede ir dentro de otro: los corchetes abiertos antes de este punto ya no valen.
    let linkedUntil = 0;

    let i = 0;
    while (i < text.length) {
        const c = text[i]!;
        if (c === '\\') {
            const next = text[i + 1];
            if (next === '\n') pieces.push('<br>');
            else if (next && /[!-/:-@[-`{-~]/.test(next)) pieces.push(escapeHtml(next));
            else {
                pieces.push('\\');
                i++;
                continue;
            }
            i += 2;
        } else if (c === '`') {
            const run = /`+/y;
            run.lastIndex = i;
            const { length } = run.exec(text)![0];
            const starts = runs.get(length)!;
            while (starts.length && starts[0]! <= i) starts.shift();
            const end = starts[0];
            if (end === undefined) {
                pieces.push('`'.repeat(length));
                i += length;
                continue;
            }
            let code = text.slice(i + length, end).replaceAll('\n', ' ');
            if (/^ .*[^ ].* $/.test(code)) code = code.slice(1, -1);
            pieces.push(`<code>${escapeHtml(code)}</code>`);
            i = end + length;
        } else if (c === '[' || (c === '!' && text[i + 1] === '[')) {
            const image = c === '!';
            i += image ? 2 : 1;
            brackets.push({ at: pieces.length, image, textAt: i });
            pieces.push(image ? '![' : '[');
        } else if (c === ']') {
            const opener = brackets.pop();
            LINK_TARGET.lastIndex = i + 1;
            const target = opener && LINK_TARGET.exec(text);
            if (!opener || !target || (!opener.image && opener.at < linkedUntil)) {
                pieces.push(']');
                i++;
                continue;
            }
            const url = safeUrl(decodeEntities(unescape(target[1]!.replace(/^<|>$/g, ''))), opener.image ? 'image' : 'link');
            const inner = pieces.splice(opener.at).slice(1);
            if (opener.image) {
                const alt = escapeHtml(unescape(text.slice(opener.textAt, i)));
                pieces.push(url ? `<img src="${escapeHtml(url)}" alt="${alt}" loading="lazy">` : alt);
            } else {
                const label = emphasis(inner);
                pieces.push(url ? `<a href="${escapeHtml(url)}">${label}</a>` : label);
                linkedUntil = pieces.length;
            }
            i = LINK_TARGET.lastIndex;
        } else if (c === '*' || c === '_' || c === '~') {
            let end = i;
            while (text[end] === c) end++;
            const length = end - i;
            const before = text[i - 1] ?? ' ';
            const after = text[end] ?? ' ';
            const isWord = (at: string): boolean => c === '_' && WORD.test(at);
            const usable = c !== '~' || length === 2;
            pieces.push(
                usable
                    ? { char: c, count: length, length, opens: /\S/.test(after) && !isWord(before), closes: /\S/.test(before) && !isWord(after) }
                    : text.slice(i, end),
            );
            i = end;
        } else if (c === '\n') {
            pieces.push('<br>');
            i++;
        } else {
            const plainRun = /[^\\`[\]!*_~\n]+|!/y;
            plainRun.lastIndex = i;
            pieces.push(escapeHtml(plainRun.exec(text)![0]));
            i = plainRun.lastIndex;
        }
    }
    return emphasis(pieces);
}

/** Empareja los delimitadores como manda CommonMark. */
function emphasis(source: Piece[]): string {
    const pieces: { before: string; piece: Piece; after: string }[] = source.map((piece) => ({ before: '', piece, after: '' }));
    const openers: number[] = [];
    /** Hasta dónde se ha buscado ya, sin éxito, para cada tipo de cierre. */
    const searched = new Map<string, number>();
    pieces.forEach(({ piece: closer }, at) => {
        if (typeof closer === 'string') return;
        while (closer.closes && closer.count > 0) {
            const key = `${closer.char}${closer.opens}${closer.length % 3}`;
            const bottom = searched.get(key) ?? -1;
            let found = openers.length - 1;
            for (; found >= 0 && openers[found]! > bottom; found--) {
                const opener = pieces[openers[found]!]!.piece as Delimiter;
                const either = opener.closes || closer.opens;
                const clash = either && (opener.length + closer.length) % 3 === 0 && (opener.length % 3 !== 0 || closer.length % 3 !== 0);
                if (opener.char === closer.char && (closer.char === '~' || !clash)) break;
            }
            if (found < 0 || openers[found]! <= bottom) {
                searched.set(key, at - 1);
                break;
            }
            const start = openers[found]!;
            const opener = pieces[start]!.piece as Delimiter;
            const size = closer.char === '~' || (opener.count > 1 && closer.count > 1) ? 2 : 1;
            const tag = closer.char === '~' ? 's' : size === 2 ? 'strong' : 'em';
            opener.count -= size;
            closer.count -= size;
            pieces[start]!.after = `<${tag}>${pieces[start]!.after}`;
            pieces[at]!.before += `</${tag}>`;
            // Lo que quedaba abierto en medio ya no puede cerrarse fuera.
            openers.length = opener.count > 0 ? found + 1 : found;
        }
        if (closer.opens && closer.count > 0) openers.push(at);
    });
    return pieces.map(({ before, piece, after }) => before + (typeof piece === 'string' ? piece : piece.char.repeat(piece.count)) + after).join('');
}
