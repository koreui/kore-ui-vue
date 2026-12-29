# KoreAvatar

Imagen de un usuario o entidad. Sin imagen muestra las iniciales del nombre o un icono; admite un indicador de presencia y agrupación con `KoreAvatarGroup`.

## Uso básico

```vue
<script setup lang="ts">
import { KoreAvatar } from '@kore-ui/vue';
</script>

<template>
    <KoreAvatar src="https://i.pravatar.cc/150?u=1" name="Juan Pérez" />
    <KoreAvatar name="María García" />
    <KoreAvatar />
</template>
```

Se pinta lo primero que haya: la imagen (`src`), las iniciales de `name` o el icono. Si la imagen no carga, se pintan las iniciales.

## Tamaños y formas

`size` es `xs` (24 px), `sm` (32), `md` (40), `lg` (48) o `xl` (64). `shape` es `circle` o `square`; la de fábrica se cambia en `createKoreUi({ ui: { avatar: { shape: 'square' } } })`.

## Iniciales e icono

Las iniciales son la de la primera palabra de `name` y la de la última. El color se calcula a partir del nombre, así que un mismo nombre tiene siempre el mismo; `color` lo fija. Sin imagen ni nombre sale un icono de persona, o el de `icon`. El slot por defecto sustituye a las iniciales:

```vue
<KoreAvatar color="muted">+3</KoreAvatar>
```

## Texto alternativo

El texto alternativo es `name`. Con `alt` se cambia, y con `alt=""` la imagen queda como decorativa, para cuando el nombre ya está escrito al lado.

## Presencia

`presence` añade un punto: `online`, `busy`, `away` u `offline`. `presencePulse` lo anima cuando es `online`.

```vue
<KoreAvatar name="Lucía" presence="online" presence-pulse />
```

## Grupo

`KoreAvatarGroup` solapa los avatares. Su `size` y su `shape` son los de todos, salvo el avatar que diga los suyos. Con `items` pinta la lista, y `max` limita cuántos se ven: los demás se cuentan en un `+N`. `total` es el número real cuando `items` no los trae todos.

```vue
<KoreAvatarGroup :items="usuarios" :max="3" :total="24" label="Participantes" />

<KoreAvatarGroup size="lg">
    <KoreAvatar name="Juan Pérez" />
    <KoreAvatar name="María García" />
</KoreAvatarGroup>
```

El slot `overflow` sustituye al `+N` y recibe `count`. Sin `items`, el grupo no cuenta nada y `overflow` se pinta siempre que se le pase.

## Props

### KoreAvatar

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `src` | `string \| null` | — | Dirección de la imagen |
| `name` | `string` | — | De él salen las iniciales, el color y el texto alternativo |
| `alt` | `string` | — | Otro texto alternativo. Sin él, `name` |
| `icon` | `Component \| string` | — | Icono cuando no hay imagen ni nombre. Sin él, el de una persona |
| `size` | `xs \| sm \| md \| lg \| xl` | — | Tamaño. Sin él, el del grupo, o `md` |
| `shape` | `circle \| square` | — | Forma. Sin ella, la del grupo o `ui.avatar.shape`, que de fábrica es `circle` |
| `color` | `primary \| success \| warning \| destructive \| info \| muted` | — | Color de las iniciales. Sin él, uno fijo por nombre |
| `presence` | `online \| offline \| busy \| away` | — | Punto de estado |
| `presencePulse` | `boolean` | `false` | Anima el punto cuando `presence` es `online` |

### KoreAvatarGroup

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `size` | `xs \| sm \| md \| lg \| xl` | `md` | El de los avatares del grupo, y cuánto se solapan |
| `shape` | `circle \| square` | — | La de los avatares del grupo |
| `items` | `KoreAvatarItem[]` | — | Lista de `{ name, src }` |
| `max` | `number` | — | Cuántos de `items` se ven |
| `total` | `number` | — | Cuántos hay en realidad |
| `label` | `string` | — | Nombre del grupo para lectores de pantalla |

## Slots

De `KoreAvatarGroup`:

| Slot | Descripción |
|---|---|
| `default` | Avatares, detrás de los de `items` |
| `overflow` | En el lugar del `+N`. Recibe `count` |

El slot por defecto de `KoreAvatar` sustituye a las iniciales o al icono.

## Accesibilidad

- El texto alternativo es `alt` o `name`. Sin ninguno, la imagen lleva `alt=""` y un lector de pantalla la ignora.
- El punto de presencia lleva un texto oculto con el estado, del idioma de la aplicación: no depende solo del color.
- El grupo es un `role="group"`; con `label` tiene nombre.
