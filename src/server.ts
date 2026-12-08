import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { CMS_ORIGIN, SITE_ORIGIN } from "./lib/skin/site-origins";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

const AUTH_ORIGIN = "https://custom-glow-genius.lovable.app";
const OAUTH_INITIATE = "/~oauth/initiate";

function redirectHostedRequest(request: Request): Response | undefined {
  const url = new URL(request.url);
  const page = url.pathname.replace(/\/+$/, "") || "/";

  if (url.origin === CMS_ORIGIN) {
    if (page === "/") return Response.redirect(new URL("/admin", CMS_ORIGIN), 302);
    if (page === "/auth") return Response.redirect(new URL("/cms-login", CMS_ORIGIN), 302);
    if (
      page !== "/admin" &&
      page !== "/cms-login" &&
      !(page === "/api/partner-feed" && request.method === "POST") &&
      url.pathname !== "/favicon.ico" &&
      url.pathname !== "/robots.txt" &&
      !url.pathname.startsWith("/assets/")
    ) {
      const destination = new URL(SITE_ORIGIN);
      destination.pathname = url.pathname;
      destination.search = url.search;
      return Response.redirect(destination, 308);
    }
  }

  if (url.origin === SITE_ORIGIN && ["/admin", "/cms-login"].includes(page)) {
    const destination = new URL(page, CMS_ORIGIN);
    destination.search = url.search;
    return Response.redirect(destination, 308);
  }

  if (url.origin === AUTH_ORIGIN && !url.pathname.startsWith("/~oauth/")) {
    const destination = new URL(SITE_ORIGIN);
    destination.pathname = url.pathname;
    destination.search = url.search;
    return Response.redirect(destination, 308);
  }

  if (url.origin !== SITE_ORIGIN || url.pathname !== OAUTH_INITIATE || request.method !== "GET") {
    return;
  }

  // Lovable still manages Google OAuth for the existing account database.
  const provider = url.searchParams.get("provider");
  const redirectUri = url.searchParams.get("redirect_uri");
  const state = url.searchParams.get("state");
  if (
    provider !== "google" ||
    redirectUri !== `${SITE_ORIGIN}/progress` ||
    !state ||
    !/^[a-z0-9]{1,64}$/i.test(state)
  ) {
    return new Response("Invalid Google sign-in request.", { status: 400 });
  }

  const destination = new URL(OAUTH_INITIATE, AUTH_ORIGIN);
  destination.search = new URLSearchParams({
    provider,
    redirect_uri: redirectUri,
    state,
  }).toString();
  return Response.redirect(destination, 302);
}

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const redirect = redirectHostedRequest(request);
      if (redirect) return redirect;
      const { origin, pathname } = new URL(request.url);
      if (origin === SITE_ORIGIN && pathname === "/sitemap.xml" && request.method === "GET") {
        const { renderSitemap } = await import("./lib/cms/sitemap");
        return renderSitemap();
      }
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
