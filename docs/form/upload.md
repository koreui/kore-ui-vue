# KoreUpload

Campo para añadir archivos arrastrándolos, eligiéndolos o pegándolos, con validación en el navegador, miniaturas y progreso. Sirve para adjuntos, avatares y galerías.

## Uso básico

Hay dos maneras de usarlo. **Con el formulario**, el `v-model` son los `File` e Inertia los envía con lo demás:

```vue
<script setup lang="ts">
import { useForm } from '@inertiajs/vue3';
import { KoreUpload } from '@kore-ui/vue';

const form = useForm({ foto: null as File | null, documentos: [] as File[] });
</script>

<template>
    <KoreUpload v-model="form.foto" name="foto" label="Foto" accept="image/*" :max-size="2" :progress="form.progress?.percentage" />
    <KoreUpload v-model="form.documentos" name="documentos" label="Documentos" multiple :max-files="5" />
</template>
```

## Cada archivo por su cuenta

Con `upload`, cada archivo se manda al elegirlo y el `v-model` es lo que devuelve el servidor:

```vue
<script setup lang="ts">
import { createUploader, KoreButton, KoreUpload } from '@kore-ui/vue';
import { ref } from 'vue';

const subir = createUploader<{ id: number }>('/archivos');
const adjuntos = ref<{ id: number }[]>([]);
const subiendo = ref(false);
</script>

<template>
    <KoreUpload v-model="adjuntos" v-model:uploading="subiendo" multiple label="Adjuntos" :upload="subir" />
    <KoreButton type="submit" label="Guardar" :disabled="subiendo" />
</template>
```

En Laravel para Rust:

```rust
use laravel::http::UploadedFile;
use laravel::prelude::*;
use serde_json::{Value, json};

#[laravel::input]
#[validate(authenticated)]
pub struct Subida {
    #[validate(required, max_kilobytes(2048))]
    file: UploadedFile,
}

pub async fn store(Valid(subida): Valid<Subida>) -> laravel::Result<Json<Value>> {
    let ruta = subida.file.store("adjuntos").await?;
    Ok(Json(json!({ "ruta": ruta })))
}
```

El framework corta un formulario de más de 16 MB o de 20 archivos antes de validarlo; se sube con `LimitUploads` y `SERVER_MAX_FILE_UPLOADS`.

`createUploader(url, opciones)` envía el archivo con el token CSRF y devuelve el JSON de la respuesta. El token solo va al propio dominio. De un 422 enseña el error del campo; de otro código, un texto general.

| Opción | De fábrica | Descripción |
|---|---|---|
| `field` | `file` | El nombre del archivo en la petición |
| `data` | — | Otros campos: un objeto o `(file) => objeto` |
| `headers` | — | Cabeceras añadidas |
| `method` | `POST` | El método de la petición |

Para otro destino, `upload` es cualquier función `(file, { onProgress, signal }) => Promise`. Lanza `new KoreUploadError('mensaje', codigoHttp)` para que la persona lea el motivo; de otro error solo ve «No se pudo subir».

Con `:auto-upload="false"` los archivos esperan a que se pulse «Subir», o a `uploadPending()`. Con `retryable`, un fallo de red o del servidor se reintenta solo, hasta `maxRetries` veces con `retryDelay` milisegundos entre intentos; un 422 no se repite.

## Variantes

`dropzone`, la de fábrica, pinta una zona donde soltar archivos; `button`, solo un botón.

```vue
<KoreUpload v-model="archivo" label="Contrato" variant="button" />
```

## Validación en el navegador

`accept`, `maxSize` (MB), `maxFiles` y `validate` descartan un archivo antes de subirlo y dicen por qué. Evitan una espera inútil, pero no protegen: valida también en el servidor. `invalidTypeMessage` e `invalidSizeMessage` cambian los avisos:

```vue
<KoreUpload
    v-model="contrato"
    label="Contrato"
    accept=".pdf"
    :max-size="10"
    invalid-type-message="«{name}» no es un PDF."
    invalid-size-message="«{name}» pesa {size}; el máximo es {maxSize}."
/>
```

## Miniaturas, pegar y cámara

Las imágenes salen con miniatura; `:preview="false"` la quita. Con el foco en el campo, `Ctrl`+`V` (o `Cmd`+`V`) añade los archivos del portapapeles; `:pasteable="false"` lo apaga. `capture="user"` o `"environment"` pide al móvil que abra la cámara.

## Quitar archivos

Cada archivo lleva un botón para quitarlo; `:deletable="false"` lo oculta. `clearable` añade «Quitar todos». Quitar un archivo cancela su subida.

Vaciar el `v-model` quita la lista y cancela lo que esté subiendo. Pasar de `null` a `null` no es un cambio: para cancelar una subida única sin terminar, usa `clear()`.

## Los que ya están guardados

`existing` son los archivos que ya están en el servidor (`{ name, size, type, url }`) y no forman parte del `v-model`. `removeExisting` pide el borrado y tú quitas el archivo de la lista; con Inertia, basta con recargarla:

```ts
const borrar = (archivo: KoreExistingFile) =>
    visitAsync((callbacks) => router.delete(`/archivos/${archivo.id}`, { preserveScroll: true, ...callbacks }));
```

```vue
<KoreUpload v-model="form.nuevos" multiple :existing="contrato.archivos" :remove-existing="borrar" />
```

Con `static` solo se ve la lista, sin zona para añadir. Con `upload`, un valor que ya traía el `v-model` se conserva pero no sale en la lista: enséñalo con `existing`.

## Estados

```vue
<KoreUpload v-model="archivo" label="Archivo" disabled />
<KoreUpload v-model="archivo" label="Archivo" readonly />
<KoreUpload v-model="archivo" label="Archivo" required />
<KoreUpload v-model="archivo" label="Archivo" error="Sube un archivo." />
```

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `File`, o lo que devuelve `upload`; lista con `multiple` | — | El valor |
| `v-model:uploading` | `boolean` | `false` | Hay subidas en curso |
| `variant` | `dropzone \| button` | `dropzone` | Zona para soltar o botón |
| `multiple` | `boolean` | `false` | Sin él, un archivo nuevo sustituye al anterior; con `upload`, cuando termina de subir |
| `accept` | `string` | — | `image/*,.pdf` |
| `maxSize` | `number` | — | MB por archivo. Sale de `form.upload.maxSize` |
| `maxFiles` | `number` | — | Máximo de archivos con `multiple` |
| `validate` | `(file) => boolean \| string` | — | `false`, o el motivo, para no admitirlo |
| `invalidSizeMessage` | `string` | — | Admite `{name}`, `{size}` y `{maxSize}` |
| `invalidTypeMessage` | `string` | — | Admite `{name}`, `{size}` y `{maxSize}` |
| `preview` | `boolean` | `true` | Miniatura de las imágenes |
| `deletable` | `boolean` | `true` | Botón de quitar en cada archivo |
| `clearable` | `boolean` | `false` | Botón de quitar todos |
| `pasteable` | `boolean` | `true` | Pegar con el foco en el campo |
| `capture` | `boolean \| user \| environment` | — | Abre la cámara del móvil |
| `progress` | `number \| null` | — | Avance del formulario que lleva los archivos |
| `existing` | `KoreExistingFile[]` | — | Los que ya están en el servidor |
| `removeExisting` | `(file) => Promise` | — | Borra uno de `existing` |
| `static` | `boolean` | `false` | Solo la lista |
| `upload` | `(file, { onProgress, signal }) => Promise` | — | Sube cada archivo por su cuenta |
| `autoUpload` | `boolean` | `true` | `false`: esperan a un botón. Sale de `form.upload.autoUpload` |
| `parallel` | `number` | `3` | Cuántos se suben a la vez. Sale de `form.upload.parallel` |
| `retryable` | `boolean` | `false` | Reintenta las subidas que fallan. Sale de `form.upload.retryable` |
| `maxRetries` | `number` | `3` | Reintentos por archivo. Sale de `form.upload.maxRetries` |
| `retryDelay` | `number` | `2000` | Milisegundos entre intentos. Sale de `form.upload.retryDelay` |
| `label` | `string` | — | Etiqueta |
| `hint` | `string` | — | Ayuda bajo el campo. Con un error, se enseña el error |
| `name` | `string` | — | Nombre con el que se envía y clave del error. Con `multiple`, `name[]` |
| `id` | `string` | generado | El del `<input type="file">` |
| `error` | `string \| string[]` | — | Mensaje de error. Manda sobre el de `provideKoreErrors()` |
| `showError` | `boolean` | `true` | `false` no enseña el error ni marca el campo |
| `size` | `sm \| md \| lg` | `md` | Tamaño de la zona y del botón |
| `disabled` | `boolean` | `false` | No se puede usar ni se envía |
| `readonly` | `boolean` | `false` | Se ve la lista, sin zona para añadir ni botones de quitar |
| `required` | `boolean` | `false` | El formulario no se envía sin archivos |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

## Slots

| Slot | Recibe | Descripción |
|---|---|---|
| `dropzone` | `{ dragging, open }` | El contenido de la zona de soltar |
| `file` | `{ file }` | El nombre y el tamaño de un archivo. Trae `name`, `size`, `type` y, mientras sube, `status`, `progress`, `speed`, `remaining`, `retries` y `error` |

## Eventos

| Evento | Datos | Descripción |
|---|---|---|
| `uploaded` | `(valor, file)` | Un archivo ha terminado de subir |
| `failed` | `(file, error)` | Una subida ha fallado |
| `rejected` | `(file, motivo)` | Un archivo no se ha admitido |

## Métodos

Con una `ref` al componente:

| Método | Descripción |
|---|---|
| `open()` | Abre el selector de archivos |
| `focus()` | Enfoca el campo |
| `clear()` | Quita todos y cancela las subidas |
| `uploadPending()` | Sube los que están en espera |

## Configuración

Van en `createKoreUi({ form: { upload: { … } } })`.

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `maxSize` | `number \| null` | `null` | MB por archivo; `null`, sin límite en el navegador |
| `autoUpload` | `boolean` | `true` | Sube al elegir |
| `parallel` | `number` | `3` | Cuántos se suben a la vez |
| `retryable` | `boolean` | `false` | Reintenta las subidas que fallan |
| `maxRetries` | `number` | `3` | Reintentos por archivo |
| `retryDelay` | `number` | `2000` | Milisegundos entre intentos |

## Teclado

El control es un `<input type="file">`: se llega con `Tab` y se abre con `Enter` o `Espacio`.

## Accesibilidad

- El `<input type="file">` está oculto a la vista pero recibe el foco, y la zona o el botón enseñan que lo tiene. Sin `label`, se llama «Elegir archivo» (`messages.form.choose_file`).
- Los límites (tamaño, tipos, cantidad) se unen al control con `aria-describedby`.
- Los archivos rechazados se anuncian con `role="alert"`; los subidos y los quitados, con `role="status"`.
- Los botones de quitar y de reintentar incluyen el nombre del archivo.
