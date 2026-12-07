# Panel de cambio

Página ancha para mirar cómo cambia un territorio desde 1984 con fotos satelitales gratuitas. La película une **Sentinel-2** (desde 2017, 10 m) y **Landsat Collection 2 Level-2** (desde 1984, 30 m): un día, una foto, y si ese día hay las dos, se queda Sentinel-2. Cada foto es un recorte alrededor del punto y lleva escrita la fecha y el satélite.

Junto a la foto va la lluvia y la temperatura del día (Open-Meteo) y, en la costa, la ola máxima del tramo reciente. Un día sin dato dice «sin dato», nunca un cero inventado.

## Abrir

```bash
python -m http.server 8765
```

Entra a http://127.0.0.1:8765. No hay build ni dependencias: es HTML, CSS y JavaScript que consultan servicios públicos desde el navegador (Microsoft Planetary Computer y Open-Meteo), sin claves.

## Territorios

- **Riohacha y la costa** (La Guajira). La película empieza en 1984. Situaciones como Orilla y Manglar solo existen aquí.
- **Medellín y el Valle de Aburrá**, de Caldas a Barbosa. Abre en Inundación. La película empieza en 1986.
- **Cerrejón** (Albania, Barrancas y Hatonuevo). Abre en Suelo abierto y muestra los tajos. La película empieza en 1984.

## Cómo se usa

- Toca un día de la franja de abajo, o usa las flechas del teclado.
- **Reproducir** muestra la foto anterior a la izquierda y la siguiente a la derecha. La tarjeta de la derecha se queda quieta mientras corre y, al pausar, vuelve a la lectura de ese día.
- **Último día claro** salta a la foto más reciente.

## Lo que la página no hace

- No calcula hectáreas, toneladas, verdor, agua ni retroceso de orilla. La foto se mira, no se mide.
- Una pareja de satélites distintos (Landsat junto a Sentinel-2) puede verse de otro color aunque el suelo no haya cambiado. Por eso el satélite va escrito en cada foto.
- La foto de Landsat usa un estirado fijo para verse en pantalla; no es una medida.

El plan de construcción y las decisiones están en `PLAN.md` (la sección 17 describe la película con Landsat).
