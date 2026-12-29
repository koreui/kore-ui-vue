# Movimiento

Las animaciones de la librería leen unos pocos tokens de duración, y se pueden apagar en toda la aplicación, en una zona de la página o en un componente.

## Tres niveles para apagarlo

Los tres hacen lo mismo, poner a cero esos tokens, así que se pueden combinar.

| Ajuste | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `motion` | clave de `createKoreUi()` | `true` | Con `false`, toda la aplicación |
| `data-kore-motion` | atributo HTML | — | Con el valor `off` en un contenedor, todo lo que tiene dentro, y también los paneles que se abren desde ahí |
| `animated` | prop | `true` | Con `false`, ese componente y el panel que abre |

Además se respeta `prefers-reduced-motion` sin configurar nada: si el usuario pide menos movimiento en su sistema, las duraciones pasan a cero.

El indicador de carga no se apaga nunca, porque es la única señal de que algo está en curso. Con `prefers-reduced-motion` gira más despacio.

## Toda la aplicación

```ts
createKoreUi({ motion: false });
```

Pone `data-kore-motion="off"` en `<html>` al arrancar en el navegador. Con SSR, escríbelo tú en la plantilla raíz si no quieres que se mueva nada antes.

## Una zona

```vue
<div data-kore-motion="off">
    <KoreDropdown>…</KoreDropdown>
</div>
```

El panel del menú se pinta en `<body>`, fuera del contenedor, y aun así hereda el ajuste.

## Un componente

```vue
<KoreDropdown :animated="false">…</KoreDropdown>
```

## Tokens

Todo lo que se mueve lee estos tokens. Se cambian en tu CSS, como [los demás](design-tokens.md).

| Token | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `--kore-duration-fast` | duración | `120ms` | Lo que responde al puntero o al foco: color, borde, sombra y pulsación |
| `--kore-duration-base` | duración | `180ms` | Lo que aparece o cambia de estado: menús, listas, calendarios, interruptores y pestañas |
| `--kore-duration-slow` | duración | `280ms` | Lo que desplaza contenido: modales, cajones y acordeones |
| `--kore-ease-out` | curva | `cubic-bezier(0.22, 1, 0.36, 1)` | Entradas y cambios de estado |
| `--kore-ease-in` | curva | `cubic-bezier(0.4, 0, 1, 1)` | Salidas |
| `--kore-ease-in-out` | curva | `cubic-bezier(0.65, 0, 0.35, 1)` | Movimientos de ida y vuelta |
| `--kore-press-scale` | número | `0.975` | La escala de un botón mientras se pulsa. Con `1` no se encoge |
| `--kore-pop-scale` | número | `0.96` | La escala desde la que entra un panel |
| `--kore-spring-duration` | duración | `500ms` | La entrada y la salida de un aviso |
| `--kore-sidebar-duration` | duración | `200ms` | Reducir y ensanchar la barra lateral |
| `--kore-chart-tween` | duración | `400ms` | El desplazamiento de las marcas de un gráfico en vivo. Está declarado en `.kore-chart`: cámbialo ahí y no en `:root` |

```css
:root {
    --kore-duration-base: 140ms;
    --kore-press-scale: 1;
}
```

## Utilidades

Clases para que tus elementos se muevan como los de la librería, y se apaguen con ella.

| Clase | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `kore-transition` | transición | — | Color, borde, sombra, opacidad y transformaciones, con la duración rápida. `kore-transition-base` y `kore-transition-slow`, con las otras dos |
| `kore-duration-fast` | transición | — | Solo la duración y la curva, para acompañar a una clase `transition-[propiedad]` de Tailwind. También hay `kore-duration-base` y `kore-duration-slow` |
| `kore-pop` | entrada y salida | — | Con escala y opacidad |
| `kore-fade` | entrada y salida | — | Solo con opacidad |
| `kore-slide-down` | entrada y salida | — | Bajando unos píxeles |
| `kore-drawer` | entrada y salida | — | Desde un lado: el derecho, o el izquierdo con `--kore-drawer-from: -100%` |
| `kore-press` | pulsación | — | Se encoge a `--kore-press-scale` mientras se pulsa |

Las cuatro de entrada y salida funcionan con `v-show`, sin `<Transition>`:

```vue
<div v-show="abierto" class="kore-pop">…</div>
```

Con `v-if`, la entrada también se anima; la salida no, porque Vue quita el elemento al momento.

Usan `@starting-style` y `transition-behavior: allow-discrete`. Un navegador que no los tenga enseña y esconde el elemento sin transición.
