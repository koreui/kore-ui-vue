# KoreTextarea

```vue
<KoreTextarea v-model="form.notas" name="notas" label="Notas" placeholder="Algo que debamos saber…" />
<KoreTextarea v-model="form.titular" label="Titular" :max-length="280" hint="Que sea corto" />
<KoreTextarea v-model="mensaje" label="Mensaje" auto-resize :rows="1" :max-rows="8" />
```

## Props

Las comunes a todos los campos (`label`, `hint`, `name`, `id`, `error`, `showError`, `size`, `disabled`, `readonly`, `required`, `animated`) están en [input](input.md).

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `rows` | `number` | `4` | Filas iniciales. Sale de `form.textarea.rows` |
| `autoResize` | `boolean` | `false` | Crece y encoge con el contenido |
| `maxRows` | `number` | — | Con `autoResize`, filas a partir de las que se desplaza |
| `maxLength` | `number` | — | Límite de caracteres, con contador |
| `counter` | `boolean` | `false` | Contador sin límite |
| `debounce` | `number` | — | Milisegundos sin teclear antes de actualizar el v-model. Salir del campo no espera |

Cualquier otro atributo va al `<textarea>`. `v-model` admite `.trim`. Desde una ref: `focus()`, `select()`, `flush()` y `textarea`.

## Novedades frente a kore-ui

- `maxRows`, `counter` sin límite y `debounce`.
- `autoResize` no mide con JavaScript: una copia invisible del texto da el alto. El campo llega del servidor ya con su tamaño, se ajusta al cambiar de ancho y funciona dentro de un modal cerrado.

## Diferencias con el original

- El contador se ve igual, `12/280`, y un lector de pantalla oye «12 de 280 caracteres».

Sin `autoResize`, solo se puede estirar a lo alto; a lo ancho se salía de la página.
