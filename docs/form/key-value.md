# KoreKeyValue

Pares de clave y valor que se añaden, editan, quitan y reordenan: metadatos, variables de entorno, cabeceras HTTP.

## Uso básico

```vue
<script setup lang="ts">
import { KoreKeyValue } from '@kore-ui/vue';
import { ref } from 'vue';

const meta = ref({ env: 'production', region: 'mx-central' });
</script>

<template>
    <KoreKeyValue v-model="meta" name="meta" label="Metadatos" />
</template>
```

`key-placeholder` y `value-placeholder` cambian los textos de ejemplo, y `reorderable` deja arrastrar las filas por el tirador o moverlas con las flechas.

## Formato de datos

| `format` | `v-model` |
|---|---|
| `object` | `{ env: 'production' }` |
| `list` | `[{ key: 'env', value: 'production' }]` |

- Usa `list` si el orden importa y puede haber claves numéricas, que JavaScript pone siempre delante, o si una clave puede repetirse. Con `list` se conserva lo demás que lleve cada par, como un `id`.
- Al leer se admiten los dos formatos. Los valores son cadenas.
- Una fila sin clave no se guarda. Al salir de ella se avisa de que falta la clave, y con `object` también de una clave repetida.

## Pegar varios pares

Pegar en una fila vacía un `.env`, unas cabeceras o un objeto JSON crea una fila por par. Un solo `clave=valor` se reparte si se pega en la clave.

## Limitar la edición

```vue
<KoreKeyValue v-model="meta" label="Metadatos" :max="5" />
<KoreKeyValue v-model="ajustes" label="Ajustes" :addable="false" :deletable="false" />
<KoreKeyValue v-model="cabeceras" label="Cabeceras" readonly />
```

`suggestions` es una lista de claves que se proponen al escribir.

## Estados

Con `disabled` no se usa ni se envía; con `readonly`, se envía pero no se cambia. `required` pide al menos una fila con algo escrito.

En un formulario HTML cada par viaja en un campo oculto: `meta[env]` con `object`, y `meta.0.key` y `meta.0.value` con `list`.

## En Laravel para Rust

```rust
#[validate(each(required, max_length(255)))]
meta: BTreeMap<String, String>,
```

El error de `meta.env` sale en la fila de `env`.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | objeto o lista | — | Los pares, según `format` |
| `format` | `object \| list` | — | Sin ella, `object` |
| `keyPlaceholder` | `string` | — | Sin ella, «Clave» |
| `valuePlaceholder` | `string` | — | Sin ella, «Valor» |
| `addLabel` | `string` | — | Texto del botón de añadir. Sin ella, «Añadir» |
| `addable` | `boolean` | — | Botón de añadir. Sin ella, `form.keyValue.addable` |
| `deletable` | `boolean` | — | Botón de quitar cada fila. Sin ella, `form.keyValue.deletable` |
| `reorderable` | `boolean` | — | Reordenar. Sin ella, `form.keyValue.reorderable` |
| `max` | `number` | — | Máximo de pares. Sin ella, `form.keyValue.max` |
| `suggestions` | `string[]` | — | Claves que se sugieren |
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

En `createKoreUi({ form: { keyValue: { … } } })`.

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `form.keyValue.addable` | `boolean` | `true` | Valor de `addable` |
| `form.keyValue.deletable` | `boolean` | `true` | Valor de `deletable` |
| `form.keyValue.reorderable` | `boolean` | `false` | Valor de `reorderable` |
| `form.keyValue.max` | `number \| null` | `null` | Valor de `max` |

## Métodos

Con una `ref`: `add(par?)`, `remove(i)`, `move(de, a)`, `focus(i?)` y `setDefaults()`, que hace falta con `<Form>` de Inertia si llamas a `form.defaults()`: ver [repeater](repeater.md).

## Accesibilidad

- Cada campo se llama como su texto de ejemplo y el número de fila: «Clave 1», «Valor 1».
- El tirador y el botón de quitar toman su nombre de `messages.vue.reorder_row` y `messages.ui.remove_row`.
- Los cambios de filas se anuncian a los lectores de pantalla.
