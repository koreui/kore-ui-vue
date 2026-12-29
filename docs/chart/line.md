# KoreChartLine

Une los valores de una serie con un trazo. Sirve para la evolución de una medida, sobre todo a lo largo del tiempo. Va dentro de un [KoreChart](chart.md).

## Uso básico

```vue
<script setup lang="ts">
import { KoreChart, KoreChartLine } from '@kore-ui/vue';

const ventas = [
    { mes: 'Ene', ingresos: 1240 },
    { mes: 'Feb', ingresos: 3180 },
    { mes: 'Mar', ingresos: 2470 },
];
</script>

<template>
    <KoreChart :data="ventas" x="mes" aria-label="Ingresos por mes" tooltip>
        <KoreChartLine y="ingresos" label="Ingresos" curve="monotone" dots />
    </KoreChart>
</template>
```

El eje Y se ajusta a los valores y no incluye el cero por obligación, al contrario que con barras o áreas. Se fija con `min` y `max` en [`KoreChartAxisY`](axes.md).

## Curvas

| `curve` | Cómo une los puntos |
|---|---|
| `linear` | Con segmentos rectos |
| `monotone` | Con una curva que no se sale del rango de los dos puntos que une |
| `step` | Con escalones |

## Huecos en los datos

Un `null` corta la línea y el tooltip escribe «—». Una fila que no existe no la corta: el trazo une las dos vecinas. Con `max-gap`, se corta cuando dos puntos están más separados que eso:

```vue
<KoreChart :data="sensor" x="medidoEn" tooltip>
    <KoreChartLine y="temperatura" max-gap="2d" />
</KoreChart>
```

`max-gap` admite una duración (`500ms`, `30s`, `5m`, `2h`, `7d`, `1w`) en un eje de fechas, o un número en las unidades del eje si es de números. En un eje de categorías no hace nada y sale un aviso en la consola.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `y` | `string \| (fila, i) => unknown` | obligatoria | De dónde sale el valor |
| `label` | `string` | la columna de `y` | El nombre en la leyenda, el tooltip y la tabla accesible |
| `id` | `string` | la columna de `y` | Con qué se nombra en `v-model:hidden`. Hace falta si `y` es una función |
| `color` | `KoreChartColor` | según el orden | Un [token o un color CSS](chart.md#colores) |
| `curve` | `linear \| monotone \| step` | `linear` | Cómo se unen los puntos |
| `dots` | `boolean` | `false` | Un punto en cada dato. Es un elemento por fila: con miles, pesa |
| `maxGap` | `string \| number` | — | La distancia a partir de la cual se corta el trazo: `30s`, `5m`, `2h`, `7d`, o un número |
| `show` | `boolean` | `true` | `false` la quita sin dejar su color a la siguiente |
