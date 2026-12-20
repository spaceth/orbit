# Cloudflare deployment

## Prerequisites

- Cloudflare account with Workers and D1
- Wrangler authenticated locally or in the production build
- Next.js 16.5.3 or later, as required by `@opennextjs/cloudflare`
- Node.js 22

## Live database

Orbit uses one D1 database, `orbit-archive-prod` (`defc2768-7a24-44ad-8ef4-9712f5e0fa86`). Do not create a local D1 database for development.

Apply schema changes to the live database:

```bash
npm run db:migrate:prod
```

The optional admin secret is already a Worker secret on `orbit`. Set or rotate it with:

```bash
npx wrangler secret put ADMIN_TOKEN --env production
```

## Local development

```bash
npm install
npx wrangler login
npm run dev
```

The local server uses the live `orbit-archive-prod` database through a remote D1 binding. The tracker is at `/`. The archive is at `/archive`.

Workers preview, still against the live database:

```bash
npm run preview
```

## Production

Production is the `orbit` Worker. `orbit.spaceth.co` and `data.orbit.spaceth.co` are attached as custom domains.

Deploy from `main`. A commit on `main` builds and deploys production. The build applies pending remote migrations, then runs the OpenNext production deploy.

Manual deploy of the current checkout:

```bash
npm run db:migrate:prod
npm run deploy
```

`npm run deploy` builds with OpenNext and deploys the `production` Wrangler environment.

Wrangler sets each static asset `Content-Type` from the file extension. A direct upload must send that MIME type on every asset part. `public/_headers` also sets `Content-Type` for JavaScript, CSS, fonts, and the OEM worker `.ts` asset, because a missing JavaScript type prevents the browser OEM worker from loading.

## Rollback

1. Remove the Worker custom domain for `orbit.spaceth.co` and restore the CNAME to `spaceth-orbit.netlify.app`.
2. Roll back the Worker version with `npx wrangler rollback` if the issue is code, not data.
3. D1 data is not rolled back with Worker code. Restore from a D1 export if a migration must be reversed.

The Netlify site remains available for DNS rollback.
