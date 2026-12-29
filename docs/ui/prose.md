# KoreProse

Pinta lo que se escribió con [`KoreEditor`](../form/editor.md), con sus mismos estilos.

```vue
<KoreProse :html="articulo.cuerpo" />
<KoreProse :markdown="articulo.cuerpo" as="article" />
```

Sanea antes de pintar, en el navegador y en SSR: solo pasan las etiquetas del editor, sin estilos, eventos ni direcciones `javascript:`.

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `html` | `string` | — | |
| `markdown` | `string` | — | Manda sobre `html` |
| `formats` | lista | todos | Lo que se pinta. De lo demás queda el texto |
| `size` | `sm \| md \| lg` | `md` | Letra de 14, 16 y 18 px. Sale de `ui.prose.size` |
| `as` | `string` | `div` | |

El slot aplica solo los estilos y **no sanea**: es para contenido tuyo, no para `v-html`.

## Funciones sueltas

```ts
import { htmlToMarkdown, markdownToHtml, sanitizeHtml } from '@kore-ui/vue';

sanitizeHtml(html, { formats: ['bold', 'link'] });
```

No usan el DOM, así que valen en Node. `markdownToHtml` ya escapa el HTML que haya en el texto.

## Novedades frente a kore-ui

`formats`, `as` y las funciones sueltas.
