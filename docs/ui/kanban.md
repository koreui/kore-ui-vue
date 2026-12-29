# KoreKanban

Tablero de columnas con tarjetas que se arrastran para reordenarlas o cambiarlas de columna. Sirve para los estados de un proceso: tareas, ventas o aprobaciones.

## Uso básico

```vue
<script setup lang="ts">
import { KoreKanban, type KoreKanbanCard, type KoreKanbanColumn } from '@kore-ui/vue';
import { ref } from 'vue';

const columnas: KoreKanbanColumn[] = [
    { id: 'todo', label: 'Por hacer', color: 'info' },
    { id: 'doing', label: 'En curso', color: 'warning' },
    { id: 'done', label: 'Hecho', color: 'success' },
];
const tarjetas = ref<KoreKanbanCard[]>([
    { id: 1, column: 'todo', title: 'Diseñar el esquema de datos', badge: 'Backend' },
    { id: 2, column: 'doing', title: 'Migrar autenticación', description: 'Con dos factores' },
]);
</script>

<template>
    <KoreKanban v-model:cards="tarjetas" :columns="columnas" />
</template>
```

Las tarjetas son una sola lista, y cada una dice en qué columna está. Al soltar una, `v-model:cards` recibe una lista nueva, con la tarjeta en su columna y en su orden; la que pasas no se modifica.

## Columnas

`columns` es una lista, en el orden en que se pintan.

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `id` | `string \| number` | obligatoria | La identifica. Es el valor que llevan sus tarjetas |
| `label` | `string` | — | El título. Si falta, el `id` |
| `color` | `KoreTone` | — | El punto de la cabecera: `primary`, `secondary`, `success`, `warning`, `destructive`, `info` o `muted`. Sin color no hay punto |
| `max` | `number` | — | Con tantas tarjetas no admite más. La cabecera enseña «3 / 5» |
| `disabled` | `boolean` | `false` | No se mueve nada de ella ni a ella |

## Tarjetas

`cards` es una lista plana. Dentro de cada columna se respeta su orden.

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `id` | `string \| number` | obligatoria | La identifica. No se repite en todo el tablero |
| `column` | `string \| number` | obligatoria | El `id` de su columna |
| `title` | `string` | — | El título. También es como la nombra un lector de pantalla |
| `description` | `string` | — | El texto de debajo |
| `badge` | `string` | — | Una etiqueta |
| `badgeColor` | `KoreTone` | `muted` | Su color |

Puede llevar más datos, con el tipo que quieras: llegan igual al slot y a los eventos. Si los tuyos se llaman de otra manera, no hace falta convertirlos:

```vue
<KoreKanban v-model:cards="tareas" :columns="columnas" card-column="estado" card-label="nombre" />
```

Una tarjeta cuya columna no existe no se ve.

## Tarjeta personalizada

El slot `card` sustituye el contenido, y la caja, el arrastre y el asa siguen siendo del tablero:

```vue
<KoreKanban v-model:cards="tareas" :columns="columnas">
    <template #card="{ card }">
        <div class="flex items-center gap-2">
            <KoreAvatar :name="card.responsable" size="sm" />
            <span class="text-sm">{{ card.title }}</span>
        </div>
    </template>
</KoreKanban>
```

Los botones, enlaces y campos de dentro funcionan: pulsarlos no arrastra la tarjeta. Para que solo se arrastre desde el asa, `handle`.

## Qué se puede mover

`max` y `disabled` son de la columna. Para una regla que dependa de la tarjeta, `can-move`:

```vue
<KoreKanban
    v-model:cards="tareas"
    :columns="columnas"
    :can-move="(tarea, columna) => columna.id !== 'done' || tarea.revisada"
/>
```

Una columna que no admite la tarjeta la rechaza mientras se arrastra, y con el teclado se salta. Son comodidades del navegador: el servidor tiene que comprobarlo también.

## Guardar los cambios

`action` recibe cada movimiento y lo guarda. Si devuelve una promesa que falla, la tarjeta vuelve a su sitio y llega `action-error`.

```vue
<script setup lang="ts">
import { router } from '@inertiajs/vue3';
import { KoreKanban, useToast, type KoreKanbanColumn, type KoreKanbanMove } from '@kore-ui/vue';
import { visitAsync } from '@kore-ui/vue/inertia';
import { ref, watch } from 'vue';

interface Tarea {
    id: number;
    titulo: string;
    columna: string;
}

const props = defineProps<{ tareas: Tarea[]; columnas: KoreKanbanColumn[] }>();
const tarjetas = ref(props.tareas);
watch(() => props.tareas, (tareas) => (tarjetas.value = tareas));

const toast = useToast();

const guardar = ({ card, column, position }: KoreKanbanMove<Tarea>) =>
    visitAsync((callbacks) =>
        router.patch(`/tareas/${card.id}`, { columna: column, posicion: position }, { async: true, preserveScroll: true, preserveState: true, ...callbacks }),
    );
</script>

<template>
    <KoreKanban
        v-model:cards="tarjetas"
        :columns="columnas"
        card-column="columna"
        card-label="titulo"
        :action="guardar"
        @action-error="toast.error('No se pudo mover la tarjeta')"
    />
</template>
```

`async: true` es necesario con Inertia: sin él, cualquier otra visita cancelaría la que está guardando. [`visitAsync()`](../getting-started.md#esperar-a-una-visita-de-inertia) convierte la visita en una promesa.

Qué ocurre al soltar una tarjeta:

1. El tablero la enseña ya en su sitio nuevo, sin esperar al servidor, y emite `moved`.
2. Llama a `action`. Con varios movimientos seguidos, de uno en uno y en orden: el siguiente espera a que acabe el anterior.
3. Si falla, la tarjeta vuelve a donde la tiene el servidor, salvo que se haya movido otra vez después: entonces decide el último cambio.

`action` y `moved` reciben el mismo objeto, `KoreKanbanMove`:

| Clave | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `card` | `T` | — | La tarjeta, ya con su columna nueva |
| `column` | `string \| number` | — | La columna a la que llega |
| `position` | `number` | — | Su posición dentro de la columna, desde 0 |
| `fromColumn` | `string \| number` | — | La columna de la que sale. Es la misma si solo cambia de orden |
| `fromPosition` | `number` | — | La posición que tenía |

## Guardar en Rust

Solo llega la posición de la tarjeta movida: recolocar las demás de la columna es cosa del servidor. En una transacción, para que dos personas a la vez no dejen dos tarjetas en el mismo sitio:

```rust
use laravel::db;
use laravel::inertia::{self, Page, props};
use laravel::model::{model, update};
use laravel::prelude::*;

#[model]
pub struct Tarea {
    pub id: i64,
    pub titulo: String,
    pub columna: String,
    pub posicion: i64,
}

#[laravel::input]
#[validate(authenticated)]
pub struct Movimiento {
    #[validate(required, one_of(["todo", "doing", "done"]))]
    columna: String,
    #[validate(min_value(0))]
    posicion: i64,
}

pub async fn index() -> laravel::Result<Page> {
    let tareas = Tarea::query().order_by(Tarea::posicion).get().await?;
    Ok(inertia::render("tareas/Index", props! { tareas }))
}

pub async fn update(Params(id): Params<i64>, Valid(datos): Valid<Movimiento>) -> laravel::Result<Redirect> {
    db::transaction(async |_| {
        let mut tarea = Tarea::query().lock_for_update().find_or_fail(id).await?;
        // Las demás de la columna, en su orden.
        let mut otras = Tarea::query()
            .filter(Tarea::columna.eq(&datos.columna))
            .filter(Tarea::id.ne(id))
            .order_by(Tarea::posicion)
            .lock_for_update()
            .get()
            .await?;

        update!(tarea { columna: &datos.columna, posicion: datos.posicion }).await?;
        // Las que quedan detrás bajan una posición.
        for (i, otra) in (0..).zip(&mut otras) {
            let posicion = if i < datos.posicion { i } else { i + 1 };
            if otra.posicion != posicion {
                update!(otra { posicion }).await?;
            }
        }
        Ok(())
    })
    .await?;

    Ok(Redirect::back())
}
```

Si la validación falla, Inertia devuelve los errores, `visitAsync()` falla y la tarjeta vuelve. El primero de los mensajes llega a `action-error` en `error.message`.

## Tamaño

Las columnas miden `column-width` y no se encogen: si no caben, el tablero se desplaza a los lados sin ensanchar la página. Cada una ocupa como mucho el 70 % del alto de la ventana y se desplaza a partir de ahí.

El ancho de todos los tableros se cambia con `createKoreUi({ ui: { kanban: { columnWidth: '20rem' } } })`.

## Props

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `columns` | `KoreKanbanColumn[]` | obligatoria | Las columnas |
| `v-model:cards` | `T[]` | `[]` | Las tarjetas de todas las columnas, en orden |
| `cardKey` | `string` | `id` | En qué propiedad está lo que identifica a una tarjeta |
| `cardColumn` | `string` | `column` | En cuál, su columna |
| `cardLabel` | `string` | `title` | En cuál, su título |
| `action` | `(move: KoreKanbanMove<T>) => unknown` | — | Guarda el cambio. Si falla, la tarjeta vuelve a su sitio |
| `canMove` | `(card: T, column) => boolean` | — | Si una tarjeta puede ir a una columna |
| `handle` | `boolean` | `false` | Arrastrar solo desde el asa, que se ve siempre |
| `disabled` | `boolean` | `false` | No se mueve nada |
| `columnWidth` | `string` | — | El ancho de cada columna. Sin ella, el de `ui.kanban.columnWidth`, `18rem` |
| `animated` | `boolean` | `true` | `false` apaga el [movimiento](../theme/motion.md) |

## Slots

| Slot | Datos | Qué cambia |
|---|---|---|
| `card` | `{ card, column, index }` | El contenido de una tarjeta |
| `column` | `{ column, count }` | La cabecera de una columna |
| `empty` | `{ column }` | Lo que se ve en una columna sin tarjetas |
| `footer` | `{ column, count }` | Lo que va debajo de las tarjetas, como un botón de añadir |

## Eventos

| Evento | Datos | Cuándo |
|---|---|---|
| `update:cards` | `T[]` | Al cambiar una tarjeta de sitio, y al volver a él si no se pudo guardar |
| `moved` | `KoreKanbanMove<T>` | Al soltar una tarjeta en otro sitio, antes de guardar |
| `action-error` | `error`, `KoreKanbanMove<T>` | Cuando `action` falla. Si no lo escuchas, el error sale en la consola |

## Teclado

Cada tarjeta tiene un asa, que se ve al recibir el foco.

| Tecla | Qué hace |
|---|---|
| Arriba y abajo | La mueve un puesto |
| Inicio y Fin | La lleva al principio o al final de la columna |
| Izquierda y derecha | La pasa a la columna de al lado. Una llena o que no la admite se salta |

Con el ratón se arrastra desde cualquier parte, y Escape lo cancela. Con el dedo, manteniendo pulsado, para que deslizar siga desplazando la página; con `handle`, al momento desde el asa.

## Accesibilidad

- Cada columna es una región con su título como nombre, y sus tarjetas, una lista: un lector de pantalla dice en qué columna está y cuántas hay.
- El asa se anuncia con el nombre de la tarjeta, y cada movimiento, con la columna y la posición a las que llega.
- Si una tarjeta vuelve a su sitio porque no se pudo guardar, el foco vuelve con ella.
