# KoreChartWaterfall

Una cascada: cada fila es una barra que empieza donde terminó la anterior. Sirve para explicar cómo se llega de un valor inicial a uno final. Va dentro de un [KoreChart](chart.md), sin otras marcas.

## Uso básico

```vue
<script setup lang="ts">
import { KoreChart, KoreChartWaterfall } from '@kore-ui/vue';

const cuenta = [
    { concepto: 'Ingresos', importe: 128000, total: true },
    { concepto: 'Personal', importe: -31000 },
    { concepto: 'Otros ingresos', importe: 9200 },
    { concepto: 'Beneficio', importe: null, total: true },
];
</script>

<template>
    <KoreChart :data="cuenta" x="concepto" aria-label="Cuenta de resultados" tooltip>
        <KoreChartWaterfall y="importe" total="total" />
    </KoreChart>
</template>
```

## Saltos y totales

Cada fila es un salto: si es positivo sube, en verde, y si es negativo baja, en rojo. `total` es la columna que dice qué filas son un total: barras grises que van del cero al acumulado.

- Un total con valor distinto de cero deja el acumulado en ese valor. Es el importe de partida.
- Un total con `0` o `null` llega hasta el acumulado, que no cambia. Es el resultado final: no hay que calcularlo.

En el tooltip y en la tabla accesible, un total enseña el acumulado y un salto, su propio valor.

El eje Y incluye el cero y todos los acumulados. No admite `orientation="horizontal"`.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `y` | `string \| (fila, i) => unknown` | obligatoria | De dónde sale el valor |
| `label` | `string` | la columna de `y` | El nombre en la leyenda, el tooltip y la tabla accesible |
| `total` | `string \| (fila, i) => unknown` | — | La columna que dice qué filas son un total |
| `connectors` | `boolean` | `true` | Las líneas finas que unen una barra con la siguiente |
| `show` | `boolean` | `true` | `false` la quita sin dejar su color a la siguiente |
