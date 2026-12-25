# Huertas OS

App nueva y aparte de Huertas Films (repo niteedo/huertas-films-app). Habla siempre en español con el usuario.

- Página única: `index.html` (CSS y JS dentro), `fb.js` (login y Firebase), `config.js` (configuración pública de Firebase y clave de YouTube restringida), `sw.js`, `manifest.webmanifest`, `icons/`.
- Usa el MISMO proyecto de Firebase y la misma cuenta que Huertas Films.
- REGLA DE ORO: los datos de Huertas Films (`data/users/{uid}/hf` y `data/users/{uid}/hf/jobs`) solo se LEEN, nunca se modifican ni se borran. Única excepción: «Pasar a trabajo» CREA un trabajo nuevo en `hf/jobs` con el mismo formato que el formulario de Huertas Films (id `p…`, `n`, `rec:false`, `stage:"rodaje"`, `kind:"foto"` o vacío, etc.). Lo propio de Huertas OS va en `data/users/{uid}/os` (documento) y sus colecciones `ideas`, `refs` (miniaturas del tablero) y `refd` (imagen grande) `props` (propuestas de la productora) y `ytsnap` (foto semanal de visitas de YouTube, id = semana ISO «2026-W52»).
- NUNCA subas datos reales del usuario (clientes, importes, copias de seguridad, correos) al repositorio.
- Commits con autor niteedo, sin línea `Co-Authored-By`.
- Al publicar cambios, sube `VERSION` en `sw.js` (hos-1, hos-2…).
- Productora (IA): la app llama a un Worker de Cloudflare (`productora/worker.js`, guía en `productora/GUIA.md`) que guarda la clave de la API de Claude; la app le envía el código `os.ai.token` en la cabecera `X-HOS-Token`. Nunca pongas la clave de la API en el repositorio ni en la app. Al Worker solo se envía el cerebro y la idea, nunca importes ni clientes.
- Fases: 1) intro, panel, ideas, oficina, números (finanzas + estadísticas YouTube), cerebro. 2) productora con IA (API de Claude, necesita un servidor intermedio para la clave). 3) montador como planificador e Instagram.
