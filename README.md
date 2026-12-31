# Cielo Porteño

Simulador de combate aéreo en 3D sobre Buenos Aires, gratuito y para navegador. Todo el juego sale en un solo archivo HTML que anda sin conexión.

## Empezar

Hace falta Node 20 o más nuevo y Google Chrome para las pruebas.

```
npm install
npm run armar     # arma dist/index.html
npm run probar    # arma y corre las pruebas en Chrome, unos 5 minutos
npm run revisar   # busca errores en el código
npm run formato   # acomoda el código
npm run todo      # revisar y probar, antes de cada versión
```

Para correr una parte: `node pruebas/correr.mjs 03` o `node pruebas/correr.mjs 07 mando`.
Si Chrome está en otro lugar: `CHROME=/ruta/a/chrome npm run probar`.

Firefox y el motor de Safari se prueban solos en GitHub, con `pruebas/navegadores.mjs`.

## Cómo está organizado

| Carpeta | Qué hay |
| --- | --- |
| `src/nucleo` | arranque, bucle principal, utilidades, registro de errores |
| `src/vuelo` | física de vuelo en unidades reales |
| `src/aviones` | datos de cada avión, cargas, bombas y cisterna |
| `src/juego` | controles, jugador, daños, armas, rivales, misiones, tutorial |
| `src/mundo` | ciudad, costa, reloj, clima, barcos y portaaviones |
| `src/destruccion` | bloques, derrumbes, hitos, cráteres y explosiones |
| `src/graficos` | cielo, nubes, río, partículas y posproceso |
| `src/modelos` | aviones, cabina, hitos, autopistas y tránsito |
| `src/sonido` | banco de sonidos, mezcla, voces y música |
| `src/repeticion` | grabación, director de cámaras y modo foto |
| `src/interfaz` | datos en pantalla, menús, hangar e informe |
| `recursos` | mapa, aviones, grabaciones y letras |
| `pruebas` | pruebas automáticas |
| `herramientas` | programas que arman el mapa, los aviones, los sonidos y las versiones |

Los archivos de `src` se unen en el orden de `src/orden.json` y comparten los mismos nombres. Si agregás un archivo, sumalo a esa lista. `npm run revisar` avisa si dos cosas se llaman igual.

## Cómo sale una versión

1. Escribir en `CAMBIOS.md` qué cambió, debajo de `## 0.11.0, fecha`.
2. `npm run version:nueva 0.11.0` sube el número y hace el commit.
3. Cuando ese cambio está en `main`: en GitHub, **Actions > Release > Run workflow**.

GitHub la revisa, corre las pruebas y, solo si todo pasa, crea la etiqueta y la versión con el juego para descargar y sus notas. Las que empiezan con 0 salen marcadas como versión previa. Además, cada cambio que llega a `main` se prueba solo.

## Reglas

- Ninguna versión sale con una prueba en rojo.
- Cada falla que aparezca se convierte primero en una prueba y después se arregla.
- Cada sonido, letra, imagen o dato nuevo se anota en `LICENCIAS.md` antes de entrar.
- El juego no envía nada: el informe de problemas se muestra y se copia a mano.

## Licencia

Copyright (C) 2026 valEn1Ob0. Software libre con licencia [GNU GPL versión 2](LICENSE), sin ninguna garantía. Lo que viene de otros autores está en [LICENCIAS.md](LICENCIAS.md). Quien manda un cambio acepta que se publique con esta misma licencia.
