# Tema claro y oscuro

```vue
<KoreThemeSwitch />
```

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `variant` | `segmented \| toggle \| dropdown` | `segmented` | Los tres modos a la vista, un interruptor o un menú |
| `size` | `sm \| md \| lg` | `md` | |
| `labels` | `boolean` | `false` | El nombre junto al icono |
| `lightLabel`, `darkLabel`, `systemLabel` | `string` | — | |
| `ariaLabel` | `string` | — | |
| `animated` | `boolean` | `true` | |

## useTheme()

```ts
const tema = useTheme();
tema.setMode('dark'); // 'light', 'dark' o 'system'
```

`mode` es lo elegido; `resolved` e `isDark`, lo que se ve. Se guarda en `localStorage` (`kore-theme`) y en la cookie `kore_theme`, y las demás pestañas se enteran. El de la primera visita es `theme.default`, `'system'`.

Lo que no es de Vue (un canvas, un mapa) puede escuchar `theme-changed` en `document`, con `detail.mode` y `detail.resolved`.

La librería solo toca la clase de `<html>` si usas `KoreThemeSwitch` o `useTheme()`.

## Sin parpadeo

La página se pinta antes de que arranque Vue. En el `<head>` de la plantilla raíz:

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

Con SSR, para que el interruptor llegue ya en su sitio, pasa la cookie: [KoreShell, con SSR](../shell/shell.md#con-ssr).
