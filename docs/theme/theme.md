# Tema claro y oscuro

`KoreThemeSwitch` es el control con el que el usuario elige entre claro, oscuro y el de su sistema. `useTheme()` hace lo mismo desde tu código.

## Uso básico

```vue
<script setup lang="ts">
import { KoreThemeSwitch } from '@kore-ui/vue';
</script>

<template>
    <KoreThemeSwitch />
</template>
```

La elección se aplica al instante, con la clase `dark` y el atributo `data-theme` en `<html>`, y se recuerda en el navegador. Mientras el usuario no elija, vale `theme.default` de `createKoreUi()`: de fábrica, `system`.

## Variantes

```vue
<KoreThemeSwitch />
<KoreThemeSwitch variant="toggle" />
<KoreThemeSwitch variant="dropdown" />
```

`segmented` enseña los tres modos. `toggle` es un interruptor que solo alterna entre claro y oscuro. `dropdown` es un botón que abre un menú con los tres.

## Tamaños

`size` admite `sm`, `md` y `lg` en las tres variantes.

## Con texto

`labels` pone el nombre junto al icono en `segmented` y en `dropdown`. Los nombres se cambian en un control con `light-label`, `dark-label` y `system-label`, o en todos a la vez:

```ts
createKoreUi({
    messages: { ui: { theme_light: 'Día', theme_dark: 'Noche', theme_system: 'Auto' } },
});
```

## Estado compartido

Todos los controles de la aplicación comparten el tema: al cambiarlo en uno, cambian los demás, y también las otras pestañas. Se guarda en `localStorage`, con la clave `kore-theme`, y en la cookie `kore_theme`, para que el servidor lo sepa.

La librería solo toca `<html>` si usas `KoreThemeSwitch` o `useTheme()`. Si tu aplicación ya pone la clase `dark` o `data-theme="dark"` por su cuenta, los componentes la siguen.

## useTheme()

```vue
<script setup lang="ts">
import { KoreButton, useTheme } from '@kore-ui/vue';

const tema = useTheme();
</script>

<template>
    <p>Modo elegido: {{ tema.mode }}</p>
    <p v-show="tema.isDark">Modo oscuro activo</p>
    <KoreButton label="Activar el modo oscuro" @click="tema.setMode('dark')" />
</template>
```

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `mode` | `light \| dark \| system` | `system` | El modo elegido |
| `resolved` | `light \| dark` | — | El que se ve. Con `system`, el del sistema operativo |
| `isDark` | `boolean` | — | Si se ve el oscuro |
| `setMode(modo)` | `(modo: KoreThemeMode) => void` | — | Lo cambia, lo guarda y lo aplica |

Es reactivo: no lo desestructures. Se llama en el `setup` de un componente; desde fuera, el objeto que devuelve `createKoreUi()` tiene lo mismo en `theme`.

## Sin parpadeo

La página se pinta antes de que arranque Vue: a quien eligió el oscuro le llegaría clara un instante. Lo evita un guion en el `<head>` de la plantilla raíz, antes de los estilos:

```html
<script>
    (function () {
        var saved = null;
        try { saved = localStorage.getItem('kore-theme'); } catch (e) {}
        var theme = saved || 'system'; // el mismo que `theme.default`
        if (theme === 'system') theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
        document.documentElement.classList.toggle('dark', theme === 'dark');
        document.documentElement.setAttribute('data-theme', theme);
    })();
</script>
```

Con una CSP sin `unsafe-inline`, pon su `nonce` en la etiqueta.

Con SSR, para que el control llegue ya en su sitio, pasa la cookie: [KoreShell, con SSR](../shell/shell.md#con-ssr).

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `variant` | `segmented \| toggle \| dropdown` | `segmented` | Los tres modos a la vista, un interruptor o un menú |
| `size` | `sm \| md \| lg` | `md` | El tamaño |
| `labels` | `boolean` | `false` | El nombre junto al icono. No afecta a `toggle` |
| `lightLabel` | `string` | — | El nombre del modo claro. Sin él, el del idioma: «Claro» |
| `darkLabel` | `string` | — | El del oscuro: «Oscuro» |
| `systemLabel` | `string` | — | El del sistema: «Sistema» |
| `ariaLabel` | `string` | — | El nombre del control para un lector de pantalla. Sin él, «Tema», y en `toggle`, «Cambiar entre claro y oscuro» |
| `animated` | `boolean` | `true` | `false` apaga su [movimiento](motion.md) |

## Eventos

El componente no emite ninguno. Lo que no es de Vue y lee los colores una sola vez, como un mapa o un canvas, puede escuchar `theme-changed` en `document`:

```ts
document.addEventListener('theme-changed', (event) => {
    const { mode, resolved } = (event as CustomEvent).detail;
    mapa.setStyle(resolved === 'dark' ? 'oscuro' : 'claro');
});
```

Llega al elegir un modo, cuando el sistema cambia de tema mientras el modo es `system` y cuando se cambia en otra pestaña.

## Teclado

En `segmented` se entra con el tabulador en el modo elegido, y las flechas pasan de uno a otro y lo aplican. `toggle` cambia con Espacio o Intro. `dropdown` se abre con Intro, Espacio o la flecha abajo y se recorre con las flechas.

## Accesibilidad

| Variante | Roles | Qué se anuncia |
|---|---|---|
| `segmented` | `radiogroup` con tres `radio` | El nombre de cada modo, aunque no se vea, y cuál está elegido |
| `toggle` | `switch` | Activado cuando se ve el tema oscuro |
| `dropdown` | `menu` con tres `menuitemradio` | El botón dice el modo actual, «Tema: Oscuro», y si el menú está abierto |
