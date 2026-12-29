# KoreSplitter

Contenedor que reparte su espacio entre paneles separados por barras que se arrastran para cambiar su tamaño. Sirve en editores, exploradores de archivos y vistas de maestro y detalle.

## Uso básico

```vue
<script setup lang="ts">
import { KoreSplitter, KoreSplitterPanel } from '@kore-ui/vue';
</script>

<template>
    <KoreSplitter class="h-64">
        <KoreSplitterPanel :size="30">Panel izquierdo</KoreSplitterPanel>
        <KoreSplitterPanel :size="70">Panel derecho</KoreSplitterPanel>
    </KoreSplitter>
</template>
```

`size` es el tamaño inicial en tanto por ciento; los paneles que no lo llevan se reparten lo que quede. El alto lo pones tú. Los paneles tienen que ir directamente en el slot (`v-for` y `v-if` valen), y un `KoreSplitter` dentro de un panel ocupa todo su alto.

## Vertical

```vue
<KoreSplitter orientation="vertical" class="h-96">…</KoreSplitter>
```

En vertical necesita un alto definido, porque los porcentajes se calculan sobre él.

## Tamaño mínimo y máximo

```vue
<KoreSplitterPanel :min-size="20" :max-size="50">…</KoreSplitterPanel>
```

## Paneles que se cierran

Con `collapsible`, el panel se cierra al arrastrar la barra por debajo de la mitad de su mínimo, o con Intro en la barra.

```vue
<KoreSplitterPanel :size="25" :min-size="15" collapsible>Carpetas</KoreSplitterPanel>
```

## Persistencia

Con `state-key` los tamaños se guardan en `localStorage`, en `kore-splitter-` seguido de la clave, y se recuperan al volver. Con SSR, el servidor pinta los de partida y los guardados llegan al montar.

```vue
<KoreSplitter state-key="correo" class="h-96">…</KoreSplitter>
```

## Leer los tamaños

`v-model:sizes` lleva el tanto por ciento de cada panel mientras se arrastra; `resized` llega al soltar, o al mover la barra con el teclado. Un `v-model` que no sume cien se ajusta.

```vue
<KoreSplitter v-model:sizes="tamanos" @resized="guardar">…</KoreSplitter>
```

Si un panel se va con `v-if`, los demás se reparten su hueco conservando la proporción, y al volver recupera su tamaño. Un doble clic en una barra devuelve sus dos paneles al reparto con el que empezaron.

## Props

### KoreSplitter

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model:sizes` | `number[]` | — | El tanto por ciento de cada panel |
| `orientation` | `horizontal \| vertical` | — | En fila o apilados. Sin ella, `ui.splitter.orientation` (`horizontal`) |
| `gutterSize` | `number` | — | Píxeles de la zona de agarre. Sin ella, `ui.splitter.gutterSize` (`8`) |
| `stateKey` | `string` | — | Recuerda los tamaños en este navegador |
| `disabled` | `boolean` | `false` | Las barras no se mueven |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

### KoreSplitterPanel

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `id` | `string \| number` | — | El del elemento. Sin él se genera uno |
| `size` | `number` | — | Tamaño inicial, en tanto por ciento |
| `minSize` | `number` | `0` | Tamaño mínimo, en tanto por ciento |
| `maxSize` | `number` | `100` | Tamaño máximo, en tanto por ciento |
| `collapsible` | `boolean` | `false` | Se puede cerrar |

## Slots

| Slot | Descripción |
|---|---|
| `default` | En `KoreSplitter`, los paneles; en `KoreSplitterPanel`, su contenido, con scroll propio si no cabe |

## Eventos

| Evento | Datos | Descripción |
|---|---|---|
| `update:sizes` | `number[]` | Los tamaños, mientras cambian |
| `resized` | `number[]` | Los tamaños, al terminar de cambiarlos |

## Configuración

```ts
createKoreUi({
    ui: { splitter: { orientation: 'horizontal', gutterSize: 8 } },
});
```

## Teclado

Con el foco en una barra:

| Tecla | Qué hace |
|---|---|
| Flechas | La mueve de dos en dos por ciento; con Mayús, de diez en diez |
| Inicio, Fin | La lleva hasta el límite |
| Intro | Cierra o abre el panel `collapsible` |

## Accesibilidad

- Cada barra lleva `role="separator"`, `aria-orientation`, `aria-controls`, `aria-valuemin`, `aria-valuemax` y `aria-valuenow`, que es el tamaño del panel que tiene delante.
- Su nombre es `messages.ui.resize` («Redimensionar paneles»).
