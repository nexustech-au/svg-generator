// Local dev server under Bun (wrangler dev needs Node): bun run dev
import worker from "../worker/index";

const port = Number(process.env.PORT ?? 8788);
Bun.serve({ port, fetch: (request) => worker.fetch(request) });
console.log(`Placeholder service on http://localhost:${port}/`);
