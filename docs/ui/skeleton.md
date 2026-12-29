# KoreSkeleton

Bloque gris animado que ocupa el lugar de un contenido mientras se carga, y siluetas ya montadas de tarjeta, métrica, tabla, pasos y gráfico.

## Uso básico

```vue
<script setup lang="ts">
import { KoreSkeleton } from '@kore-ui/vue';
</script>

<template>
    <KoreSkeleton />
    <KoreSkeleton shape="circle" size="3rem" />
    <KoreSkeleton shape="text" :lines="3" />
</template>
```

Va bien con las props diferidas de Inertia:

```vue
<Deferred data="ventas">
    <template #fallback><KoreSkeletonStats /></template>
    <KoreStats label="Ventas" :value="ventas" />
</Deferred>
```

## Formas

`rect` (la de fábrica), `circle` y `text`. El rectángulo y el texto se dimensionan con `width` y `height`; el círculo, con `size`.

## Texto multilínea

Con `shape="text"`, `lines` pinta varias líneas. La última mide el 75 % del ancho.

## Animaciones

`shimmer` (un brillo que recorre el bloque, la de fábrica), `pulse` (la opacidad sube y baja) y `none`.

## Siluetas de componente

Cinco componentes se pintan vacíos con la prop `skeleton`: conservan su marco y la página no salta cuando llegan los datos.

| Componente | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `KoreCard` | `boolean \| number` | `false` | Un número elige las líneas del cuerpo (3) |
| `KoreStats` | `boolean` | `false` | No admite un número |
| `KoreTable` | `boolean \| number` | `false` | Un número elige las filas (5). Las columnas son las suyas o, si no hay, 4 |
| `KoreStepper` | `boolean \| number` | `false` | Un número elige los pasos (3) |
| `KoreChart` | `boolean \| number` | `false` | Un número elige las barras. Sin él, tantas como datos (12 como mucho) o, si no hay, 7 |

```vue
<KoreCard title="Ventas" :skeleton="cargando">…</KoreCard>
```

`skeleton` no es lo mismo que [KoreLoading](loading.md): la silueta dibuja un contenido que aún no existe, y el velo cubre uno que ya está pintado y se está actualizando.

## Siluetas sueltas

Las siluetas son también componentes. Sirven cuando no hay un componente al que ponerle la prop:

```vue
<KoreSkeletonCard v-for="i in 6" :key="i" :lines="2" />
```

| Componente | De qué es |
|---|---|
| `KoreSkeletonCard` | [KoreCard](card.md): cabecera, líneas y, si se piden, imagen y pie |
| `KoreSkeletonStats` | [KoreStats](stats.md), en sus dos variantes |
| `KoreSkeletonTable` | [KoreTable](table.md): una cabecera y filas con barras de anchos distintos |
| `KoreSkeletonStepper` | [KoreStepper](stepper.md): los círculos, sus etiquetas y el panel |
| `KoreSkeletonChart` | Un gráfico: marco, ejes y barras de alturas fijas |

`bordered`, `shadow` y `padding` siguen el [aspecto](look.md) general, como el componente al que imitan.

## Props

### KoreSkeleton

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `shape` | `rect \| circle \| text` | `rect` | Forma |
| `width` | `string` | — | Ancho como valor CSS. Sin él, `100%`, o `size` en el círculo |
| `height` | `string` | — | Alto como valor CSS. Sin él, `1rem` en `rect`, `0.75rem` en `text`, o `size` en el círculo |
| `size` | `string` | — | Diámetro del círculo. Sin él, `2.5rem` |
| `lines` | `number` | `1` | Líneas, con `shape="text"` |
| `animation` | `shimmer \| pulse \| none` | — | Animación. Sin ella, `ui.skeleton.animation` (`shimmer`) |
| `rounded` | `string` | — | Clase de Tailwind que sustituye al redondeo |

### KoreSkeletonCard

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `lines` | `number` | `3` | Líneas del cuerpo. Como mínimo, 1 |
| `image` | `boolean` | `false` | Bloque de la imagen |
| `imagePosition` | `top \| left \| bottom` | `top` | Dónde va la imagen |
| `header` | `boolean` | `true` | Cabecera |
| `footer` | `boolean` | `false` | Pie |
| `bordered` | `boolean` | — | Borde. Sin ella, el aspecto general (con borde) |
| `shadow` | `boolean` | — | Sombra. Sin ella, el aspecto general (con sombra) |
| `padding` | `boolean` | — | Relleno amplio; con `false`, reducido |

### KoreSkeletonStats

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `variant` | `default \| compact` | — | Variante. Sin ella, `ui.stats.variant` |
| `icon` | `boolean` | `true` | Bloque del icono |
| `trend` | `boolean` | `true` | Bloque de la variación |
| `bordered` | `boolean` | — | Borde. Sin ella, el aspecto general (con borde) |
| `shadow` | `boolean` | — | Sombra. Sin ella, el aspecto general (con sombra) |
| `padding` | `boolean` | — | Relleno. Sin ella, el aspecto general (con relleno) |

### KoreSkeletonTable

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `columns` | `number` | `4` | Columnas |
| `rows` | `number` | `5` | Filas |
| `headerless` | `boolean` | `false` | Sin fila de cabecera |
| `density` | `compact \| normal \| relaxed` | — | Relleno de las celdas. Sin ella, `ui.table.density` (`normal`) |
| `shadow` | `boolean` | — | Sombra. Sin ella, el aspecto general (sin sombra) |

### KoreSkeletonStepper

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `steps` | `number` | `3` | Pasos. Como mínimo, 1 |
| `variant` | `horizontal \| vertical \| compact` | — | Disposición. Sin ella, `ui.stepper.variant` (`horizontal`) |
| `panel` | `boolean` | `true` | Panel de contenido bajo los pasos |
| `lines` | `number` | `3` | Líneas del panel. Como mínimo, 1 |

### KoreSkeletonChart

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `bars` | `number` | `7` | Barras |
| `height` | `string` | `16rem` | Alto de las barras, como valor CSS |
| `axis` | `boolean` | `true` | Etiquetas de los dos ejes |
| `legend` | `boolean` | `false` | Leyenda de tres elementos |
| `bordered` | `boolean` | `true` | Borde |

## Configuración

```ts
createKoreUi({
    ui: { skeleton: { animation: 'shimmer' } }, // shimmer, pulse o none
});
```

## Accesibilidad

- Un `KoreSkeleton` suelto lleva `aria-hidden="true"`: un lector de pantalla lo ignora. Si compones una silueta propia, anuncia tú la carga en su contenedor.
- Las siluetas de componente llevan `role="status"`, `aria-busy="true"` y un texto oculto («Cargando», en `messages.ui.loading`).
