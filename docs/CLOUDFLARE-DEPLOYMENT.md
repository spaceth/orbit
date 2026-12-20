# Cloudflare deployment

## Prerequisites

- Cloudflare account with Workers and D1
- Wrangler authenticated locally or in CI
- Next.js 16.5.3 or later, as required by `@opennextjs/cloudflare`

## Create resources

Use separate databases for development, preview, and production.

```bash
npx wrangler d1 create orbit-archive-dev
npx wrangler d1 create orbit-archive-preview
npx wrangler d1 create orbit-archive-prod
```

Put the returned database IDs into `wrangler.jsonc`. Do not commit API tokens.

```bash
npm run db:migrate:local
npx wrangler d1 migrations apply orbit-archive-preview --remote --env preview
npx wrangler d1 migrations apply orbit-archive-prod --remote --env production
```

Optional secret:

```bash
npx wrangler secret put ADMIN_TOKEN --env preview
```

## Local development

```bash
npm install
npm run db:migrate:local
npm run dev
```

The tracker continues to work from the bundled fallback until the local archive has records. The archive UI is at `/archive`.

Workers preview:

```bash
npm run preview
```

## Preview deploy

```bash
npx opennextjs-cloudflare build
npx opennextjs-cloudflare deploy --env preview
```

Production runs on the `orbit` Worker with D1 `orbit-archive-prod`.

Wrangler sets each static asset `Content-Type` from the file extension. A direct upload must send that MIME type on every asset part. `public/_headers` also sets `Content-Type` for JavaScript, CSS, fonts, and the OEM worker `.ts` asset, because a missing JavaScript type prevents the browser OEM worker from loading.

## Production

1. Deploy the `orbit` Worker with D1 `orbit-archive-prod`.
2. Verify the tracker, `/api/omm/[id]`, and `/archive` on the workers.dev hostname.
3. Attach `orbit.spaceth.co` and `data.orbit.spaceth.co` as Worker custom domains. Remove any existing CNAME for those hostnames first, because a custom domain cannot be created on a hostname that already has a CNAME.
4. Keep the Netlify site available for rollback.

## Rollback

1. Remove the Worker custom domain for `orbit.spaceth.co` and restore the CNAME to `spaceth-orbit.netlify.app`.
2. Roll back the Worker version with `npx wrangler rollback` if the issue is code, not data.
3. D1 data is not rolled back with Worker code. Restore from a D1 export if a migration must be reversed.
