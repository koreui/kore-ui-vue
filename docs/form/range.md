# KoreRange

```vue
<KoreRange v-model="form.volumen" name="volumen" label="Volumen" show-value />
<KoreRange v-model="form.precio" range label="Precio" :step="5" :format="(v) => `${v} €`" show-value show-labels />
```

El `v-model` es un número; con `range`, `[desde, hasta]`.

## Props

Las comunes a todos los campos están en [input](input.md).

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `min`, `max`, `step` | `number` | `0`, `100`, `1` | |
| `range` | `boolean` | `false` | Dos asas |
| `minDistance` | `number` | un paso | Lo menos que se pueden acercar |
| `showValue` | `boolean` | `false` | El valor, encima |
| `showLabels` | `boolean` | `false` | El mínimo y el máximo, debajo |
| `marks` | lista | — | Marcas en la barra: `50` o `{ value: 50, label: 'Medio' }` |
| `format` | `(valor) => string` | — | Cómo se lee, también en voz alta |

Desde una ref: `focus()`.

Los pasos se cuentan desde `min`. Un valor que no cae en un paso se ve en el más cercano, que es el que envía el navegador; el `v-model` se corrige al mover el asa.

Sin valor, el asa se pinta en el mínimo y el `v-model` no cambia hasta que se mueve. En un formulario sin `v-model` el navegador sí envía ese mínimo: un deslizador no puede estar vacío.

## Novedades frente a kore-ui

- `minDistance`, `marks`, `format` y `readonly`.
- Con dos asas, pulsar la barra trae la más cercana.

## Diferencias con el original

- Sin valor, el asa empieza en el mínimo. En el original, a la mitad, sin que el campo tenga ese valor.
