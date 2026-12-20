import type { D1DatabaseLike } from "./d1";

export async function getArchiveDb(): Promise<D1DatabaseLike | null> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const context = await getCloudflareContext({ async: true });
    const db = (context.env as { DB?: D1DatabaseLike }).DB;
    return db ?? null;
  } catch {
    return null;
  }
}

export async function getAdminToken(): Promise<string | undefined> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const context = await getCloudflareContext({ async: true });
    return (context.env as { ADMIN_TOKEN?: string }).ADMIN_TOKEN;
  } catch {
    return process.env.ADMIN_TOKEN;
  }
}
