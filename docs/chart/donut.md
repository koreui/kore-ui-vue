# KoreChartDonut

Reparte un total en porciones, una por fila. Sirve para la composición de un todo con pocas categorías. Va dentro de un [KoreChart](chart.md), sin otras marcas.

## Uso básico

```vue
<script setup lang="ts">
import { KoreChart, KoreChartDonut } from '@kore-ui/vue';

const presupuesto = [
    { categoria: 'Producto', monto: 4200 },
    { categoria: 'Marketing', monto: 2800 },
    { categoria: 'Soporte', monto: 1200 },
];
</script>

<template>
    <KoreChart :data="presupuesto" x="categoria" title="Presupuesto por área">
        <KoreChartDonut y="monto" />
    </KoreChart>
</template>
```

`x` es el nombre de cada porción. A su lado va siempre una lista con el nombre, el valor y el porcentaje. Se quita de la vista con `<KoreChartLegend :show="false" />`, y los lectores de pantalla la siguen leyendo.

Con `:inner="0"` es una tarta.

## Muchas porciones

A partir de `max` porciones, las menores se juntan en «Otros». Las filas con valor nulo, cero o negativo no tienen porción.

## El centro

El slot `center` de `KoreChart` pone algo en el hueco. `value` es el total y `label`, ese número ya escrito con su formato:

```vue
<KoreChart :data="presupuesto" x="categoria">
    <KoreChartDonut y="monto" />
    <template #center="{ label }">
        <strong>{{ label }}</strong>
        <span>en total</span>
    </template>
</KoreChart>
```

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `y` | `string \| (fila, i) => unknown` | obligatoria | De dónde sale el valor |
| `label` | `string` | — | El nombre de la lista de cifras para un lector de pantalla |
| `inner` | `number` | `0.6` | El hueco, como proporción del radio: de 0, una tarta, a 0,95 |
| `pad` | `number` | `1` | Grados entre porciones |
| `max` | `number` | `8` | Cuántas porciones se pintan, de 2 a 8. Las que sobran se juntan en «Otros» |
| `highlight` | `boolean` | `true` | Señalar una porción atenúa las demás. De fábrica, `chart.highlight` |
| `show` | `boolean` | `true` | `false` la quita sin dejar su color a la siguiente |

## Accesibilidad

El dibujo está oculto para los lectores de pantalla. Los datos están en la lista, con el nombre, el valor y el porcentaje de cada porción.
