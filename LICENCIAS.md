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
| Los 51 sonidos (`recursos/sonidos`) | Grabaciones de OpenGameArt, Freesound, Kenney, rubberduck y Warfork, y síntesis propia | CC0 y propio | Nada |
| Nombres de los aviones | Carancho, Chimango, Pelícano y Cigüeña, puestos para el juego | Propio | Nada |

`recursos/sonidos/origen.json` dice qué grabaciones usa cada sonido, y `herramientas/sonidos/hacer.py` los vuelve a armar desde cero.

## Lo que cambió en la 0.11.0

- Se fueron los 40 sonidos que usaban grabaciones GPL v2 de los proyectos F-16 y F-14 para FlightGear.
- Los aviones reales dieron su comportamiento, pero ya no su nombre.
- La Floralis Genérica, que es una escultura con autor, se reemplazó por una inventada, El Remolino.
- Los estadios y torres con nombre comercial se llaman por su barrio.

Las versiones anteriores a la 0.11.0, en el historial y en el release 0.10.1, todavía tienen los sonidos y nombres viejos.
