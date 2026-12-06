# Panel de cambio

Página ancha para seguir un territorio durante 60 días. La película usa la lluvia de Open-Meteo y las pasadas de Sentinel-2 y Sentinel-1. La foto es un recorte alrededor del punto, solo en días despejados.

## Abrir

```bash
python -m http.server 8765
```

Entra a http://127.0.0.1:8765

## Territorios

- Riohacha y la costa de La Guajira. Situación inicial: Orilla.
- Medellín y el Valle de Aburrá, de Caldas a Barbosa. Situación inicial: Inundación.

El plan de construcción está en `PLAN.md`. La comparación de dos días claros y el número calculado fuera de la página todavía no están hechos.
