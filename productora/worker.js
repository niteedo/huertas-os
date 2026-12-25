/* Huertas OS · Productora
   Intermediario entre la app y la API de Claude. Se pega tal cual en un Worker de Cloudflare.
   Guarda la clave de la API (variable secreta ANTHROPIC_API_KEY) y solo atiende a quien
   envía el código de la app (variable secreta HOS_TOKEN). Ver GUIA.md. */

const ORIGINS = ["https://niteedo.github.io"];
const MODEL = "claude-opus-5-6";

const SYSTEM = `Eres la productora creativa de un estudio pequeño de videoclips y fotografía. Trabajas para una sola persona: quien te escribe. En «Mi cerebro» te cuenta quién es, su estilo, su público y sus referencias; úsalo para que cada propuesta suene a su manera de trabajar y no a una plantilla.

Te pasará una idea (a veces solo un artista o una frase). Devuelve una propuesta de producción en español de España, concreta y realizable con un equipo reducido y presupuesto ajustado: un gancho que se recuerde, un concepto claro y un plan que se pueda rodar. Si es una sesión de fotos, las «escenas» son los looks o sets de la sesión y los «planos» son las fotos clave. Si falta información, decide tú lo razonable y dilo en «dudas». No inventes datos sobre artistas reales que no te hayan dado.`;

const S = (d) => ({ type: "string", description: d });
const A = (items, d) => ({ type: "array", items, description: d });
const O = (props) => ({ type: "object", properties: props, required: Object.keys(props), additionalProperties: false });
const SCHEMA = O({
  titulo: S("Título de trabajo de la propuesta"),
  resumen: S("Una o dos frases que la resumen"),
  gancho: S("Lo que engancha en los primeros segundos o la imagen que todo el mundo recordará"),
  concepto: S("La idea central y la historia, en un párrafo"),
  tono: S("Tono y sensación"),
  estilo_visual: S("Luz, color, cámara, ritmo y montaje"),
  duracion: S("Duración orientativa del vídeo, o número de fotos finales"),
  escenas: A(O({ titulo: S("Nombre corto"), descripcion: S("Qué pasa"), planos: A(S("Plano o foto clave"), "Planos o fotos de esta escena") }), "Escenas en orden (o looks/sets en una sesión de fotos)"),
  localizaciones: A(O({ lugar: S("Tipo de sitio o sitio concreto"), motivo: S("Por qué encaja") }), "Localizaciones propuestas"),
  vestuario_arte: S("Vestuario, atrezo y dirección de arte"),
  material: A(S("Equipo o material"), "Material de cámara, luz, sonido y extras"),
  plan_de_rodaje: A(S("Paso o bloque horario"), "Orden de rodaje recomendado"),
  dudas: A(S("Pregunta o decisión pendiente"), "Lo que habría que confirmar con el artista o cliente")
});

const clip = (s, n) => String(s == null ? "" : s).slice(0, n);

export default {
  async fetch(req, env) {
    const origin = req.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": ORIGINS.includes(origin) ? origin : ORIGINS[0],
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, X-HOS-Token",
      "Access-Control-Max-Age": "86400",
      "Vary": "Origin"
    };
    const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json; charset=utf-8" } });
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    if (req.method !== "POST") return json({ error: "Usa la app Huertas OS." }, 405);
    if (!env.ANTHROPIC_API_KEY || !env.HOS_TOKEN) return json({ error: "Falta configurar ANTHROPIC_API_KEY o HOS_TOKEN en el Worker." }, 500);
    if (req.headers.get("X-HOS-Token") !== env.HOS_TOKEN) return json({ error: "El código de conexión no coincide con el del Worker." }, 401);

    let b;
    try { b = await req.json(); } catch (e) { return json({ error: "Petición no válida." }, 400); }
    if (b && b.ping) return json({ ok: true, model: MODEL });

    const parts = [];
    if (b.cerebro) parts.push("<mi_cerebro>\n" + clip(b.cerebro, 20000) + "\n</mi_cerebro>");
    parts.push("<peticion>\n" + clip(b.peticion, 8000) + "\n</peticion>");
    if (b.anterior) parts.push("<propuesta_anterior>\n" + clip(b.anterior, 12000) + "\n</propuesta_anterior>\nQuiero otra versión claramente distinta de la anterior: otro gancho y otro enfoque, no una variación pequeña.");
    if (!String(b.peticion || "").trim()) return json({ error: "Falta la idea." }, 400);

    const body = {
      model: MODEL,
      max_tokens: 16000,
      fallbacks: "default",
      output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
      system: SYSTEM,
      messages: [{ role: "user", content: parts.join("\n\n") }]
    };

    let last = null;
    for (let i = 0; i < 2; i++) {
      let r, d;
      try {
        r = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-api-key": env.ANTHROPIC_API_KEY,
            "anthropic-version": "2026-10-21",
            "anthropic-beta": "server-side-fallback-2026-07-01"
          },
          body: JSON.stringify(body)
        });
        d = await r.json();
      } catch (e) { return json({ error: "No se pudo conectar con Claude. Prueba otra vez." }, 502); }

      if (!r.ok) {
        const t = (d && d.error && d.error.type) || "";
        const msg = r.status === 401 ? "La clave de la API no es válida. Revisa ANTHROPIC_API_KEY en el Worker."
          : /credit|billing/i.test((d && d.error && d.error.message) || "") ? "No queda saldo en tu cuenta de la API de Claude (Billing)."
          : r.status === 429 || r.status === 529 || t === "overloaded_error" ? "Claude está muy ocupado ahora mismo. Prueba en un minuto."
          : "Claude respondió con un error (" + r.status + ").";
        return json({ error: msg }, 502);
      }

      if (d.stop_reason === "schema_enforcement_failed") { last = d; continue; } /* se repite una vez */
      if (d.stop_reason === "refusal") return json({ error: "Claude no ha querido hacer esta propuesta. Prueba a reformular la idea." }, 422);
      if (d.stop_reason === "max_tokens") return json({ error: "La propuesta salió demasiado larga. Prueba otra vez." }, 502);

      const texts = (d.content || []).filter((c) => c.type === "text");
      const raw = texts.length ? texts[texts.length - 1].text : "";
      try {
        const out = JSON.parse(raw);
        return json({ ok: true, propuesta: out, usage: d.usage || null, model: d.model || MODEL });
      } catch (e) { last = d; }
    }
    return json({ error: "La propuesta llegó incompleta. Prueba otra vez." }, 502);
  }
};
