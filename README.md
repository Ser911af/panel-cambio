# Panel de cambio

Página ancha para mirar cómo cambia un territorio desde 1984 con fotos satelitales gratuitas. La película une **Sentinel-2** (desde 2017, 10 m) y **Landsat Collection 2 Level-2** (desde 1984, 30 m): un día, una foto, y si ese día hay las dos, se queda Sentinel-2. Cada foto es un recorte alrededor del punto y lleva escrita la fecha y el satélite.

Junto a la foto va la lluvia y la temperatura del día (Open-Meteo) y, en la costa, la ola máxima del tramo reciente. Un día sin dato dice «sin dato», nunca un cero inventado.

## Abrir

```bash
python -m http.server 8765
```

Entra a http://127.0.0.1:8765. En línea: https://panel.sergioandreslopez.com No hay build ni dependencias: es HTML, CSS y JavaScript que consultan servicios públicos desde el navegador (Microsoft Planetary Computer y Open-Meteo), sin claves.

## Territorios

- **Riohacha y la costa** (La Guajira). La película empieza en 1984. Situaciones como Orilla y Manglar solo existen aquí.
- **Medellín y el Valle de Aburrá**, de Caldas a Barbosa. Abre en Inundación. La película empieza en 1986.
- **Cerrejón** (Albania, Barrancas y Hatonuevo). Abre en Suelo abierto y muestra los tajos. La película empieza en 1984.

## Cómo se usa

- Toca o arrastra sobre la línea de tiempo del archivo: cada marca es una foto en su fecha real. También funcionan las flechas del teclado.
- **Reproducir** muestra la foto anterior a la izquierda y la siguiente a la derecha. La tarjeta de la derecha se queda quieta mientras corre y, al pausar, vuelve a la lectura de ese día.
- **Última foto** salta a la foto más reciente que cubre el encuadre sin nube.

## Qué fotos entran

- **Mismo encuadre para todas**, en proporción 3:2: unos 10 km de ancho en Medellín y Riohacha, unos 16 km en el Cerrejón. Si una escena no cubre el encuadre completo, ese día se salta; nunca se hace zoom para rellenar.
- **Sin nube sobre el encuadre.** El filtro del catálogo (menos de 25 % de nube) mide la escena entera, de unos 180 km. Por eso además se lee la máscara de nubes de cada imagen (`qa_pixel` en Landsat, `SCL` en Sentinel-2) y el brillo en cinco puntos del encuadre. Si hay nube en dos o más, la foto no entra.
- **Sin Landsat 7 desde el 31 de mayo de 2003.** Ese día falló su corrector de líneas de barrido (SLC) y desde entonces sus fotos traen franjas vacías en diagonal. Entre 2003 y 2013 solo Landsat 5 aporta fotos limpias, así que esos años tienen pocas imágenes; la línea de tiempo lo marca.
- **Sin escenas Landsat de Tier 2**, que son las que no se pudieron ubicar bien, casi siempre por nube.

## Lo que la página no hace

- No calcula hectáreas, toneladas, verdor, agua ni retroceso de orilla. La foto se mira, no se mide.
- Una pareja de satélites distintos (Landsat junto a Sentinel-2) puede verse de otro color aunque el suelo no haya cambiado. Por eso el satélite va escrito en cada foto.
- La foto de Landsat usa un estirado fijo para verse en pantalla; no es una medida.

El plan de construcción y las decisiones están en `PLAN.md` (la sección 17 describe la película con Landsat).
