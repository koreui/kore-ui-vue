# KoreEditor

Editor de texto con formato, sin dependencias, con enlaces e imágenes. Guarda HTML saneado o Markdown.

## Uso básico

```vue
<script setup lang="ts">
import { KoreEditor } from '@kore-ui/vue';
import { ref } from 'vue';

const cuerpo = ref('<p>Un párrafo con <strong>negrita</strong>.</p>');
</script>

<template>
    <KoreEditor v-model="cuerpo" name="cuerpo" label="Descripción" />
</template>
```

Lo que no es una prop (`data-*`, `class`…) va al área de escritura. Un texto vacío vale `''`, o `null` si empezó en `null`.

## Sanear en el servidor

El editor sanea lo que se escribe, se pega y recibe, pero eso pasa en el navegador: cualquiera puede mandar otra cosa a tu ruta.

- [`KoreProse`](../ui/prose.md) sanea al pintar, también en SSR. Si todo se publica con él, no hace falta más.
- Si ese HTML sale por otro sitio (un correo, un PDF, una API), sanéalo en el servidor. En Rust, con el crate `ammonia`.

`maxlength` cuenta el texto. Una regla `max_length` en el servidor cuenta también las etiquetas: `<p><strong>Hola</strong></p>` son 4 caracteres de texto y 30 en total. Dale margen.

## Markdown

```vue
<KoreEditor v-model="notas" label="Notas" format="markdown" />
```

Con `format="markdown"` el `v-model` es texto en CommonMark, más el tachado `~~así~~` de GFM. La barra pierde el subrayado y la alineación, que Markdown no tiene. Al pintarlo en el servidor, deja desactivado el HTML incrustado.

## Cómo se publica

```vue
<KoreProse :html="articulo.cuerpo" />
<KoreProse :markdown="articulo.notas" />
```

Con `size="sm"`, `KoreProse` usa el mismo tamaño de letra que el editor.

## La barra

`toolbar` dice qué botones salen y en qué orden; `'|'` separa grupos.

```vue
<KoreEditor v-model="cuerpo" label="Cuerpo" :toolbar="['bold', 'italic', '|', 'h2', 'h3', '|', 'ul', 'ol', '|', 'link']" />
```

**Botones:** `bold`, `italic`, `underline`, `strike`, `code`, `h2`, `h3`, `ul`, `ol`, `quote`, `pre`, `link`, `unlink`, `image`, `left`, `center`, `right`, `justify`, `indent`, `outdent`, `clear`, `undo`, `redo` y `fullscreen`.

Sin `toolbar` se usa `form.editor.toolbar`. `image` solo aparece con `upload`, y `fullscreen` ocupa toda la ventana.

Quitar un botón no impide ese formato: quedan los atajos y lo pegado. Lo que limita el formato es `formats`, que se aplica también al pegar: `bold`, `italic`, `underline`, `strike`, `code`, `h2`, `h3`, `ul`, `ol`, `quote`, `pre`, `align`, `link` e `image`.

## Botones propios

```vue
<KoreEditor v-model="plantilla" label="Correo">
    <template #tools="{ insertText }">
        <button type="button" @click="insertText('{{ nombre }}')">Nombre</button>
    </template>
</KoreEditor>
```

## Atajos

`Ctrl` es `⌘` en Mac.

| Se escribe o se pulsa | Resultado |
|---|---|
| `Ctrl+B`, `Ctrl+I`, `Ctrl+U` | Negrita, cursiva, subrayado |
| `Ctrl+E`, `Ctrl+Mayús+X` | Código, tachado |
| `Ctrl+Alt+2`, `Ctrl+Alt+3`, `Ctrl+Alt+0` | Título, subtítulo, párrafo |
| `Ctrl+Mayús+7`, `8`, `9` | Lista numerada, lista, cita |
| `Ctrl+K` | Enlace |
| `Ctrl+Z`, `Ctrl+Mayús+Z` | Deshacer, rehacer |
| `#` y espacio | Título |
| `##` y espacio | Subtítulo |
| `-`, `*` o `+` y espacio | Lista con viñetas |
| `1.` o `1)` y espacio | Lista numerada |
| `>` y espacio | Cita |
| `Mayús+Intro` | Salto de línea dentro del párrafo |
| Dos `Intro` al final de un bloque de código | Sale del bloque |

Los prefijos solo actúan al principio de un párrafo, y deshacer devuelve lo escrito. Pegar una dirección sobre un texto seleccionado lo enlaza.

## Imágenes

El botón aparece con `upload`, una función que guarda el archivo y devuelve su dirección, o `{ url, alt }`. Las imágenes también se pegan y se arrastran. Suben de una en una y cada una queda donde estaba el cursor al ponerla, aunque se siga escribiendo.

```vue
<script setup lang="ts">
import { createUploader, KoreButton, KoreEditor } from '@kore-ui/vue';
import { ref } from 'vue';

const subir = createUploader<{ url: string; alt?: string }>('/imagenes');
const cuerpo = ref('');
const subiendo = ref(false);
</script>

<template>
    <KoreEditor v-model="cuerpo" v-model:uploading="subiendo" label="Cuerpo" :upload="subir" :max-size="2" />
    <KoreButton type="submit" label="Guardar" :disabled="subiendo" />
</template>
```

`createUploader` y sus errores están en [upload](upload.md). Sin `alt`, se usa el nombre del archivo. El tipo y el tamaño se comprueban antes de subir.

## Límite de caracteres

```vue
<KoreEditor v-model="resumen" label="Resumen" counter />
<KoreEditor v-model="resumen" label="Resumen" :maxlength="500" />
```

`maxlength` cuenta el texto sin el formato, recorta lo que se pega de más y enseña el contador. Un valor que ya venía más largo no se recorta. Con un método de entrada (japonés, acentos del móvil), lo que sobra se quita al terminar de componer.

## Estados

Con `disabled` o `readonly` no hay barra ni se puede escribir. Con `readonly` el valor se envía. `required` pone el asterisco y no deja enviar el formulario vacío. En un formulario HTML, el valor viaja en un campo oculto con el `name`.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `string \| null` | — | HTML o Markdown, según `format` |
| `v-model:uploading` | `boolean` | `false` | Hay una imagen subiendo |
| `format` | `html \| markdown` | `html` | Qué guarda el `v-model` |
| `toolbar` | lista | — | Botones y su orden. Sin ella, `form.editor.toolbar` |
| `formats` | lista | — | Formatos admitidos. Sin ella, todos |
| `placeholder` | `string` | — | Texto con el editor vacío |
| `minHeight` | `string` | — | Alto mínimo, en CSS. Sin ella, `form.editor.minHeight` |
| `maxHeight` | `string` | — | Alto máximo; a partir de ahí se desplaza. Sin ella, `form.editor.maxHeight` |
| `maxlength` | `number` | — | Caracteres del texto |
| `counter` | `boolean` | `false` | Contador sin límite |
| `debounce` | `number` | — | Milisegundos antes de actualizar el `v-model`. Salir del campo no espera. Sin ella, `form.editor.debounce` |
| `upload` | `(file, { onProgress, signal }) => Promise<string \| { url, alt? }>` | — | Guarda una imagen |
| `accept` | `string` | `image/png,image/jpeg,image/gif,image/webp` | Tipos de imagen admitidos |
| `maxSize` | `number` | — | MB por imagen. Sin ella, `form.upload.maxSize` |
| `label` | `string` | — | Etiqueta |
| `hint` | `string` | — | Ayuda bajo el campo. Con un error, se enseña el error |
| `name` | `string` | — | Nombre con el que se envía y clave con la que se busca su error |
| `id` | `string` | generado | El del control |
| `error` | `string \| string[]` | — | Mensaje de error. Manda sobre el de `provideKoreErrors()` |
| `showError` | `boolean` | `true` | `false` no enseña el error ni marca el campo |
| `size` | `sm \| md \| lg` | — | Tamaño. Sin ella, el de `form.size` |
| `disabled` | `boolean` | `false` | No se puede usar ni se envía |
| `readonly` | `boolean` | `false` | Se lee y se envía, pero no se cambia |
| `required` | `boolean` | `false` | Asterisco en la etiqueta y el formulario no se envía vacío |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

## Configuración

En `createKoreUi({ form: { editor: { … } } })`.

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `form.editor.toolbar` | lista | casi todos los botones | Sin `code`, `justify`, `indent` ni `outdent` |
| `form.editor.minHeight` | `string` | `12rem` | Alto mínimo |
| `form.editor.maxHeight` | `string \| null` | `null` | Alto máximo |
| `form.editor.debounce` | `number` | `0` | Milisegundos antes de actualizar el `v-model` |

Los nombres de los botones salen de `messages.form`, en las claves que empiezan por `editor_`.

## Slots

| Slot | Datos | Descripción |
|---|---|---|
| `tools` | `run(botón)`, `insertText`, `insertHtml` (sanea) y `flags`, lo que está activo donde está el cursor | Más botones al final de la barra |

## Eventos

| Evento | Datos | De fábrica | Descripción |
|---|---|---|---|
| `failed` | archivo, error | — | Una imagen no se admite, no se sube o se queda a medias porque el campo pasa a solo lectura |

## Métodos

Con una `ref`: `focus()`, `run(botón)`, `insertText()`, `insertHtml()`, `insertImage({ url, alt })` y `text()`, el texto sin formato.

## Teclado

| Tecla | Acción |
|---|---|
| `Tab`, `Mayús+Tab` | En una lista, cambia el nivel. Fuera, pasa al control siguiente |
| Flechas, `Inicio`, `Fin` | Recorren la barra |
| `Escape` | Sale de la pantalla completa o cierra el campo del enlace |

## Accesibilidad

- El área lleva `role="textbox"` y `aria-multiline`, y con error, `aria-invalid` y `aria-describedby`.
- La barra lleva `role="toolbar"` y es una sola parada del tabulador.
- Los botones de formato llevan `aria-pressed` según el formato de donde está el cursor. El atajo se enseña en el `title`.
- El contador no se lee con cada letra.
