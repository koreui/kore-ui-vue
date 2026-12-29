# Eje de fechas

Cuando los valores de `x` son fechas, cada punto se coloca en su momento: tres días sin datos ocupan tres días. No hay que pedirlo.

## Uso básico

```vue
<script setup lang="ts">
import { KoreChart, KoreChartLine } from '@kore-ui/vue';

const lecturas = [
    { momento: '2026-02-01T08:00:00Z', temperatura: 21.4 },
    { momento: '2026-02-01T08:05:00Z', temperatura: 21.6 },
    { momento: '2026-02-01T11:30:00Z', temperatura: 24.1 },
];
</script>

<template>
    <KoreChart :data="lecturas" x="momento" aria-label="Temperatura" tooltip>
        <KoreChartLine y="temperatura" label="Temperatura" />
    </KoreChart>
</template>
```

Valen los textos ISO (`2026-02-01`, `2026-02-01T08:00:00Z`) y los objetos `Date`. Un texto ya formateado (`1 feb`) es una categoría. Con `scale="time"` en [`KoreChartAxisX`](axes.md), un número son milisegundos.

- Las filas se ordenan por fecha.
- Las barras miden lo que la separación más pequeña entre dos fechas.
- Un hueco no corta la línea, salvo que lleve [`max-gap`](line.md#huecos-en-los-datos).

## Marcas del eje

Caen en fronteras del calendario: horas en punto, medianoches, lunes, primeros de mes. El gráfico elige el intervalo que más se acerca a `ticks` marcas:

| Unidad | Intervalos |
|---|---|
| Segundos y minutos | 1, 5, 15 y 30 |
| Horas | 1, 3, 6 y 12 |
| Días | 1 y 2 |
| Semanas | 1 |
| Meses | 1 y 3 |
| Años | 1, 2, 5 y sus múltiplos de diez |

Si los datos no tienen hora, las marcas no bajan del día.

## Zona horaria

De fábrica es `UTC`, y no la del navegador: el servidor no la conoce y pintaría otra hora. Se cambia en todos los gráficos con `chart.timezone`, o en uno:

```vue
<KoreChart :data="lecturas" x="momento">
    <KoreChartLine y="temperatura" />
    <KoreChartAxisX timezone="America/Mexico_City" />
</KoreChart>
```

Una fecha sin zona escrita se lee en la del gráfico.
