import { generateId } from "@bogo/shared";
import type { Context } from "hono";
import { Hono } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import type { AppEnv } from "../types.js";
import { sha256Hex } from "../utils/hash.js";

export const authRoutes = new Hono<AppEnv>();

// GET /api/auth/cli — browser-mediated bearer token issuance for the bogo CLI.
//
// Two-stage flow (defense against drive-by CSRF on this side-effecting GET):
//
//   Stage 1 (no `confirm` query): render an HTML consent page and set a
//   SameSite=Strict, HttpOnly CSRF cookie. The form action is GET to this
//   same endpoint with `confirm=<csrf_token>` in the URL. Attacker pages
//   loaded cross-site cannot read the cookie and cannot construct a
//   matching `confirm` value, so a malicious <img src> / <script src> /
//   window.open against this URL stops at a no-op HTML response — no DB
//   write, no token issued.
//
//   Stage 2 (with `confirm=<csrf_token>` matching the cookie): verify both,
//   mint a bogo_* token, revoke any prior cli-login row for this owner
//   (one active per identity — bounds blast radius of any flow bug), and
//   302 to the loopback callback.
//
// Other invariants:
//   - authMethod must be cf-access-jwt or localhost; bearer callers are 403
//     so a leaked token cannot self-rotate (would defeat revocation).
//   - `callback` must be a loopback URL with pathname `/callback` over HTTP
//     (open-redirect guard; matches cli-base performLogin's bound surface).
authRoutes.get("/cli", async (c) => {
	const method = c.get("authMethod");
	if (method !== "cf-access-jwt" && method !== "localhost") {
		return c.json({ error: "CLI login requires browser session" }, 403);
	}

	const email = c.get("userEmail");
	if (!email) {
		return c.json({ error: "No authenticated user" }, 401);
	}

	const callback = c.req.query("callback") ?? "";
	const state = c.req.query("state") ?? "";
	if (!isLoopbackCallback(callback)) {
		return c.text("Invalid callback URL", 400);
	}

	const confirm = c.req.query("confirm");
	if (!confirm) {
		// Stage 1: render consent page + set CSRF cookie.
		const csrfToken = generateCsrfToken();
		setCookie(c, CSRF_COOKIE, csrfToken, {
			path: "/api/auth/cli",
			httpOnly: true,
			sameSite: "Strict",
			secure: c.req.url.startsWith("https://"),
			maxAge: 600, // 10 minutes — user must confirm before this expires
		});
		// Anti-clickjacking: the CSRF cookie defeats blind cross-site form
		// submission, but a third-party page could still iframe this consent
		// page and trick the user into clicking the (real) Authorize button.
		// `frame-ancestors 'none'` + the legacy XFO header refuse all
		// embedding; that is sufficient for the clickjacking threat. We do
		// NOT include `form-action 'self'` here because the consent flow
		// rides through Cloudflare Access, whose 302 chain trips up strict
		// form-action validation in some browsers and breaks the legitimate
		// submission. The CSRF cookie (HttpOnly + SameSite=Strict) is the
		// authoritative defense against forged submits.
		c.header("Content-Security-Policy", "frame-ancestors 'none'; base-uri 'none'");
		c.header("X-Frame-Options", "DENY");
		return c.html(renderConsentHtml({ email, callback, state, csrfToken }));
	}

	// Stage 2: verify confirm matches the CSRF cookie.
	const cookieCsrf = getCookie(c, CSRF_COOKIE);
	if (!cookieCsrf || !constantTimeEqual(confirm, cookieCsrf)) {
		return c.text("Invalid or missing CSRF token", 403);
	}

	const plain = generateToken();
	const hash = await sha256Hex(plain);
	const prefix = plain.slice(0, 12);

	// One active CLI token per identity. Revoke any prior cli-login token
	// for this owner before minting. This caps the blast radius of any flow
	// bug (e.g., a future regression in the consent page) and bounds row
	// growth in api_tokens — there is no admin UI to clean up.
	await c.env.DB.batch([
		c.env.DB.prepare(
			"UPDATE api_tokens SET revoked_at = ? WHERE owner_email = ? AND label = 'cli-login' AND revoked_at IS NULL",
		).bind(new Date().toISOString(), email),
		c.env.DB.prepare(
			"INSERT INTO api_tokens (id, owner_email, token_hash, prefix, label) VALUES (?, ?, ?, ?, ?)",
		).bind(generateId(), email, hash, prefix, "cli-login"),
	]);

	// Clear the CSRF cookie after use — it is single-shot.
	setCookie(c, CSRF_COOKIE, "", {
		path: "/api/auth/cli",
		httpOnly: true,
		sameSite: "Strict",
		secure: c.req.url.startsWith("https://"),
		maxAge: 0,
	});

	const redirect = new URL(callback);
	redirect.searchParams.set("api_key", plain);
	if (state) redirect.searchParams.set("state", state);
	redirect.searchParams.set("email", email);
	return c.redirect(redirect.toString(), 302);
});

export function isLoopbackCallback(raw: string): boolean {
	try {
		const u = new URL(raw);
		if (u.protocol !== "http:") return false;
		// Reject any userinfo (`http://evil.com@127.0.0.1/callback`). The URL
		// still resolves to loopback so it is not an exfiltration risk on its
		// own, but address-bar phishing combines well with userinfo so we
		// refuse on principle. The URL parser also normalises IPv4 aliases
		// (127.1, 0x7f000001, 2130706433) to "127.0.0.1", which is fine — they
		// genuinely point at loopback.
		if (u.username !== "" || u.password !== "") return false;
		if (!["127.0.0.1", "localhost", "[::1]"].includes(u.hostname)) return false;
		if (u.pathname !== "/callback") return false;
		return true;
	} catch {
		return false;
	}
}

function generateToken(): string {
	const bytes = new Uint8Array(32);
	crypto.getRandomValues(bytes);
	const b64 = btoa(String.fromCharCode(...bytes))
		.replace(/\+/g, "-")
		.replace(/\//g, "_")
		.replace(/=+$/, "");
	return `bogo_${b64}`;
}

const CSRF_COOKIE = "bogo_cli_csrf";

function generateCsrfToken(): string {
	const bytes = new Uint8Array(32);
	crypto.getRandomValues(bytes);
	return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function constantTimeEqual(a: string, b: string): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) {
		diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	}
	return diff === 0;
}

function escapeHtml(s: string): string {
	return s
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

function renderConsentHtml(params: {
	email: string;
	callback: string;
	state: string;
	csrfToken: string;
}): string {
	const email = escapeHtml(params.email);
	const callback = escapeHtml(params.callback);
	const state = escapeHtml(params.state);
	const csrf = escapeHtml(params.csrfToken);
	return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Authorize bogo CLI</title>
  <style>
    :root {
      color-scheme: light dark;
      --bg: hsl(0 0% 95%);
      --card: hsl(0 0% 98%);
      --surface: hsl(0 0% 100%);
      --fg: hsl(0 0% 10%);
      --muted: hsl(0 0% 40%);
      --border: hsl(0 0% 89%);
      --primary: hsl(237 66% 58%);
      --primary-hover: hsl(237 66% 52%);
      --primary-fg: #ffffff;
      --ring: hsl(237 66% 58%);
      --shadow-card: inset 0 -1px 0 0 rgb(0 0 0 / 0.03), 0 1px 2px 0 rgb(0 0 0 / 0.04), 0 4px 12px -6px rgb(0 0 0 / 0.06);
      --shadow-solid: inset 0 1px 0 0 rgb(255 255 255 / 0.16), inset 0 -1px 0 0 rgb(0 0 0 / 0.12), 0 1px 2px 0 rgb(0 0 0 / 0.12);
    }
    @media (prefers-color-scheme: dark) {
      :root {
        --bg: hsl(0 0% 7.5%);
        --card: hsl(0 0% 10%);
        --surface: hsl(0 0% 12.5%);
        --fg: hsl(0 0% 93%);
        --muted: hsl(0 0% 63%);
        --border: hsl(0 0% 19%);
        --primary: hsl(237 66% 58%);
        --primary-hover: hsl(237 66% 64%);
        --ring: hsl(237 66% 77%);
        --shadow-card: inset 0 1px 0 0 rgb(255 255 255 / 0.06), inset 0 -1px 0 0 rgb(0 0 0 / 0.28), 0 1px 2px 0 rgb(0 0 0 / 0.3), 0 4px 12px -6px rgb(0 0 0 / 0.4);
        --shadow-solid: inset 0 1px 0 0 rgb(255 255 255 / 0.18), 0 1px 2px 0 rgb(0 0 0 / 0.4);
      }
    }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: "Inter", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
      background: var(--bg);
      color: var(--fg);
      min-height: 100dvh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 1rem;
      -webkit-font-smoothing: antialiased;
    }
    .card {
      width: 100%;
      max-width: 22rem;
      border-radius: 0.75rem;
      overflow: hidden;
      background: var(--card);
      border: 1px solid var(--border);
      box-shadow: var(--shadow-card);
    }
    .card-header {
      background: var(--primary);
      color: var(--primary-fg);
      padding: 0.875rem 1.25rem;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.9375rem;
      font-weight: 600;
      letter-spacing: -0.014em;
    }
    .brand-mark {
      width: 1.5rem;
      height: 1.5rem;
      border-radius: 0.375rem;
      background: rgb(255 255 255 / 0.92);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    .brand-mark img {
      width: 1.125rem;
      height: 1.125rem;
      display: block;
    }
    .badge-type {
      font-size: 0.6875rem;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: rgb(255 255 255 / 0.84);
    }
    .card-body {
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    .heading {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }
    h1 {
      font-size: 1.125rem;
      line-height: 1.35;
      font-weight: 600;
      letter-spacing: -0.018em;
      color: var(--fg);
    }
    .lead {
      font-size: 0.8125rem;
      line-height: 1.45;
      color: var(--muted);
    }
    .details {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 0.5rem;
      padding: 0.75rem;
      display: flex;
      flex-direction: column;
      gap: 0.625rem;
    }
    .detail-row {
      display: flex;
      flex-direction: column;
      gap: 0.125rem;
    }
    .detail-label {
      font-size: 0.6875rem;
      font-weight: 600;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--muted);
    }
    .email {
      font-size: 0.875rem;
      font-weight: 500;
      color: var(--fg);
      word-break: break-all;
    }
    .callback {
      font-family: "JetBrains Mono", "SFMono-Regular", ui-monospace, Menlo, Monaco, Consolas, monospace;
      font-size: 0.75rem;
      line-height: 1.4;
      color: var(--fg);
      word-break: break-all;
    }
    .note {
      font-size: 0.75rem;
      line-height: 1.45;
      color: var(--muted);
    }
    form { width: 100%; }
    button {
      width: 100%;
      min-height: 2.375rem;
      padding: 0.5rem 1rem;
      border: 0;
      border-radius: 0.5rem;
      background: var(--primary);
      color: var(--primary-fg);
      font-family: inherit;
      font-size: 0.875rem;
      font-weight: 500;
      cursor: pointer;
      box-shadow: var(--shadow-solid);
      transition: background-color 120ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    button:hover { background: var(--primary-hover); }
    button:focus-visible {
      outline: 2px solid var(--ring);
      outline-offset: 2px;
    }
    .card-footer {
      border-top: 1px solid var(--border);
      padding: 0.625rem 1.25rem;
      font-size: 0.6875rem;
      line-height: 1.45;
      color: var(--muted);
    }
  </style>
</head>
<body>
  <main class="card" data-basalt-surface-root="">
    <div class="card-header">
      <div class="brand">
        <span class="brand-mark"><img src="/logo-24.png" alt=""></span>
        <span>bogo</span>
      </div>
      <span class="badge-type">CLI Auth</span>
    </div>
    <div class="card-body">
      <div class="heading">
        <h1>Authorize bogo CLI</h1>
        <p class="lead">Grant your local command line access to your Bogo workspaces.</p>
      </div>
      <div class="details">
        <div class="detail-row">
          <span class="detail-label">Account</span>
          <span class="email">${email}</span>
        </div>
        <div class="detail-row">
          <span class="detail-label">Callback</span>
          <span class="callback">${callback}</span>
        </div>
      </div>
      <p class="note">Issuing a new token automatically revokes any previous CLI token for this account.</p>
      <form method="GET" action="/api/auth/cli">
        <input type="hidden" name="callback" value="${callback}">
        <input type="hidden" name="state" value="${state}">
        <input type="hidden" name="confirm" value="${csrf}">
        <button type="submit">Authorize</button>
      </form>
    </div>
    <div class="card-footer">
      Secure sign-in · Close this tab if you didn’t initiate this request
    </div>
  </main>
</body>
</html>`;
}

// Re-exported only for unit tests.
export { constantTimeEqual as _constantTimeEqual };
export type _AuthContext = Context<AppEnv>;
