# KoreSkeleton

La silueta de lo que aún no ha llegado. Va bien con las props diferidas de Inertia:

```vue
<Deferred data="ventas">
    <template #fallback><KoreSkeletonStats /></template>
    <KoreStats label="Ventas" :value="ventas" />
</Deferred>
```

`KoreCard`, `KoreStats` y `KoreTable` tienen además su prop `skeleton`.

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `shape` | `rect \| circle \| text` | `rect` | |
| `width`, `height` | `string` | | |
| `size` | `string` | `2.5rem` | Diámetro del círculo |
| `lines` | `number` | `1` | Con `text`. La última es más corta |
| `rounded` | `string` | | Una clase de Tailwind |
| `animation` | `shimmer \| pulse \| none` | `ui.skeleton.animation` | |

## Siluetas hechas

| Componente | Props |
|---|---|
| `KoreSkeletonCard` | `lines`, `image`, `imagePosition`, `header`, `footer`, y el [aspecto](look.md) |
| `KoreSkeletonStats` | `variant`, `icon`, `trend`, y el aspecto |
| `KoreSkeletonStepper` | `steps`, `variant`, `panel`, `lines` |
| `KoreSkeletonTable` | `columns`, `rows`, `headerless`, `density`, `shadow` |
| `KoreSkeletonChart` | `bars`, `height`, `axis`, `legend`, `bordered` |

## Diferencias con el original

- `KoreSkeletonTable` no tiene `responsive`, y `density="comfortable"` es `relaxed`, como en [KoreTable](table.md).
