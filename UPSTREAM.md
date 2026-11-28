# Origen: Bitácora Ciber

Bitácora Français deriva de la app de estudio de Pablo (py-qwerty):
https://github.com/py-qwerty/bitacora-ciberseguridad. Esa app a su vez deriva de su Bitácora PER.

- **Commit de partida:** `09a5a3c0d2881af5ca5d178f05d2ba8081fbe9cf` (26 de noviembre de 2026).
- **Por qué no es un fork de GitHub:** el historial de Bitácora Ciber pesa unos 47 MB porque incluye los PDF del temario y el banco de preguntas de ciberseguridad. Además, casi todo el contenido y la mitad del motor se han sustituido. Por eso se copió el motor sin historial, igual que Pablo hizo al pasar de PER a Ciber.

## Qué se conserva
- `dist/styles.css`, `fonts.css`, `assets/` (tipografías Manrope y Barlow Condensed, con sus licencias), `DESIGN.md` (paleta y geometría).
- De `dist/app.js`:
  - guardado en `localStorage` con respaldo en memoria y aviso;
  - enrutado por fragmento (`#/…`);
  - diálogo accesible;
  - formato de los temas (bloques `p`, `table`, `example`, `key`…, esquemas, índice lateral con «He estudiado este apartado» y seguimiento del apartado actual);
  - mini test por apartado.
- De `dist/core.js`: `shuffle`, `formatTime`, `swipeDirection`, los iconos de Tabler y la validación de esquemas.
- `dist/asistente.js` y `dist/corrector.js` (chat y corrector con Claude, con tu API key guardada solo en el navegador), con las instrucciones reescritas para un profesor de francés. `dist/pomodoro.js`.
- El flujo de GitHub Actions: comprobar y publicar `dist/` en GitHub Pages.

## Qué es nuevo
- `dist/conjugador.js`: conjugador por modelos, comprobado contra verbecc.
- `dist/srs.js`: repetición espaciada.
- `dist/verbos.js`: lista de verbos, ficha y práctica.
- `scripts/build-contenido.mjs`: valida y publica el contenido.
- Todo el contenido de `content/` y los tests.

## Traer mejoras de Pablo
El repositorio de Pablo está configurado como remoto `upstream`. Para ver qué ha cambiado en su motor desde el commit de partida:

```sh
git fetch upstream
git diff 09a5a3c upstream/main -- dist/app.js dist/core.js dist/styles.css dist/asistente.js dist/corrector.js
```

Como no hay historial común, las mejoras se portan a mano.
