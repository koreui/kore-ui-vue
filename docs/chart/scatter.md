# KoreChartScatter

Un punto por fila, colocado por dos números. Sirve para ver si dos medidas tienen relación. Va dentro de un [KoreChart](chart.md).

## Uso básico

```vue
<script setup lang="ts">
import { KoreChart, KoreChartScatter } from '@kore-ui/vue';

const tiendas = [
    { superficie: 120, ventas: 34000, empleados: 4 },
    { superficie: 300, ventas: 71000, empleados: 11 },
];
</script>

<template>
    <KoreChart :data="tiendas" x="superficie" aria-label="Ventas según la superficie" tooltip>
        <KoreChartScatter y="ventas" label="Ventas" size="empleados" />
    </KoreChart>
</template>
```

Si todos los valores de `x` son números, el eje es numérico sin pedirlo. `size` es otra columna: el área de cada punto es proporcional a su valor.

Cada serie es una marca. En una nube solo se distinguen bien cinco colores: una sexta serie sale en gris y avisa en la consola.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `y` | `string \| (fila, i) => unknown` | obligatoria | De dónde sale el valor |
| `label` | `string` | la columna de `y` | El nombre en la leyenda, el tooltip y la tabla accesible |
| `id` | `string` | la columna de `y` | Con qué se nombra en `v-model:hidden`. Hace falta si `y` es una función |
| `color` | `KoreChartColor` | según el orden | Un [token o un color CSS](chart.md#colores) |
| `size` | `string \| (fila, i) => unknown` | — | De dónde sale el tamaño de cada punto. Sin ella, todos miden 10 píxeles |
| `show` | `boolean` | `true` | `false` la quita sin dejar su color a la siguiente |
