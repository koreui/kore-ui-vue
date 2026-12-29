# KoreCarousel

Carrusel de diapositivas con flechas, indicadores, arrastre y avance automático. Cada diapositiva es un `KoreCarouselSlide`.

## Uso básico

```vue
<script setup lang="ts">
import { KoreCarousel, KoreCarouselSlide } from '@kore-ui/vue';
</script>

<template>
    <KoreCarousel aria-label="Productos">
        <KoreCarouselSlide>Primera</KoreCarouselSlide>
        <KoreCarouselSlide>Segunda</KoreCarouselSlide>
    </KoreCarousel>
</template>
```

Las diapositivas van directamente en el slot (con `v-for` si vienen de una lista). Se pasa de una a otra con las flechas, los indicadores, arrastrando o con las teclas de flecha cuando el foco está dentro.

El arrastre vale con el dedo y con el ratón, aunque empiece sobre un botón o un enlace: al soltar no se pulsan. Lo que ya se arrastra (un campo, un rango, un divisor, una lista ordenable u otro carrusel) se queda su gesto.

## Varias diapositivas visibles

`numVisible` es un número o uno por ancho de pantalla (`sm`, `md`, `lg`, `xl`), y `gap` el espacio en píxeles. El carrusel avanza de `numVisible` en `numVisible`, con un indicador por grupo. En el servidor no se conoce el ancho: se pinta `base` y se ajusta al montar.

```vue
<KoreCarousel :num-visible="{ base: 1, md: 2, lg: 3 }" :gap="24">…</KoreCarousel>
```

## Avance automático

Con `autoplay` avanza cada `interval` milisegundos y enseña un botón para pararlo y reanudarlo. Espera con el ratón encima (`pauseOnHover`), con el foco dentro o con la pestaña oculta. Con «menos movimiento» en el sistema empieza parado.

## Sin bucle, indicadores ni flechas

Con `:loop="false"` no vuelve al principio, y la flecha que no lleva a ningún sitio queda apagada. `:show-indicators="false"` quita los indicadores y `:show-navigation="false"`, las flechas. Con una sola página no se pinta ninguno.

## Controlarlo desde el código

`v-model` es el índice de la primera diapositiva que se ve, desde cero. Con una `ref` al componente están `next()`, `prev()` y `goTo(i)`.

```vue
<KoreCarousel v-model="indice">…</KoreCarousel>
```

## Configuración

```ts
createKoreUi({ ui: { carousel: { autoplay: false, interval: 5000, loop: true, pauseOnHover: true, showIndicators: true, showNavigation: true, numVisible: 1, gap: 16 } } });
```

## Props

### KoreCarousel

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `number` | `0` | La primera diapositiva que se ve |
| `autoplay` | `boolean` | — | Avanza solo. De fábrica, no |
| `interval` | `number` | — | Milisegundos entre avances. De fábrica, 5000 |
| `loop` | `boolean` | — | Vuelve al principio. De fábrica, sí |
| `pauseOnHover` | `boolean` | — | Espera con el ratón encima. De fábrica, sí |
| `showIndicators` | `boolean` | — | Indicadores. De fábrica, sí |
| `showNavigation` | `boolean` | — | Flechas. De fábrica, sí |
| `numVisible` | `number \| { base?, sm?, md?, lg?, xl? }` | — | Cuántas a la vez. De fábrica, 1 |
| `gap` | `number` | — | Píxeles entre ellas. De fábrica, 16 |
| `ariaLabel` | `string` | — | Nombre de la región. Sin él, `messages.ui.carousel` |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

`KoreCarouselSlide` no tiene props. Sus atributos (`class`, por ejemplo) van a su contenedor, y con `aria-label` se cambia su nombre.

## Slots

| Slot | Descripción |
|---|---|
| `default` | En `KoreCarousel`, las diapositivas; en `KoreCarouselSlide`, su contenido |
| `header` | Encima de las diapositivas |
| `footer` | Debajo de los indicadores |

## Eventos

| Evento | Datos | Descripción |
|---|---|---|
| `update:modelValue` | `number` | Ha cambiado la primera diapositiva visible |

## Métodos

| Método | Descripción |
|---|---|
| `next()` | Avanza un grupo |
| `prev()` | Retrocede un grupo |
| `goTo(i)` | Va a la diapositiva `i`, desde cero |

## Teclado

Flecha izquierda y derecha, con el foco dentro. Un campo, o algo que ya use las flechas, se las queda.

## Accesibilidad

- Es un `role="region"` con nombre y cada diapositiva un `role="group"` cuyo nombre es su posición («2 / 4»).
- Los indicadores son botones con `aria-current`.
- Las diapositivas fuera de vista llevan `inert`: no se pueden enfocar ni se leen.
- El cambio se anuncia con `aria-live="polite"`, salvo mientras avanza solo.
