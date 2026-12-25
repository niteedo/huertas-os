# Conectar la productora (IA)

La productora usa la API de Claude. La clave de la API **nunca** va dentro de la app (sería visible para cualquiera): se guarda en un pequeño servidor gratuito de Cloudflare (un *Worker*) que hace de intermediario. Son unos 15 minutos.

## 1. Clave de la API de Claude

1. Entra en **https://platform.claude.com** y crea una cuenta (es distinta de la suscripción de claude.ai y se paga aparte).
2. **Settings → Billing**: añade saldo (con 5–10 $ hay para mucho) y pon un **límite de gasto mensual**, por ejemplo 10 $.
3. **API Keys → Create Key**: ponle de nombre «Huertas OS» y copia la clave (empieza por `sk-ant-…`). Solo se muestra una vez. No la pegues en ningún chat ni en la app.

## 2. Worker en Cloudflare

1. Crea una cuenta gratis en **https://dash.cloudflare.com** (no hace falta dominio ni tarjeta).
2. Menú **Compute (Workers) → Workers & Pages → Create → Start with Hello World**. Ponle de nombre `productora` y pulsa **Deploy**.
3. Pulsa **Edit code**, borra todo lo que trae, pega el contenido de [`worker.js`](worker.js) y pulsa **Deploy**.
4. Vuelve al Worker → **Settings → Variables and Secrets → Add**, y crea dos variables de tipo **Secret**:
   - `ANTHROPIC_API_KEY` → tu clave `sk-ant-…`
   - `HOS_TOKEN` → el código que te da Huertas OS en **Oficina → Productora** (botón «Generar código»).
5. Copia la dirección del Worker, algo como `https://productora.tu-usuario.workers.dev`.

## 3. Conectar en Huertas OS

En **Oficina → Productora**, pega la dirección del Worker y pulsa **Conectar**. Si todo va bien verás «Productora conectada».

## Coste y privacidad

- Modelo: Claude Opus 5.6. Cada propuesta cuesta aproximadamente entre 5 y 10 céntimos, según lo largo que sea tu cerebro y la respuesta.
- A Claude solo se envían tu cerebro y la idea que pidas, nunca importes ni datos de clientes. Anthropic guarda las peticiones hasta 30 días.
- El Worker solo acepta peticiones desde `niteedo.github.io` con tu código `HOS_TOKEN`. Si crees que alguien lo tiene, cámbialo en Cloudflare y genera otro en la app (Productora → Cambiar).

## Si algo falla

| Mensaje | Qué hacer |
|---|---|
| «El código de conexión no coincide» | El `HOS_TOKEN` del Worker no es el mismo que el de la app. |
| «La clave de la API no es válida» | Revisa `ANTHROPIC_API_KEY` en el Worker. |
| «No queda saldo» | Añade saldo en Billing de platform.claude.com. |
| «No responde esa dirección» | Revisa que pulsaste Deploy y que la dirección es la del Worker. |
