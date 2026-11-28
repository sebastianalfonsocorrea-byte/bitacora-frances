# Verbos

`verbos.json` contiene la lista de verbos que se practican, en orden de frecuencia. Con ella, `scripts/build-contenido.mjs` genera `dist/verbos.json` y conjuga cada verbo entero para detectar errores.

## Esquema

| Campo | Valores | Para qué |
|---|---|---|
| `inf` | `"manger"`, `"se lever"`, `"s'asseoir"` | Infinitivo. Si empieza por `se ` o `s'`, el verbo se trata como pronominal: el auxiliar es siempre être y lleva pronombre reflexivo. |
| `es` | texto | Traducción al español. |
| `modelo` | clave de `MODELOS` en `dist/conjugador.js` | Plantilla de conjugación. El infinitivo tiene que terminar en la terminación (`ending`) del modelo; lo que va delante es la raíz. Ejemplos: `devenir` → modelo `venir` (raíz `dev`), `comprendre` → `prendre`. |
| `aux` | `avoir`, `etre`, `ambos` | Auxiliar de los tiempos compuestos. Con `ambos` (passer, monter, sortir…) la tabla muestra être y la práctica acepta también avoir. |
| `nivel` | `A1`, `A2`, `B1` | Nivel en el que conviene dominarlo. |
| `override` | opcional | Sustituye partes concretas de lo que genera el modelo: `pres`, `pp`, `fut`, `imp`, `subj`, `imper`, `ppres`. |

## Añadir un verbo
1. Busca un modelo que encaje. Si es regular en -er, usa `aimer`; si tiene cambios ortográficos, usa `manger`, `commencer`, `appeler`, `acheter`, `preferer` o `payer`.
2. Añade la línea en `verbos.json`, en su lugar por frecuencia.
3. Regenera `tests/fixtures/conjugaisons.json` con `tools/verbecc-fixture.py`. Necesita un entorno virtual con `pip install verbecc`; las instrucciones están en la cabecera del script. verbecc es solo una herramienta de comprobación y sus datos (GPL) no se publican. Si no regeneras la referencia, el test falla diciendo qué verbo falta.
4. Ejecuta `npm run check`.

## Fuentes
- **Frecuencia:** [Lexique 3.83](http://www.lexique.org/), campo `freqlemfilms2` (frecuencia del lema en subtítulos de películas), licencia CC BY-SA 4.0. Sobre ese orden se han hecho ajustes para aprender. Por ejemplo, *suivre* está inflado en Lexique porque «je suis» puede ser de *être* o de *suivre*, y se han quitado los verbos malsonantes. Por la licencia de origen, esta lista se publica también bajo CC BY-SA 4.0.
- **Conjugaciones:** las genera el conjugador propio. El test `tests/conjugador.test.js` compara todas las formas simples y los participios de los 143 verbos con [verbecc](https://github.com/bretttolbert/verbecc) 2.1. La única desviación deliberada es *pleuvoir*, que solo se practica en 3.ª persona del singular.
