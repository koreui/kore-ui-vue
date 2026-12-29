# KoreChartArea

Rellena la superficie bajo una línea. Sirve para una magnitud a lo largo del tiempo o, apilada, para ver cómo se reparte un total entre varias series. Va dentro de un [KoreChart](chart.md).

## Uso básico

```vue
<script setup lang="ts">
import { KoreChart, KoreChartArea } from '@kore-ui/vue';

const trafico = [
    { mes: 'Ene', organico: 46, pago: 26 },
    { mes: 'Feb', organico: 52, pago: 28 },
];
</script>

<template>
    <KoreChart :data="trafico" x="mes" aria-label="Tráfico orgánico" tooltip>
        <KoreChartArea y="organico" label="Orgánico" curve="monotone" />
    </KoreChart>
</template>
```

El área dibuja también su línea: no hace falta un `KoreChartLine` con el mismo dato. El eje Y incluye siempre el cero.

## Superpuestas y apiladas

Sin `stack`, cada área parte del cero y se superpone a las demás con transparencia. Con el mismo `stack`, cada una se apoya en la suma de las anteriores: el borde de arriba es el total. El tooltip enseña el valor de cada serie, no el acumulado.

```vue
<KoreChart :data="trafico" x="mes" legend tooltip>
    <KoreChartArea y="organico" label="Orgánico" stack="canal" />
    <KoreChartArea y="pago" label="De pago" stack="canal" />
</KoreChart>
```

Un `null` en una serie apilada corta su banda en esa fila y no suma.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `y` | `string \| (fila, i) => unknown` | obligatoria | De dónde sale el valor |
| `label` | `string` | la columna de `y` | El nombre en la leyenda, el tooltip y la tabla accesible |
| `id` | `string` | la columna de `y` | Con qué se nombra en `v-model:hidden`. Hace falta si `y` es una función |
| `color` | `KoreChartColor` | según el orden | Un [token o un color CSS](chart.md#colores) |
| `curve` | `linear \| monotone \| step` | `linear` | Cómo se unen los puntos |
| `maxGap` | `string \| number` | — | La distancia a partir de la cual se corta el trazo: `30s`, `5m`, `2h`, `7d`, o un número |
| `stack` | `string` | — | Las áreas con el mismo nombre se apilan |
| `show` | `boolean` | `true` | `false` la quita sin dejar su color a la siguiente |
