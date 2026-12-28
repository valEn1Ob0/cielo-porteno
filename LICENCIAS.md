# De dónde sale cada cosa

Estado al 27 de diciembre de 2026. El juego va a ser gratuito y para navegador.

## En regla

| Qué | Origen | Licencia | Qué pide |
| --- | --- | --- | --- |
| Calles y manzanas (`recursos/mapa.json`) | OpenStreetMap | ODbL 1.0 | Crédito a la vista (menú y carga) y entregar los datos derivados a quien los pida |
| Costa y conurbano | Hechos para el juego | Propio | Nada |
| Motor 3D | three.js 0.160.1 | MIT | Conservar el aviso |
| Letras | B612, B612 Mono, Saira Extra Condensed | SIL Open Font | Conservar el aviso |
| Modelos, texturas, efectos y música | Generados por el código | Propio | Nada |
| Carteles de la ciudad | Marcas inventadas | Propio | Nada |
| 11 sonidos de la ciudad y el clima | OpenGameArt, Freesound y Kenney | CC0 | Nada |
| Nombres de los aviones | Carancho, Chimango, Pelícano y Cigüeña, puestos para el juego | Propio | Nada |

`recursos/sonidos/origen.json` dice qué grabaciones usa cada sonido y con qué licencia.

## Pendiente: 40 sonidos con licencia GPL v2

Motores, cabina, armas, golpes, explosiones y truenos usan, solos o mezclados, grabaciones de los proyectos [F-16](https://github.com/NikolaiVChr/f16) y [F-14](https://github.com/FGMEMBERS/f-14b) para FlightGear, publicados con GNU GPL v2. Los autores están en los créditos del juego y `herramientas/sonidos/pack.py` muestra cómo se mezclaron.

El juego todavía no tiene una licencia propia. Lo más prolijo es publicarlo entero con GPL v2, que es la licencia de esos sonidos. La alternativa es reemplazarlos: `herramientas/sonidos/libres.py` arma una versión completa con grabaciones CC0.

## Cambios de la 0.11.0

- Los aviones reales dieron su comportamiento, pero ya no su nombre.
- La Floralis Genérica, que es una escultura con autor, se reemplazó por una inventada, El Remolino.
- Los estadios y torres con nombre comercial se llaman por su barrio.
