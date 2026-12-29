# KoreEditor

Texto con formato, sin dependencias. Guarda HTML limpio, o markdown.

```vue
<KoreEditor v-model="form.cuerpo" name="cuerpo" label="Descripción" />
<KoreEditor v-model="form.cuerpo" label="Artículo" format="markdown" />
```

Para publicarlo, [`KoreProse`](../ui/prose.md). Con `size="sm"` la letra mide lo mismo que en el editor; de fábrica es mayor.

## El servidor también tiene que limpiar

El editor sanea lo que se escribe, se pega y recibe, pero eso pasa en el navegador: cualquiera puede mandar otra cosa a tu ruta.

- **`KoreProse` sanea al pintar**, también en SSR. Si todo se publica con él, no hace falta más.
- Si ese HTML sale por otro sitio (un correo, un PDF, una API), sanéalo en el servidor. En Rust, con el crate `ammonia`.
- **Con `format="markdown"`** se guarda texto. Es CommonMark, más el tachado `~~así~~` de GFM: al pintarlo en el servidor, deja desactivado el HTML incrustado.

`maxlength` cuenta el texto. Una regla `max_length` en el servidor cuenta también las etiquetas: `<p><strong>Hola</strong></p>` son 4 y 30. Dale margen. Con un método de entrada (japonés, acentos del móvil), lo que sobra se quita al terminar de componer.

## Imágenes

El botón aparece con `upload`, una función que guarda el archivo y devuelve su dirección. También se pueden pegar y arrastrar. Suben de una en una y cada una queda donde estaba el cursor al ponerla, aunque se siga escribiendo.

```vue
<script setup lang="ts">
const subir = createUploader<{ url: string; alt?: string }>('/imagenes');
const subiendo = ref(false);
</script>

<template>
    <KoreEditor v-model="form.cuerpo" v-model:uploading="subiendo" :upload="subir" :max-size="2" />
    <KoreButton type="submit" label="Guardar" :disabled="subiendo" />
</template>
```

`createUploader` y sus errores están en [upload](upload.md).

## Props

Las comunes a todos los campos están en [input](input.md).

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `format` | `html \| markdown` | `html` | Qué guarda el v-model. En markdown no hay subrayado ni alineación |
| `toolbar` | lista | — | Botones y su orden; `'\|'` separa grupos. Sale de `form.editor.toolbar` |
| `formats` | lista | todos | Lo que se admite, también al pegar y con los atajos |
| `minHeight`, `maxHeight` | `string` | `12rem`, — | Con `maxHeight`, el texto se desplaza dentro |
| `maxlength` | `number` | — | Caracteres del texto, con contador. Lo pegado se recorta; lo que ya venía largo, no |
| `counter` | `boolean` | `false` | Contador sin límite |
| `placeholder` | `string` | — | |
| `debounce` | `number` | `0` | Milisegundos antes de actualizar el v-model. Salir del campo no espera |
| `upload` | `(file, { onProgress, signal }) => Promise<string \| { url, alt? }>` | — | Sin `alt`, se usa el nombre del archivo |
| `accept` | `string` | PNG, JPEG, GIF y WebP | |
| `maxSize` | `number` | — | MB por imagen. Sale de `form.upload.maxSize` |

**Botones:** `bold`, `italic`, `underline`, `strike`, `code`, `h2`, `h3`, `ul`, `ol`, `quote`, `pre`, `link`, `unlink`, `image`, `left`, `center`, `right`, `justify`, `indent`, `outdent`, `clear`, `undo`, `redo` y `fullscreen`.

**Formatos:** `bold`, `italic`, `underline`, `strike`, `code`, `h2`, `h3`, `ul`, `ol`, `quote`, `pre`, `align`, `link` e `image`.

Evento `failed` (archivo, error), con las imágenes que no se admiten, no se suben o se quedan a medias porque el campo pasa a solo lectura. Un texto vacío vale `''`, o `null` si empezó en `null`.

Desde una ref: `focus()`, `run(botón)`, `insertText()`, `insertHtml()`, `insertImage({ url, alt })` y `text()`, el texto sin formato.

## Botones propios

```vue
<KoreEditor v-model="plantilla" label="Correo">
    <template #tools="{ insertText }">
        <button type="button" @click="insertText('{{ nombre }}')">Nombre</button>
    </template>
</KoreEditor>
```

El slot recibe `run(botón)`, `insertText`, `insertHtml`, que sanea, y `flags`, con lo que está activo donde está el cursor.

## Teclado

`Ctrl` es `⌘` en Mac.

| Teclas | |
|---|---|
| `Ctrl+B`, `Ctrl+I`, `Ctrl+U`, `Ctrl+E`, `Ctrl+Mayús+X` | Negrita, cursiva, subrayado, código, tachado |
| `Ctrl+Alt+2`, `Ctrl+Alt+3`, `Ctrl+Alt+0` | Título, subtítulo, párrafo |
| `Ctrl+Mayús+7`, `8`, `9` | Lista numerada, lista, cita |
| `Ctrl+K` | Enlace |
| `Ctrl+Z`, `Ctrl+Mayús+Z` | Deshacer, rehacer |
| `Tab`, `Mayús+Tab` | En una lista, cambia el nivel. Fuera, pasa al campo siguiente |
| `Mayús+Intro` | Salto de línea dentro del párrafo |
| `Escape` | Sale de pantalla completa o cierra el enlace |

Al empezar una línea, `## `, `- `, `1. ` y `> ` se convierten en su formato; deshacer devuelve lo escrito. La barra es una sola parada del tabulador y se recorre con las flechas.

## Novedades frente a kore-ui

- `formats`, código en línea, listas con niveles, texto justificado y botones propios.
- Atajos para todo y formato al escribir.
- `v-model:uploading`, y cancelar una imagen que está subiendo.
- `ejemplo.com` y `ana@ejemplo.com` se completan solos al enlazar. Pegar una dirección sobre un texto lo enlaza.
- Las listas de Word se pegan como listas, y en markdown se conservan el código dentro de una lista, los tabuladores y el número por el que empieza.
- El HTML llega pintado y saneado desde el servidor.

## Diferencias con el original

- `upload` sustituye a `upload-property` y `upload-method`.
- Los bloques, el pegado y deshacer no usan los comandos del navegador: el resultado es el mismo en Chrome, Safari y Firefox.
- El contador no se lee en voz alta con cada letra.
