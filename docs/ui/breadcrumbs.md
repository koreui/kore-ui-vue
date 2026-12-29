# KoreBreadcrumbs

Ruta de navegación que muestra en qué nivel de la aplicación está la página actual. Los niveles llegan como datos en `items`.

## Uso básico

```vue
<script setup lang="ts">
import { KoreBreadcrumbs, type KoreBreadcrumb } from '@kore-ui/vue';
import { House } from '@lucide/vue';

const migas: KoreBreadcrumb[] = [
    { label: 'Inicio', href: '/', icon: House },
    { label: 'Pedidos', href: '/pedidos' },
    { label: '#1042' },
];
</script>

<template>
    <KoreBreadcrumbs :items="migas" />
</template>
```

La página actual es la que lleve `current`, o la última. Se pinta como texto y no como enlace. Sin `items`, o con la lista vacía, no se pinta nada.

Los enlaces se pintan con `createKoreUi({ link })`: con el `Link` de Inertia, navegan sin recargar.

## Estructura de un item

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `label` | `string` | — | Texto del nivel. Obligatoria |
| `href` | `string \| null` | — | Destino del enlace. Sin él, el nivel es texto |
| `url` | `string \| null` | — | Lo mismo que `href` |
| `icon` | `Component \| string \| null` | — | Icono antes del texto |
| `tooltip` | `string \| null` | — | Texto de un [KoreTooltip](tooltip.md) sobre el nivel |
| `current` | `boolean \| null` | la última | Marca la página actual |

## Separadores

`separator` es un texto o un componente de icono. `separatorClass` añade clases a cada separador.

```vue
<KoreBreadcrumbs :items="migas" separator="/" />
<KoreBreadcrumbs :items="migas" :separator="Slash" />
```

## Tamaños

`size` es `xs`, `sm`, `md` o `lg`, y cambia el texto, los iconos y el espacio entre niveles.

## Colapsar niveles

Con `maxItems`, si hay más niveles se ven el primero, un botón de puntos suspensivos y los últimos. Los puntos cuentan como un nivel y el mínimo es 3. La página actual no se oculta nunca.

```vue
<KoreBreadcrumbs :items="migas" :max-items="4" />
```

## Datos estructurados

`jsonLd` añade un script `application/ld+json` con la ruta en formato `BreadcrumbList` de schema.org. Como texto, es el dominio con el que se completan las direcciones.

```vue
<KoreBreadcrumbs :items="migas" json-ld="https://ejemplo.com" />
```

## Las migas desde el layout

Se pueden mandar desde el servidor con la página o calcularlas en el layout a partir de la dirección, para no repetirlas en cada una.

```ts
const page = usePage();

const migas = computed<KoreBreadcrumb[]>(() => {
    const partes = page.url.split('?')[0]!.split('/').filter(Boolean);
    const niveles = partes.map((parte, i) => ({ label: parte, href: `/${partes.slice(0, i + 1).join('/')}` }));
    return [{ label: 'Inicio', href: '/' }, ...niveles];
});
```

## Configuración

`separator`, `size` y `jsonLd` de fábrica se cambian en `createKoreUi({ breadcrumbs: { separator: '/', size: 'sm' } })`.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `items` | `KoreBreadcrumb[] \| null` | — | Los niveles, del primero al último |
| `separator` | `string \| Component` | — | Separador. Sin él, `breadcrumbs.separator`, que de fábrica es un ángulo |
| `separatorClass` | `string` | — | Clases de cada separador |
| `size` | `xs \| sm \| md \| lg` | — | Tamaño. Sin él, `breadcrumbs.size`, que de fábrica es `md` |
| `maxItems` | `number` | — | Con más niveles, los de en medio se pliegan |
| `jsonLd` | `boolean \| string` | — | Datos para buscadores. Sin él, `breadcrumbs.jsonLd`, que de fábrica es `false` |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

## Slots

| Slot | Descripción |
|---|---|
| `left` | Antes de la lista de niveles |
| `right` | Después de la lista de niveles |
| `item` | El contenido de cada nivel. Recibe `item` y `current` |

## Accesibilidad

- Es un `<nav>` con nombre (`messages.ui.breadcrumb`) y una lista ordenada.
- La página actual lleva `aria-current="page"`.
- Los separadores llevan `aria-hidden`.
- El botón de los puntos se llama como `messages.ui.breadcrumb_expand`; al desplegar, el foco pasa al primer nivel que aparece.
