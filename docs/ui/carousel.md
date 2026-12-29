# KoreCarousel

```vue
<KoreCarousel :num-visible="{ base: 1, md: 2, lg: 3 }" aria-label="Productos">
    <KoreCarouselSlide v-for="p in productos" :key="p.id">…</KoreCarouselSlide>
</KoreCarousel>
```

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `number` | `0` | La primera diapositiva que se ve |
| `numVisible` | `number \| { base?, sm?, md?, lg?, xl? }` | `1` | Cuántas a la vez |
| `gap` | `number` | `16` | Píxeles |
| `loop` | `boolean` | `true` | |
| `autoplay`, `interval` | `boolean`, `number` | `false`, `5000` | |
| `pauseOnHover` | `boolean` | `true` | |
| `showIndicators`, `showNavigation` | `boolean` | `true` | |
| `ariaLabel`, `animated` | | | |

Los valores de fábrica se cambian en `ui.carousel`. Slots `header` y `footer`. Con una `ref`: `next()`, `prev()` y `goTo(i)`. Las diapositivas tienen que ir directamente en el slot.

- Se pasa con el dedo o arrastrando con el ratón, aunque se empiece sobre un botón o un enlace: al soltar no se pulsan. Lo que ya se arrastra (un campo, un rango, un divisor, una lista ordenable u otro carrusel) se queda su gesto.
- Lo que no se ve no se puede enfocar ni lo lee un lector de pantalla.
- `autoplay` espera con el ratón encima, con el foco dentro o con la pestaña oculta, y se para con su botón. Con «menos movimiento» en el sistema empieza parado.
- `numVisible` por ancho de pantalla: el servidor no lo conoce y pinta `base`; se ajusta al montar.

## Novedades frente a kore-ui

`v-model`, `numVisible` por ancho de pantalla, la última página siempre completa, y arrastrar desde un control.

## Diferencias con el original

- La zona que se pulsa de cada punto es mayor que el punto; por eso quedan algo más separados.
