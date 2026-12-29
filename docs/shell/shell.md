# KoreShell

El layout de la aplicación: barra lateral, cabecera y contenido. Úsalo en un layout persistente de Inertia, para que la barra no se vuelva a montar al navegar.

```vue
<KoreShell>
    <template #sidebar>
        <KoreSidebar>
            <template #header="{ collapsed }">{{ collapsed ? 'A' : 'Aplicación' }}</template>
            <KoreSidebarItem label="Panel" icon="home" href="/panel" />
            <KoreSidebarItem label="Usuarios" icon="users" match="/usuarios*" :badge="3">
                <KoreSidebarItem label="Lista" href="/usuarios" />
                <KoreSidebarItem label="Roles" href="/usuarios/roles" />
            </KoreSidebarItem>
            <KoreSidebarGroup label="Ventas" collapsible>
                <KoreSidebarItem label="Pedidos" icon="cart" href="/pedidos" />
            </KoreSidebarGroup>
        </KoreSidebar>
    </template>
    <template #navbar>
        <KoreNavbar><template #end><KoreThemeSwitch variant="dropdown" /></template></KoreNavbar>
    </template>
    <slot />
</KoreShell>
```

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `skipLink` | `boolean` | `true` | El enlace «Saltar al contenido», lo primero al tabular |
| `skipLabel` | `string` | — | Su texto |
| `mainId` | `string` | `kore-contenido` | El `id` del `<main>` |

Slots: `sidebar`, `aside` (otra barra, en el lado contrario), `navbar` y el contenido.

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

## KoreSidebar

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `id` | `string` | `main` | La distingue de otras barras. No cambia después de montar |
| `items` | `KoreSidebarEntry[]` | — | El menú como datos, antes del slot |
| `v-model:collapsed` | `boolean` | `shell.sidebar.collapsed` | Reducida a iconos en la primera visita. Después manda lo que eligió el usuario |
| `collapsible` | `boolean` | `true` | Si se puede reducir |
| `placement` | `left \| right` | `shell.sidebar.placement` (`left`) | |
| `width`, `collapsedWidth` | `string` | `16rem`, `4rem` | |
| `breakpoint` | `sm \| md \| lg \| xl` | `lg` | Por debajo es un cajón |
| `persist` | `boolean` | `true` | Recordar si está reducida, en la cookie `kore_sidebar` |
| `smart` | `boolean` | `true` | Marcar sola la página actual |
| `overlay` | `boolean` | `true` | El velo del cajón. Sin él, la página se puede seguir usando |
| `rail` | `boolean` | `false` | Siempre en iconos; al pasar el ratón se ensancha por encima |
| `expandOnHover` | `boolean` | `false` | Lo mismo, solo cuando está reducida |
| `ariaLabel` | `string` | — | Su nombre. Con dos barras, pon uno a cada una |
| `animated` | `boolean` | `true` | |

Los valores de fábrica están en `shell.sidebar` de la configuración. Eventos `open` y `close` del cajón. Slots `header` y `footer`, que reciben `collapsed`; en el pie van también `KoreSidebarItem`. El pie es una lista: lo que no sea un `KoreSidebarItem` va dentro de un `<li>`. Si la barra tiene un `id` propio, dilo en `toggle-for` de `KoreNavbar`. Con `rail` y `expandOnHover`, lo que lleve la clase `kore-sidebar-label` solo se ve ensanchada.

Reducida, los submenús salen flotando y cada icono enseña su nombre. Con el teclado, las flechas recorren lo que se ve, y las laterales abren y cierran ramas.

## KoreSidebarItem

`label`, `icon`, `href`, `target`, `disabled`, `opened` (o `v-model:opened`), `items` (el submenú como datos), `active` y `match`. Lo demás (`@click`, `method`) va al enlace. Sin `href` es un botón.

Es la página actual si coincide la ruta de `href`; lo que lleve en la query tiene que estar también. `match` la marca en más páginas: un patrón (`/usuarios*`), una expresión regular, una función o una lista. `active` manda sobre todo. La rama de la página actual se abre sola.

`badge` es el aviso; `badgeVariant` (`soft`, `solid`, `dot`), `badgeColor` y `badgeMax` (99) lo ajustan.

## KoreSidebarGroup

`label`, `icon`, `collapsible`, `collapsed`, `separator` (`line`, o `space`: solo el hueco), `items` y el slot `header`. En el menú como datos, una sección es `{ group: 'Ventas', items: [...] }`, con esas mismas claves; y un enlace admite también `onClick`.

## KoreNavbar

La cabecera. `sticky` (`true`), `bordered` (`true`), `toggle` (`true`, el botón de la barra) y `toggleFor`. Slots `start`, el principal y `end`.

Para esconderla a partir de un ancho, `class="lg:hidden!"`, con la exclamación: el estilo de `.kore-navbar` y `.kore-sidebar` está fuera de las capas de Tailwind y gana a las clases normales.

## KoreSidebarToggle y useSidebar()

`KoreSidebarToggle` abre el cajón en el móvil y reduce la barra en lo demás. Props `for`, `label` e `icon`.

```ts
const barra = useSidebar(); // o useSidebar('ayuda')
barra.toggle();
```

También `collapse()`, `expand()`, `open()`, `close()`, `canCollapse`, `isCollapsed`, `isOpen` e `isMobile`. `open()` solo hace algo si la barra es un cajón.

El botón no sale en pantallas anchas si la barra es `rail` o no es `collapsible`.

## Novedades frente a kore-ui

El menú como datos, `v-model:collapsed` y `v-model:opened`, `useSidebar()`, y `match` con expresiones regulares y funciones. `match` compara la dirección y no el nombre de la ruta, que aquí no existe. La barra no se vuelve a montar al navegar. `smart` va en la barra y no en cada entrada: para una sola, `:active="false"`.

## Diferencias con el original

- No hay `navigate`, `route` ni `routeParams`: `href` lleva la dirección, y navega el `link` de la configuración.
- `badgeColor="danger"` es `destructive`.
