// description: Proxy del build web: conserva las URLs actuales (/{uuid}, /recuperar/{token}, /ajustes/{slug}) con rewrite a las páginas query y redirige /practice/{id} a /{id}.
// context: M-001.2; la extensión .web.ts lo excluye del build Android (allí no hay servidor ni proxy) gracias a pageExtensions de next.config.ts. Solo actúa sobre las formas históricas; el resto de rutas siguen de largo.

import { NextResponse, type NextRequest } from "next/server";

import { resolveWebLegacyRoute } from "./lib/web-rewrites";

export function proxy(request: NextRequest) {
  const action = resolveWebLegacyRoute(request.nextUrl.pathname);
  if (action === null) return NextResponse.next();

  const url = request.nextUrl.clone();
  if (action.kind === "redirect") {
    url.pathname = action.pathname;
    url.search = "";
    return NextResponse.redirect(url);
  }

  url.pathname = action.pathname;
  url.searchParams.set(action.param, action.value);
  return NextResponse.rewrite(url);
}
