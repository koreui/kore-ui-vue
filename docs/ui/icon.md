# KoreIcon

```vue
<script setup>
import { Check } from '@lucide/vue';
</script>

<KoreIcon :name="Check" size="lg" color="success" />
<KoreIcon name="check" label="Verificado" />
```

`name` acepta un componente o un nombre registrado en `createKoreUi({ icons: { check: Check } })`. Pasar el componente no necesita registro. Un nombre sin registrar no pinta nada y avisa en la consola durante el desarrollo.

## Props

| Prop | Tipo | De fábrica |
|---|---|---|
| `name` | componente o `string` | obligatoria |
| `size` | `xs \| sm \| md \| lg \| xl \| 2xl` | `ui.icon.size`, o `ui.size` |
| `color` | los seis colores o `muted` | hereda |
| `animation` | `spin \| pulse \| bounce \| ping` | — |
| `error` | `boolean` | `false` |
| `label`, `labelPosition` | `string`, `left \| right` | —, `right` |
| `strokeWidth` | `number \| string` | el del icono |

Es decorativo (`aria-hidden`) salvo que lleve `aria-label`.

## Diferencias con el original

En Blade basta el nombre porque los iconos están en el servidor. Aquí un nombre suelto obligaría a enviar todo Lucide al navegador. Por eso no hay `raw` ni `ui.icon.prefix`: para un icono de otra colección se pasa el componente.
