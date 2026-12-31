# De dónde sale cada cosa

Estado al 31 de diciembre de 2026.

## El juego

Cielo Porteño, copyright (C) 2026 valEn1Ob0, se publica con licencia **GNU GPL versión 2** (`GPL-2.0-only`). El texto completo está en [LICENSE](LICENSE).

- Cualquiera lo puede usar, copiar, modificar y compartir, también cobrando.
- Quien lo comparta, modificado o no, tiene que entregar el código y mantener esta misma licencia y los créditos.
- Viene sin ninguna garantía.

## Lo que trae de otros

| Qué                                                                                                 | Origen                                                                                             | Licencia          | Qué pide                                                                                |
| --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ----------------- | --------------------------------------------------------------------------------------- |
| Calles y manzanas (`recursos/mapa.json`)                                                            | OpenStreetMap                                                                                      | ODbL 1.0          | Crédito a la vista (menú y carga) y entregar los datos derivados a quien los pida       |
| Costa y conurbano                                                                                   | Hechos para el juego                                                                               | Propio            | Nada                                                                                    |
| Motor 3D                                                                                            | three.js 0.160.1                                                                                   | MIT               | Conservar el aviso                                                                      |
| Letras (`recursos/letras`)                                                                          | B612, B612 Mono, Saira Extra Condensed                                                             | SIL Open Font 1.1 | Conservar el aviso, que está junto a cada una                                           |
| Aviones y cabinas (`recursos/aviones`)                                                              | Proyectos F-14, F-16, MiG-29 y Mirage 2000 para FlightGear, modificados                            | GNU GPL v2        | Crédito, avisar que se modificaron y que lo que los incluya sea GPL v2, como este juego |
| Barcos, avión de línea, cisternas, camión de bomberos, globo y plato volador (`recursos/vehiculos`) | Datos de FlightGear, modificados                                                                   | GNU GPL v2        | Lo mismo que los aviones                                                                |
| Misiles, bombas, cohetes y tanques (`recursos/vehiculos`)                                           | Proyectos F-16 y F-14 para FlightGear, modificados                                                 | GNU GPL v2        | Lo mismo que los aviones                                                                |
| Autos, furgones, camioneta y camión (`recursos/vehiculos`)                                          | [Rally Cars Low Poly](https://github.com/kayquer/rally-cars-low-poly-3d-models), de Kayque Rotondo | CC0 1.0           | Nada. Igual va el crédito                                                               |
| Límites y nombres de los 48 barrios (`recursos/barrios.json`)                                       | [Buenos Aires Data](https://data.buenosaires.gob.ar), Gobierno de la Ciudad de Buenos Aires        | CC BY 2.5 AR      | Crédito a la vista (mapa y créditos) y avisar que se simplificaron                      |
| Localidades de la provincia (`recursos/barrios.json`)                                               | Wikidata, por el paquete `@geomelon/argentina`                                                     | CC0 1.0           | Nada                                                                                    |
| Ciudad, hitos, colectivo, aves, paracaídas, escombros, ornamentos, texturas, efectos y música       | Generados por el código                                                                            | Propio            | Nada                                                                                    |
| Carteles de la ciudad                                                                               | Marcas inventadas                                                                                  | Propio            | Nada                                                                                    |
| 11 sonidos de la ciudad y el clima                                                                  | OpenGameArt, Freesound y Kenney                                                                    | CC0               | Nada                                                                                    |
| 40 sonidos de motores, cabina, armas, golpes, explosiones y truenos                                 | Proyectos F-16 y F-14 para FlightGear, solos o mezclados                                           | GNU GPL v2        | Crédito y que lo que los incluya sea GPL v2, como este juego                            |
| Nombres de los aviones                                                                              | Carancho, Chimango, Pelícano y Cigüeña, puestos para el juego                                      | Propio            | Nada                                                                                    |

`recursos/sonidos/origen.json` dice qué grabaciones usa cada sonido y con qué licencia.

Los avisos de three.js y de las letras también van al principio del archivo del juego.

Las grabaciones GPL salen de [F-16](https://github.com/NikolaiVChr/f16) y [F-14](https://github.com/FGMEMBERS/f-14b). Los autores están en los créditos del juego y `herramientas/sonidos/pack.py` muestra cómo se mezclaron. `herramientas/sonidos/libres.py` arma otra versión completa con grabaciones CC0, por si algún día hace falta.

## Cambios de la 0.13.0

- `recursos/vehiculos/origen.json` dice de qué proyecto, versión y archivo sale cada modelo. `herramientas/vehiculos/convertir.py` hace la conversión completa.
- Se cambiaron el 31 de diciembre de 2026: se sacaron marcas de empresas, números de carrera, matrículas y escarapelas de fuerzas reales, se repintaron con nombres inventados y se alivianaron para el navegador.
- Los límites de los barrios se simplificaron y se pasaron a la escala del juego. En la provincia no hay una fuente libre con límites de localidades: los del mapa son aproximados, a mitad de camino entre una y otra, y el mapa lo dice.
- El colectivo 160 y sus colores son inventados.

## Cambios de la 0.12.0

Los aviones y sus cabinas dejaron de ser formas armadas por el código y pasaron a ser modelos hechos por personas:

| En el juego                        | Proyecto de origen                                      | Autores                                                                                                      |
| ---------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Carancho, por fuera y por dentro   | [F-14](https://github.com/FGMEMBERS/f-14b)              | Anders Gidenstam, Alexis Bory, Enrique Laso, Richard Harrison                                                |
| Chimango, por fuera y por dentro   | [F-16](https://github.com/NikolaiVChr/f16)              | Erik Hofman, Martin «Pegasus» Schmitt, Prohm «Rama» Snitwong, Nikolai V. Chr., J Maverick 16 y colaboradores |
| Caza ágil, as y blanco de práctica | [MiG-29](https://github.com/FGMEMBERS/MiG-29)           | Gary R. Neely «Buckaroo», Detlef Faber                                                                       |
| Interceptor                        | [Mirage 2000](https://github.com/FGMEMBERS/Mirage-2000) | Emmanuel Baranger, Buckaroo, 5H1N0B1, F-Sig, hardball, Joshua Davidson                                       |

- `recursos/aviones/origen.json` dice de qué versión exacta sale cada archivo.
- `herramientas/aviones/convertir.py` hace la conversión completa: saca lo que no se ve, une las piezas, conserva las bisagras y comprime.
- Se cambiaron el 30 de diciembre de 2026: pintura e insignias propias, sin marcas de fabricantes ni de fuerzas armadas reales, menos polígonos y texturas más chicas.
- El repositorio del F-14 no trae el texto de la licencia adentro. Es una copia del que distribuye FlightGear en su colección oficial, que solo acepta aviones con GNU GPL v2.

## Cambios de la 0.11.0

- Los aviones reales dieron su comportamiento, pero ya no su nombre.
- La Floralis Genérica, que es una escultura con autor, se reemplazó por una inventada, El Remolino.
- Los estadios y torres con nombre comercial se llaman por su barrio.
