# KoreRating

```vue
<KoreRating v-model="form.nota" name="nota" label="Servicio" :labels="['Mal', 'Regular', 'Bien', 'Muy bien', 'Genial']" />
<KoreRating :model-value="4.3" readonly size="sm">(128)</KoreRating>
```

## Props

Las comunes a todos los campos están en [input](input.md).

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `stars` | `number` | `form.rating.stars` (5) | |
| `allowHalf` | `boolean` | `false` | Medias estrellas |
| `clearable` | `boolean` | `form.rating.clearable` (`true`) | Pulsar la nota que ya hay la quita |
| `icon` | nombre o componente | estrella | Ver [icon](../ui/icon.md) |
| `labels` | `string[]` | — | Qué significa cada nota. Se ve al lado |

El slot por defecto va detrás de las estrellas y recibe `value` y `label`. Desde una ref: `focus()`.

Al quitar la nota vuelve el vacío que hubiera al principio, `null` o `0`.

## Teclado

Las flechas suben y bajan, las cifras ponen esa nota, `Inicio` y `Fin` van a los extremos, y `Supr` o `0` la quitan.

## Novedades frente a kore-ui

- `icon`, `labels` y slot.
- En solo lectura, una media de 4,3 se dibuja como 4,3.
