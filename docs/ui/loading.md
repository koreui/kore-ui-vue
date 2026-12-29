# KoreLoading

Indicador de carga para una zona de la página, en tres estilos, con texto opcional y un modo que cubre su contenedor. Para cubrir la página entera, usa [KorePageLoading](page-loading.md).

## Uso básico

```vue
<script setup lang="ts">
import { KoreLoading } from '@kore-ui/vue';
</script>

<template>
    <KoreLoading />
</template>
```

## Tipos

`spinner` (el de fábrica), `dots` y `pulse`. El spinner usa el color primario; `dots` y `pulse` toman el color del texto.

```vue
<KoreLoading type="spinner" />
<KoreLoading type="dots" />
<KoreLoading type="pulse" />
```

## Tamaños

`sm`, `md` (el de fábrica) y `lg`.

```vue
<KoreLoading size="sm" />
<KoreLoading size="lg" />
```

## Con texto

`text` pinta un texto debajo del indicador.

```vue
<KoreLoading text="Cargando datos..." />
```

## Sobre un contenedor

`overlay` cubre con un velo el contenedor que lo tiene dentro y centra ahí el indicador. El contenedor debe ser `relative`, y el velo sigue sus esquinas.

```vue
<div class="relative">
    …
    <KoreLoading v-if="cargando" overlay text="Buscando" />
</div>
```

## Con desenfoque

`blur` desenfoca lo que queda debajo del velo. Solo tiene efecto con `overlay`.

```vue
<KoreLoading overlay blur />
```

## Solo el giro

`KoreSpinner` es el giro sin texto ni caja, para ponerlo dentro de un botón propio, por ejemplo. No tiene props: el tamaño se da con una clase. No anuncia nada.

```vue
<KoreSpinner class="size-4" />
```

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `type` | `spinner \| dots \| pulse` | — | Tipo de indicador. Sin ella, `ui.loading.type` (`spinner`) |
| `size` | `sm \| md \| lg` | `md` | Tamaño |
| `text` | `string` | — | Texto bajo el indicador |
| `overlay` | `boolean` | `false` | Cubre su contenedor, que debe ser `relative` |
| `blur` | `boolean` | `false` | Con `overlay`, desenfoca lo que cubre |
| `announce` | `boolean` | `true` | `false` si otra cosa ya anuncia la espera: quita `role="status"` y el texto oculto |

## Configuración

El tipo de fábrica y el texto que se anuncia se cambian al crear la librería:

```ts
createKoreUi({
    ui: { loading: { type: 'dots' } },
    messages: { ui: { loading: 'Un momento' } },
});
```

## Accesibilidad

- El indicador lleva `role="status"`. Sin `text`, incluye un texto oculto («Cargando») para los lectores de pantalla.
- Con `text`, lo que se anuncia es ese texto.
