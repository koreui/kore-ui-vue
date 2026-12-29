# KoreKanban

```vue
<KoreKanban v-model:cards="tarjetas" :columns="columnas" :action="guardar" @action-error="avisar" />
```

```ts
const columnas = [
    { id: 'pendiente', label: 'Pendiente', color: 'muted' },
    { id: 'curso', label: 'En curso', color: 'info', max: 3 },
];
const guardar = ({ card, column, position }) =>
    visitAsync((callbacks) => router.patch(`/tareas/${card.id}`, { column, position }, { preserveScroll: true, preserveState: true, ...callbacks }));
```

Las tarjetas son una sola lista, y cada una dice su columna: `{ id, column, title, description?, badge?, badgeColor? }`.

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `v-model:cards` | `T[]` | `[]` | |
| `columns` | `{ id, label?, color?, max?, disabled? }[]` | — | Llena (`max`), no admite más y las tarjetas la saltan |
| `cardKey`, `cardColumn`, `cardLabel` | `string` | `id`, `column`, `title` | En qué propiedad está cada cosa |
| `action` | `(move) => unknown` | — | Guarda el cambio. Si falla, la tarjeta vuelve a su sitio y llega `actionError` |
| `canMove` | `(card, column) => boolean` | — | |
| `handle` | `boolean` | `false` | |
| `columnWidth` | `string` | `ui.kanban.columnWidth` (`18rem`) | |
| `disabled`, `animated` | | | |

`moved` y `action` reciben `{ card, column, position, fromColumn, fromPosition }`. Slots `card`, `column`, `empty` y `footer`, todos con `column`.

Se mueve igual que [KoreSortable](sortable.md). El tablero se desplaza a los lados sin ensanchar la página.

## Novedades frente a kore-ui

`action` con vuelta atrás, `max`, `canMove`, columnas apagadas, slots y teclado.
