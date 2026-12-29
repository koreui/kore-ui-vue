# Tokens de diseño

Los componentes no llevan colores ni medidas escritos: leen propiedades de CSS con el prefijo `--kore-`. Para cambiar el aspecto de la librería se redefinen, sin tocar ningún componente.

## Cómo funcionan

`@kore-ui/vue/theme.css` los declara dentro de `@layer base`: los del tema claro en `:root` y los del oscuro en `.dark, [data-theme="dark"]`. Lo que escribas en tu CSS después de importarla los sustituye.

```css
@import 'tailwindcss';
@import '@kore-ui/vue/theme.css';

@layer base {
    :root {
        --kore-primary: oklch(0.55 0.17 160);
        --kore-primary-fg: oklch(0.98 0 0);
        --kore-primary-text: oklch(0.45 0.17 160);
        --kore-ring: oklch(0.55 0.17 160);
    }

    .dark,
    [data-theme='dark'] {
        --kore-primary: oklch(0.72 0.16 160);
        --kore-primary-fg: oklch(0.15 0 0);
        --kore-primary-text: oklch(0.72 0.16 160);
        --kore-ring: oklch(0.72 0.16 160);
    }
}
```

Define siempre los dos temas. `:root` y `.dark` son el mismo elemento, `<html>`, con la misma especificidad: un color puesto solo en `:root` saldría también en modo oscuro.

Los colores están escritos como `oklch(luminosidad croma tono)`. La luminosidad va de 0, negro, a 1, blanco; el croma es la intensidad, y el tono, el ángulo en la rueda de color. En los tuyos vale cualquier formato de CSS.

## Usar los tokens en tus vistas

Los de color, radio, sombra y curva están registrados en Tailwind, así que tienen sus clases. El nombre es el del token sin los guiones: `--kore-muted-fg` da `text-kore-muted-fg`, `bg-kore-muted-fg` y `border-kore-muted-fg`.

```vue
<template>
    <div class="rounded-kore-lg border border-kore-border bg-kore-surface p-4 shadow-kore-sm">
        <h3 class="text-kore-fg">Título</h3>
        <p class="text-kore-muted-fg">Texto secundario</p>
    </div>
</template>
```

Una vista escrita así cambia con el tema sin clases condicionales.

## Color de marca

El primario son cuatro tokens. Para que botones, enlaces y foco queden iguales hay que cambiar los cuatro.

| Token | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `--kore-primary` | color | `oklch(0.54 0.25 250)` | El color en sí: el fondo de un botón primario |
| `--kore-primary-fg` | color | `oklch(0.98 0 0)` | El texto que va encima de ese fondo |
| `--kore-primary-text` | color | `oklch(0.47 0.25 250)` | El primario usado como color de texto, en las variantes `soft`, `outline` y `ghost`. En el tema claro es más oscuro que `--kore-primary` para que se lea sobre un fondo claro |
| `--kore-ring` | color | `oklch(0.54 0.25 250)` | El anillo de foco y el borde de un campo enfocado |

Los valores son los del tema claro. Los del oscuro están en la tabla siguiente.

## Colores semánticos

Siete colores con significado. Cada uno tiene su `-fg`, para el texto que va encima, y cinco tienen `-text`, para usar el color como texto sobre un fondo claro o tintado.

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `--kore-primary` | `oklch(0.54 0.25 250)` | `oklch(0.70 0.20 250)` | Color de marca: acciones principales y enlaces |
| `--kore-primary-fg` | `oklch(0.98 0 0)` | `oklch(0.15 0 0)` | Texto sobre un fondo primario |
| `--kore-primary-text` | `oklch(0.47 0.25 250)` | `oklch(0.70 0.20 250)` | El primario usado como color de texto |
| `--kore-secondary` | `oklch(0.96 0.006 260)` | `oklch(0.25 0.01 260)` | Acciones secundarias |
| `--kore-secondary-fg` | `oklch(0.21 0.02 260)` | `oklch(0.92 0.005 260)` | Texto sobre un fondo secundario |
| `--kore-accent` | `oklch(0.945 0.008 260)` | `oklch(0.27 0.012 260)` | Fondo de la opción resaltada en menús y listas |
| `--kore-accent-fg` | `oklch(0.21 0.02 260)` | `oklch(0.94 0.005 260)` | Texto sobre un fondo de acento |
| `--kore-destructive` | `oklch(0.56 0.25 27)` | `oklch(0.55 0.25 27)` | Errores y acciones que eliminan |
| `--kore-destructive-fg` | `oklch(0.98 0 0)` | `oklch(0.98 0 0)` | Texto sobre un fondo destructivo |
| `--kore-destructive-text` | `oklch(0.45 0.25 27)` | `oklch(0.70 0.25 27)` | El destructivo usado como color de texto |
| `--kore-success` | `oklch(0.52 0.19 145)` | `oklch(0.52 0.19 145)` | Operaciones correctas |
| `--kore-success-fg` | `oklch(0.98 0 0)` | `oklch(0.98 0 0)` | Texto sobre un fondo de éxito |
| `--kore-success-text` | `oklch(0.46 0.19 145)` | `oklch(0.63 0.19 145)` | El color de éxito usado como texto |
| `--kore-warning` | `oklch(0.75 0.18 85)` | `oklch(0.70 0.18 85)` | Advertencias |
| `--kore-warning-fg` | `oklch(0.20 0 0)` | `oklch(0.20 0 0)` | Texto sobre un fondo de advertencia |
| `--kore-warning-text` | `oklch(0.51 0.13 85)` | `oklch(0.84 0.15 85)` | El color de advertencia usado como texto |
| `--kore-info` | `oklch(0.55 0.15 250)` | `oklch(0.55 0.15 250)` | Mensajes informativos |
| `--kore-info-fg` | `oklch(0.98 0 0)` | `oklch(0.98 0 0)` | Texto sobre un fondo informativo |
| `--kore-info-text` | `oklch(0.49 0.15 250)` | `oklch(0.65 0.15 250)` | El color informativo usado como texto |

## Superficies, texto y bordes

| Token | Claro | Oscuro | Uso |
|---|---|---|---|
| `--kore-bg` | `oklch(0.985 0.002 260)` | `oklch(0.13 0.005 260)` | Fondo de la página |
| `--kore-fg` | `oklch(0.17 0.012 260)` | `oklch(0.94 0.005 260)` | Texto principal |
| `--kore-surface` | `oklch(1 0 0)` | `oklch(0.17 0.006 260)` | Fondo de tarjetas, tablas, paneles flotantes y modales |
| `--kore-surface-fg` | `oklch(0.17 0.012 260)` | `oklch(0.94 0.005 260)` | Texto sobre una superficie |
| `--kore-field` | `oklch(1 0 0)` | `oklch(0.145 0.005 260)` | Fondo de un campo de formulario |
| `--kore-muted` | `oklch(0.965 0.004 260)` | `oklch(0.21 0.006 260)` | Fondos tenues |
| `--kore-muted-fg` | `oklch(0.52 0.014 260)` | `oklch(0.68 0.012 260)` | Texto secundario |
| `--kore-border` | `oklch(0.92 0.005 260)` | `oklch(0.26 0.008 260)` | Borde de superficies y separadores |
| `--kore-input` | `oklch(0.885 0.007 260)` | `oklch(0.31 0.01 260)` | Borde de un control de formulario |
| `--kore-input-hover` | `oklch(0.80 0.012 260)` | `oklch(0.42 0.014 260)` | El mismo borde al pasar el puntero |
| `--kore-ring` | `oklch(0.54 0.25 250)` | `oklch(0.70 0.20 250)` | Anillo de foco y borde de un campo enfocado |
| `--kore-backdrop` | `oklch(0.15 0 0)` | `oklch(0.05 0 0)` | Velo que oscurece la página bajo un overlay o el spotlight. Es oscuro en los dos temas |

## Radios

| Token | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `--kore-radius-sm` | `rounded-kore-sm` | `0.25rem` | Marcas pequeñas: la casilla o una etiqueta |
| `--kore-radius-md` | `rounded-kore-md` | `0.4375rem` | Controles: campos y botones |
| `--kore-radius-lg` | `rounded-kore-lg` | `0.625rem` | Superficies y paneles: tarjetas, tablas y menús |
| `--kore-radius-xl` | `rounded-kore-xl` | `0.875rem` | Lo que tapa la página: modales y hojas inferiores |

## Sombras

Cinco niveles de elevación y la del botón sólido, cada una con su clase: `shadow-kore-xs`.

| Token | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `--kore-shadow-xs` | sombra | — | Controles: campos y botones con borde |
| `--kore-shadow-sm` | sombra | — | Superficies en reposo: tarjetas y tablas |
| `--kore-shadow-md` | sombra | — | Superficies que responden: una tarjeta con enlace al pasar el puntero, o algo que se arrastra |
| `--kore-shadow-lg` | sombra | — | Paneles flotantes: menús, listas, calendarios y ayudas |
| `--kore-shadow-xl` | sombra | — | Lo que tapa la página: modales, cajones y búsqueda rápida |
| `--kore-shadow-solid` | sombra | — | El botón sólido: un brillo de un píxel en el borde de arriba y una sombra corta |
| `--kore-shadow-tint` | color | `oklch(0.25 0.04 260)` | El color del que salen en el tema claro. En el oscuro, `oklch(0 0 0)` |

## Foco

El anillo se dibuja con `outline` y solo sale al navegar con el teclado. Su color es `--kore-ring`.

| Token | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `--kore-ring-width` | longitud | `2px` | El grosor |
| `--kore-ring-offset` | longitud | `2px` | La separación entre el anillo y el elemento |
| `--kore-ring-halo` | color | `--kore-ring` al 22 % | El halo de un campo enfocado. En modo oscuro, al 30 % |
| `--kore-ring-halo-destructive` | color | `--kore-destructive` al 22 % | El mismo en un campo con error. En modo oscuro, al 35 % |

## Altura de los controles

Un campo, una lista y un botón del mismo tamaño miden lo mismo, para ponerlos en una fila.

| Token | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `--kore-control-sm` | longitud | `1.875rem` | Tamaño `sm` |
| `--kore-control-md` | longitud | `2.375rem` | Tamaño `md` |
| `--kore-control-lg` | longitud | `2.875rem` | Tamaño `lg` |

Las duraciones y las curvas están en [Movimiento](motion.md).

## Paleta categórica

Para distinguir las series de un gráfico. Se asignan en orden, y son aparte de los colores semánticos: `--kore-success` significa que algo va bien, y no debe ser el color de una serie.

| Token | Claro | Oscuro | Tono |
|---|---|---|---|
| `--kore-chart-1` | `oklch(0.55 0.20 250)` | `oklch(0.66 0.16 250)` | Azul |
| `--kore-chart-2` | `oklch(0.66 0.16 75)` | `oklch(0.66 0.14 75)` | Ámbar |
| `--kore-chart-3` | `oklch(0.60 0.12 195)` | `oklch(0.65 0.11 195)` | Teal |
| `--kore-chart-4` | `oklch(0.66 0.17 45)` | `oklch(0.62 0.15 45)` | Naranja |
| `--kore-chart-5` | `oklch(0.62 0.20 345)` | `oklch(0.66 0.17 345)` | Magenta |
| `--kore-chart-6` | `oklch(0.57 0.20 27)` | `oklch(0.64 0.17 27)` | Rojo |
| `--kore-chart-7` | `oklch(0.50 0.20 292)` | `oklch(0.63 0.17 292)` | Violeta |
| `--kore-chart-8` | `oklch(0.55 0.14 150)` | `oklch(0.62 0.13 150)` | Verde |

## Rampa secuencial

Para una magnitud, como en un mapa de calor. En modo oscuro la luminosidad se recorre al revés.

| Token | Claro | Oscuro | Posición |
|---|---|---|---|
| `--kore-seq-1` | `oklch(0.96 0.02 250)` | `oklch(0.28 0.04 250)` | Valor más bajo |
| `--kore-seq-2` | `oklch(0.91 0.05 250)` | `oklch(0.36 0.07 250)` | — |
| `--kore-seq-3` | `oklch(0.84 0.09 250)` | `oklch(0.45 0.11 250)` | — |
| `--kore-seq-4` | `oklch(0.75 0.13 250)` | `oklch(0.54 0.14 250)` | — |
| `--kore-seq-5` | `oklch(0.66 0.17 250)` | `oklch(0.63 0.16 250)` | — |
| `--kore-seq-6` | `oklch(0.56 0.19 250)` | `oklch(0.73 0.15 250)` | — |
| `--kore-seq-7` | `oklch(0.45 0.18 250)` | `oklch(0.83 0.12 250)` | Valor más alto |

## Rampa ordinal

Para etapas que van en orden, como en un embudo.

| Token | Claro | Oscuro | Posición |
|---|---|---|---|
| `--kore-ord-1` | `oklch(0.88 0.05 195)` | `oklch(0.38 0.05 195)` | Primera etapa |
| `--kore-ord-2` | `oklch(0.81 0.07 195)` | `oklch(0.45 0.07 195)` | — |
| `--kore-ord-3` | `oklch(0.74 0.09 195)` | `oklch(0.52 0.09 195)` | — |
| `--kore-ord-4` | `oklch(0.67 0.11 195)` | `oklch(0.59 0.10 195)` | — |
| `--kore-ord-5` | `oklch(0.60 0.12 195)` | `oklch(0.66 0.11 195)` | — |
| `--kore-ord-6` | `oklch(0.52 0.11 195)` | `oklch(0.73 0.10 195)` | — |
| `--kore-ord-7` | `oklch(0.44 0.10 195)` | `oklch(0.80 0.09 195)` | Última etapa |

## Shell

| Token | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `--kore-sidebar-width` | longitud | `16rem` | El ancho de la barra lateral |
| `--kore-sidebar-width-collapsed` | longitud | `4rem` | Su ancho reducida |
| `--kore-sidebar-duration` | duración | `200ms` | Lo que tarda en cambiar de uno a otro |
| `--kore-sidebar-accent-width` | longitud | `3px` | El grosor de la marca de la página actual |
| `--kore-navbar-height` | longitud | `4rem` | La altura mínima de la cabecera |
| `--kore-sidebar-z` | número | `40` | El `z-index` de la barra |
| `--kore-sidebar-backdrop-z` | número | `39` | El del velo que la acompaña en pantallas pequeñas |
| `--kore-navbar-z` | número | `30` | El de la cabecera |

## Utilidades

Clases que usan los componentes y que puedes poner en tus elementos para que se vean igual.

| Clase | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `kore-control` | campo | — | El aspecto de un campo: fondo, borde, sombra, halo de foco, error y deshabilitado |
| `kore-checkmark` | campo | — | Una casilla nativa redibujada. `kore-radiomark`, lo mismo con un radio |
| `kore-panel` | superficie | — | Un panel flotante: fondo, borde, radio y sombra |
| `kore-focus` | foco | — | El anillo, solo con teclado |
| `kore-focus-inset` | foco | — | El mismo por dentro, para lo que va pegado a un borde |
| `kore-focus-within` | foco | — | El anillo cuando el foco lo tiene un elemento de dentro |
| `kore-option` | lista | — | La fila de un menú o de una lista de opciones |
| `kore-row` | lista | — | Una fila que se puede mover |
| `kore-grip` | lista | — | El asa de una fila |
| `kore-tool` | botón | — | Un botón de una barra de herramientas |

```vue
<template>
    <input class="kore-control px-3 py-2 text-sm" />

    <div v-show="abierto" class="kore-panel kore-pop p-2">…</div>

    <button class="kore-focus kore-press kore-transition rounded-kore-md px-3 py-2">…</button>
</template>
```

Las de animación están en [Movimiento](motion.md#utilidades).
