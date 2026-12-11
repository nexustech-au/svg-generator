/** The CSS named colours (CSS Color Module Level 4), plus `transparent`. */
const NAMED = new Set(
  (
    "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue " +
    "blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk " +
    "crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki " +
    "darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen " +
    "darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue " +
    "dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite " +
    "gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki " +
    "lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan " +
    "lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen " +
    "lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen " +
    "magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen " +
    "mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream " +
    "mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid " +
    "palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum " +
    "powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown " +
    "seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen " +
    "steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow " +
    "yellowgreen transparent"
  ).split(" "),
);

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
// rgb(), rgba(), hsl() and hsla() with numbers, percentages, commas, spaces,
// slashes and the deg unit only, so nothing else can get into the attribute.
const FUNCTION = /^(rgba?|hsla?)\(\s*[\d.%,/\s-]+(deg)?[\d.%,/\s-]*\)$/i;

/**
 * Turn a colour from a URL or an option into a value that is safe to put in
 * an SVG attribute: `f00`, `#f00`, `ff000080`, `steelblue`, `rgb(255 0 0)`.
 * Hex needs no `#`, since a URL can't carry one. Returns `undefined` for
 * anything else.
 */
export function parseColor(value: string): string | undefined {
  const color = value.trim();
  const hex = HEX.exec(color);
  if (hex) return `#${hex[1]?.toLowerCase()}`;
  const lower = color.toLowerCase();
  if (NAMED.has(lower)) return lower;
  if (color.length <= 64 && FUNCTION.test(color)) return lower.replace(/\s+/g, " ");
  return undefined;
}
