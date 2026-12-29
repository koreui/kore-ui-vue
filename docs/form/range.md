# KoreRange

Deslizador para elegir un número, o un intervalo con dos asas, entre un mínimo y un máximo. Para escribir una cifra exacta, usa [KoreNumber](number.md).

## Uso básico

```vue
<script setup lang="ts">
import { KoreRange } from '@kore-ui/vue';
import { ref } from 'vue';

const volumen = ref(40);
</script>

<template>
    <KoreRange v-model="volumen" name="volumen" label="Volumen" show-value />
</template>
```

## Intervalo

Con `range`, el `v-model` es `[desde, hasta]`. `minDistance` es lo menos que pueden acercarse las asas; de fábrica, un paso. Pulsar la barra trae la más cercana.

```vue
<KoreRange v-model="precio" range label="Precio" :min="0" :max="200" :min-distance="10" />
```

## Valor, límites y marcas

`showValue` escribe el valor encima, `showLabels` el mínimo y el máximo debajo, y `marks` pone marcas en la barra, con texto o sin él. `format` cambia cómo se lee un valor, también para los lectores de pantalla.

```vue
<KoreRange
    v-model="descuento"
    label="Descuento"
    :max="50"
    :step="5"
    :marks="[0, { value: 25, label: 'Medio' }, 50]"
    :format="(v) => `${v} %`"
    show-value
    show-labels
/>
```

## Pasos y valor vacío

Los pasos se cuentan desde `min`. Un valor que no cae en un paso se ve en el más cercano, que es el que envía el navegador; el `v-model` se corrige al mover el asa.

Sin valor, el asa se pinta en el mínimo y el `v-model` no cambia hasta que se mueve. En un formulario sin `v-model` el navegador sí envía ese mínimo: un deslizador no puede estar vacío.

## Estados

```vue
<KoreRange v-model="volumen" label="Volumen" disabled />
<KoreRange v-model="volumen" label="Volumen" readonly />
<KoreRange v-model="volumen" label="Volumen" error="Elige un valor más alto." />
```

`required` pone el asterisco, pero no impide enviar el formulario: el deslizador siempre tiene valor.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `number`, o `[number, number]` con `range` | — | El valor |
| `min` | `number` | `0` | Valor mínimo |
| `max` | `number` | `100` | Valor máximo |
| `step` | `number` | `1` | De cuánto en cuánto cambia |
| `range` | `boolean` | `false` | Dos asas |
| `minDistance` | `number` | un paso | Lo menos que pueden acercarse las dos asas |
| `showValue` | `boolean` | `false` | El valor, encima |
| `showLabels` | `boolean` | `false` | El mínimo y el máximo, debajo |
| `marks` | `(number \| { value, label? })[]` | — | Marcas en la barra |
| `format` | `(valor: number) => string` | — | Cómo se lee un valor |
| `label` | `string` | — | Etiqueta |
| `hint` | `string` | — | Ayuda bajo el campo. Con un error, se enseña el error |
| `name` | `string` | — | Nombre con el que se envía y clave del error. Con `range` se envía como `name[]` |
| `id` | `string` | generado | El del primer `<input>`; el segundo añade `-max` |
| `error` | `string \| string[]` | — | Mensaje de error. Manda sobre el de `provideKoreErrors()` |
| `showError` | `boolean` | `true` | `false` no enseña el error ni marca el campo |
| `size` | `sm \| md \| lg` | `md` | Grosor de la barra y tamaño del asa |
| `disabled` | `boolean` | `false` | No se puede usar ni se envía |
| `readonly` | `boolean` | `false` | Se envía, pero no se cambia |
| `required` | `boolean` | `false` | Solo el asterisco y `aria-required` |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

## Métodos

Con una `ref` al componente:

| Método | Descripción |
|---|---|
| `focus()` | Enfoca el asa, o la primera de las dos |

## Teclado

Cada asa es un `<input type="range">`: las flechas suben y bajan un paso, `Inicio` y `Fin` van a los extremos y `Re Pág` y `Av Pág` saltan más.

## Accesibilidad

- La etiqueta va unida al deslizador. Sin `label`, pon un `aria-label`.
- Con dos asas, cada una se nombra con la etiqueta seguida de «mínimo» o «máximo» (`messages.form.range_min` y `range_max`).
- Con `format`, el valor se lee con ese formato (`aria-valuetext`).
