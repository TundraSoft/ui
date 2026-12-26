/**
 * Starts the example app. `UI_ASSETS=cdn` loads the bundle from jsDelivr
 * (needs the published package); the default self-hosts dist/ at /ui.
 * `PORT` overrides 8010. `APP_SECRET` (32 characters or more) signs the
 * CSRF token; without it the app makes a key of its own at every start,
 * which is for development only.
 */
import { getEnv } from "@tundralibs/compat/runtime";
import { createApp } from "./app.ts";

const env = getEnv();
const assets = env.UI_ASSETS === "cdn" ? "cdn" : (env.UI_ASSETS as `/${string}` | undefined) ?? "/ui";
const secret = env.APP_SECRET || undefined;
if (!secret) console.warn("APP_SECRET is not set: using a random development key that changes at every start.");
const app = await createApp({ port: Number(env.PORT) || 8010, assets, secret });
await app.start();
console.log(`@tundralibs/ui example — http://127.0.0.1:${app.port}/ (assets: ${assets})`);
