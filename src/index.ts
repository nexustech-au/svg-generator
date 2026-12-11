import { parseColor } from "./colors";

export { parseColor };

/** Options for {@link placeholder}. */
export interface PlaceholderOptions {
  /** Width in pixels, 1 to {@link MAX_SIZE}. */
  width: number;
  /** Height in pixels. Defaults to the width, for a square. */
  height?: number;
  /** Background colour: hex with or without `#`, a CSS colour name, or rgb()/hsl(). @default "#333" */
  background?: string;
  /** Text colour, in the same forms. @default "#ddd" */
  foreground?: string;
  /** The text to show. An empty string shows none. @default "<width> × <height>" */
  text?: string;
  /** Font family for the text. @default a system font stack */
  font?: string;
}

/** The SVG and its MIME type, ready to send. */
export interface Placeholder {
  svg: string;
  mimeType: "image/svg+xml";
}

/** The largest width or height accepted. */
export const MAX_SIZE = 4000;

/** The longest text accepted, in characters. */
export const MAX_TEXT = 200;

const MIME_TYPE = "image/svg+xml";
const DEFAULT_FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
// Font names: letters, digits, spaces, quotes, commas and hyphens only.
const SAFE_FONT = /^[\w\s,'"-]{1,200}$/;

function escapeXml(text: string): string {
  return text.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c,
  );
}

function size(value: number, name: string): number {
  if (!Number.isInteger(value) || value < 1 || value > MAX_SIZE) {
    throw new RangeError(`${name} must be a whole number from 1 to ${MAX_SIZE}`);
  }
  return value;
}

function color(value: string, name: string): string {
  const parsed = parseColor(value);
  if (!parsed) throw new TypeError(`${name} isn't a colour: ${JSON.stringify(value)}`);
  return parsed;
}

/**
 * Pick a font size that fits the text inside the image: no wider than 90% of
 * the width, assuming an average character is about 0.6 em wide, and no taller
 * than 40% of the height.
 */
function fontSize(width: number, height: number, text: string): number {
  const length = [...text].length || 1;
  const fit = Math.min((width * 0.9) / (length * 0.6), height * 0.4);
  return Math.max(1, Math.round(fit * 10) / 10);
}

/**
 * Make a placeholder image as an SVG string. Every input is validated, and
 * the text is escaped, so it's safe to build from request parameters.
 *
 * @throws RangeError for a size out of range, TypeError for a bad colour or font.
 *
 * @example
 * const { svg, mimeType } = placeholder({ width: 400, height: 100, text: "logo" });
 */
export function placeholder(options: PlaceholderOptions): Placeholder {
  const width = size(options.width, "width");
  const height = size(options.height ?? width, "height");
  const background = color(options.background ?? "333", "background");
  const foreground = color(options.foreground ?? "ddd", "foreground");
  const font = options.font ?? DEFAULT_FONT;
  if (!SAFE_FONT.test(font)) throw new TypeError("font may only contain a list of font names");
  // Control characters have no place in an image, and some are invalid XML.
  // biome-ignore lint/suspicious/noControlCharactersInRegex: removing them is the point
  const raw = (options.text ?? `${width} × ${height}`).replace(/[\u0000-\u001f\u007f]/g, " ");
  const text = [...raw].slice(0, MAX_TEXT).join("").trim();

  const parts = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeXml(text || `${width} × ${height}`)}">`,
    `<rect width="100%" height="100%" fill="${background}"/>`,
  ];
  if (text) {
    parts.push(
      `<text x="50%" y="50%" fill="${foreground}" font-family="${escapeXml(font)}" font-size="${fontSize(width, height, text)}" dominant-baseline="central" text-anchor="middle">${escapeXml(text)}</text>`,
    );
  }
  parts.push("</svg>");
  return { svg: parts.join(""), mimeType: MIME_TYPE };
}

/**
 * Read placeholder options from a URL path, in the form
 * `/<width>x<height>/<background>/<foreground>/<text>`. Everything after the
 * width is optional, a `.svg` extension is allowed, and `+` in the text means
 * a space. Throws like {@link placeholder} when a part is invalid.
 *
 * @example
 * parsePath("/400x100/fff/333/Our+logo");
 * // { width: 400, height: 100, background: "fff", foreground: "333", text: "Our logo" }
 */
export function parsePath(path: string): PlaceholderOptions {
  const segments = path
    .replace(/^\/+|\/+$/g, "")
    .split("/")
    .map((segment) => decodeURIComponent(segment.replace(/\+/g, " ")));
  const [dimensions = "", background, foreground, ...rest] = segments;
  const match = /^(\d{1,5})(?:[x×](\d{1,5}))?(?:\.svg)?$/i.exec(dimensions);
  if (!match) throw new RangeError(`"${dimensions}" isn't a size like 400x100 or 300`);
  const options: PlaceholderOptions = { width: Number(match[1]) };
  if (match[2]) options.height = Number(match[2]);
  const strip = (value: string) => value.replace(/\.svg$/i, "");
  if (background) options.background = strip(background);
  if (foreground) options.foreground = strip(foreground);
  // Text may contain "/" once decoded, so join whatever is left.
  if (rest.length) options.text = strip(rest.join("/"));
  return options;
}

/** An SVG as a `data:` URI, for an `<img src>` or CSS `url()`. */
export function toDataUri(svg: string): string {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/**
 * The version 1 interface, kept so existing code keeps working.
 *
 * @deprecated Use {@link placeholder}, or {@link parsePath} for URL segments.
 * @example
 * const { svg, mimeType } = new SvgGenerator("200x100", "f00", "white", "Hello+World");
 */
export class SvgGenerator implements Placeholder {
  readonly svg: string;
  readonly mimeType = MIME_TYPE;

  constructor(dimensions: string, bgColor?: string, fgColor?: string, text?: string) {
    const parsed = parsePath(String(dimensions));
    const options: PlaceholderOptions = { ...parsed };
    if (bgColor) options.background = bgColor;
    if (fgColor) options.foreground = fgColor;
    if (text) options.text = text.replace(/\+/g, " ");
    this.svg = placeholder(options).svg;
  }
}
