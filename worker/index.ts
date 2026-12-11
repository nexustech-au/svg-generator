// Placeholder image service: GET /<width>x<height>/<background>/<foreground>/<text>
// returns an SVG image. No cookies, no tracking, no third-party requests.

import { MAX_SIZE, MAX_TEXT, parsePath, placeholder } from "../src";

const SVG_HEADERS = {
  "Content-Type": "image/svg+xml; charset=utf-8",
  // The same URL always gives the same image.
  "Cache-Control": "public, max-age=31536000, immutable",
  // An SVG opened directly is a document: allow no scripts or requests.
  "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
  "X-Content-Type-Options": "nosniff",
  "Access-Control-Allow-Origin": "*",
  "Cross-Origin-Resource-Policy": "cross-origin",
};

const examples = [
  ["/400x100/fff/333/logo", "400 by 100, white background, charcoal text"],
  ["/300x100/steelblue/white/Hello+there", "named colours, and + for spaces"],
  ["/200x100", "default colours, with the size as the text"],
  ["/120", "a square"],
  ["/64/green/green", "a block of colour, text the same colour"],
  ["/320x180/1e293b/f8fafc", "hex without the #"],
];

function home(origin: string): Response {
  const rows = examples
    .map(
      ([path, about]) =>
        `<tr><td><a href="${path}"><code>${path}</code></a><br><small>${about}</small></td><td><img src="${path}" alt=""></td></tr>`,
    )
    .join("");
  const html = `<!doctype html>
<html lang="en-AU">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Placeholder images</title>
<style>
body{font:16px/1.5 system-ui,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem;color:#1e293b}
code{background:#f1f5f9;padding:.1em .3em;border-radius:4px}
pre{background:#f1f5f9;padding:1rem;border-radius:6px;overflow:auto}
table{border-collapse:collapse;width:100%}td{padding:.75rem .5rem;border-top:1px solid #e2e8f0;vertical-align:middle}
img{max-width:100%;display:block;outline:1px solid #e2e8f0}a{color:#1d4ed8}
</style>
</head>
<body>
<h1>Placeholder images</h1>
<p>SVG placeholders for layouts and prototypes. No cookies and no tracking.</p>
<pre>${origin}/<b>width</b>x<b>height</b>/<b>background</b>/<b>foreground</b>/<b>text</b></pre>
<p>Only the width is required. Colours are hex without the <code>#</code>, CSS colour names, or <code>rgb()</code> and <code>hsl()</code>. Use <code>+</code> for spaces in the text. Sizes go up to ${MAX_SIZE} pixels and text up to ${MAX_TEXT} characters. The text shrinks to fit.</p>
<table>${rows}</table>
<h2>Run it yourself</h2>
<p>The generator is open source: <a href="https://github.com/nexustech-au/svg-generator">nexustech-au/svg-generator</a>. Install <code>@nexustech/svg-generator</code> and serve placeholders from your own app, so your pages make no requests to anyone else.</p>
</body>
</html>`;
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      "Content-Security-Policy":
        "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}

function text(status: number, body: string, extra: Record<string, string> = {}): Response {
  return new Response(`${body}\n`, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Content-Type-Options": "nosniff",
      ...extra,
    },
  });
}

export default {
  fetch(request: Request): Response {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return text(405, "Only GET and HEAD are supported", { Allow: "GET, HEAD" });
    }
    const url = new URL(request.url);
    if (url.pathname === "/") return home(url.origin);
    if (url.pathname === "/robots.txt") return text(200, "User-agent: *\nAllow: /");
    if (url.pathname === "/favicon.ico") return text(404, "Not found");
    try {
      const { svg } = placeholder(parsePath(url.pathname));
      return new Response(request.method === "HEAD" ? null : svg, { headers: SVG_HEADERS });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid request";
      return text(400, `${message}. See ${url.origin}/ for the format.`);
    }
  },
};
