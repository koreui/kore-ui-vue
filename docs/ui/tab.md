# KoreTab

Pestañas que enseñan un panel cada vez. Sirven para repartir en la misma pantalla contenido relacionado que no hace falta ver a la vez.

## Uso básico

```vue
<script setup lang="ts">
import { KoreTab, KoreTabItem } from '@kore-ui/vue';
import { ref } from 'vue';

const pestana = ref('perfil');
</script>

<template>
    <KoreTab v-model="pestana" aria-label="Ajustes">
        <KoreTabItem id="perfil" label="Perfil">Datos del perfil.</KoreTabItem>
        <KoreTabItem id="avisos" label="Avisos">Tus avisos.</KoreTabItem>
    </KoreTab>
</template>
```

Sin `v-model`, o con un `id` que no existe, se abre la primera que se pueda elegir. Sin `id`, cada pestaña toma la `key` de su `v-for` o el sitio que ocupa en el slot; con `v-model`, ponlo siempre.

`KoreTabItem` tiene que ir **directamente** en el slot de `KoreTab` (`v-for` y `v-if` valen). Dentro de otro componente no se ve, y avisa en desarrollo.

## Variantes

`line` (la de fábrica) marca la pestaña con una línea, `pill` con un fondo, y `enclosed` además rodea el panel con un borde.

## Iconos y contadores

```vue
<KoreTabItem id="mensajes" label="Mensajes" :icon="Mail" :badge="3">…</KoreTabItem>
```

## Orientación vertical

`orientation="vertical"` apila las pestañas en una columna antes del panel.

## Muchas pestañas

Si no caben, la lista se desplaza en horizontal y trae a la vista la elegida. Con `block`, las pestañas se reparten todo el ancho.

## Pestañas que se cierran

```vue
<KoreTab v-model="actual" :before-close="guardado" @close="(id) => documentos = documentos.filter((d) => d.id !== id)">
    <KoreTabItem v-for="d in documentos" :id="d.id" :key="d.id" :label="d.nombre" closeable>…</KoreTabItem>
</KoreTab>
```

Se cierran con el botón, con Suprimir o con el botón central del ratón, y se elige sola la de al lado. Si no la quitas de tus datos sigue cerrada, y vuelve si la eliges desde el `v-model`. Con `beforeClose`, que puede ser asíncrona, devolver `false` la deja abierta.

El slot `actions` va al final de la lista: un botón de «nueva pestaña», por ejemplo. El slot `empty` sale cuando se han cerrado todas, y el foco pasa a `actions`.

## Deshabilitadas y contenido perezoso

Una pestaña con `disabled` no se puede elegir. Con `lazy`, el contenido se pinta al abrirla por primera vez y se conserva; con `lazy="unmount"`, se desmonta al salir.

## Un formulario repartido

Si al enviar falta un campo obligatorio de una pestaña cerrada, se abre y el campo recibe el foco. Con `lazy`, lo que no se ha pintado no se valida.

## Props

### KoreTab

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `string \| number \| null` | — | El `id` de la elegida |
| `variant` | `line \| pill \| enclosed` | — | Sin ella, `ui.tab.variant` (`line`) |
| `orientation` | `horizontal \| vertical` | `horizontal` | En fila o en columna |
| `block` | `boolean` | `false` | Se reparten todo el ancho |
| `activation` | `auto \| manual` | `auto` | `manual`: las flechas solo mueven el foco. Para paneles que cargan datos |
| `beforeClose` | `(id) => unknown` | — | Si devuelve `false`, la pestaña sigue abierta |
| `ariaLabel` | `string` | — | Nombre de la lista de pestañas |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

### KoreTabItem

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `id` | `string \| number` | — | Identifica la pestaña |
| `label` | `string` | — | Texto de la pestaña |
| `icon` | `Component \| string` | — | Icono antes del texto |
| `badge` | `string \| number \| null` | — | Contador después del texto |
| `disabled` | `boolean` | `false` | No se puede elegir |
| `closeable` | `boolean` | `false` | Se puede cerrar |
| `lazy` | `boolean \| 'unmount'` | `false` | Cuándo se pinta el contenido |

## Slots

| Slot | Descripción |
|---|---|
| `default` | En `KoreTab`, las pestañas; en `KoreTabItem`, el panel |
| `label` | De `KoreTabItem`: el texto de la pestaña. Recibe `active` |
| `actions` | De `KoreTab`: al final de la lista |
| `empty` | De `KoreTab`: cuando no queda ninguna |

## Eventos

| Evento | Datos | Descripción |
|---|---|---|
| `update:modelValue` | `string \| number \| null` | Ha cambiado la elegida |
| `close` | `id` | Se ha cerrado una pestaña |

## Configuración

```ts
createKoreUi({
    ui: { tab: { variant: 'line' } },
});
```

El nombre del botón de cerrar sale de `messages.ui.close_tab` («Cerrar pestaña»).

## Accesibilidad

- La lista es un `tablist`, cada pestaña un `tab` con `aria-selected` y `aria-controls`, y cada panel un `tabpanel` nombrado por su pestaña.
- Solo la elegida recibe el foco con el tabulador. Desde ella, las flechas pasan a la anterior o la siguiente, e Inicio y Fin van a la primera y la última, saltando las deshabilitadas. La que recibe el foco queda elegida, salvo con `activation="manual"`.
