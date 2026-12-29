# KorePopover

Un panel con cualquier contenido, junto a un botón. No existe en kore-ui.

```vue
<KorePopover label="Filtros" title="Filtrar pedidos" width="280">
    <template #default="{ close }">
        <KoreInput v-model="cliente" label="Cliente" />
        <KoreButton label="Aplicar" @click="close" />
    </template>
</KorePopover>
```

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model:open` | `boolean` | `false` | |
| `label` | `string` | — | El texto del botón. O pon otro disparador en el slot `trigger` |
| `title` | `string` | — | El nombre del panel. Sin él, `ariaLabel` o `label` |
| `position` | `bottom-start`, `top`… | `bottom-start` | |
| `width` | `auto \| sm \| md \| lg \| number` | `auto` | `auto`: el de su contenido. Con un campo dentro, como poco 16 rem |
| `padding` | `boolean` | `true` | |
| `persistent`, `disabled`, `ariaLabel`, `animated` | | | Como en `KoreDropdown` |

El foco entra en el panel y vuelve al botón al cerrar con Escape o con `close`. Un select o un calendario dentro no lo cierran, y un modal o una confirmación abiertos desde él salen por encima. Expone `show()` y `hide()`.

Para abrirlo y cerrarlo con un botón de fuera, ponle `persistent`: si no, al pulsar ese botón se cierra y se vuelve a abrir.

Para una lista de acciones usa `KoreDropdown`; si hay que atenderlo antes de seguir, `KoreModal`.
