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

## KoreAccordion

Documento: [KoreAccordion](ui/accordion.md).

| Con Livewire | Con Vue |
|---|---|
| `<x-kore::accordion.item>` | `<KoreAccordionItem>` |
| `wire:model` en un solo sentido, como cadena JSON | `v-model` en los dos sentidos, con el `id` o un array |

Además, los títulos son encabezados, el contenido puede ser `lazy` y lo cerrado queda fuera del tabulador. El panel mide 4 px más: es lo que necesita el anillo de foco de su primera línea para no cortarse.

## KoreAlert

Documento: [KoreAlert](ui/alert.md).

| Con Livewire | Con Vue |
|---|---|
| El slot `iconSlot` | El slot `icon` |
| Una alerta cerrada no se puede reabrir | `v-model:open` |

Además, `timeout` espera mientras se tenga el ratón encima o el foco dentro, y el slot `action` recibe `close`.

## KoreAvatar

Documento: [KoreAvatar](ui/avatar.md).

| Con Livewire | Con Vue |
|---|---|
| El `size` del grupo solo decide el solapamiento | Es también el de sus avatares |
| El slot `overflow` para el recuento | `items`, `max` y `total` lo calculan; el slot sigue estando |

Además, `alt` y `color`, y una imagen que no carga deja paso a las iniciales.

## KoreBadge

Documento: [KoreBadge](ui/badge.md).

| Con Livewire | Con Vue |
|---|---|
| `label` se ignora con `dot` | `label` es su nombre para lectores de pantalla |

Además, `max` escribe `99+`.

## KoreBoolean

Documento: [KoreBoolean](ui/boolean.md).

| Con Livewire | Con Vue |
|---|---|
| `value` es `false` si no se pasa | `value` es obligatorio, y `null` es «sin valor» |

Además, `showLabel` escribe el texto al lado.

## KoreBreadcrumbs

Documento: [KoreBreadcrumbs](ui/breadcrumbs.md).

| Con Livewire | Con Vue |
|---|---|
| `Kore::breadcrumbs()->for(...)` en PHP, por nombre de ruta | Las migas llegan como datos en `items`: desde el servidor o calculadas en el layout |
| `separator="icon:slash"` | `:separator="Slash"` |
| `'url' => …` | `href`, o `url` |
| `tooltip` necesita una directiva tuya | Es un `KoreTooltip` |

Además, el botón de los puntos mide 24 px (en kore-ui, 20) y hay slot `item`.

## KoreButton y KoreButtonGroup

Documentos: [KoreButton](ui/button.md) y [KoreButtonGroup](ui/button-group.md).

| Con Livewire | Con Vue |
|---|---|
| `wire:navigate` | `href`, con `createKoreUi({ link: Link })` |
| `wire:loading` | `:loading`, o `action` con una promesa |
| La variante `link` pinta `success`, `warning` e `info` como `primary` | Tiene los seis colores |
| `aria-label` en `button-group` | `label` |

Además, `as`, los slots de icono y `orientation="vertical"`. Un enlace deshabilitado o en carga tampoco navega con el teclado.
