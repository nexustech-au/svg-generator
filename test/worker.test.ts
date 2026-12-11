import { describe, expect, test } from "bun:test";
import worker from "../worker/index";

const get = (path: string, method = "GET") =>
  worker.fetch(new Request(`https://placeholder.example${path}`, { method }));

describe("worker", () => {
  test("serves an SVG image with safe, cacheable headers", async () => {
    const response = get("/400x100/fff/333/logo");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/svg+xml; charset=utf-8");
    expect(response.headers.get("cache-control")).toContain("immutable");
    expect(response.headers.get("content-security-policy")).toStartWith("default-src 'none'");
    expect(response.headers.get("access-control-allow-origin")).toBe("*");
    expect(response.headers.get("set-cookie")).toBeNull();
    const svg = await response.text();
    expect(svg).toContain('fill="#fff"');
    expect(svg).toContain(">logo</text>");
  });

  test("answers HEAD without a body", async () => {
    const response = get("/100", "HEAD");
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("");
  });

  test("returns 400 with a reason for bad input", async () => {
    const response = get("/99999");
    expect(response.status).toBe(400);
    expect(await response.text()).toContain("from 1 to 4000");
    expect(get("/100/notacolour").status).toBe(400);
    expect(get("/100/%E0%A4%A").status).toBe(400);
  });

  test("escapes injected text", async () => {
    const svg = await get("/300/fff/000/%3Cscript%3Ealert(1)%3C%2Fscript%3E").text();
    expect(svg).not.toContain("<script");
    expect(svg).toContain("&lt;script&gt;");
  });

  test("serves the instructions page at the root, with no scripts allowed", async () => {
    const response = get("/");
    expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(response.headers.get("content-security-policy")).toContain("default-src 'none'");
    const html = await response.text();
    expect(html).toContain("https://placeholder.example/<b>width</b>");
    expect(html).not.toContain("<script");
  });

  test("refuses other methods, and has no favicon", () => {
    expect(get("/100", "POST").status).toBe(405);
    expect(get("/favicon.ico").status).toBe(404);
    expect(get("/robots.txt").status).toBe(200);
  });
});
