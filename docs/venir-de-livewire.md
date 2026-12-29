# Venir de Livewire

Qué cambia, componente a componente, si ya usas kore-ui o kore-ui/calendar con Livewire. Si empiezas con Vue, no te hace falta.

## En general

- `wire:model` es `v-model`. Las props se escriben igual: `icon-right` o `iconRight`.
- Un icono es un componente (`:icon="Mail"`) o el nombre con el que lo registres en `createKoreUi({ icons })`, no cualquier nombre de Lucide.
- `config/kore-ui.php` es `createKoreUi({ … })`: ver [Configuración](#configuración).
- Los errores no salen de `$errors`: se pasan una vez con `provideKoreErrors()`. Ver [Errores de validación](getting-started.md#errores-de-validación).

## Configuración

Documentos: [Configuración](configuration.md) e [Idiomas](languages.md).

Las claves van en camelCase y las secciones se combinan clave a clave: escribir una no sustituye a las demás de su grupo.

| Con Livewire | Con Vue |
|---|---|
| `'locale' => 'auto'` | No hay: pasa tú el idioma del usuario a `locale` |
| Las tres secciones `translations` y los textos sueltos | `messages`, con los grupos `form`, `ui`, `confirm`, `datatable` y `vue` |
| `lang/vendor/kore-ui/fr/kore-ui.php` | Un objeto `KoreMessages` en `locale` |
| `ui.motion` | `motion` |
| `overlay.defaults` | `overlay` |
| `feedback.toast`, `feedback.confirm` | `toast`, `confirm` |
| `kanban.column_width` | `ui.kanban.columnWidth` |
| `chart.donut_highlight`, `chart.funnel_highlight` | `chart.highlight`, para los dos |
| `form.show_errors` | `:show-error="false"` en el campo |
| `form.select.search_threshold` | La prop `searchable` |
| `form.repeater.reorderable`, `ui.order-list.reorderable` | Las props `reorderable` |
| `datatable.export.enabled` y `formats` | Las props `exporter` y `export-formats` |
| `form.editor.debounce` de 400 | De 0: no hay petición en cada tecla |

## Tema

Documentos: [Tema claro y oscuro](theme/theme.md), [Movimiento](theme/motion.md) y [Tokens de diseño](theme/design-tokens.md). Los tokens son los mismos, y tu CSS vale.

| Con Livewire | Con Vue |
|---|---|
| `@koreThemeScript` | El guion de [Sin parpadeo](theme/theme.md#sin-parpadeo), con su `nonce` |
| `$store.koreTheme` | `useTheme()`, con `mode`, `resolved`, `isDark` y `setMode()` |
| `isLight`, `isSystem` | `!tema.isDark`, `tema.mode === 'system'` |
| `theme.default`, que no se lee | Sí se lee |
| `x-show` con `kore-pop`, `kore-fade`… | `v-show` |

El tema se recuerda en la misma clave, `kore-theme`, y además en la cookie `kore_theme`.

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

## KoreKanban

Documento: [KoreKanban](ui/kanban.md).

No hay una clase que extender ni un método que el tablero llame: las tarjetas están en `v-model:cards` y se guardan con `action`.

| Con Livewire | Con Vue |
|---|---|
| `handler="moveCard"` y `persistMove()` | `action`, que recibe `{ card, column, position, fromColumn, fromPosition }` |
| La tarjeta vuelve a su sitio si `cards()` no la cambia | Vuelve si `action` falla |
| Sobrescribir la vista de la tarjeta | El slot `card` |
| `group` | No hay: dos tableros no se pasan tarjetas |
| `animation` | La animación es la de la librería; `:animated="false"` la quita |
| `kanban.column_width` | `ui.kanban.columnWidth`, o la prop `column-width` |

Son nuevos `max`, `canMove`, las columnas apagadas, los slots `column`, `empty` y `footer`, y mover con el teclado.

## KoreCalendar

Documento: [KoreCalendar](https://github.com/koreui/kore-calendar-vue/blob/main/docs/kore-calendar.md).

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
