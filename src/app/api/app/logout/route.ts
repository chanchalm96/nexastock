import { withLang } from "@/lib/i18n-server";
import { appJson, appLogout } from "@/server/app-api";

export const POST = () => withLang(() => appJson(async (ctx) => { await appLogout(ctx); return null; }));
