# Bitácora Français

App personal para llegar al **B1 de francés**, con el foco puesto en lo que más cuesta: **conjugar los verbos y saber qué tiempo usar**. Funciona en el móvil y en el ordenador, sin cuentas ni servidor. El progreso se guarda en el navegador.

Está hecha a partir de [Bitácora Ciber](https://github.com/py-qwerty/bitacora-ciberseguridad), de Pablo. En [UPSTREAM.md](UPSTREAM.md) está qué se reutiliza y cómo traer sus mejoras.

## Qué tiene
- **Verbos:** los 143 verbos más útiles, ordenados por frecuencia real (Lexique). Cada uno tiene su ficha con todos los tiempos hasta el B1 (présent, passé composé, futur proche, passé récent, imparfait, futur simple, impératif, conditionnel, plus-que-parfait, subjonctif, gérondif), su modelo de conjugación y audio con la voz francesa del navegador.
- **Practicar:** eliges tiempos, verbos y tipo de ejercicio:
  - **Conjugar escribiendo:** tienes botones para los acentos, y un fallo solo de acentos cuenta como «casi».
  - **¿Avoir o être?**
  - **¿Qué tiempo va aquí?:** frases en contexto.
  
  Las formas escritas entran en un **repaso espaciado** (1, 2, 4, 8… días): lo que fallas vuelve pronto y lo que dominas se espacia.
- **Repaso de hoy:** en la portada, con tu dominio por tiempo verbal.
- **Lecciones:** cada tiempo explicado desde el español (formación, usos, contraste con el español y errores típicos), con un mini test al final de cada apartado.
- **Pregunta a Claude:** chat de dudas (y de conversación en francés) con tu propia API key de Anthropic, guardada solo en tu navegador.

## Ejecutar en local
```sh
npm run build   # valida content/ y genera dist/verbos.json, dist/lecciones/, dist/uso.json
npm run dev     # http://127.0.0.1:4174
```
No tiene dependencias de producción ni compilación. Para el servidor local hace falta Python 3; vale cualquier servidor estático apuntado a `dist/`.

```sh
npm run check   # sintaxis + contenido + tests
```
Los tests comprueban:
- el conjugador frente a una referencia (verbecc) en todas las formas simples de los 143 verbos;
- los tiempos compuestos, la elisión y los pronominales;
- la corrección de respuestas;
- la repetición espaciada;
- la validez de las lecciones;
- la interfaz con un DOM simulado.

## Estructura
| Ruta | Qué es |
|---|---|
| `content/verbos/verbos.json` | Lista de verbos (esquema en [content/verbos/README.md](content/verbos/README.md)). |
| `content/lecciones/NN-id.json` | Lecciones (formato validado por `validateLeccion` en `dist/core.js`). |
| `content/ejercicios/uso.json` | Ejercicios de «¿qué tiempo va aquí?». |
| `dist/conjugador.js` | Conjugador por modelos, sin DOM. |
| `dist/srs.js` | Repetición espaciada. |
| `dist/verbos.js` | Pantallas de verbos y práctica. |
| `dist/app.js` | Enrutado, inicio, lecciones, créditos y guardado. |
| `scripts/build-contenido.mjs` | Valida `content/` y publica en `dist/`. |
| `tools/verbecc-fixture.py` | Regenera la referencia de los tests (solo en local). |
| `fuentes/` | Libros en PDF y descargas en bruto. **Ignorada por git: nunca se sube.** |

## Publicación
GitHub Actions ejecuta `npm run check` en cada cambio y, en `main`, publica `dist/` en GitHub Pages.

## Licencias y fuentes
Todo el detalle está en la pantalla «Créditos y fuentes» de la app. En resumen:
- La lista de verbos deriva de Lexique 3.83 (CC BY-SA 4.0) y se publica con la misma licencia.
- Las conjugaciones las genera la app y se comprueban sin conexión con verbecc; sus datos no se incluyen.
- Las lecciones son textos propios.
- Tipografías Manrope y Barlow Condensed (SIL OFL); iconos de Tabler (MIT).
