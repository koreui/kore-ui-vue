# KoreTagInput

Campo para escribir una lista de textos cortos, cada uno como una etiqueta que se puede quitar: habilidades, palabras clave, correos. Para elegir de una lista cerrada, usa [KoreSelect](select.md) con `multiple`.

## Uso básico

```vue
<script setup lang="ts">
import { KoreTagInput } from '@kore-ui/vue';
import { ref } from 'vue';

const temas = ref<string[]>([]);
</script>

<template>
    <KoreTagInput v-model="temas" name="temas" label="Temas" placeholder="Agrega un tema..." />
</template>
```

El `v-model` es una lista de textos. No se modifica: cada cambio emite otra. La etiqueta se añade con `Intro`, con el separador y al salir del campo; `:add-on-blur="false"` quita esto último.

## Separador, límite y repetidas

`separator` es el carácter que cierra una etiqueta, además de `Intro`; admite una lista. Pegar un texto con separadores o saltos de línea añade varias. `max` limita cuántas hay, y `allowDuplicate` admite repetidas.

```vue
<KoreTagInput v-model="correos" label="Correos" :separator="[',', ';', ' ']" :max="5" />
<KoreTagInput v-model="resultados" label="Resultados" allow-duplicate />
```

## Propuestas, transformar y validar

`suggestions` propone textos mientras se escribe, sin limitar lo que se puede añadir. `transform` cambia el texto antes de añadirlo y `validate` devuelve `false`, o el motivo, para no admitirlo. Lo que no se admite se queda escrito, con el motivo debajo.

```vue
<KoreTagInput
    v-model="correos"
    label="Invitar"
    :suggestions="['ana@acme.com', 'luis@acme.com']"
    :transform="(texto) => texto.toLowerCase()"
    :validate="(correo) => correo.includes('@') || `«${correo}» no es un correo.`"
/>
```

## Contenido de cada etiqueta

```vue
<KoreTagInput v-model="temas" label="Temas">
    <template #tag="{ tag }">#{{ tag }}</template>
</KoreTagInput>
```

## Limpiar

`clearable` añade un botón que quita todas las etiquetas.

## Estados

```vue
<KoreTagInput v-model="temas" label="Temas" disabled />
<KoreTagInput v-model="temas" label="Temas" readonly />
<KoreTagInput v-model="temas" label="Temas" required />
<KoreTagInput v-model="temas" label="Temas" error="Agrega al menos una etiqueta." />
```

Con `name`, las etiquetas se envían como `name[]` en un formulario HTML o en `<Form>` de Inertia.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `string[] \| null` | — | Las etiquetas |
| `separator` | `string \| string[]` | `,` | Cierra una etiqueta, además de `Intro` |
| `max` | `number` | — | Máximo de etiquetas |
| `allowDuplicate` | `boolean` | `false` | Admite repetidas |
| `addOnBlur` | `boolean` | `true` | Al salir se añade lo que quede escrito |
| `suggestions` | `string[]` | — | Propuestas al escribir |
| `transform` | `(texto) => string` | — | Cambia el texto antes de añadirlo |
| `validate` | `(etiqueta) => boolean \| string` | — | `false`, o el motivo, para no admitirla |
| `placeholder` | `string` | — | Texto de ejemplo |
| `clearable` | `boolean` | `false` | Botón de quitar todas |
| `label` | `string` | — | Etiqueta del campo |
| `hint` | `string` | — | Ayuda bajo el campo. Con un error, se enseña el error |
| `name` | `string` | — | Nombre con el que se envía y clave del error |
| `id` | `string` | generado | El del `<input>` |
| `error` | `string \| string[]` | — | Mensaje de error. Manda sobre el de `provideKoreErrors()` |
| `showError` | `boolean` | `true` | `false` no enseña el error ni marca el campo |
| `size` | `sm \| md \| lg` | `md` | Tamaño |
| `disabled` | `boolean` | `false` | No se puede usar ni se envía |
| `readonly` | `boolean` | `false` | No se añade ni se quita, pero se envía |
| `required` | `boolean` | `false` | El formulario no se envía sin etiquetas |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

Cualquier otro atributo va al `<input>`.

## Slots

| Slot | Recibe | Descripción |
|---|---|---|
| `tag` | `{ tag, index }` | El contenido de cada etiqueta |

## Eventos

| Evento | Datos | Descripción |
|---|---|---|
| `add` | `(etiqueta)` | Una por cada etiqueta añadida |
| `remove` | `(etiqueta)` | Se ha quitado con su botón o con el teclado. El botón de quitar todas no lo emite |

## Métodos

Con una `ref` al componente:

| Método | Descripción |
|---|---|
| `focus()` | Enfoca el campo |
| `clear()` | Quita todas y vacía lo escrito |

## Teclado

| Tecla | Acción |
|---|---|
| `Intro` o el separador | Añade |
| `Retroceso`, sin texto | Quita la última |
| `←`, al principio del texto | Va a las etiquetas; `←` y `→` las recorren |
| `Retroceso` o `Supr` en una etiqueta | La quita |

## Accesibilidad

- Los botones de quitar incluyen el texto de su etiqueta en el nombre (`messages.form.remove_tag`).
- Añadir y quitar se anuncian, igual que el motivo por el que no se admite una etiqueta.
- Con `readonly` el `<input>` es de solo lectura y no hay botones de quitar.
