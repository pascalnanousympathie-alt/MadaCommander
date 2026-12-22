// Static Vercel output and the server fallback must advertise the same OAuth origin.
// Never derive an install command from the request Host or embed arbitrary config.
const production = "mada-commander-public-mcp.vercel.app";
export function previewLinks(html, env = process.env) {
  if (env.VERCEL_ENV !== "preview") return html;
  const base = env.MADA_PUBLIC_BASE_URL || "https://" + env.VERCEL_URL;
  const host = /^https:\/\/(mada-commander-public-[a-z0-9-]+\.vercel\.app)\/?$/.exec(base)?.[1];
  const preview = host && host !== production ? host : "preview-unconfigured.invalid";
  // Only the host is replaced so encoded IDE links retain their escaping.
  if(!host||host===production)return html.replaceAll(production,preview);
  return html.replaceAll(production,preview).replace('<section class="card install" id="installAgent">','<p><a class="btn" href="/cloud-check.html#cloud">Cloud autonome · sans téléphone</a></p><section class="card install" id="installAgent">');
}
