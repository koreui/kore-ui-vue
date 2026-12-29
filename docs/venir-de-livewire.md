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

## KoreTable

Documento: [KoreTable y KorePagination](ui/table.md).

| Con Livewire | Con Vue |
|---|---|
| `:rows="$clientes->items()" :paginator="$clientes"` | `:paginator="clientes"`: las filas salen de él |
| `<x-slot:cell-user-name>`, igual en todas las filas | `#cell-user.name="{ row, value }"`, con la fila |
| `table.header`, `table.row`, `table.cell` y `table.empty` sueltos | Los slots `cell-<key>`, `header-<key>` y `empty`. No hay subcomponentes |
| `table.pagination` | `KorePagination` |
| `:responsive="false"` | No existe: el desplazamiento a los lados está siempre |
| `datatable.density`, para las dos tablas | `ui.table.density` para esta y `datatable.density` para `KoreDataTable` |

Además, las cabeceras ordenan con `v-model:sort`, las columnas tienen `format`, `width`, `wrap` y `class`, y la cabecera se queda fija con `sticky-header`.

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

## Gráficos

Documento: [KoreChart](chart/chart.md), con uno por marca.

| Con Livewire | Con Vue |
|---|---|
| `<x-kore::chart.bar y="total" />` | `<KoreChartBar y="total" />` |
| `<x-kore::chart.legend />` y `<x-kore::chart.tooltip />` | Lo mismo, o las props `legend` y `tooltip` del gráfico |
| `<x-kore::chart.axis-y format="currency" />` | Lo mismo, o la prop `format` del gráfico |
| La moneda es el euro | La de `form.number`, que de fábrica es `USD`. Se cambia en `chart.currency` |
| `chart.format`, con los separadores a mano | Los de cada idioma: `chart.locale`, unas opciones de `Intl.NumberFormat` o una función |
| `compact` escribe `12k` | Lo escribe como cada idioma: `12 mil` en español y `12K` en inglés |
| `call` en los datos en directo, con un método del componente | `load`, con una función |
| `wire:model` en la ventana del zoom | No hace falta: el zoom ocurre en el navegador. `v-model:window` es para leerla o compartirla |
| `chart.donut_highlight`, `chart.funnel_highlight` | `chart.highlight`, para los dos |
| `max-gap` como número, en segundos | Como número, en milisegundos. Con unidad es igual: `2d` |
| Una excepción si se mezcla un donut con una línea, si un color está mal escrito o con una novena serie | Un aviso en la consola, y se pinta lo que se puede |

- La geometría se calcula en TypeScript y no en PHP: en el servidor con SSR y en el navegador. El resultado es el mismo.
- Un gráfico tumbado también tiene tooltip.
- Con todas las series apagadas quedan los ejes, y no el mensaje de sin datos.
- Un donut junta en «Otros» lo que pasa de `max` porciones.
- Son nuevos `KoreChartScatter`, `KoreChartReference`, la prop `marks`, `@select`, los gráficos sincronizados con `v-model:active`, el teclado y la rueda.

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
