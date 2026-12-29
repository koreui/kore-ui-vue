# KoreProse

Pinta texto enriquecido guardado como HTML o markdown, como el que se escribe con [KoreEditor](../form/editor.md), y con sus mismos estilos. Lo sanea antes de pintarlo.

## Uso básico

```vue
<script setup lang="ts">
import { KoreProse } from '@kore-ui/vue';

defineProps<{ articulo: { cuerpo: string } }>();
</script>

<template>
    <KoreProse :html="articulo.cuerpo" as="article" />
</template>
```

## Markdown

```vue
<KoreProse :markdown="articulo.cuerpo" />
```

El conversor cubre lo que escribe el editor: títulos de dos niveles, negrita, cursiva, tachado, código en línea y en bloque, listas (también numeradas y anidadas), citas, enlaces e imágenes. No es CommonMark completo. El HTML que haya en el texto se escapa.

## Tamaños

`sm`, `md` y `lg`: letra de 14, 16 y 18 px.

```vue
<KoreProse size="sm" :html="nota" />
```

## Qué se sanea

Pintar HTML de un usuario sin sanearlo es un XSS almacenado, y lo que llega al servidor no es de fiar aunque el editor lo haya limpiado. `KoreProse` sanea en el navegador y en SSR, sin usar el DOM:

- **Se conservan:** `p`, `br`, `strong`, `em`, `u`, `s`, `h2`, `h3`, `ul`, `ol`, `li`, `blockquote`, `a`, `code`, `pre` e `img`.
- **Se convierten:** `b` en `strong`, `i` en `em`, `strike` y `del` en `s`, `div` en `p`, `h1` en `h2`, y `h4`, `h5` y `h6` en `h3`.
- **Enlaces:** el `href` admite rutas relativas, anclas y `http:`, `https:`, `mailto:` y `tel:`. Uno con otro esquema, como `javascript:`, se quita y queda su texto. Las imágenes solo admiten `http:`, `https:` y rutas relativas.
- **Atributos:** solo `href`, `target="_blank"` (con su `rel`) en los enlaces; `src`, `alt` y `loading` en las imágenes; `start` en las listas numeradas, y la clase de alineación del editor. El resto, incluido `style`, se quita.

`formats` reduce lo que se pinta. De lo demás queda el texto:

```vue
<KoreProse :html="comentario" :formats="['bold', 'italic', 'link']" />
```

Los formatos son `bold`, `italic`, `underline`, `strike`, `code`, `h2`, `h3`, `ul`, `ol`, `quote`, `pre`, `align`, `link` e `image`.

## El slot no se sanea

Sin `html` ni `markdown`, el slot aplica solo los estilos, y **no sanea**: puede llevar componentes. Es para contenido tuyo, no para meter `v-html` con texto de un usuario.

```vue
<KoreProse>
    <h2>Un título</h2>
    <KoreAlert>Un aviso que no viene del editor.</KoreAlert>
</KoreProse>
```

## Funciones sueltas

```ts
import { htmlToMarkdown, markdownToHtml, sanitizeHtml } from '@kore-ui/vue';

sanitizeHtml(html, { formats: ['bold', 'link'] });
```

No usan el DOM, así que sirven en Node.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `html` | `string \| null` | — | HTML guardado. Se sanea antes de pintarlo |
| `markdown` | `string \| null` | — | Markdown guardado. Si se pasa junto con `html`, manda |
| `size` | `sm \| md \| lg` | — | Tamaño de la letra. Sin ella, `ui.prose.size` (`md`) |
| `formats` | `KoreRichFormat[]` | — | Los formatos que se pintan. Sin ella, todos |
| `as` | `string` | `div` | La etiqueta del contenedor |

## Slots

| Slot | Descripción |
|---|---|
| `default` | Contenido que se pinta sin sanear. Con él, `html` y `markdown` no se usan |

## Configuración

```ts
createKoreUi({
    ui: { prose: { size: 'md' } },
});
```
