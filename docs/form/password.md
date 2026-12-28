# KorePassword

```vue
<KorePassword v-model="form.password" name="password" label="Contraseña" :icon="Lock" />
<KorePassword v-model="form.password" name="password" label="Contraseña nueva" strength :min-length="12" />
```

## Props

Las comunes a todos los campos están en [input](input.md).

| Prop | Tipo | De fábrica | Descripción |
|---|---|---|---|
| `icon` | componente o `string` | — | Icono a la izquierda |
| `toggleable` | `boolean` | `true` | Botón para verla. Sale de `form.password.toggleable` |
| `strength` | `boolean` | `false` | Medidor de seguridad. Sale de `form.password.strength` |
| `minLength` | `number` | `8` | Longitud que pide el medidor. Sale de `form.password.minLength` |
| `showRules` | `boolean` | `true` | Lista de reglas bajo el medidor |
| `rules` | `KorePasswordRule[]` | cinco reglas | Reglas propias |

Desde una ref: `focus()`, `select()`, `level` (de 0 a 4) y `valid` (se cumplen todas).

## Medidor

Sale al empezar a escribir. Mide longitud, mayúscula, minúscula, número y carácter especial, y el nivel depende de cuántas se cumplen: una, «Débil»; dos, «Regular»; tres, «Buena»; cuatro o cinco, «Fuerte». Es una ayuda: la validación que cuenta es la del servidor.

```vue
<KorePassword
    v-model="form.password"
    label="Contraseña"
    strength
    :rules="[
        { id: 'largo', label: 'Al menos 12 caracteres', test: (v) => v.length >= 12 },
        { id: 'empresa', label: 'Sin el nombre de la empresa', test: (v) => !/acme/i.test(v) },
    ]"
/>
```

## Novedades frente a kore-ui

- Reglas propias, y `level` y `valid` desde una ref.
- Aviso de Bloq Mayús activado.
- `autocomplete` es `new-password` con medidor y `current-password` sin él, para que el gestor de contraseñas proponga una o rellene la guardada. Se puede cambiar.
- El lector de pantalla oye el nivel, y las reglas con su estado describen el campo.

## Diferencias con el original

- «ñ» y «Á» cuentan como letras, igual que en la regla `Password` de Laravel; el original las contaba como símbolos.
- El tercer nivel es azul (`info`) y no amarillo: los colores salen del tema.
