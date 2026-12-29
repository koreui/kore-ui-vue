# KoreChartStream

Pide los datos cada cierto tiempo. Va dentro de un [KoreChart](chart.md), de cualquier tipo.

## Uso básico

```vue
<script setup lang="ts">
import { KoreChart, KoreChartLine, KoreChartStream } from '@kore-ui/vue';
import { visitAsync } from '@kore-ui/vue/inertia';
import { router } from '@inertiajs/vue3';

defineProps<{ lecturas: { momento: string; valor: number }[] }>();

const pedir = () => visitAsync((visita) => router.reload({ ...visita, only: ['lecturas'] }));
</script>

<template>
    <KoreChart :data="lecturas" x="momento" aria-label="Sensor" tooltip>
        <KoreChartLine y="valor" label="Valor" />
        <KoreChartStream every="5s" :load="pedir" />
    </KoreChart>
</template>
```

`load` trae los datos como quieras: una visita de Inertia, un `fetch` o un cálculo en el navegador. El gráfico se pinta otra vez cuando cambia `data`. Si `load` devuelve una promesa, no se vuelve a pedir hasta que acabe.

En Rust, la página manda las últimas lecturas y `only` hace que solo viajen ellas:

```rust
pub async fn index() -> Page {
    inertia::render("Sensor", props! { lecturas => lecturas() })
}
```

## Cuándo se para

- Con la pestaña oculta. Al volver, pide en el siguiente intervalo.
- Mientras alguien señala un dato: el número que está leyendo no cambia.
- Mientras se arrastra, o con el gráfico ampliado.

## Varios gráficos

Dos gráficos con la **misma función** en `load` piden una sola vez, cada lo que diga el menor de los dos `every`, y señalar uno para los dos. Declárala en el `<script>`: dos funciones iguales escritas en la plantilla son distintas.

## Animación

Barras y puntos se deslizan a su sitio. Con una línea o un área no se anima nada, porque el trazo no puede y los puntos se despegarían de él.

Fija `min` y `max` en [`KoreChartAxisY`](axes.md) para que el eje no cambie de escala con cada lectura.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `load` | `() => unknown` | obligatoria | Trae los datos nuevos |
| `every` | `string \| number` | `5s` | Cada cuánto: `5s`, `500ms` o milisegundos. Como poco, 100 ms |
| `transition` | `boolean` | `true` | Barras y puntos se deslizan a su sitio |
| `show` | `boolean` | `true` | `false` deja de pedir |
