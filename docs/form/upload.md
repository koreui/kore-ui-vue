# KoreUpload

Hay dos maneras de usarlo.

**Con el formulario.** El `v-model` son los `File` e Inertia los envía con lo demás:

```vue
<script setup lang="ts">
const form = useForm({ foto: null as File | null, documentos: [] as File[] });
</script>

<template>
    <KoreUpload v-model="form.foto" name="foto" label="Foto" accept="image/*" :max-size="2" :progress="form.progress?.percentage" />
    <KoreUpload v-model="form.documentos" name="documentos" label="Documentos" multiple :max-files="5" />
</template>
```

**Cada archivo por su cuenta.** Con `upload`, se manda al elegirlo y el `v-model` es lo que devuelve el servidor:

```vue
<script setup lang="ts">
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

## createUploader

`createUploader(url, opciones)` envía el archivo con el token CSRF y devuelve el JSON de la respuesta. El token solo va al propio dominio. De un 422 enseña el error del campo; de otro código, un texto general.

| Opción | De fábrica | Descripción |
|---|---|---|
| `field` | `file` | El nombre del archivo en la petición |
| `data` | — | Otros campos: un objeto o `(file) => objeto` |
| `headers` | — | |
| `method` | `POST` | |

Para otro destino, `upload` es cualquier función `(file, { onProgress, signal }) => Promise`. Lanza `new KoreUploadError('mensaje', codigoHttp)` para que la persona lea el motivo; de otro error solo ve «No se pudo subir».

## Props

Las comunes a todos los campos están en [input](input.md).

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `variant` | `dropzone \| button` | `dropzone` | |
| `multiple` | `boolean` | `false` | Sin él, un archivo nuevo sustituye al anterior; con `upload`, cuando termina de subir |
| `accept` | `string` | — | `image/*,.pdf` |
| `maxSize` | `number` | — | MB por archivo. Sale de `form.upload.maxSize` |
| `maxFiles` | `number` | — | |
| `validate` | `(file) => boolean \| string` | — | `false`, o el motivo, para no admitirlo |
| `invalidSizeMessage`, `invalidTypeMessage` | `string` | — | Admiten `{name}`, `{size}` y `{maxSize}` |
| `preview` | `boolean` | `true` | Miniatura de las imágenes |
| `deletable` | `boolean` | `true` | Quitar un archivo |
| `clearable` | `boolean` | `false` | Quitar todos |
| `pasteable` | `boolean` | `true` | Pegar con el foco en el campo |
| `capture` | `user \| environment` | — | Abre la cámara del móvil |
| `progress` | `number` | — | Avance del formulario que lleva los archivos |
| `existing` | lista | — | Los que ya están en el servidor: `{ name, size, type, url }` |
| `removeExisting` | `(file) => Promise` | — | Borra uno de `existing` |
| `static` | `boolean` | `false` | Solo la lista |
| `upload` | función | — | |
| `autoUpload` | `boolean` | `true` | `false`: esperan a un botón. Sale de `form.upload.autoUpload` |
| `parallel` | `number` | `3` | Cuántos a la vez. Sale de `form.upload.parallel` |
| `retryable`, `maxRetries`, `retryDelay` | | `false`, `3`, `2000` | Reintenta solo si falla la red o el servidor; un 422 no se repite |

Eventos: `uploaded` (valor, archivo), `failed` (archivo, error) y `rejected` (archivo, motivo). Slots: `dropzone`, con `dragging` y `open`, y `file`, con `file`: `name`, `size`, `type` y, mientras sube, `status`, `progress`, `speed`, `remaining`, `retries` y `error`. Desde una ref: `open()`, `focus()`, `clear()` y `uploadPending()`.

Vaciar el `v-model` quita la lista y cancela lo que esté subiendo. Pasar de `null` a `null` no es un cambio: para cancelar una subida única sin terminar, usa `clear()`.

Con `upload`, un valor que ya traía el `v-model` se conserva pero no sale en la lista: enséñalo con `existing`.

`accept`, `maxSize` y `validate` evitan una espera inútil, pero no protegen: valida también en el servidor.

## Los que ya están guardados

`existing` no forma parte del `v-model`. `removeExisting` pide el borrado y tú quitas el archivo de la lista; con Inertia, basta con recargarla:

```ts
const borrar = (archivo: KoreExistingFile) =>
    visitAsync((callbacks) => router.delete(`/archivos/${archivo.id}`, { preserveScroll: true, ...callbacks }));
```

```vue
<KoreUpload v-model="form.nuevos" multiple :existing="contrato.archivos" :remove-existing="borrar" />
```

## Novedades frente a kore-ui

- `validate`, `existing` junto a archivos nuevos, `parallel`, `v-model:uploading` y slots.
- Quitar un archivo cancela su subida. Los reintentos no repiten un rechazo del servidor.

## Diferencias con el original

- `deletable` está activo de fábrica: con `v-model`, quitar no necesita nada en el servidor.
- `deleteMethod` y `staticFiles` son `removeExisting` y `existing`.
