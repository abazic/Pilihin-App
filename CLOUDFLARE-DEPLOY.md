# Cloudflare Workers deployment

This project uses the OpenNext Cloudflare adapter to run the existing Next.js application on Cloudflare Workers.

## Workers Builds settings

- Repository: `abazic/Pilihin-App`
- Production branch: `main`
- Root directory: `/`
- Build command: `npm install --no-audit --no-fund && npx @opennextjs/cloudflare build`
- Deploy command: `npx wrangler deploy`
- Preview builds: keep disabled until the production Worker has been smoke-tested.

Because the repository's npm lockfile predates the Cloudflare adapter dependencies, set the Workers Builds variable `SKIP_DEPENDENCY_INSTALL=1`. The build command above then runs `npm install` to reconcile and install the dependencies from package.json before building. Do not use `npm ci` until package-lock.json has been regenerated and committed.

## Runtime environment variables

Configure the same required application environment variables in the Worker's **Settings > Variables and Secrets**. At minimum, review the Supabase URL and anon key, plus any Google Drive credentials or other server-side values used by the application. Add secrets as encrypted secrets, not as committed values.

Also configure the required build-time variables in **Settings > Build > Build variables and secrets** if Next.js static generation or server-side build steps read them during compilation. Never commit credentials to this repository.

## Local commands

- `npm run dev`: regular Next.js development server.
- `npm run preview`: build and preview using the Workers runtime.
- `npm run deploy`: build and deploy using OpenNext.

Vercel configuration is intentionally retained. Do not switch DNS or remove the Vercel deployment until the Cloudflare Worker has been deployed and the app's admin, gallery, booking, Google Drive, Supabase, and Realtime flows have been tested.
