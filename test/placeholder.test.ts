import { describe, expect, test } from "bun:test";
import { MAX_SIZE, parseColor, parsePath, placeholder, SvgGenerator, toDataUri } from "../src";

/** Tag names in an SVG, to prove nothing extra was injected. */
const tags = (svg: string) => [...svg.matchAll(/<\/?([a-zA-Z]+)/g)].map((m) => m[1]);
const attr = (svg: string, name: string) => new RegExp(`${name}="([^"]*)"`).exec(svg)?.[1];

describe("placeholder", () => {
  test("draws a rectangle with the size as the text by default", () => {
    const { svg, mimeType } = placeholder({ width: 200, height: 100 });
    expect(mimeType).toBe("image/svg+xml");
    expect(svg).toStartWith(
      '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100" viewBox="0 0 200 100"',
    );
    expect(svg).toContain('<rect width="100%" height="100%" fill="#333"/>');
    expect(svg).toContain('fill="#ddd"');
    expect(svg).toContain(">200 × 100</text>");
    expect(tags(svg)).toEqual(["svg", "rect", "text", "text", "svg"]);
  });

  test("makes a square when there's no height", () => {
    expect(placeholder({ width: 64 }).svg).toContain('viewBox="0 0 64 64"');
  });

  test("leaves out the text element for empty text", () => {
    const { svg } = placeholder({ width: 10, text: "" });
    expect(tags(svg)).toEqual(["svg", "rect", "svg"]);
    expect(attr(svg, "aria-label")).toBe("10 × 10");
  });

  test("escapes text, so markup can't get in", () => {
    const { svg } = placeholder({ width: 300, text: `<script>alert("x")</script> & 'more'` });
    expect(svg).toContain(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;more&#39;</text>",
    );
    expect(tags(svg)).toEqual(["svg", "rect", "text", "text", "svg"]);
  });

  test("rejects colours that aren't colours", () => {
    for (const background of [
      'f00"/><script>alert(1)</script>',
      "url(#x)",
      "red;",
      "expression()",
    ]) {
      expect(() => placeholder({ width: 10, background })).toThrow(TypeError);
    }
  });

  test("rejects sizes out of range", () => {
    for (const width of [0, -1, 1.5, Number.NaN, MAX_SIZE + 1]) {
      expect(() => placeholder({ width })).toThrow(RangeError);
    }
    expect(() => placeholder({ width: 10, height: 0 })).toThrow(RangeError);
    expect(() => placeholder({ width: MAX_SIZE, height: MAX_SIZE })).not.toThrow();
  });

  test("removes control characters and limits the text length", () => {
    expect(placeholder({ width: 100, text: "a\u0000b\nc" }).svg).toContain(">a b c</text>");
    const long = placeholder({ width: 100, text: "x".repeat(500) }).svg;
    expect(long).toContain(`>${"x".repeat(200)}</text>`);
  });

  test("fits the font to the width and the height", () => {
    const size = (width: number, height: number, text?: string) =>
      Number(attr(placeholder({ width, height, text }).svg, "font-size"));
    expect(size(400, 100, "logo")).toBe(40); // limited by height
    expect(size(100, 400, "a long piece of text")).toBe(7.5); // limited by width
    expect(size(2000, 1000, "big")).toBe(400); // no longer capped at 24
  });

  test("takes a font, but only a list of names", () => {
    expect(placeholder({ width: 10, font: "Georgia, serif" }).svg).toContain(
      'font-family="Georgia, serif"',
    );
    expect(() => placeholder({ width: 10, font: 'x"/><script>' })).toThrow(TypeError);
  });

  test("toDataUri encodes the SVG", () => {
    const uri = toDataUri(placeholder({ width: 10 }).svg);
    expect(uri).toStartWith("data:image/svg+xml,%3Csvg");
    expect(decodeURIComponent(uri.slice(19))).toStartWith("<svg");
  });
});

describe("parseColor", () => {
  test.each([
    ["f00", "#f00"],
    ["#F00", "#f00"],
    ["ff000080", "#ff000080"],
    ["SteelBlue", "steelblue"],
    ["transparent", "transparent"],
    ["rgb(255, 0, 0)", "rgb(255, 0, 0)"],
    ["rgb(255 0 0 / 50%)", "rgb(255 0 0 / 50%)"],
    ["hsl(120deg 50% 50%)", "hsl(120deg 50% 50%)"],
  ])("accepts %s", (input, output) => {
    expect(parseColor(input)).toBe(output);
  });

  test.each(["fff0f", "notacolour", "url(x)", "rgb(1,2,3);x", "var(--a)", ""])(
    "rejects %s",
    (input) => {
      expect(parseColor(input)).toBeUndefined();
    },
  );
});

describe("parsePath", () => {
  test("reads every part", () => {
    expect(parsePath("/400x100/fff/333/Our+logo")).toEqual({
      width: 400,
      height: 100,
      background: "fff",
      foreground: "333",
      text: "Our logo",
    });
  });

  test("needs only the width", () => {
    expect(parsePath("/300")).toEqual({ width: 300 });
    expect(parsePath("200x100/")).toEqual({ width: 200, height: 100 });
  });

  test("allows .svg on the last part, and × as the separator", () => {
    expect(parsePath("/400x100.svg")).toEqual({ width: 400, height: 100 });
    expect(parsePath("/400×100/red.svg")).toEqual({ width: 400, height: 100, background: "red" });
    expect(parsePath("/64/fff/000/hi.svg").text).toBe("hi");
  });

  test("decodes text, including slashes", () => {
    expect(parsePath("/400/fff/000/a%2Fb/c%20d").text).toBe("a/b/c d");
  });

  test("rejects a bad size", () => {
    expect(() => parsePath("/abc")).toThrow(RangeError);
    expect(() => parsePath("/")).toThrow(RangeError);
    expect(() => parsePath("/400x")).toThrow(RangeError);
  });
});

describe("SvgGenerator (version 1)", () => {
  test("still works with the version 1 arguments", () => {
    const { svg, mimeType } = new SvgGenerator("200x100", "f00", "white", "Hello+World");
    expect(mimeType).toBe("image/svg+xml");
    expect(svg).toContain('width="200" height="100"');
    expect(svg).toContain('fill="#f00"');
    expect(svg).toContain('fill="white"');
    expect(svg).toContain(">Hello World</text>");
  });

  test("keeps the version 1 defaults", () => {
    const { svg } = new SvgGenerator("300");
    expect(svg).toContain('width="300" height="300"');
    expect(svg).toContain('fill="#333"');
    expect(svg).toContain(">300 × 300</text>");
  });

  test("throws on input version 1 turned into a broken image", () => {
    expect(() => new SvgGenerator("abc")).toThrow(RangeError);
    expect(() => new SvgGenerator("100", '"/><script>')).toThrow(TypeError);
  });
});
