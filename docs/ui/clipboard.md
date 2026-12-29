# KoreClipboard

```vue
<KoreClipboard text="npm i @kore-ui/vue" label="Comando" />
<KoreClipboard :text="() => crearToken()" variant="icon" label="Token" />
```

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `text` | `string` o función | — | La función se llama al pulsar y puede ser asíncrona |
| `variant` | `input \| inline \| icon` | `ui.clipboard.variant` | |
| `size` | `sm \| md` | `md` | `sm`, para ir en la misma línea que un texto. Con la variante `input` no cambia nada |
| `label` | `string` | — | De qué es: «Copiar: Token» |
| `animated` | `boolean` | `true` | |
| `secret` | `boolean` | `false` | No se ve, pero se copia |
| `feedbackDuration` | `number` | `2000` | Milisegundos que dura el aviso de copiado |

Eventos `copied` y `failed`. El slot recibe `copy`, `copied` y `busy`, para usar tu propio botón.

Sin HTTPS se copia con el método antiguo del navegador, que puede fallar si `text` es una función lenta.

## Novedades frente a kore-ui

`text` como función, `size`, `failed` y el slot.
