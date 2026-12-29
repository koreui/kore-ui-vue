# KoreRating

Valoración con estrellas, para pedir una puntuación o para enseñar una ya dada.

## Uso básico

```vue
<script setup lang="ts">
import { KoreRating } from '@kore-ui/vue';
import { ref } from 'vue';

const nota = ref(0);
</script>

<template>
    <KoreRating v-model="nota" name="nota" label="Servicio" />
</template>
```

Pulsar la nota que ya está puesta la quita; `:clearable="false"` lo impide. Al quitarla vuelve el vacío que hubiera al principio, `null` o `0`.

## Medias estrellas y número de estrellas

```vue
<KoreRating v-model="nota" label="Calificación" allow-half />
<KoreRating v-model="nota" label="Puntuación (de 10)" :stars="10" />
```

## Significado de cada nota

`labels` pone al lado el texto de la nota elegida, o de la que se señala con el ratón.

```vue
<KoreRating v-model="nota" label="Servicio" :labels="['Mal', 'Regular', 'Bien', 'Muy bien', 'Genial']" />
```

## Otro icono

`icon` sustituye a la estrella. Admite un componente o el nombre con el que se registró en `createKoreUi({ icons })`.

```vue
<KoreRating v-model="nota" label="Favorito" :icon="Heart" />
```

## Solo lectura

Con `readonly` no hay botones, y una media de 4,3 se dibuja como 4,3. El slot por defecto va detrás de las estrellas.

```vue
<KoreRating :model-value="4.3" readonly size="sm">(128 opiniones)</KoreRating>
```

## Estados

```vue
<KoreRating v-model="nota" label="Nota" disabled />
<KoreRating v-model="nota" label="Nota" required />
<KoreRating v-model="nota" label="Nota" error="Elige una calificación." />
```

Con `required`, el formulario no se envía sin nota y el aviso sale debajo, donde los errores.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `number \| string \| null` | — | La nota |
| `stars` | `number` | `5` | Cuántas estrellas hay. Sale de `form.rating.stars` |
| `allowHalf` | `boolean` | `false` | Permite medias estrellas |
| `clearable` | `boolean` | `true` | Pulsar la nota puesta la quita. Sale de `form.rating.clearable` |
| `icon` | `Component \| string` | estrella | Otro dibujo |
| `labels` | `string[]` | — | El texto de cada nota |
| `label` | `string` | — | Etiqueta |
| `hint` | `string` | — | Ayuda bajo el campo. Con un error, se enseña el error |
| `name` | `string` | — | Nombre con el que se envía y clave del error |
| `id` | `string` | generado | El del grupo de estrellas |
| `error` | `string \| string[]` | — | Mensaje de error. Manda sobre el de `provideKoreErrors()` |
| `showError` | `boolean` | `true` | `false` no enseña el error ni marca el campo |
| `size` | `sm \| md \| lg` | `md` | Tamaño de la estrella |
| `disabled` | `boolean` | `false` | No se puede usar ni se envía |
| `readonly` | `boolean` | `false` | Enseña la nota sin dejar cambiarla |
| `required` | `boolean` | `false` | El formulario no se envía sin nota |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

## Slots

| Slot | Recibe | Descripción |
|---|---|---|
| `default` | `{ value, label }` | Detrás de las estrellas. `label` es el texto de `labels` |

## Métodos

Con una `ref` al componente:

| Método | Descripción |
|---|---|
| `focus()` | Enfoca la estrella a la que se llega con `Tab` |

## Teclado

| Tecla | Acción |
|---|---|
| Flechas | Suben y bajan un paso |
| `1` a `9` | Ponen esa nota |
| `Inicio` / `Fin` | La mínima o la máxima |
| `Supr`, `Retroceso` o `0` | Quitan la nota, si `clearable` |

## Accesibilidad

- Las estrellas forman un `role="radiogroup"` y cada una es un `role="radio"` con su nombre, «3 de 5 estrellas» (`messages.form.rating_stars`), más el texto de `labels` si lo hay.
- En solo lectura el conjunto es un `role="img"` cuyo nombre dice la etiqueta y la nota.
- La zona que se pulsa mide como mínimo 24×24 px, y 36 px en pantallas táctiles.
