# KoreTab

```vue
<KoreTab v-model="pestana" aria-label="Ajustes">
    <KoreTabItem id="perfil" label="Perfil" icon="user">…</KoreTabItem>
    <KoreTabItem id="avisos" label="Avisos" :badge="3" lazy>…</KoreTabItem>
</KoreTab>
```

Sin `v-model`, o con un `id` que no existe, se abre la primera que se pueda elegir. Sin `id`, cada pestaña toma la `key` de su `v-for` o el sitio que ocupa en el slot; con `v-model`, ponlo siempre.

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model` | `string \| number \| null` | — | El `id` de la elegida |
| `variant` | `line \| pill \| enclosed` | `ui.tab.variant` | |
| `orientation` | `horizontal \| vertical` | `horizontal` | |
| `block` | `boolean` | `false` | Se reparten todo el ancho |
| `activation` | `auto \| manual` | `auto` | `manual`: las flechas solo mueven el foco. Para paneles que cargan datos |
| `beforeClose` | `(id) => unknown` | — | Si devuelve `false`, la pestaña sigue abierta. Puede ser asíncrona |
| `ariaLabel`, `animated` | | | |

El slot `actions` va al final de la lista: un botón de «nueva pestaña», por ejemplo. El slot `empty` sale cuando se han cerrado todas, y el foco pasa a `actions`.

## KoreTabItem

`id`, `label` (o su slot, que recibe `active`), `icon`, `badge`, `disabled`, `closeable` y `lazy`. Con `lazy`, el contenido se pinta al abrirla por primera vez y se conserva; con `lazy="unmount"`, se desmonta al salir.

Tiene que ir **directamente** en el slot de `KoreTab` (`v-for` y `v-if` valen). Dentro de otro componente no se ve, y avisa en desarrollo: así la lista ya llega pintada con SSR.

## Pestañas que se cierran

```vue
<KoreTab v-model="actual" :before-close="guardado" @close="(id) => documentos = documentos.filter((d) => d.id !== id)">
    <KoreTabItem v-for="d in documentos" :id="d.id" :key="d.id" :label="d.nombre" closeable>…</KoreTabItem>
</KoreTab>
```

Con el botón, con Suprimir o con el botón central del ratón. Se elige sola la de al lado. Si no la quitas de tus datos sigue cerrada, y vuelve si la eliges desde el `v-model`.

## Un formulario repartido

Si al enviar falta un campo obligatorio de una pestaña cerrada, se abre y el campo recibe el foco. Vale también en `KoreAccordion` y `KoreStepper`. Con `lazy`, lo que no se ha pintado no se valida.

## Novedades frente a kore-ui

`beforeClose`, `activation`, `block`, slots `label`, `actions` y `empty`. Si no caben, la lista siempre se desplaza (no hay `scrollable`) y trae a la vista la elegida.
