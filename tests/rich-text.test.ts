import { describe, expect, it } from 'vitest';
import { htmlToMarkdown, markdownToHtml, sanitizeHtml } from '../src';
import { autoformat, breakBlock, deleteSelected, editRichText, END, eraseBlock, indentList, inOrder, insertAt, insertBlocks, linkSelected, outdentList, PLACES, splitBlock, START, toggleBlock, toggleInline, toggleList, toggleQuote, withoutMarkers, type RichOperation } from '../src/utils/rich-edit';
import { cutRichText, parseRichText, renderRichText, richTextOf } from '../src/utils/rich-text';

describe('sanitizeHtml', () => {
    it.each([
        ['<p onclick="x()" style="color:red">a</p>', '<p>a</p>'],
        ['<script>alert(1)</script><style>a{}</style><p>b</p>', '<p>b</p>'],
        ['<svg><script>1</script></svg><p>c</p>', '<p>c</p>'],
        ['<p><a href="javascript:alert(1)">x</a></p>', '<p>x</p>'],
        ['<p><a href="jav&#x09;ascript:alert(1)">x</a></p>', '<p>x</p>'],
        ['<p><a href="JaVaScRiPt&colon;x">x</a></p>', '<p>x</p>'],
        ['<p><a href="data:text/html,x">x</a></p>', '<p>x</p>'],
        ['<p title="a>b">q</p>', '<p>q</p>'],
        ['a < b && c', '<p>a &lt; b &amp;&amp; c</p>'],
        [null, ''],
    ])('%s', (sucio, limpio) => expect(sanitizeHtml(sucio)).toBe(limpio));

    it('una imagen conserva dirección y texto, y pierde lo demás', () => {
        const html = sanitizeHtml('<p><img src="/a.png" alt="A" onerror="alert(1)" style="x"></p>');
        expect(html).toContain('src="/a.png"');
        expect(html).toContain('alt="A"');
        expect(html).not.toMatch(/onerror|style/);
        expect(sanitizeHtml('<p>a<img src="javascript:x"></p>')).toBe('<p>a</p>');
    });

    it('lo que pega Google Docs pasa a las etiquetas del editor', () => {
        const docs =
            '<b style="font-weight:normal" id="docs-internal-guid-1"><p dir="ltr"><span style="font-weight:700">Hola</span> <span style="font-style:italic">tú</span></p><ul><li dir="ltr"><p><span>uno</span></p></li></ul></b>';
        expect(sanitizeHtml(docs)).toBe('<p><strong>Hola</strong> <em>tú</em></p><ul><li>uno</li></ul>');
    });

    it('solo los formatos pedidos; el texto de los demás se queda', () => {
        expect(sanitizeHtml('<h2>t</h2><p>e <em>i</em> <strong>n</strong></p>', { formats: ['italic'] })).toBe('<p>t</p><p>e <em>i</em> n</p>');
    });

    it('sanear lo ya saneado no cambia nada', () => {
        for (const html of ['<ul><li>a<ul><li>b</li></ul></li></ul>', '<b><p>a</p><p>b</p></b>c', '<pre>a<br>b<div>c</div></pre>', '<table><tr><td>a</td><td>b</td></tr></table>', '<ul><li>a</li><ul><li>b</li></ul></ul>', '<scr<script>ipt>alert(1)</script>']) {
            const una = sanitizeHtml(html);
            expect(sanitizeHtml(una)).toBe(una);
            expect(una).not.toContain('<script');
        }
    });

    it('no se atasca con HTML hecho para eso', () => {
        const inicio = performance.now();
        for (const trozo of ['<a ', '<b>', '<blockquote>', '<ul><li>', '<a href="', '&#', '<title>']) sanitizeHtml(trozo.repeat(20_000));
        for (const trozo of ['[', '![', '**a', '> ', '- ', '`a``']) markdownToHtml(trozo.repeat(20_000));
        expect(performance.now() - inicio).toBeLessThan(8000);
    });

    it.each<[string, () => unknown]>([
        ['saltos en una lista', () => markdownToHtml(`- - - - - - - a${'\n'.repeat(50_000)}  b`)],
        ['espacios en un enlace', () => markdownToHtml(`[a](${' '.repeat(50_000)}x y`)],
        ['código en línea largo', () => markdownToHtml(`\` ${'a'.repeat(100_000)}\``)],
        ['apertura de código larga', () => markdownToHtml(`\`\`\`${' '.repeat(100_000)}a b`)],
        ['saltos en un <pre>', () => sanitizeHtml(`<pre>${'\n'.repeat(100_000)}x</pre>`)],
        ['«<» sueltos', () => sanitizeHtml('<'.repeat(100_000))],
    ])('tarda poco: %s', (_, leer) => {
        const inicio = performance.now();
        leer();
        expect(performance.now() - inicio).toBeLessThan(1000);
    });

    it('un enlace enorme sobre muchos bloques no multiplica la salida', () => {
        const html = `<a href="https://x.test/${'a'.repeat(25_000)}">${'<p>x'.repeat(6_000)}`;
        expect(sanitizeHtml(html).length).toBeLessThan(html.length * 10);
    });

    it('conserva el número por el que empieza una lista', () => {
        expect(sanitizeHtml('<ol start="3" type="a"><li>a</li></ol>')).toBe('<ol start="3"><li>a</li></ol>');
        expect(sanitizeHtml('<ol start="x"><li>a</li></ol>')).toBe('<ol><li>a</li></ol>');
    });

    it('recorta por caracteres completos y conserva el formato y las líneas', () => {
        const cortar = (html: string, n: number) => cutRichText(parseRichText(html), n);
        expect(richTextOf(cortar('<p>ab👨‍👩‍👧</p>', 4))).not.toMatch(/[\ud800-\udbff](?![\udc00-\udfff])/);
        expect(renderRichText(cortar('<p><strong>uno</strong></p><p>dos</p>', 5))).toMatch(/^<p><strong>uno<\/strong><\/p><p>d/);
    });
});

describe('markdown', () => {
    it.each([
        ['<h2>T</h2><p>a <strong>b</strong> <em>c</em> <s>d</s></p>', '## T\n\na **b** *c* ~~d~~'],
        ['<ul><li>uno<ul><li>dos</li></ul></li></ul>', '- uno\n  - dos'],
        ['<ol><li>a</li><li>b</li></ol>', '1. a\n2. b'],
        ['<blockquote><p>q</p></blockquote>', '> q'],
        ['<p><a href="https://x.test/a">e</a></p>', '[e](https://x.test/a)'],
        ['<pre><code># no\n- x</code></pre>', '```\n# no\n- x\n```'],
    ])('%s, ida y vuelta', (html, md) => {
        expect(htmlToMarkdown(html)).toBe(md);
        expect(markdownToHtml(md)).toBe(html);
    });

    it('lo que parece formato y es texto sigue siendo texto', () => {
        for (const texto of ['# no', '1. b', '- z', '2 * 3 * 4', '_y_', '[k](u)', '`q`', 'C:\\d', '&amp;copy;', '~~n~~']) {
            const html = `<p>${texto}</p>`;
            expect(markdownToHtml(htmlToMarkdown(html))).toBe(html);
        }
    });

    it('acentos graves sin pareja o escapados son texto', () => {
        for (const texto of ['\\```', 'usa \\`` y ya ``', '`', '`` a `']) expect(markdownToHtml(texto)).toMatch(/^<p>.*`.*<\/p>$/);
    });

    it.each([
        ['código dentro de una lista', '1. paso\n\n   ```\n   if a:\n       b\n   ```\n2. dos'],
        ['tabuladores en el código', '```\n\tx\n```'],
        ['lista que no empieza en 1', '3. tres\n4. cuatro'],
    ])('no cambia %s', (_, md) => expect(htmlToMarkdown(markdownToHtml(md))).toBe(md));

    it('lee autoenlaces y entidades', () => {
        expect(markdownToHtml('<https://x.test> &copy;')).toBe('<p><a href="https://x.test">https://x.test</a> &copy;</p>');
    });

    it('la negrita que acaba en puntuación pegada a una letra se escribe como la lee CommonMark', () => {
        expect(htmlToMarkdown('<p><strong>Nota:</strong>texto</p>')).toBe('**Nota**:texto');
        expect(htmlToMarkdown('<p><strong>Nota:</strong> texto</p>')).toBe('**Nota:** texto');
    });

    it('el HTML escrito en markdown es texto, y un enlace peligroso no se enlaza', () => {
        expect(markdownToHtml('<img src=x onerror=alert(1)>')).toBe('<p>&lt;img src=x onerror=alert(1)&gt;</p>');
        expect(sanitizeHtml(markdownToHtml('[x](javascript:alert(1))'))).not.toContain('href');
        expect(markdownToHtml(null)).toBe('');
    });
});

describe('operaciones', () => {
    /** `[` y `]` son la selección; `|`, el cursor. */
    const aplicar = (html: string, operacion: RichOperation) => {
        const marcado = html.replace('|', START + END).replace('[', START).replace(']', END);
        const nodos = editRichText(parseRichText(marcado), operacion);
        return nodos && renderRichText(nodos).replace(START + END, '|').replace(START, '[').replace(END, ']');
    };

    it.each<[string, string, RichOperation, string | null]>([
        ['título', '<p>a|</p>', toggleBlock('h2'), '<h2>a|</h2>'],
        ['título otra vez', '<h2>a|</h2>', toggleBlock('h2'), '<p>a|</p>'],
        ['lista de varios párrafos', '<p>[a</p><p>b]</p><p>c</p>', toggleList('ul'), '<ul><li>[a</li><li>b]</li></ul><p>c</p>'],
        ['quitar la lista', '<ul><li>[a</li><li>b]</li></ul>', toggleList('ul'), '<p>[a</p><p>b]</p>'],
        ['cambiar de lista', '<ul><li>a|</li></ul>', toggleList('ol'), '<ol><li>a|</li></ol>'],
        ['cita', '<p>a|</p>', toggleQuote, '<blockquote><p>a|</p></blockquote>'],
        ['quitar la cita', '<blockquote><p>a|</p></blockquote>', toggleQuote, '<p>a|</p>'],
        ['subir de nivel', '<ul><li>a</li><li>b|</li></ul>', indentList, '<ul><li>a<ul><li>b|</li></ul></li></ul>'],
        ['el primero no puede subir', '<ul><li>a|</li></ul>', indentList, null],
        ['bajar de nivel', '<ul><li>a<ul><li>b|</li></ul></li></ul>', outdentList, '<ul><li>a</li><li>b|</li></ul>'],
        ['código en línea', '<p>a [b] c</p>', toggleInline('code'), '<p>a <code>[b]</code> c</p>'],
        ['Intro en un elemento vacío sale de la lista', '<ul><li>a</li><li>|</li></ul>', breakBlock, '<ul><li>a</li></ul><p>|</p>'],
        ['borrar al principio de un título', '<h2>|a</h2>', eraseBlock, '<p>|a</p>'],
        ['pegar en medio de un párrafo', '<p>a|c</p>', insertBlocks([{ tag: 'p', attrs: {}, children: ['b'] }]), '<p>ab|c</p>'],
        ['Intro con texto elegido parte el párrafo', '<p>uno [dos] tres</p>', inOrder(deleteSelected, splitBlock), '<p>uno</p><p>| tres</p>'],
        ['borrar de un párrafo a un título', '<p>uno [dos</p><h2>Ti]tulo</h2>', deleteSelected, '<p>uno |tulo</p>'],
        ['pegar una palabra con sus espacios', '<p>uno|dos</p>', insertBlocks(parseRichText(' y ', { pasted: true })), '<p>uno y |dos</p>'],
        ['pegar texto dentro de un enlace', '<p><a href="/x">tres|ca</a></p>', insertBlocks(parseRichText('Y', { pasted: true })), '<p><a href="/x">tresY|ca</a></p>'],
        ['enlazar a partir de medio enlace', '<p><a href="/x">un[o</a> dos]</p>', linkSelected('/y'), '<p><a href="/x">un</a><a href="/y">[o dos]</a></p>'],
        ['negrita de un título a un párrafo', '<h2>[T</h2><p>a]</p>', toggleInline('strong'), '<h2>[T</h2><p><strong>a]</strong></p>'],
        ['«- » al empezar', '<p>- |</p>', autoformat(() => true), '<ul><li>|</li></ul>'],
        ['«- » si no se admiten listas', '<p>- |</p>', autoformat(() => false), null],
    ])('%s', (_, antes, operacion, despues) => {
        const real = aplicar(antes, operacion);
        const sinMarcas = (h: string | null) => h && withoutMarkers(h).replace(/[[\]|]/g, '');
        expect(sinMarcas(real)).toBe(sinMarcas(despues));
        if (real) expect(real).toMatch(/\||\[.*\]/s);
    });

    it('una imagen va a su sitio guardado y la selección se queda donde está', () => {
        const nodos = editRichText(parseRichText(`<p>uno${PLACES[0]}</p><p>[dos]</p>`.replace('[', START).replace(']', END)), insertAt(PLACES[0]!, [{ tag: 'img', attrs: { src: '/a.png', alt: '' }, children: [] }]));
        expect(renderRichText(nodos!)).toMatch(new RegExp(`^<p>uno<img[^>]*>${PLACES[0]}?</p><p>${START}dos${END}</p>$`));
    });
});
