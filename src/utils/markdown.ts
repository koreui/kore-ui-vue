/**
 * Entre el HTML del editor y markdown. La misma gramática que
 * kore-ui/resources/js/form/editor-markdown.js, más listas anidadas y formato
 * dentro de una palabra.
 *
 * Las dos mitades tienen que coincidir: si una escribe lo que la otra no lee, el
 * texto cambia solo al recargar. Y lo que se escribe es CommonMark, para que el
 * servidor lo convierta con cualquier librería.
 */
import { decodeEntities, escapeHtml, parseRichText, richTextOf, safeText, safeUrl, type RichElement, type RichNode } from './rich-text';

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
    // `&#106;` en una dirección es texto; otro lector de Markdown lo tomaría por una letra.
    const safe = url.replace(/&(?=#?\w+;)/g, '&amp;').replace(/\s/g, '%20').replaceAll('<', '%3C').replaceAll('>', '%3E').replaceAll('\\', '%5C');
    return DESTINATION.test(safe) ? safe : safe.replaceAll('(', '%28').replaceAll(')', '%29');
}

function codeSpan(text: string): string {
    const longest = Math.max(0, ...[...text.matchAll(/`+/g)].map(([run]) => run.length));
    const fence = '`'.repeat(longest + 1);
    const pad = /^`|`$/.test(text) ? ' ' : '';
    return text ? `${fence}${pad}${text}${pad}${fence}` : '';
}

// ── Negrita, cursiva y tachado ──────────────────────────────────────────────

/** Lo ya escrito de una línea: texto escapado, o algo que no se puede partir. */
type Chunk = string | { whole: string };
const written = (chunks: readonly Chunk[]): string => chunks.map((c) => (typeof c === 'string' ? c : c.whole)).join('');
const lastChar = (text: string): string => [...text.slice(-2)].at(-1) ?? '';
const firstChar = (text: string): string => [...text.slice(0, 2)][0] ?? '';

/** Los signos que cuentan todas las versiones de CommonMark. Los símbolos como `€`, solo las últimas. */
const PUNCTUATION = /[\p{P}!-/:-@[-`{-~]/u;
const isLetter = (char: string): boolean => char !== '' && !/\s/.test(char) && !PUNCTUATION.test(char);

/** Lo primero que se escribirá de estos nodos. */
function nextChar(nodes: readonly RichNode[]): string | undefined {
    for (const node of nodes) {
        if (typeof node === 'string') {
            const char = firstChar(decodeEntities(node.slice(0, 12)));
            if (char) return char;
        } else if (node.tag === 'br') return '\n';
        else if (node.tag !== 'u') return '*';
        else {
            const char = nextChar(node.children);
            if (char) return char;
        }
    }
    return undefined;
}

/**
 * Rodea `inner` con `sign`. CommonMark no reconoce `**Nota:**texto`: un signo de
 * puntuación en el borde necesita un espacio al otro lado. El signo se queda fuera de la
 * negrita, y el espacio también.
 */
function mark(sign: string, inner: Chunk[], before: string, after: string): Chunk[] {
    const chunks = inner.filter((c) => c !== '');
    const left: Chunk[] = [];
    const right: Chunk[] = [];
    const trim = (): void => {
        for (let head = chunks[0]; typeof head === 'string'; head = chunks[0]) {
            const rest = head.trimStart();
            left.push(head.slice(0, head.length - rest.length));
            if (rest) {
                chunks[0] = rest;
                break;
            }
            chunks.shift();
        }
        for (let tail = chunks.at(-1); typeof tail === 'string'; tail = chunks.at(-1)) {
            const rest = tail.trimEnd();
            right.unshift(tail.slice(rest.length));
            if (rest) {
                chunks[chunks.length - 1] = rest;
                break;
            }
            chunks.pop();
        }
    };
    const bare = (): Chunk[] => [...left, ...chunks, ...right];
    trim();

    const head = chunks[0];
    if (head !== undefined && isLetter(lastChar(written(left)) || before)) {
        if (typeof head === 'string') {
            const sign = /^(?:\\.|[\p{P}\p{S}])/u.exec(head)?.[0] ?? '';
            left.push(sign);
            chunks[0] = head.slice(sign.length);
        } else if (head.whole[0] !== sign[0]) return bare();
    }
    const tail = chunks.at(-1);
    if (tail !== undefined && isLetter(firstChar(written(right)) || after)) {
        if (typeof tail === 'string') {
            const char = /[\p{P}\p{S}]$/u.exec(tail)?.[0] ?? '';
            const escaped = char !== '' && /\\*$/.exec(tail.slice(0, -char.length))![0].length % 2 === 1;
            const cut = tail.length - char.length - (escaped ? 1 : 0);
            right.unshift(tail.slice(cut));
            chunks[chunks.length - 1] = tail.slice(0, cut);
        } else if (tail.whole.at(-1) !== sign[0]) return bare();
    }
    trim();
    return written(chunks) ? [...left, { whole: sign }, ...chunks, { whole: sign }, ...right] : bare();
}

/** Los signos de la cursiva, o nada. Con `false`, sin ningún formato. */
type Style = '*' | '_' | '' | false;

/** `&copy;` se deja como está: también es markdown. Lo que se conoce, se escribe tal cual. */
const textChunks = (raw: string): Chunk[] =>
    decodeEntities(raw) === raw && !raw.includes('&')
        ? [escapeText(raw)]
        : raw.split(/(&(?!(?:amp|lt|gt|quot|apos|nbsp|colon|tab|newline);)[a-z][a-z\d]*;)/i).map((part, i) => (i % 2 ? { whole: part } : escapeText(decodeEntities(part))));

function inlineChunks(nodes: readonly RichNode[], style: Style, before = '', after = '', inStrong = false): Chunk[] {
    const out: Chunk[] = [];
    nodes.forEach((node, i) => {
        if (typeof node === 'string') return void out.push(...textChunks(node));
        const previous = lastChar(written(out.slice(-3))) || before;
        const next = nextChar(nodes.slice(i + 1, i + 4)) ?? after;
        const inner = (): Chunk[] => inlineChunks(node.children, style, previous, next, node.tag === 'strong');
        if (node.tag === 'br') out.push('\n');
        else if (node.tag === 'strong') out.push(...(style === false ? inner() : mark('**', inner(), previous, next)));
        else if (node.tag === 'em') {
            // `***a***` se lee al revés, la negrita dentro de la cursiva.
            out.push(...(style ? mark(inStrong && nodes.length === 1 ? '_' : style, inner(), previous, next) : inner()));
        } else if (node.tag === 's') out.push(...(style === false ? inner() : mark('~~', inner(), previous, next)));
        else if (node.tag === 'code') {
            // Hay librerías que no ven el código si justo antes hay un acento grave, aunque esté escapado.
            const last = out.at(-1);
            if (typeof last === 'string' && last.endsWith('\\`')) out[out.length - 1] = `${last.slice(0, -2)}&#96;`;
            out.push({ whole: codeSpan(decodeEntities(plain(node.children)).trim()) });
        } else if (node.tag === 'a') {
            // `![texto](…)` sería una imagen.
            const last = out.at(-1);
            if (typeof last === 'string' && last.endsWith('!')) out[out.length - 1] = `${last.slice(0, -1)}\\!`;
            out.push({ whole: `[${written(inlineChunks(node.children, style, '[', ']'))}](${destination(node.attrs.href!)})` });
        } else if (node.tag === 'img') out.push({ whole: `![${escapeText(node.attrs.alt ?? '')}](${destination(node.attrs.src!)})` });
        // Markdown no tiene subrayado: queda el texto.
        else out.push(...inner());
    });
    return out;
}

const plain = (nodes: readonly RichNode[]): string => nodes.map((n) => (typeof n === 'string' ? n : plain(n.children))).join('');

const isMarked = (nodes: readonly RichNode[]): boolean =>
    nodes.some((n) => typeof n === 'object' && (['strong', 'em', 's'].includes(n.tag) || isMarked(n.children)));

/**
 * Formatos pegados entre sí pueden ser ambiguos en CommonMark, y al recargar saldrían
 * asteriscos sueltos. Se lee lo escrito, como lo leería la librería del servidor y como se
 * lee aquí, y si no coincide se prueba de otra forma. Lo último es perder el formato, no
 * estropear el texto.
 */
function inlineText(nodes: readonly RichNode[]): string {
    if (!isMarked(nodes)) return written(inlineChunks(nodes, false));
    const words = (text: string): string => text.replace(/\s+/g, '');
    const expected = words(richTextOf(nodes));
    const reads = (text: string, strict: boolean): boolean => words(richTextOf(parseRichText(inlineHtml(text, strict)))) === expected;
    for (const style of ['*', '_', ''] as const) {
        const text = written(inlineChunks(nodes, style));
        if (reads(text, true) && reads(text, false)) return text;
    }
    return written(inlineChunks(nodes, false));
}

/** Las líneas de un bloque. Dos espacios al final son un salto de línea en CommonMark. */
const paragraph = (nodes: readonly RichNode[]): string => {
    const all = inlineText(nodes).split('\n').map((l) => escapeLine(l.trim().replace(/ {2,}/g, ' '))).filter(Boolean);
    return all.join('  \n');
};

// ── Bloques ─────────────────────────────────────────────────────────────────

const isList = (node: RichNode | undefined): boolean => typeof node === 'object' && (node.tag === 'ul' || node.tag === 'ol');

/** `other` usa el otro signo: dos listas seguidas con el mismo se leerían como una. */
function listMarkdown(list: RichElement, other: boolean): string {
    const first = Number(list.attrs.start ?? 1);
    return list.children.map((item, i) => {
        const marker = list.tag === 'ol' ? `${first + i}${other ? ')' : '.'} ` : other ? '* ' : '- ';
        const [head = '', ...rest] = blocksMarkdown((item as RichElement).children, true).split('\n');
        const indent = ' '.repeat(marker.length);
        return [head ? marker + head : marker.trimEnd(), ...rest.map((l) => (l ? indent + l : ''))].join('\n');
    }).join('\n');
}

function blockMarkdown(node: RichElement, other: boolean): string {
    if (node.tag === 'h2' || node.tag === 'h3') {
        const title = inlineText(node.children).replace(/[\n ]+/g, ' ').trim();
        // Una almohadilla suelta al final sería el cierre del título.
        return title && `${node.tag === 'h2' ? '##' : '###'} ${title.replace(/(^|\s)(#+)$/, '$1\\$2')}`;
    }
    if (isList(node)) return listMarkdown(node, other);
    if (node.tag === 'blockquote') {
        const quoted = blocksMarkdown(node.children);
        return quoted && quoted.split('\n').map((l) => (l ? `> ${l}` : '>')).join('\n');
    }
    if (node.tag === 'pre') {
        const code = decodeEntities(plain(node.children));
        const fence = '`'.repeat(Math.max(3, ...[...code.matchAll(/^[ \t]*(`{3,})/gm)].map(([, run]) => run!.length + 1)));
        return `${fence}\n${code}\n${fence}`;
    }
    return paragraph(node.children);
}

const BLOCKS = new Set(['p', 'h2', 'h3', 'ul', 'ol', 'blockquote', 'pre']);

/** `inItem`: dentro de un elemento de lista, que puede llevar el texto suelto. */
function blocksMarkdown(nodes: readonly RichNode[], inItem = false): string {
    const blocks: RichElement[] = [];
    let loose: RichNode[] | null = null;
    for (const node of nodes) {
        if (typeof node === 'object' && BLOCKS.has(node.tag)) {
            blocks.push(node);
            loose = null;
        } else if (loose) loose.push(node);
        else blocks.push({ tag: 'p', attrs: {}, children: (loose = [node]) });
    }

    let out = '';
    let previous: RichElement | undefined;
    let other = false;
    for (const block of blocks) {
        other = isList(block) && previous?.tag === block.tag && !other;
        const text = blockMarkdown(block, other);
        if (!text) continue;
        // Una lista justo debajo del texto va sin línea en blanco, si no la confundiría con él.
        const tight = inItem && isList(block) && previous?.tag === 'p' && /^(?:[-*]|1[.)]) \S/.test(text);
        out += (out && (tight ? '\n' : '\n\n')) + text;
        previous = block;
    }
    return out;
}

export const richTextToMarkdown = (nodes: readonly RichNode[]): string => blocksMarkdown(nodes);

export const htmlToMarkdown = (html: string): string => richTextToMarkdown(parseRichText(html));

// ── Markdown → HTML ─────────────────────────────────────────────────────────

const FENCE = /^ {0,3}(`{3,}(?!.*`)|~{3,})/;
// Con `s`: U+2028 es un carácter más, y sin ella `.` se para en él.
const HEADING = /^ {0,3}(#{1,6})\s+(.*)$/s;
const QUOTE = /^ {0,3}> ?(.*)$/s;
const ITEM = /^( {0,3})([-+*]|\d{1,9}[.)])(?:( +)(.*)|)$/s;

/** Más anidado que esto se lee como texto: `> > > >…` agotaría la pila del servidor. */
const MAX_DEPTH = 8;

export function markdownToHtml(markdown: string | null | undefined): string {
    const text = (markdown ?? '').replace(/\r\n?/g, '\n');
    return text.trim() ? parseBlocks(expandTabs(text.split('\n')), 0) : '';
}

/** Los tabuladores son espacios, salvo dentro del código, donde solo lo es el que hace de sangría. */
function expandTabs(source: string[]): string[] {
    if (!source.some((line) => line.includes('\t'))) return source;
    let fence = '';
    let inset = false;
    return source.map((raw) => {
        if (fence) {
            const end = raw.replace(/^[\s>]+/, '').trimEnd();
            if (end.length >= fence.length && end === fence[0]!.repeat(end.length)) fence = '';
            return inset ? raw.replace(/^\t/, '    ') : raw;
        }
        const line = raw.replaceAll('\t', '    ');
        const open = /^((?:[ >]|[-+*] |\d{1,9}[.)] )*)(`{3,}(?!.*`)|~{3,})/.exec(line);
        if (open) {
            fence = open[2]!;
            inset = open[1] !== '';
        }
        return line;
    });
}

/** `1986. Fue…` en medio de un párrafo es texto: solo lo corta una lista que empiece en 1 y no esté vacía. */
const isWeakItem = ([, , marker = '', , content = '']: RegExpExecArray): boolean => !content.trim() || (/\d/.test(marker) && Number.parseInt(marker) !== 1);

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
            const quoted = [QUOTE.exec(line)![1]!];
            for (i++; i < source.length && (match = QUOTE.exec(source[i]!)); i++) quoted.push(match[1]!);
            const inner = parseBlocks(quoted, depth + 1);
            if (inner) out.push(`<blockquote>${inner}</blockquote>`);
        } else if (nests && (match = ITEM.exec(line)) && !(paragraph.length && isWeakItem(match))) {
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
    // Otro signo empieza otra lista.
    const sign = (marker: string): string => marker.at(-1)!;
    const marked = ITEM.exec(source[start]!.trimEnd())![2]!;
    const type = /\d/.test(marked) ? 'ol' : 'ul';
    const from = type === 'ol' && Number.parseInt(marked) !== 1 ? ` start="${Number.parseInt(marked)}"` : '';
    const items: string[] = [];
    let i = start;

    while (i < source.length) {
        const match = ITEM.exec(source[i]!.trimEnd());
        if (!match || sign(match[2]!) !== sign(marked)) break;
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
                // Todas de una vez: buscar la siguiente desde cada una sería muy lento.
                if (indentOf(following) >= 2) for (let blank = i; blank < next; blank++) inner.push('');
                i = next - 1;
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
    }
    out.push(`<${type}${from}>${items.join('')}</${type}>`);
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

/** Paréntesis dentro de una dirección. Más no los ha escrito una persona. */
const MAX_PARENS = 32;
/** Corchetes abiertos a la vez, por lo mismo. */
const MAX_BRACKETS = 64;

/** `(dirección "título")` a partir de `start`. Escrito a mano: con una expresión regular, muchos espacios la atascan. */
function linkTarget(text: string, start: number): { url: string; end: number } | null {
    let i = start + 1;
    const skipSpace = (): boolean => {
        const from = i;
        while (i < text.length && /\s/.test(text[i]!)) i++;
        return i > from;
    };
    if (text[start] !== '(') return null;
    skipSpace();
    let url: string;
    if (text[i] === '<') {
        const from = ++i;
        while (i < text.length && !/[<>\n]/.test(text[i]!)) i += text[i] === '\\' ? 2 : 1;
        if (text[i] !== '>') return null;
        url = text.slice(from, i++);
    } else {
        const from = i;
        for (let open = 0; i < text.length; i++) {
            const c = text[i]!;
            if (/\s/.test(c)) break;
            if (c === '\\') i++;
            else if (c === '(' && ++open > MAX_PARENS) return null;
            else if (c === ')' && --open < 0) break;
        }
        url = text.slice(from, i);
    }
    const quote = skipSpace() ? { '"': '"', "'": "'", '(': ')' }[text[i]!] : undefined;
    if (quote) {
        for (i++; i < text.length && text[i] !== quote; i++) {
            if (text[i] === '\\') i++;
            else if (text[i] === '(' && quote === ')') return null;
        }
        i++;
        skipSpace();
    }
    return text[i] === ')' ? { url, end: i + 1 } : null;
}

const AUTOLINK = /<(?:([a-z][a-z\d+.-]{1,31}:[^\s<>]*)|([^\s<>@]+@[^\s<>@]+))>/iy;

type Flanks = Pick<Delimiter, 'opens' | 'closes'>;
const looseFlanks = (char: string, before: string, after: string): Flanks => {
    const isWord = (at: string): boolean => char === '_' && WORD.test(at);
    return { opens: /\S/.test(after) && !isWord(before), closes: /\S/.test(before) && !isWord(after) };
};
const strictFlanks = (char: string, before: string, after: string): Flanks => {
    const [space, sign] = [/\s/, /[\p{P}\p{S}]/u];
    const left = !space.test(after) && (!sign.test(after) || space.test(before) || PUNCTUATION.test(before));
    const right = !space.test(before) && (!sign.test(before) || space.test(after) || PUNCTUATION.test(after));
    if (char !== '_') return { opens: left, closes: right };
    return { opens: left && (!right || PUNCTUATION.test(before)), closes: right && (!left || PUNCTUATION.test(after)) };
};

const unescape = (text: string): string => text.replace(/\\([!-/:-@[-`{-~])/g, '$1');

/** `strict` aplica las reglas de CommonMark sobre la puntuación. Sin él se admite `**Nota:**texto`, que es como se escribe a mano. */
function inlineHtml(text: string, strict = false): string {
    const pieces: Piece[] = [];
    const brackets: { at: number; image: boolean; textAt: number }[] = [];
    // Dónde hay tramos de acentos graves de cada largo, para no buscar el cierre una y otra vez.
    const runs = new Map<number, { at: number[]; next: number }>();
    for (const { 0: run, index } of text.matchAll(/`+/g)) {
        if (!runs.has(run.length)) runs.set(run.length, { at: [], next: 0 });
        runs.get(run.length)!.at.push(index);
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
            // Tras un acento escapado queda un tramo que no está en la cuenta.
            const same = runs.get(length);
            while (same && same.next < same.at.length && same.at[same.next]! <= i) same.next++;
            const end = same?.at[same.next];
            if (end === undefined) {
                pieces.push('`'.repeat(length));
                i += length;
                continue;
            }
            let code = text.slice(i + length, end).replaceAll('\n', ' ');
            if (code.startsWith(' ') && code.endsWith(' ') && /[^ ]/.test(code)) code = code.slice(1, -1);
            pieces.push(`<code>${escapeHtml(code)}</code>`);
            i = end + length;
        } else if (c === '[' || (c === '!' && text[i + 1] === '[')) {
            const image = c === '!';
            i += image ? 2 : 1;
            if (brackets.length === MAX_BRACKETS) brackets.shift();
            brackets.push({ at: pieces.length, image, textAt: i });
            pieces.push(image ? '![' : '[');
        } else if (c === ']') {
            const opener = brackets.pop();
            const target = opener && linkTarget(text, i + 1);
            if (!opener || !target || (!opener.image && opener.at < linkedUntil)) {
                pieces.push(']');
                i++;
                continue;
            }
            const url = safeUrl(decodeEntities(unescape(target.url)), opener.image ? 'image' : 'link');
            const inner = pieces.splice(opener.at).slice(1);
            if (opener.image) {
                const alt = escapeHtml(unescape(text.slice(opener.textAt, i)));
                pieces.push(url ? `<img src="${escapeHtml(url)}" alt="${alt}" loading="lazy">` : alt);
            } else {
                const label = emphasis(inner);
                pieces.push(url ? `<a href="${escapeHtml(url)}">${label}</a>` : label);
                linkedUntil = pieces.length;
            }
            i = target.end;
        } else if (c === '<') {
            AUTOLINK.lastIndex = i;
            const found = AUTOLINK.exec(text);
            const url = found && safeUrl(found[2] ? `mailto:${found[2]}` : found[1]!);
            if (url) {
                pieces.push(`<a href="${escapeHtml(url)}">${escapeHtml(found[2] ?? found[1]!)}</a>`);
                linkedUntil = pieces.length;
            } else pieces.push('&lt;');
            i = url ? AUTOLINK.lastIndex : i + 1;
        } else if (c === '*' || c === '_' || c === '~') {
            let end = i;
            while (text[end] === c) end++;
            const length = end - i;
            const before = lastChar(text.slice(Math.max(0, i - 2), i)) || ' ';
            const after = firstChar(text.slice(end, end + 2)) || ' ';
            const usable = c !== '~' || length === 2;
            const { opens, closes } = (strict ? strictFlanks : looseFlanks)(c, before, after);
            pieces.push(
                usable
                    ? { char: c, count: length, length, opens, closes }
                    : text.slice(i, end),
            );
            i = end;
        } else if (c === '\n') {
            pieces.push('<br>');
            i++;
        } else {
            const plainRun = /[^\\`[\]!*_~<\n]+|!/y;
            plainRun.lastIndex = i;
            // `&copy;` también es markdown.
            pieces.push(safeText(plainRun.exec(text)![0]));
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
