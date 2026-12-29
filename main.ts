// Curling Clash — entry point
// A single-file web curling game vs AI. The game itself lives in index.html
// (pure HTML/CSS/JS + Canvas, zero dependencies). This entry serves it with
// Bun when available; you can also just open index.html in a browser.

export const game = {
  name: "Curling Clash",
  title: "冰壶大作战 · Curling Clash",
  description:
    "Drag to aim with trajectory preview and power meter, spin control for curl, " +
    "hold-to-sweep to reduce friction, stone collisions and takeouts, " +
    "3 ends x 4 stones vs an AI that guards the house.",
  entry: "index.html",
  demo: "https://qzking399.github.io/curling-clash/",
  repo: "https://github.com/qzking399/curling-clash",
} as const;

// Minimal static server for local play: `bun run main.ts`
declare const Bun: any;
if (typeof Bun !== "undefined") {
  const port = Number((globalThis as any).process?.env?.PORT ?? 3000);
  Bun.serve({
    port,
    async fetch(req: Request) {
      const url = new URL(req.url);
      const path = url.pathname === "/" ? "/index.html" : url.pathname;
      const file = Bun.file("." + path);
      if (await file.exists()) return new Response(file);
      return new Response("Not found", { status: 404 });
    },
  });
  console.log(`🥌 Curling Clash running at http://localhost:${port}`);
}
