# Plan: la página ancha del panel de cambio

Documento para implementar sin depender de la conversación. El trabajo vive en `C:\Users\Usuario\projects\panel-cambio`. No se mezcla con el control de gastos ni con el repositorio de la mina.

Fecha de referencia de las pruebas ya hechas: 3 de diciembre de 2026.

## 1. Qué va a ser

Una página ancha para seguir un territorio a lo largo de los días. El lugar ocupa la pantalla. El tiempo corre abajo, como una película de 60 días. Cada situación (bosque, inundación, orilla, fuego…) cambia la lectura de esa película. No abre otra tarjeta.

Hoy el panel es un encabezado, cuatro cifras y nueve tarjetas con una línea minúscula. Eso se reemplaza. Se conservan los datos, los dos territorios, los textos de cada situación y la paleta.

## 2. Qué ya existe y se reutiliza

Archivos actuales:

- `index.html`, `panel.css`, `panel.js`
- Sin dependencias, sin build. Se abre con `python -m http.server`.
- Tipografía: Big Shoulders Display para títulos, Atkinson Hyperlegible para texto, DM Mono para cifras.
- Colores: fondo papel `#d7dfd4`, banda tinta `#17211c`, agua `#8fd0c6` / `#0e6b62`, arena `#e0b15a`, fuego `#c2410c`.

Datos que ya responden desde el navegador:

- Lluvia y temperatura: Open-Meteo.
- Ola, solo en la costa: Open-Meteo Marine.
- Pasadas ópticas: `POST https://planetarycomputer.microsoft.com/api/stac/v1/search` colección `sentinel-2-l2a`.
- Pasadas de radar: la misma búsqueda, colección `sentinel-1-grd`.
- Vista previa de una escena, comprobada el 3 de diciembre de 2026: `GET` a `https://planetarycomputer.microsoft.com/api/data/v1/item/preview.png` devuelve un PNG. Un `HEAD` responde 405; hay que usar `GET` o poner la URL en un `<img>`.

Territorios ya definidos en `panel.js`:

| id | Punto ancla | Rectángulo de búsqueda (oeste, sur, este, norte) | Ola |
|---|---|---|---|
| `riohacha` | 11.5444, −72.9072 | −73.15, 11.40, −72.70, 11.70 | sí |
| `medellin` | 6.2442, −75.5812 | −75.72, 6.09, −75.45, 6.48 | no |

El rectángulo de Medellín cubre el Valle de Aburrá, de Caldas a Barbosa. No cubre el embalse La Fe ni Riogrande II.

Umbral ya usado: un día óptico cuenta como despejado si la nube del ítem elegido es menor de 25%.

## 3. Decisiones que este plan cierra

1. La página muestra una situación a la vez, sobre una película común. Las nueve situaciones siguen existiendo.
2. La película dura 60 días, terminando hoy en hora de Bogotá.
3. La foto es un recorte alrededor del punto ancla, no el valle entero ni el tile crudo.
4. No se calcula verdor, agua ni línea de costa en el navegador. La foto se mira. El número de cambio queda para una fase posterior, en Python, y la página funciona sin él.
5. Se sigue en HTML, CSS y JavaScript puros. Sin framework, sin bundler, sin mapa.
6. No arranca sola. Reproducir es una acción de la persona.
7. Al cambiar de territorio, si la situación activa no corre ahí, se salta a la situación por defecto.
8. Situación por defecto: Inundación en Medellín, Orilla en Riohacha.

## 4. Qué queda fuera

- NASA FIRMS y puntos de calor. Hace falta una clave y no va en el cliente.
- Mosaico de todo el valle en una sola imagen.
- Mapa con municipios, río o quebradas.
- CoastSat, NDVI, NDWI, línea de arena calculada.
- Cuentas, base de datos, servidor propio, despliegue.
- Datos inventados para rellenar días sin medición.
- Commit o push, salvo que se pida aparte.

## 5. Las nueve situaciones

Estados: `si` corre, `parcial` corre con un límite dicho en el texto, `no` no se puede elegir.

| id | Título | Serie que acompaña | Riohacha | Medellín |
|---|---|---|---|---|
| `bosque` | Bosque y rastrojo | lluvia | si | si |
| `sequia` | Sed de la vegetación | temperatura | si | parcial |
| `manglar` | Manglar | ola | parcial | no |
| `agua` | Cuerpos de agua | lluvia | si | si |
| `inundacion` | Inundación | lluvia | parcial | si |
| `cultivo` | Cultivo | lluvia | parcial | parcial |
| `suelo` | Suelo abierto | lluvia | parcial | si |
| `fuego` | Fuego | lluvia | si | si |
| `orilla` | Orilla | ola | si | no |

Los textos largos de cada celda ya están en `stations` dentro de `panel.js`. Se conservan como explicación fija de la situación. No se reescriben en esta página. La lectura del día es otra frase, armada con las cifras de ese día (sección 9).

## 6. La página

Ocupa el ancho de la ventana. El tope de lectura cómoda del escenario es 1440 px, centrado. Por debajo de 800 px se apila.

```
[ Panel de cambio ]  [ Riohacha | Medellín ]     [ Reproducir ]  [ Último día claro ]

+------------------------------------------------+----------------------+
|                                                |  12 de noviembre     |
|           foto del día, o el vacío             |  Inundación          |
|           si ese día no hubo foto              |  cifras del día      |
|                                                |  frase del día       |
|                                                |  explicación fija    |
+------------------------------------------------+----------------------+

  |||||  barras de 60 días, el día activo marcado  |||||

  Bosque   Sed   Manglar   Agua   Inundación   Cultivo   Suelo   Fuego   Orilla
```

Zonas:

1. **Barra superior.** Nombre del panel, los dos territorios, Reproducir, Último día claro.
2. **Escenario.** Imagen a la izquierda, lectura a la derecha. En pantalla angosta, imagen arriba y lectura abajo.
3. **Película.** 60 columnas del mismo ancho. Clic en un día lo elige. El día activo se distingue por posición, no solo por color.
4. **Fila de situaciones.** Botones de texto. La activa va marcada. Las que están en `no` para ese territorio van deshabilitadas, con el motivo en el `title` y también escrito si reciben foco.

Al abrir, el territorio es Medellín, la situación es Inundación y el día es el último de la película (hoy). Si hoy está nublado, el escenario lo dice. No salta solo al último día claro: para eso está el botón.

## 7. Estado de la página

Un solo objeto, dueño de todo el redibujado:

- `territoryId`
- `stationId`
- `dayIndex` de 0 a 59
- `playing` verdadero o falso
- `pack` con el resultado de las consultas, o nulo mientras carga
- `token` de la consulta vigente, para ignorar respuestas viejas al cambiar de territorio

Cambiar territorio pone `playing` en falso, vacía `pack`, pide datos nuevos y, si la situación no corre, la sustituye por la por defecto. El día vuelve a hoy.

Cambiar situación no vuelve a pedir satélite ni clima. Solo redibuja la lectura y cuál botón está activo.

## 8. Datos

Todas las fechas de la película y de las series se nombran en calendario de Bogotá (`America/Bogota`, `en-CA` para la clave `AAAA-MM-DD`).

### 8.1 Clima de 60 días

Dejar de usar `past_days=21` del pronóstico. Pedir el archivo:

`https://archive-api.open-meteo.com/v1/archive?latitude={lat}&longitude={lon}&start_date={primer día}&end_date={hoy}&daily=precipitation_sum,temperature_2m_max,temperature_2m_min,wind_speed_10m_max&timezone=America/Bogota`

Comprobado el 3 de diciembre de 2026: devuelve los 60 días pedidos.

Para Riohacha, la ola va aparte:

`https://marine-api.open-meteo.com/v1/marine?latitude={lat}&longitude={lon}&daily=wave_height_max,wave_period_max&timezone=America/Bogota&past_days=60&forecast_days=1`

Comprobado: devuelve 61 días (60 hacia atrás más hoy). Recortar al rango de la película por fecha. Medellín no llama a este endpoint.

Si una fecha de la película no viene en la serie, ese día no tiene barra de lluvia y la lectura dice «sin dato de lluvia». No se rellena con cero.

### 8.2 Catálogo

Dos búsquedas, en paralelo con el clima:

```json
{
  "collections": ["sentinel-2-l2a"],
  "bbox": [oeste, sur, este, norte],
  "datetime": "{primer día}T00:00:00Z/{hoy}T23:59:59Z",
  "limit": 100,
  "sortby": [{ "field": "datetime", "direction": "desc" }]
}
```

La de radar usa `sentinel-1-grd` y el mismo cuerpo.

Si la respuesta trae `links` con `rel: next`, seguir hasta cubrir el rango o hasta 4 páginas. Parar antes si una página trae menos de 100. Si se corta por el tope, la lectura puede decir que alguna pasada antigua pudo quedar fuera. No ocultar ese corte.

Un ítem cae en el día de Bogotá de `properties.datetime`.

### 8.3 Elegir la escena de un día

El rectángulo de búsqueda cruza varios tiles de Sentinel-2. Pedir la vista previa de un tile con un recorte que se sale del tile devuelve media imagen negra. Eso se vio el 3 de diciembre de 2026 con el ítem `S2C_MSIL2A_20261126T153621_R068_T18NVM_20261126T201103` y el recorte `−75.65, 6.15, −75.50, 6.35`.

Regla:

1. Del día, quedarse con los ítems cuyo `bbox` contiene el punto ancla.
2. Entre esos, el de menor `eo:cloud_cover`.
3. Armar una ventana centrada en el punto ancla que quepa entera dentro del `bbox` del ítem. Empezar con ±0,08 grados. Si no cabe, probar ±0,05 y ±0,03. Si ninguna cabe, ese día no tiene foto mostrable.
4. El día es despejado solo si ese ítem tiene nube menor de 25% y la ventana cupo. Un tile lejano y despejado no pinta el día de claro.
5. El radar del día existe si algún ítem de Sentinel-1 tiene `bbox` que contiene el punto ancla. El radar no tiene foto.

### 8.4 URL de la foto

Solo para días despejados con ventana válida:

El endpoint `preview.png` ignora `bbox` y devuelve el tile entero. El recorte va por la ruta de bbox:

```text
https://planetarycomputer.microsoft.com/api/data/v1/item/bbox/{oeste},{sur},{este},{norte}/1200x800.png
  ?collection=sentinel-2-l2a
  &item={id}
  &assets=visual
  &asset_bidx=visual|1,2,3
  &nodata=0
  &coord_crs=EPSG:4326
```

La ventana no se decide solo con el polígono del tile: el borde de la pasada deja un triángulo negro dentro de ese polígono. Antes de aceptar una ventana se leen las cuatro esquinas con `/item/point/{lon},{lat}`. Si alguna esquina no tiene suelo, se prueba una ventana más chica (±0,06, ±0,03, ±0,015, ±0,008).

Va en el `src` de una imagen. No hace falta CORS. No descargar el GeoTIFF.

Al terminar de armar `pack`, precargar como máximo las 15 fotos de días despejados, para que reproducir no espere la red en cada día. Si hay más de 15, precargar las 15 más recientes.

Si la imagen falla al cargar (`error` del elemento), el escenario pasa al estado de foto rota: se dice que la vista previa no cargó y se dejan las cifras del día. No se sustituye por otro dibujo.

## 9. Lectura del día

Siempre, en este orden:

1. Fecha en español, larga: «3 de diciembre de 2026».
2. Nombre de la situación y su sello: Sigue, A medias, No corre. No corre no debería verse, porque esa situación está deshabilitada.
3. Cifras presentes ese día, cada una con unidad: lluvia en mm, máxima en °C, ola en m si la situación usa ola y el territorio tiene mar, nube en % si hubo ítem sobre el punto, y «pasó el radar» o «sin radar».
4. Una frase del día, elegida por la tabla de abajo. No afirma que hubo tala, inundación, incendio o erosión. Dice qué se puede mirar y qué cifra acompaña.
5. Debajo, el texto fijo de `fits[territorio].text`, en un tono más quieto. Es el contexto, no la noticia del día.

Frases del día:

| Situación | Día despejado | Día sin foto |
|---|---|---|
| Bosque | Hay foto para mirar el verdor. La lluvia de este día fue {mm}. | Sin foto. La lluvia fue {mm}. El verdor no se puede leer. |
| Sed | Hay foto del día. La máxima fue {°C} y la lluvia {mm}. | Sin foto. Máxima {°C}, lluvia {mm}. |
| Manglar | Hay foto de la franja. La ola máxima fue {m}. | Sin foto. La ola máxima fue {m}. |
| Agua | Hay foto para mirar el agua. Llovió {mm}. | Sin foto. Llovió {mm}. El tamaño del agua no se ve. |
| Inundación | Hay foto. Llovió {mm}. Esta imagen todavía no mide si el agua se salió. | Sin foto. Llovió {mm}. El radar {pasó / no pasó} sobre el punto. |
| Cultivo | Hay foto del día. Llovió {mm}. | Sin foto. Llovió {mm}. |
| Suelo | Hay foto para mirar suelo abierto. Llovió {mm}. | Sin foto. Llovió {mm}. |
| Fuego | Hay foto. Llovió {mm}. El punto de calor de este día no está conectado. | Sin foto. Llovió {mm}. El punto de calor no está conectado. |
| Orilla | Hay foto de la costa. La ola máxima fue {m}. El retroceso de unos metros no se distingue aquí. | Sin foto. La ola máxima fue {m}. |

Si falta la lluvia o la ola, la frase omite esa cláusula y la cifra correspondiente dice «sin dato».

## 10. La película, dibujada

Cada día es un botón con nombre accesible: fecha, milímetros si hay, «despejado», «nublado» o «sin foto», y «con radar» si aplica.

Altura de la barra: proporción de la lluvia de ese día contra la lluvia máxima de la película. Sin dato, la columna queda en la línea base y no se dibuja como cero.

Color de la marca óptica, además del texto del nombre accesible:

- Despejado: agua `#8fd0c6`.
- Hubo foto pero nube de 25% o más: arena `#e0b15a`.
- Sin foto óptica: trazo tenue.

Si pasó el radar, un pie blanco de 4 px bajo la barra, separado de ella para que no lo tape. Esto corrige el pie que quedaba oculto detrás de la barra.

El día activo lleva un indicador de posición (una línea o un borde) visible también en blanco y negro.

Leyenda escrita bajo la película: despejado, nublado, radar, día elegido.

## 11. Reproducir

Fase 3. El intervalo es de 450 ms por día. Al llegar al último día, se detiene y el botón vuelve a decir Reproducir.

Reproducir desde el último día vuelve al día 0 y sigue. Reproducir desde un día intermedio sigue hacia adelante.

Pausa si la persona pulsa otra vez, cambia de territorio, o pulsa un día.

`prefers-reduced-motion: reduce`: el botón Reproducir no avanza solo. Sigue disponible Último día claro, el clic en la película y el teclado, de a un día.

Teclado, con foco en la página y no dentro de un campo de texto:

- Flecha derecha y flecha izquierda: un día.
- Inicio y Fin: primer y último día.
- Espacio: reproducir o pausar, salvo que el movimiento reducido esté activo; en ese caso Espacio lleva al día siguiente.

No se precarga ni se anima nada al abrir.

## 12. Archivos

Sin bundler. `index.html` carga los scripts en este orden:

| Archivo | Responsabilidad |
|---|---|
| `datos.js` | Territorios, situaciones, textos, umbral 25, días de la película (60), situaciones por defecto |
| `fuentes.js` | Archivo de clima, ola, STAC con páginas, elección de ítem, URL de vista previa, precarga |
| `pagina.js` | Estado, redibujado, película, reproducir, teclado |
| `panel.css` | Layout ancho y los estados del escenario |
| `index.html` | Las cuatro zonas vacías y los tres scripts |

`panel.js` se parte en esos tres y se borra cuando los tres cubren su comportamiento. No dejar dos páginas vivas.

El servidor de desarrollo sigue siendo `python -m http.server` desde la raíz del repositorio. Los `import` de módulos ES no se usan, para poder abrir igual con ese servidor sin tipo `module` si diera guerra; scripts clásicos en orden alcanzan.

## 13. Fases

Cada fase se puede mirar en el navegador antes de pasar a la siguiente. No se empieza la siguiente con la anterior rota.

### Fase 1. Escenario y película, sin foto

- Rearmar `index.html` en las cuatro zonas.
- Pasar textos y territorios a `datos.js` sin cambiar el contenido.
- Pedir 60 días de archivo y, en la costa, la ola.
- Pedir Sentinel-2 y Sentinel-1, siguiendo `next` como dice la sección 8.2.
- Dibujar la película, la fila de situaciones y la lectura del día con cifras y textos, todavía sin `<img>`.
- El escenario, en un día despejado, dice «hay foto» y la fecha. En un día nublado, dice «sin foto».
- Situaciones `no` deshabilitadas. Cambio de territorio con la regla de la sección 3.
- Quitar la cuadrícula de tarjetas y las mini gráficas.

Criterio: en Medellín, Orilla y Manglar no se pueden elegir; Inundación sí. En Riohacha, Orilla se puede elegir y muestra metros de ola. La película tiene 60 días. Un día sin lluvia archivada no se dibuja como 0 mm. Cambiar de territorio a mitad de una carga no mezcla cifras de los dos sitios.

### Fase 2. La foto

- Implementar la elección de ítem y la ventana de la sección 8.3.
- Poner la vista previa en el escenario solo en días despejados.
- Día sin foto: la imagen anterior no se queda como si fuera la de hoy. El escenario queda vacío de foto y lo dice.
- Error de carga: mensaje de la sección 8.4.
- Precarga de hasta 15 vistas.
- Texto alternativo de la imagen: lugar, fecha y «vista previa Sentinel-2, recorte alrededor del punto».

Criterio: un día despejado muestra tierra y nubes, no un PNG partido a la mitad en negro. Si el único tile del día no contiene el punto ancla, no se presenta como foto de ese lugar. En una pasada visual, Medellín tiene menos días con foto que Riohacha. Eso se observa; no se hardcodea un número.

### Fase 3. Reproducir

- Botón, intervalo, parada al final, pausa por interacción.
- Último día claro: si no hay ninguno, el botón lo dice y no mueve el día.
- Teclado de la sección 11.
- Movimiento reducido respetado.

Criterio: reproducir recorre las imágenes del archivo. Mientras corre, el escenario muestra la foto anterior y la siguiente, y la lectura de la derecha no cambia de cifra. Al pausar o al terminar, la lectura vuelve al día en el que quedó la foto. Espacio y las flechas hacen lo dicho. Con movimiento reducido, Reproducir no anima.

### Fase 4. Dos días claros, uno contra el otro

Cuando la película ya se entiende, el escenario puede mostrar el día despejado elegido y el despejado anterior, en dos columnas iguales, con sus fechas. Sirve para bosque, agua, suelo y orilla. No calcula un índice: deja ver si el lugar se ve distinto.

Criterio: si solo hay un día despejado en los 60, se muestra ese y se dice que no hay otro anterior. No se inventa un par.

### Fase 5. Un número, fuera del navegador

No bloquea las fases 1 a 4. Un script Python, aparte, puede escribir `data/lectura.json` con una sola medida para un territorio y una situación. La página, si el archivo existe, muestra esa cifra en la lectura con la fecha que traiga el archivo y la frase «medida calculada fuera de esta página». Si el archivo no existe, la página no cambia.

Ese script no forma parte de la entrega de la página ancha. Cuando se haga, la primera medida será una sola: superficie de agua aproximada en el recorte de Medellín, o la posición de la orilla en el recorte de Riohacha. No las nueve.

## 14. Cómo se prueba

Servir la raíz del repositorio y abrirla en el navegador. Probar las dos anclas.

Escritorio ancho y ventana de 390 px de ancho. En 390 px no hay scroll horizontal (`scrollWidth` igual a `innerWidth`) y el orden es imagen, lectura, película, situaciones.

Lista mínima:

1. Medellín abre en Inundación, en el día de hoy, sin reproducir solo.
2. Orilla y Manglar están deshabilitadas, y el motivo se puede leer.
3. Elegir un día despejado muestra foto del valle alrededor del centro, sin mitad negra.
4. Elegir un día sin pasada deja el escenario sin foto y sin heredar la foto anterior.
5. Riohacha abre la ola. Manglar y Orilla se pueden elegir. La frase de Orilla habla de metros y del límite de unos 10 a 15 m que ya está en el texto fijo.
6. Cambiar de territorio mientras carga no deja la lluvia de uno con la foto del otro.
7. Reproducir recorre, se pausa con un clic en un día, y termina quieto.
8. Flechas, Inicio, Fin y Espacio se comportan como la sección 11.
9. Un fallo de red del catálogo deja la lluvia visible y dice que las pasadas no respondieron. Un fallo del archivo de clima no inventa barras.

No hace falta igualar los 85 mm ni los 4 días despejados vistos el 3 de diciembre de 2026 con el pronóstico de 22 días y el rectángulo completo. Esas cifras correspondían a otra consulta. La comprobación es cualitativa: el valle sale menos veces despejado que la costa, y solo la costa tiene ola.

## 15. Riesgos ya vistos

- **Tile partido.** Mitigado con la ventana interior al `bbox` del ítem. Si se salta esa regla, la página miente.
- **El archivo de Open-Meteo a veces publica con retraso.** Un día sin fila no es un día seco.
- **Más de 100 ítems de radar.** Por eso se sigue `next`, con tope de 4 páginas.
- **La vista previa es color, no una medida.** Las frases de la sección 9 no pueden decir que detectaron un cambio.
- **El punto ancla es el centro de Medellín y el de Riohacha.** Santa Elena, Camarones o una quebrada concreta no están en el recorte hasta que se mueva el punto. Mover el punto es un cambio de `datos.js`, no una fase nueva, pero no se hace en silencio: el texto del territorio tiene que seguir siendo verdad para ese punto.

## 16. Orden para implementar

1. Partir datos y fuentes sin cambiar todavía la página visible. Comprobar en consola que el archivo trae 60 fechas y que un día despejado produce una URL de preview cuya ventana cabe en el ítem.
2. Fase 1 completa, probada en los dos territorios.
3. Fase 2, probada con un día despejado y uno vacío en cada territorio.
4. Fase 3, probada con teclado y con movimiento reducido.
5. Fase 4 solo si 1–3 están aceptadas.
6. Fase 5 cuando se pida el número. No antes.

No ampliar el rectángulo a La Fe ni a Riogrande dentro de este trabajo. Si se agregan, se agregan como otro punto con su propio texto, no estirando el rectángulo hasta que la foto deje de ser el valle.

## 17. Incluir Landsat en la misma película

Plan para cuando se pida construirlo. No es una segunda página ni otro botón. Landsat alarga la película que ya existe.

Buscado el 4 de diciembre de 2026 en `landsat-c2-l2`, con el punto dentro de la escena y nube bajo 25 %:

| Territorio | Pasadas | Días en el catálogo | Primera usable | Última |
|---|---|---|---|---|
| Medellín, path 009 row 056 | 1040 | 45 | 8 de septiembre de 1986, Landsat 5 | 9 de noviembre de 2026, Landsat 8 |
| Riohacha, path 008 row 052 | 981 | 477 | 6 de mayo de 1984, Landsat 5 | 26 de noviembre de 2026, Landsat 9 |

La primera pasada de Medellín es del 2 de septiembre de 1984 y trae 34 % de nube: no entra. En Medellín los 45 son Landsat 4 (1), 5 (7), 7 (18), 8 (13) y 9 (6). En Riohacha casi la mitad de las pasadas claras son Landsat 7. Esos números son del catálogo. La sonda de la ventana puede dejar fuera algunos más. No se escriben fijos en la página.

### 17.1 Qué ve la persona

La película empieza en 1986 en Medellín y en 1984 en Riohacha. Reproducir sigue igual: izquierda la foto anterior, derecha la que sigue, y la tarjeta de la derecha quieta hasta pausar. Cada foto dice la fecha y el satélite (`Landsat 5`, `Sentinel-2`). Al pausar, la lectura es la de ese día.

Medellín sigue abriendo en la última foto. El 26 de noviembre de 2026 es Sentinel-2, posterior al último Landsat claro del valle (9 de noviembre de 2026). Riohacha puede abrir en Landsat 9 del 26 de noviembre de 2026 si ese día no tiene Sentinel claro. La etiqueta dice cuál es.

### 17.2 Reglas que el código cierra

1. Un día de Bogotá, una foto. Si ese día tiene Sentinel-2 y Landsat por debajo del 25 % de nube, se queda Sentinel-2. Landsat ocupa los días en los que Sentinel no tiene foto, y todo el tramo anterior a la búsqueda actual de Sentinel, que arranca el 1 de enero de 2017.
2. El recorte es el mismo del punto ancla, con los mismos deltas (0,06 / 0,03 / 0,015 / 0,008 grados). A 30 m se ve más blando. No se abre la ventana para que Landsat «se vea mejor»: Antes y Después tienen que ser el mismo lugar.
3. La foto de Landsat se arma con las bandas roja, verde y azul. El estirado de pantalla es `rescale=7000,24000` en las tres bandas y `color_formula=gamma RGB 1.15`, con `nodata=0` y `coord_crs=EPSG:4326`. El estirado más corto quemaba la arena de Riohacha. Es para verla. No es una medida.
4. Un píxel Landsat tiene suelo si alguna banda pasa de 100. El cero es hueco. El umbral de Sentinel (`> 5` en `visual`) no se reutiliza.
5. Landsat 4, 5, 8 y 9 se aceptan con las cuatro esquinas en suelo, igual que Sentinel. Landsat 7 desde el 31 de mayo de 2003 se prueba con una cuadrícula de 3×3 dentro de la ventana (esquinas, centros de los lados y el punto ancla). Si el hueco de las franjas toca esa cuadrícula, se prueba la ventana siguiente. Si la más chica también tiene hueco, ese día se salta y no se muestra.
6. La leyenda cuenta los días del catálogo unido y dice que Sentinel-2 ocupa el día cuando hay foto de 10 m y Landsat los demás. Reproducir solo avanza por las que pasan la sonda.
7. La lluvia archivada se pide desde el 1 de enero de 1984, para que al pausar en un día viejo haya cifra o «sin dato». Si esa petición falla, las fotos siguen y vale el aviso que ya existe. La ola no se alarga: el archivo marino sigue siendo el tramo reciente.

### 17.3 Dónde se toca

- `fuentes.js`. `loadImageHistory` pide también `landsat-c2-l2` desde 1984-01-01, sigue `next` y une por fecha. Cada cuadro guarda `source` (`sentinel` o `landsat`) y el nombre del satélite (`properties.platform`, por ejemplo `landsat-5` → `Landsat 5`). `previewUrl` y `readPoint` reciben la colección en vez de dejar escrito `sentinel-2-l2a`. El tope de páginas sigue en 8: Riohacha claro cupo en 5. Si la última página permitida viene llena, se mantiene el aviso de archivo truncado.
- `pagina.js`. La sonda usa la colección del cuadro. Landsat 7 en o después del 31 de mayo de 2003 usa la cuadrícula de 3×3. El texto de la foto y el `alt` llevan lugar, fecha, satélite y «recorte alrededor del punto». Reproducir, la pausa y la tarjeta quieta no cambian de comportamiento.
- `datos.js` no cambia de territorios ni de umbral.

### 17.4 Pasos

1. Unir los dos catálogos y mostrar la película larga, con la primera fecha real y el satélite en cada cuadro, antes de pulir el color.
2. Encender la foto Landsat con el estirado fijo y la sonda. Un día que no cubre el recorte se salta, y la foto anterior se queda hasta que haya otra.
3. Probar en el navegador los dos territorios, Reproducir incluido.

### 17.5 Cómo se sabe que quedó bien

- Medellín abre con foto y fecha. Si la última es la del 26 de noviembre de 2026, la etiqueta dice Sentinel-2.
- La primera fecha de la película de Medellín cae en 1986, y la de Riohacha en 1984. El conteo supera las 226 y las 161 de solo Sentinel. No se exige el 45 ni el 477.
- El 8 de septiembre de 1986 en Medellín muestra el valle, con la etiqueta Landsat 5, sin franja negra y sin el tile entero de Sentinel.
- Un Landsat 7 posterior a mayo de 2003 cuya franja cruce el recorte no se queda en pantalla. Reproducir pasa al siguiente que sí cubre.
- En un día que exista en los dos catálogos, la etiqueta es Sentinel-2.
- Reproducir muestra Antes y Después con su satélite. La tarjeta de la derecha no cambia la lluvia ni la temperatura mientras corre. Al pausar, vuelven las cifras de ese día.
- Riohacha sigue con Orilla y Manglar. Cambiar de territorio a media carga no mezcla fotos.

### 17.6 Fuera de este trabajo

No entran Landsat 1 a 3, ni el MSS de 60 m, ni un realce de nitidez, ni un índice de verdor o de agua, ni una segunda película. No se cambia el punto ancla ni el rectángulo hacia La Fe o Riogrande. Una pareja Sentinel junto a Landsat se puede ver distinta de color aunque el suelo no haya cambiado: por eso el satélite va escrito en la foto, y la página sigue sin decir que midió el cambio.
