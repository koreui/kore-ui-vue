# KoreTagInput

```vue
<KoreTagInput v-model="form.temas" name="temas" label="Temas" :max="5" :suggestions="['vue', 'rust']" clearable />
```

El `v-model` es una lista de textos. No se modifica: cada cambio emite otra.

## Props

Las comunes a todos los campos están en [input](input.md).

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `separator` | `string` o lista | `,` | Cierra una etiqueta, además de `Intro` |
| `max` | `number` | — | |
| `allowDuplicate` | `boolean` | `false` | |
| `addOnBlur` | `boolean` | `true` | Al salir se añade lo que quede escrito |
| `suggestions` | `string[]` | — | Propuestas al escribir. No limitan lo que se puede añadir |
| `transform` | `(texto) => string` | — | Cambia el texto antes de añadirlo |
| `validate` | `(etiqueta) => boolean \| string` | — | `false`, o el motivo, para no admitirla |
| `clearable`, `placeholder` | | | |

Eventos: `add` y `remove`, con la etiqueta. El slot `tag` cambia su contenido y recibe `tag` e `index`. Desde una ref: `focus()` y `clear()`.

Lo que no se admite se queda escrito, con el motivo debajo.

## Teclado

| Tecla | Acción |
|---|---|
| `Intro` o el separador | Añade |
| `Retroceso`, sin texto | Quita la última |
| `←`, al principio del texto | Va a las etiquetas; `←` y `→` las recorren |
| `Retroceso` o `Supr` en una etiqueta | La quita |

Pegar un texto con separadores o saltos de línea añade varias.

## Novedades frente a kore-ui

- `suggestions`, `transform`, `validate`, varios separadores, eventos y slot.
- Se explica por qué no se ha añadido una etiqueta.
- El separador funciona también en los teclados de Android.
