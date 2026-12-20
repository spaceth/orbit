// @ts-expect-error generated at OpenNext build time
import { default as handler } from "./.open-next/worker.js";

import { runScheduledIngestion } from "./src/lib/ingest/run";

export default {
  fetch: handler.fetch,

  async scheduled(
    _controller: ScheduledController,
    env: CloudflareEnv,
    ctx: ExecutionContext,
  ) {
    ctx.waitUntil(runScheduledIngestion(env.DB));
  },
} satisfies ExportedHandler<CloudflareEnv>;
