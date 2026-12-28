# KoreAvatar y KoreAvatarGroup

```vue
<KoreAvatar name="Ana López" src="/ana.jpg" presence="online" />
<KoreAvatarGroup label="Equipo" :items="personas" :max="3" />
```

Sin foto, o si no carga, salen las iniciales. Su color depende del nombre y es el mismo que en kore-ui.

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `src` | `string \| null` | — | |
| `name` | `string` | — | Da las iniciales, su color y el texto alternativo |
| `alt` | `string` | `name` | Vacío si el nombre ya está escrito al lado |
| `icon` | icono | persona | Cuando no hay foto ni nombre |
| `size` | `xs \| sm \| md \| lg \| xl` | `md` | |
| `shape` | `circle \| square` | `ui.avatar.shape` | |
| `color` | color | según el nombre | |
| `presence` | `online \| offline \| busy \| away` | — | `presence-pulse` lo hace latir |

El slot sustituye a las iniciales.

## Grupo

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `items` | `{ name, src }[]` | — | O pon `KoreAvatar` en el slot |
| `max` | `number` | — | Cuántos se ven. El resto se cuenta: `+3` |
| `total` | `number` | `items.length` | Si `items` no los trae todos |
| `size`, `shape` | | | Los de todo el grupo |
| `label` | `string` | — | Nombre para lectores de pantalla |

Slot `overflow`, con `count`.

## Novedades frente a kore-ui

`color`, `items` con `max` contado solo, y `shape` para todo el grupo.
