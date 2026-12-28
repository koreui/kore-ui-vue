# KoreAlert

```vue
<KoreAlert type="warning" title="Tu plan vence mañana" closeable />
<KoreAlert v-model:open="abierto" type="success" title="Guardado" :timeout="5" />
```

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `title`, `description` | `string` | — | El slot por defecto sustituye a `description` |
| `type` | `info \| success \| warning \| destructive` | `info` | |
| `variant` | `soft \| solid \| outline` | `ui.alert.variant` | |
| `icon` | icono | el del tipo | `:show-icon="false"` lo quita |
| `closeable` | `boolean` | `false` | |
| `timeout` | `number` | — | Segundos hasta cerrarse. Espera mientras se mira o tiene el foco |
| `live` | `off \| polite \| assertive` | `off`; con `timeout`, `assertive` | Cómo se anuncia al aparecer. `assertive` interrumpe |
| `titleAs` | `string` | — | La etiqueta del título, para que sea un encabezado |
| `animated` | `boolean` | `true` | |

Evento `close`. Slots: `default`, `icon` y `action`, que recibe `close`.

Pon `live` en los que aparecen por algo que hizo el usuario, no en los que ya estaban al cargar la página.

## Novedades frente a kore-ui

`v-model:open`, la espera de `timeout`, y `close` en el slot `action`.
