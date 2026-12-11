# @nexustech/svg-generator

Placeholder images as SVG, made in your own app or Worker.

Hosted placeholder services set tracking cookies and see every page that uses them. This package draws the same kind of image locally, so your pages make no requests to anyone else.

- **A real image**: `image/svg+xml`, tiny, sharp at any size.
- **Safe with request input**: sizes and colours are validated and text is escaped, so it can sit behind a public URL.
- **Text that fits**: the font scales with the width and the height.
- **No dependencies**: runs in Node, Bun, browsers and Cloudflare Workers.

There's a hosted version too, with no cookies and no tracking: `https://placeholder.nexustech.com.au/400x100`.

## Install

```sh
bun add @nexustech/svg-generator
# or
npm install @nexustech/svg-generator
```

Version 2 is ESM only, and needs Node 20 or later.

## Use

```ts
import { placeholder } from "@nexustech/svg-generator";

const { svg, mimeType } = placeholder({
  width: 400,
  height: 100,
  background: "fff",
  foreground: "333",
  text: "logo",
});
```

| Option       | Default             | Accepts                                                                              |
| ------------ | ------------------- | ------------------------------------------------------------------------------------ |
| `width`      | required            | A whole number from 1 to 4,000                                                       |
| `height`     | the width           | The same                                                                             |
| `background` | `#333`              | Hex with or without `#` (3, 4, 6 or 8 digits), a CSS colour name, `rgb()` or `hsl()` |
| `foreground` | `#ddd`              | The same                                                                             |
| `text`       | `400 × 100`         | Up to 200 characters. An empty string shows no text                                  |
| `font`       | a system font stack | A list of font names, such as `"Georgia, serif"`                                     |

Invalid input throws: a `RangeError` for a size, a `TypeError` for a colour or font. The text is always escaped.

For an `<img>` without a request, turn the SVG into a `data:` URI:

```ts
import { placeholder, toDataUri } from "@nexustech/svg-generator";

const src = toDataUri(placeholder({ width: 320, height: 180 }).svg);
```

## Serve placeholders from your own URL

`parsePath()` reads the URL format, so a route takes a few lines:

```
/<width>x<height>/<background>/<foreground>/<text>
```

Only the width is required, a `.svg` extension is allowed, and `+` in the text means a space.

| Path                                   | Image                                       |
| -------------------------------------- | ------------------------------------------- |
| `/400x100/fff/333/logo`                | 400 by 100, white background, charcoal text |
| `/300x100/steelblue/white/Hello+there` | Named colours, and a space in the text      |
| `/200x100`                             | Default colours, with the size as the text  |
| `/300`                                 | 300 by 300                                  |
| `/64/green/green`                      | A block of colour                           |

### Cloudflare Workers, Bun or Deno

```ts
import { parsePath, placeholder } from "@nexustech/svg-generator";

export default {
  fetch(request: Request) {
    try {
      const { svg, mimeType } = placeholder(parsePath(new URL(request.url).pathname));
      return new Response(svg, {
        headers: {
          "Content-Type": mimeType,
          "Cache-Control": "public, max-age=31536000, immutable",
          "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
        },
      });
    } catch (error) {
      return new Response(String(error), { status: 400 });
    }
  },
};
```

### Express

```ts
import { parsePath, placeholder } from "@nexustech/svg-generator";
import { Router } from "express";

export const image = Router();

// Every path under the mount point, whatever Express version.
image.use((req, res) => {
  try {
    const { svg, mimeType } = placeholder(parsePath(req.path));
    res.type(mimeType).set("Cache-Control", "public, max-age=31536000, immutable").send(svg);
  } catch (error) {
    res.status(400).send(String(error));
  }
});

// app.use("/image", image);  then  <img src="/image/400x100/fff/333/logo">
```

The `Content-Security-Policy` header matters if anyone can open an image directly: an SVG opened on its own is a document, and the header stops it running anything.

## Upgrading from version 1

`new SvgGenerator(dimensions, bgColor, fgColor, text)` still works and returns `{ svg, mimeType }` as before. What changed:

- **Input is checked.** Version 1 put the text and colours into the SVG as they were, so a crafted URL could inject markup or script. Version 2 escapes the text and throws on sizes and colours it doesn't accept. If you pass request input straight in, catch the error and return a 400.
- **The text fits the image.** The font used to be capped at 24 pixels; it now scales with the width and the height.
- **The default text** is `200 × 100` rather than `200 x 100`, and the default font is the system font rather than Arial.
- **ESM only**, built to `dist/` rather than `lib/`.
- **The Vue demo app is gone.** The hosted version is now a Cloudflare Worker that returns real images, in `worker/`.

New code should use `placeholder()` and `parsePath()`.

## Development

Developed with [Bun](https://bun.sh).

```sh
bun install
bun run check    # Biome and TypeScript
bun test         # library and Worker, with coverage
bun run build    # the package, in dist/
bun run dev      # the Worker on http://localhost:8788
```

The hosted Worker deploys with `bunx wrangler deploy`.

The version 1 demo at `dynamic-svg.web.app` now only redirects (301) to `placeholder.nexustech.com.au`, keeping the path and query, so old placeholder links still work. Its config is in `firebase-redirect/`; deploy it with `firebase deploy --only hosting --project dynamic-svg` from that folder.

### Releasing

Releases are published from GitHub Actions with npm trusted publishing, so no npm token is stored anywhere.

1. Update `version` in `package.json` and merge to `main`.
2. Publish a GitHub release tagged `v` plus the version, for example `v2.0.0`.
3. The publish workflow checks, builds and tests the package, then stages it on npm.
4. A maintainer approves the staged version on npmjs.com with 2FA, and it goes live.

## Licence

Apache 2.0. See [LICENSE](LICENSE).
