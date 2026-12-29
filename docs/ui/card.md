# KoreCard

Contenedor para agrupar contenido relacionado, con cabecera, pie, imagen, modo plegable, estado de carga y silueta.

## Uso básico

```vue
<script setup lang="ts">
import { KoreCard } from '@kore-ui/vue';
</script>

<template>
    <KoreCard title="Facturación" subtitle="Plan anual">Próximo cargo el 1 de marzo.</KoreCard>
</template>
```

## Cabecera y pie

El slot `footer` añade un pie separado del contenido, y `action` pone controles a la derecha de la cabecera. El slot `header` sustituye a `title` y `subtitle`.

```vue
<KoreCard title="Usuarios">
    <template #action><KoreButton label="Agregar" size="sm" /></template>
    Lista de usuarios.
    <template #footer>Actualizado hoy</template>
</KoreCard>
```

## Imagen

`image` e `imageAlt`, o el slot `image`. `imagePosition` la pone arriba (`top`), abajo (`bottom`) o a la izquierda (`left`), donde mide 12 rem (7 en el móvil).

## Como enlace

Con `href` toda la tarjeta lleva ahí. El enlace es el título, estirado sobre la tarjeta, así que los botones de `action` y `footer` siguen siendo suyos. El contenido y el slot `header` quedan bajo el enlace: no pongas controles en ellos.

```vue
<KoreCard title="Factura 12" :href="`/facturas/${id}`" />
```

`download`, `rel` o los atributos del `Link` de Inertia van al enlace; `class`, `style`, `id` y `data-*`, a la tarjeta. Un PDF u otro archivo necesita `download` o `target="_blank"`: el `Link` de Inertia no los abre.

## Plegable

`collapsible` convierte el título en un botón que pliega el contenido. Necesita `title` y no vale con el slot `header`. `:open="false"` la hace empezar plegada, y `v-model:open` la controla.

```vue
<KoreCard v-model:open="abierta" title="Avanzado" collapsible>…</KoreCard>
```

## Cargando

`loading` cubre la tarjeta con un velo, para cuando lo pintado se está actualizando. No se puede usar mientras tanto, y el foco que tuviera dentro se conserva.

## Silueta

`skeleton` pinta la silueta en lugar del contenido, para cuando los datos aún no han llegado. Un número son las líneas del cuerpo (3 con `skeleton` a secas).

```vue
<KoreCard title="Ventas" :skeleton="pendiente ? 5 : false">…</KoreCard>
```

## Aspecto

`bordered`, `shadow` y `padding` quitan el borde, quitan la sombra y reducen el relleno (de `px-6 py-4` a `px-4 py-3`). Se resuelven en este orden: la prop, `ui.card`, `ui.look` y `true`. Ver [Aspecto común](look.md).

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model:open` | `boolean` | `true` | Desplegada, con `collapsible` |
| `title` | `string` | — | Título |
| `subtitle` | `string` | — | Subtítulo |
| `titleAs` | `string` | `h3` | La etiqueta del título |
| `image` | `string` | — | Dirección de la imagen |
| `imageAlt` | `string` | | Texto alternativo de la imagen |
| `imagePosition` | `top \| left \| bottom` | `top` | Dónde va la imagen |
| `href` | `string` | — | Toda la tarjeta es un enlace |
| `target` | `string` | — | El `target` del enlace |
| `collapsible` | `boolean` | `false` | Se pliega desde el título |
| `loading` | `boolean` | `false` | Velo de carga |
| `skeleton` | `boolean \| number` | `false` | Silueta; un número, sus líneas |
| `bordered` | `boolean` | — | Borde. De fábrica, sí |
| `shadow` | `boolean` | — | Sombra. De fábrica, sí |
| `padding` | `boolean` | — | Relleno amplio. De fábrica, sí |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

## Slots

| Slot | Descripción |
|---|---|
| `default` | Cuerpo |
| `header` | En el lugar de `title` y `subtitle` |
| `action` | Controles a la derecha de la cabecera |
| `footer` | Pie, con una línea encima y fondo tenue |
| `image` | En el lugar de `image` |

## Accesibilidad

- El botón que pliega lleva `aria-expanded` y `aria-controls`; lo plegado queda fuera del tabulador.
- Con `loading` lleva `aria-busy`, y el contenido no se puede enfocar.
- Con `href` y sin título, el enlace toma su nombre del slot `header` o del contenido. Puedes darle un `aria-label`.
