# Venir de Livewire

Qué cambia, componente a componente, si ya usas kore-ui o kore-ui/calendar con Livewire. Si empiezas con Vue, no te hace falta.

## En general

- `wire:model` es `v-model`. Las props se escriben igual: `icon-right` o `iconRight`.
- Un icono es un componente (`:icon="Mail"`) o el nombre con el que lo registres en `createKoreUi({ icons })`, no cualquier nombre de Lucide.
- `config/kore-ui.php` es `createKoreUi({ … })`, con las claves en camelCase.
- Los errores no salen de `$errors`: se pasan una vez con `provideKoreErrors()`. Ver [Errores de validación](getting-started.md#errores-de-validación).

## KoreInput

Documento: [KoreInput](form/input.md).

| Con Livewire | Con Vue |
|---|---|
| `wire:model.live.debounce.300ms` | `:debounce="300"`. Con Intro y al salir del campo no espera |
| `wire:loading` junto al campo | `:loading="buscando"` |
| El `id` sale del `name` | Se genera siempre, así que dos formularios pueden repetir nombres de campo. Para uno fijo, `id` |
| `clearable` también en un campo de solo lectura | En solo lectura no sale |
| Prefijo y sufijo, solo texto | También los slots `prefix`, `suffix`, `end` y `below` |

Además, `counter` enseña un contador, pulsar el prefijo o el sufijo enfoca el campo, y en táctil el texto mide 16 px para que Safari no amplíe la página.

## KoreDataTable

Documento: [KoreDataTable](data/datatable.md).

No hay una clase PHP que haga las consultas. Las hace tu servidor con los parámetros de la dirección, y las columnas y los filtros se escriben en TypeScript.

| Con Livewire | Con Vue |
|---|---|
| `Column::make('Nombre', 'name')->sortable()` | `{ key: 'name', label: 'Nombre', sortable: true }` |
| `sortableAs('campo')` | `sortKey: 'campo'` |
| `BooleanColumn`, `BadgeColumn`… | `type: 'boolean'`, `type: 'badge'`… |
| `NumberColumn::make(…)->money('USD', 'en_US')` | `type: 'number', currency: 'USD', locale: 'en-US'` |
| `->sum('Total')` | `aggregate: 'sum', aggregateLabel: 'Total'`. Con el servidor, `:aggregates` |
| `->editableRules([…])` | `editable: { validate }` y la validación de tu servidor |
| `html()` y vistas inyectadas | Los slots `cell-<key>` y los de la barra |
| `FilterPreset::make(…)` | `presets` |
| `BulkAction` y su método | `bulkActions`, con `run` |
| `query_string` en la configuración | `useTableVisit()`: el estado va siempre en la dirección |
| `$tableName` | `useTableVisit({ name })` |
| `pagination_type` | El paginador que mandes: `paginate`, `simple_paginate` o `cursor_paginate` |
| `responsive_mode`, `responsive_breakpoint` | `responsive`, `breakpoint` |
| `export.max_rows` | `exportMaxRows`, para el CSV del navegador |

Los parámetros cambian de forma: `?sort[name]=asc` es `?sort=name`, y `?filter[city]=Madrid`, `?city=Madrid`.

- Las vistas guardadas van en el navegador, con `state-key`, y no en la sesión. Para tenerlas en tu base de datos, `v-model:views`.
- Los formatos que no son CSV los hace tu servidor, con una función en `exporter`.
- Se copia con el botón de la celda, no pulsando el texto.
- Con las filas en el navegador, «Usuario 6» va antes que «Usuario 521». Una base de datos los pone al revés.
- También funciona sin servidor, con una lista en `rows`, y tiene detalle por fila.

## KoreCalendar

Documento: [KoreCalendar](https://github.com/koreui/kore-calendar-vue/blob/main/docs/calendar.md).

El motor es el crate `kore-calendar-core` en lugar de PHP, y no hay una clase que extender: los eventos se mandan en la página y los cambios llegan a una ruta.

| Con Livewire | Con Vue |
|---|---|
| `config/kore-calendar.php` | `createKoreCalendar({ … })`, sin grupos: `time.slot_min_time` es `slotMinTime` |
| `slot-duration="30m"` | `:slot-minutes="30"`. Todas las duraciones van en minutos |
| `default_timed_duration`, `default_all_day_duration` | `defaultMinutes`, `defaultAllDayDays` |
| `fixed_week_count` | `fixedWeeks` |
| `week_numbers` `'locale'` | `'january'` |
| `timeline.slots` | `timelineSlotMinutes` |
| `max_stack` sin límite de fábrica | `maxStack: 'auto'`: los que se puedan leer. `null` quita el límite |
| `formats` de `isoFormat` | Opciones de `Intl.DateTimeFormat` |
| `->editable()`, `selectable` | `rules.editable`, `rules.creatable` |
| `event_overlap`, `select_overlap` | `rules.overlap`, `rules.createOverlap` |
| `event_constraint`, `select_constraint` | `rules.withinHours`, `rules.createWithinHours` |
| `snap`, `all_day_maintain_duration` | `rules.snapMinutes`, `rules.keepDuration` |
| `valid_range` | `rules.validFrom`, `rules.validUntil` |
| `onEventClick()` | `@event-click` |
| `date-param`, `view-param` | `useCalendarVisit({ dateParam, viewParam })` |

El cronograma pinta solo las filas que se ven sin pedir nada al servidor, así que no hay `window`.

## KoreLoading y KorePageLoading

Documentos: [KoreLoading](ui/loading.md) y [KorePageLoading](ui/page-loading.md).

| Con Livewire | Con Vue |
|---|---|
| `wire:loading` sobre `<x-kore::loading>` | `v-if="cargando"` |
| `$dispatch('kore-page-loading', { text })` | `usePageLoading().open(texto)` |
| `$dispatch('kore-page-loading-close')` | `usePageLoading().close()` |

`during()` es nuevo. Con `overlay`, el velo sigue las esquinas de su contenedor y hay 8 px más entre el giro y el texto. En `KorePageLoading`, el conjunto queda centrado: en kore-ui el texto sale 16 px más arriba.

## KoreTransfer

Documento: [KoreTransfer](form/transfer.md).

Son nuevos marcar todos, el doble clic, el teclado de las listas, las opciones deshabilitadas, el slot `item` y que en el móvil una lista quede encima de la otra. Sin `v-model` no hay campo oculto con JSON: con `name` se envía `nombre[]`.

## KoreProgress

Documento: [KoreProgress y KoreProgressCircle](ui/progress.md).

`<x-kore::progress.circle>` es `<KoreProgressCircle>`. Son nuevos `format`, el slot del círculo y, en el círculo, `max`, `label` e `indeterminate`.

## KoreProse

Documento: [KoreProse](ui/prose.md).

Son nuevos `formats`, `as` y las funciones `sanitizeHtml`, `markdownToHtml` y `htmlToMarkdown`. El conversor de markdown cubre además las listas anidadas. No hace falta `KoreUi\Editor\HtmlSanitizer`: sanea el componente.

## KoreSkeleton

Documento: [KoreSkeleton](ui/skeleton.md).

Los `<x-kore::skeleton.card>` y demás son `<KoreSkeletonCard>`. `animation` no admite `true` ni `false`. Sueltas, la tarjeta sale con borde y sombra salvo que el aspecto general diga otra cosa. `KoreSkeletonTable` no tiene `responsive`, `density="comfortable"` es `relaxed`, como en [KoreTable](ui/table.md), y sale de `ui.table.density`.

## KoreSortable

Documento: [KoreSortable](ui/sortable.md).

No hay `mode` ni `handler`: el orden está en el `v-model` y se guarda desde `moved`. El elemento es un slot, no `sortable.item`. La animación no tiene duración configurable. `accepts`, el teclado y el slot `empty` son nuevos.

## KoreSpeedDial

Documento: [KoreSpeedDial](ui/speed-dial.md).

`wireClick` es `onClick`, y el icono es un componente o un nombre registrado. Son nuevos `labels`, `v-model:open`, `disabled`, el `target`, `color` y `disabled` de cada acción, y los colores `success`, `warning` e `info`.

## KoreSplitter

Documento: [KoreSplitter](ui/splitter.md).

`stateKey` usa la misma clave de `localStorage`. Son nuevos `v-model:sizes`, `resized`, `collapsible`, `disabled`, el doble clic, las teclas Inicio, Fin, Intro y Mayús, y los paneles que entran y salen con `v-if`.

## KoreStats

Documento: [KoreStats](ui/stats.md).

La cifra se escribe con `form.number.locale`, no con el idioma del navegador. `trend` `up` y `down` sí pintan la variación, y el slot sale también en `compact`. Sin animación, la cifra conserva su formato. Son nuevos `format`, `change`, `invertTrend` y la animación al cambiar el valor.

## KoreStepper

Documento: [KoreStepper](ui/stepper.md).

| Con Livewire | Con Vue |
|---|---|
| `selected="pago"` | `v-model` con `ref('pago')` |
| `wire:model="paso"` | `v-model="paso"`, en los dos sentidos |
| `x-on:click="next()"`, `isFirst()` | `@click="next"`, `isFirst`, del slot `navigation` |

Son nuevos `beforeChange`, `lazy`, los estados `complete` y `pending`, y que «Siguiente» salte los pasos deshabilitados.

## KoreTab

Documento: [KoreTab](ui/tab.md).

| Con Livewire | Con Vue |
|---|---|
| `selected="perfil"` | `v-model` con `ref('perfil')` |
| `wire:model="pestana"` | `v-model="pestana"`, en los dos sentidos |
| `scrollable` | No existe: la lista se desplaza siempre que no cabe |
| `lazy` | `lazy="unmount"`; `lazy` a secas conserva el panel |

Son nuevos `beforeClose`, `@close`, `activation`, `block` y los slots `label`, `actions` y `empty`.

## KoreTimeline

Documento: [KoreTimeline](ui/timeline.md).

El `color` del contenedor sí cambia los marcadores. Son nuevos `items` y el slot `item`.

## KoreToolbar

Documento: [KoreToolbar](ui/toolbar.md).

Con `role="toolbar"` las flechas, Inicio y Fin recorren los controles. Es nuevo `wrap`.

## KoreTooltip

Documento: [KoreTooltip](ui/tooltip.md).

Las mismas props. Es nuevo que en pantalla táctil salga al mantener el dedo.

## KoreTree

Documento: [KoreTree](ui/tree.md).

| Con Livewire | Con Vue |
|---|---|
| `expandedKeys` | `v-model:expanded` |
| `selectedKeys` | `v-model:selected` |
| Evento `tree-selection-change` | `@update:selected` |

El filtro abre las ramas con resultados. Los nodos pueden cambiar sin recargar y puede haber varios árboles en el mismo contenedor. Son nuevos `cascade`, `loadChildren`, `expandOnClick`, `nodeKey`, `nodeLabel`, `nodeChildren`, `disabled` e `icon` en un nodo, los slots `node` y `empty`, y los métodos.
