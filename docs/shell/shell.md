# KoreShell

La estructura de una aplicación: barra lateral, cabecera y contenido. `KoreShell` coloca las tres partes, `KoreSidebar` y sus entradas hacen el menú, y `KoreNavbar` es la cabecera. En pantallas estrechas la barra es un cajón que se abre con un botón.

## Uso básico

Va en un layout persistente de Inertia, para que la barra no se vuelva a montar al navegar:

```vue
<script setup lang="ts">
import {
    KoreNavbar,
    KoreShell,
    KoreSidebar,
    KoreSidebarGroup,
    KoreSidebarItem,
    KoreThemeSwitch,
} from '@kore-ui/vue';
import { House, Package, Users } from '@lucide/vue';
</script>

<template>
    <KoreShell>
        <template #sidebar>
            <KoreSidebar>
                <KoreSidebarItem label="Panel" :icon="House" href="/panel" />
                <KoreSidebarItem label="Usuarios" :icon="Users" :badge="3">
                    <KoreSidebarItem label="Lista" href="/usuarios" />
                    <KoreSidebarItem label="Roles" href="/usuarios/roles" />
                </KoreSidebarItem>
                <KoreSidebarGroup label="Ventas">
                    <KoreSidebarItem label="Pedidos" :icon="Package" href="/pedidos" />
                </KoreSidebarGroup>
            </KoreSidebar>
        </template>

        <template #navbar>
            <KoreNavbar>
                <template #end><KoreThemeSwitch variant="dropdown" /></template>
            </KoreNavbar>
        </template>

        <slot />
    </KoreShell>
</template>
```

Sin barra lateral, deja vacío el slot `sidebar`: el contenido ocupa todo el ancho.

## El menú como datos

`items` recibe la lista, por ejemplo la que manda el servidor según los permisos. Una sección lleva `group`; lo demás son entradas, con las mismas claves que las props de `KoreSidebarItem`:

```vue
<script setup lang="ts">
import { KoreSidebar, type KoreSidebarEntry } from '@kore-ui/vue';
import { House, Package } from '@lucide/vue';

const menu: KoreSidebarEntry[] = [
    { label: 'Panel', icon: House, href: '/panel' },
    { group: 'Ventas', items: [{ label: 'Pedidos', icon: Package, href: '/pedidos', badge: 12 }] },
];
</script>

<template>
    <KoreSidebar :items="menu" />
</template>
```

Una entrada admite también `onClick`. Si además se usa el slot, sus entradas van después.

## La página actual

Una entrada se marca cuando la ruta de `href` coincide con la de la página. Si `href` lleva parámetros, tienen que estar también en la dirección. Las ramas y los grupos que la contienen se abren solos.

`match` dice en qué páginas se marca, en lugar de `href`. Es un patrón, una expresión regular, una función o una lista:

```vue
<KoreSidebarItem label="Usuarios" href="/usuarios" match="/usuarios*" />
```

`active` manda sobre lo demás: `:active="false"` no la marca nunca. Para que no se marque ninguna, `:smart="false"` en `KoreSidebar`.

## Reducir a iconos

El botón de la cabecera reduce la barra a iconos en pantallas anchas. Reducida, los submenús salen flotando y cada icono enseña su nombre al pasar el ratón o recibir el foco.

La elección se guarda en la cookie `kore_sidebar`, salvo con `:persist="false"`. `collapsed` dice cómo está en la primera visita.

- **`:collapsible="false"`:** no se puede reducir.
- **`expand-on-hover`:** reducida, se ensancha al pasar el ratón, por encima del contenido.
- **`rail`:** siempre en iconos, y se ensancha igual. No tiene botón para reducirla.

Los slots `header` y `footer` reciben `collapsed`:

```vue
<KoreSidebar>
    <template #header="{ collapsed }">{{ collapsed ? 'A' : 'Acme' }}</template>
</KoreSidebar>
```

El pie es una lista: van `KoreSidebarItem`, y cualquier otra cosa, dentro de un `<li>`.

## En pantallas estrechas

Por debajo de `breakpoint` la barra es un cajón. Se cierra con su botón, con Escape, al pulsar fuera o al elegir una entrada. Con `:overlay="false"` no hay velo y la página se puede seguir usando.

## Dos barras

La segunda va en el slot `aside`, con otro `id`. El botón de la cabecera maneja la que se llame `main`; para otra, `toggle-for`:

```vue
<KoreShell>
    <template #sidebar><KoreSidebar aria-label="Principal" :items="menu" /></template>
    <template #aside><KoreSidebar id="ayuda" placement="right" aria-label="Ayuda" :items="ayuda" /></template>
    <template #navbar>
        <KoreNavbar>
            <template #end><KoreSidebarToggle for="ayuda" label="Ayuda" /></template>
        </KoreNavbar>
    </template>
    <slot />
</KoreShell>
```

## Avisos en las entradas

`badge` es un número o un texto corto. Con la barra reducida pasa a la esquina del icono: un número mayor que `badgeMax` sale como «99+», y un texto de más de tres caracteres, como un punto. `badge-variant="dot"` pinta siempre solo un punto sobre el icono, y necesita `icon`.

```vue
<KoreSidebarItem label="Pedidos" :badge="12" badge-color="destructive" />
```

## Manejarla desde el código

```vue
<script setup lang="ts">
import { KoreButton, useSidebar } from '@kore-ui/vue';

const barra = useSidebar();
</script>

<template>
    <KoreButton :label="barra.isCollapsed ? 'Ensanchar' : 'Reducir'" @click="barra.toggle()" />
</template>
```

`useSidebar('ayuda')` maneja la que tenga ese `id`. Ver [Métodos](#métodos).

## Esconder una parte

El estilo de la barra y de la cabecera está fuera de las capas de Tailwind y gana a sus clases. Para esconderlas a partir de un ancho hace falta la exclamación: `class="lg:hidden!"`.

## Con SSR

El servidor necesita la dirección, para marcar la página actual, y las cookies, para pintar la barra y el tema como los dejó el usuario. Sin ellas funciona igual, pero se colocan al hidratar.

```ts
withApp(app, { page }) {
    const actual = usePage();
    app.use(createKoreUi({
        link: Link,
        currentUrl: typeof window === 'undefined' ? () => page.url : () => actual.url,
        cookies: page.props.kore_cookies as KoreOptions['cookies'],
    }));
}
```

Las cookies las escribe el navegador sin cifrar, así que hay que excluirlas del cifrado y compartirlas. En Laravel para Rust:

```rust
// src/app.rs
middleware.replace(EncryptCookies::except(["kore_sidebar", "kore_theme"]));

// HandleInertiaRequests::share
kore_cookies => serde_json::json!({
    "kore_sidebar": request.cookie("kore_sidebar"),
    "kore_theme": request.cookie("kore_theme"),
}),
```

En Laravel PHP, `$middleware->encryptCookies(except: ['kore_sidebar', 'kore_theme'])` y `$request->cookie(…)`.

## Props

### KoreShell

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `skipLink` | `boolean` | `true` | El enlace «Saltar al contenido», lo primero al tabular |
| `skipLabel` | `string` | — | Su texto. Sin él, el del idioma |
| `mainId` | `string` | `kore-contenido` | El `id` del `<main>` |

### KoreSidebar

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `id` | `string` | `main` | La distingue de otras barras. No cambia después de montar |
| `items` | `KoreSidebarEntry[]` | — | El menú como datos |
| `collapsible` | `boolean` | `shell.sidebar` (`true`) | Si se puede reducir a iconos |
| `v-model:collapsed` | `boolean` | `shell.sidebar` (`false`) | Reducida en la primera visita. Después manda lo que eligió el usuario |
| `placement` | `left \| right` | `shell.sidebar` (`left`) | El lado |
| `width` | `string` | `shell.sidebar` (`16rem`) | El ancho |
| `collapsedWidth` | `string` | `shell.sidebar` (`4rem`) | El ancho reducida |
| `breakpoint` | `sm \| md \| lg \| xl` | `shell.sidebar` (`lg`) | Por debajo es un cajón |
| `persist` | `boolean` | `shell.sidebar` (`true`) | Recordar si está reducida |
| `smart` | `boolean` | `shell.sidebar` (`true`) | Marcar sola la página actual |
| `overlay` | `boolean` | `shell.sidebar` (`true`) | El velo del cajón |
| `rail` | `boolean` | `shell.sidebar` (`false`) | Siempre en iconos; se ensancha al pasar el ratón |
| `expandOnHover` | `boolean` | `shell.sidebar` (`false`) | Lo mismo, solo cuando está reducida |
| `ariaLabel` | `string` | — | Su nombre. Sin él, el del idioma. Con dos barras, pon uno a cada una |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

### KoreSidebarItem

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `label` | `string` | obligatoria | El texto |
| `icon` | `Component \| string` | — | El icono. Es lo único que se ve con la barra reducida |
| `href` | `string` | — | La dirección. Sin ella es un botón |
| `target` | `string` | — | El `target` del enlace |
| `match` | `string \| RegExp \| función \| lista` | — | En qué páginas se marca, en lugar de mirar `href` |
| `active` | `boolean` | — | Marcada o no, sin mirar la dirección |
| `v-model:opened` | `boolean` | `false` | Submenú abierto |
| `badge` | `string \| number` | — | Aviso a la derecha |
| `badgeVariant` | `soft \| solid \| dot` | — | Cómo se pinta. Sin ella, `soft` |
| `badgeColor` | `primary \| success \| warning \| destructive \| info` | — | Su color. Sin ella, `primary` |
| `badgeMax` | `number` | `shell.sidebar` (`99`) | Con la barra reducida, un número mayor sale como «99+» |
| `disabled` | `boolean` | `false` | Se ve, pero no se puede usar |
| `items` | `KoreSidebarLink[]` | — | El submenú como datos |

`class` y `style` van a la fila; los demás atributos (`@click`, `method`, `data-*`), al enlace o al botón.

### KoreSidebarGroup

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `label` | `string` | — | El título de la sección |
| `icon` | `Component \| string` | — | Icono junto al título |
| `collapsible` | `boolean` | `false` | Si se puede plegar |
| `collapsed` | `boolean` | `false` | Empieza plegado, salvo que dentro esté la página actual |
| `separator` | `line \| space \| none` | `line` | Línea sobre el grupo. `space` y `none` dejan solo el hueco |
| `items` | `KoreSidebarLink[]` | — | Sus entradas como datos |

### KoreNavbar

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `sticky` | `boolean` | `shell.navbar` (`true`) | Se queda arriba al bajar por la página |
| `bordered` | `boolean` | `shell.navbar` (`true`) | Línea inferior |
| `toggle` | `boolean` | `true` | El botón de la barra lateral |
| `toggleFor` | `string` | `main` | El `id` de la barra que maneja |
| `animated` | `boolean` | `true` | `false` apaga sus transiciones |

### KoreSidebarToggle

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `for` | `string` | `main` | El `id` de la barra que maneja |
| `label` | `string` | — | Su nombre para los lectores de pantalla. Sin él, el del idioma |
| `icon` | `Component \| string` | — | Otro icono |

En pantallas anchas no sale si la barra es `rail` o no es `collapsible`.

## Slots

| Componente | Slot | Descripción |
|---|---|---|
| `KoreShell` | `sidebar` | La barra lateral |
| `KoreShell` | `aside` | Otra barra, en el lado contrario |
| `KoreShell` | `navbar` | La cabecera |
| `KoreShell` | `default` | El contenido, dentro del `<main>` |
| `KoreSidebar` | `default` | Las entradas |
| `KoreSidebar` | `header` | Arriba, con `{ collapsed }` |
| `KoreSidebar` | `footer` | Abajo, con `{ collapsed }` |
| `KoreSidebarItem` | `default` | El submenú |
| `KoreSidebarGroup` | `default` | Las entradas |
| `KoreSidebarGroup` | `header` | En el lugar del título |
| `KoreNavbar` | `start` | Tras el botón de la barra |
| `KoreNavbar` | `default` | El centro |
| `KoreNavbar` | `end` | A la derecha |

## Eventos

| Componente | Evento | Descripción |
|---|---|---|
| `KoreSidebar` | `open` | Se abre el cajón |
| `KoreSidebar` | `close` | Se cierra el cajón |

## Métodos

Los de `useSidebar(id?)`. Sin `id`, la barra `main`:

| Método | Descripción |
|---|---|
| `toggle()` | Lo que hace el botón: abre o cierra el cajón en pantallas estrechas, y reduce o ensancha la barra en las demás |
| `collapse()` | La reduce a iconos |
| `expand()` | La ensancha |
| `open()` | Abre el cajón. En pantallas anchas no hace nada |
| `close()` | Cierra el cajón |
| `isCollapsed` | Está reducida |
| `isOpen` | El cajón está abierto |
| `isMobile` | La pantalla es estrecha: la barra es un cajón |
| `canCollapse` | Se puede reducir |

## Configuración

Los valores de toda la aplicación, con los de fábrica:

```ts
createKoreUi({
    shell: {
        sidebar: {
            collapsible: true,
            collapsed: false,
            placement: 'left',
            width: '16rem',
            collapsedWidth: '4rem',
            breakpoint: 'lg',
            persist: true,
            smart: true,
            overlay: true,
            rail: false,
            expandOnHover: false,
            badgeMax: 99,
        },
        navbar: { sticky: true, bordered: null },
    },
});
```

Con `bordered: null` vale lo que diga `ui.look.bordered` y, si no dice nada, sale la línea.

## Teclado

Con el foco en una entrada de la barra:

| Tecla | Acción |
|---|---|
| Flecha arriba, flecha abajo | Entrada anterior o siguiente de las que se ven |
| Inicio, Fin | La primera y la última |
| Flecha derecha | Abre el submenú. Abierto, pasa a su primera entrada |
| Flecha izquierda | Cierra el submenú o vuelve a la entrada que lo contiene |
| Escape | Cierra el cajón o el submenú flotante |

En una barra a la derecha, las flechas laterales van al revés.

## Accesibilidad

- El primer control de la página es «Saltar al contenido», que lleva el foco al `<main>`.
- La barra es un `<nav>` con nombre, y la entrada de la página actual lleva `aria-current="page"`.
- Las entradas con submenú son botones con `aria-expanded`.
- En pantallas estrechas, la barra cerrada queda `inert`. Abierta con su velo, el foco no sale de ella.
