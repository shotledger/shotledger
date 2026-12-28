import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { passkey } from '@better-auth/passkey';
import { betterAuth } from 'better-auth';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { bearer } from 'better-auth/plugins';
import { drizzle } from 'drizzle-orm/d1';

import * as authSchema from '../db/auth-schema';
import { androidOrigin, signingFingerprints } from '../lib/app-association';
import { redactingAuthLogger } from '../lib/errors';
import { verificationEmail } from './verification-email';

/** `expo.scheme` in app/app.json. */
const APP_ORIGIN = 'shotledger://';

/** Local development and the test suite only; never a `vars` entry. */
export const DEV_SECRET = 'dev-placeholder-secret-never-use-in-production';

export class AuthConfigError extends Error {
  override name = 'AuthConfigError';
}

/**
 * A deployed env must bring its own secret and base URL: without a secret,
 * better-auth falls back to its public default and, with no `NODE_ENV` on
 * Workers, only warns.
 */
function deployedConfig(env: Env): {
  secret: string;
  baseURL: string;
  rpID: string;
  mailer: Mailer;
} {
  const secret = env.BETTER_AUTH_SECRET ?? '';
  if (secret === DEV_SECRET) throw new AuthConfigError('BETTER_AUTH_SECRET is the dev placeholder');
  if (secret.length < 32) {
    throw new AuthConfigError('BETTER_AUTH_SECRET is missing or shorter than 32 characters');
  }
  // `.invalid` is the REPLACE_ME placeholder in wrangler.jsonc.
  let url: URL | undefined;
  try {
    url = new URL(env.BETTER_AUTH_URL ?? '');
  } catch {
    url = undefined;
  }
  if (!url || url.protocol !== 'https:' || url.hostname.endsWith('.invalid')) {
    throw new AuthConfigError('BETTER_AUTH_URL is not set to an https origin');
  }
  return {
    secret,
    baseURL: url.origin,
    rpID: passkeyRpId(env.PASSKEY_RP_ID, url.hostname),
    mailer: deployedMailer(env),
  };
}

/** Sends the verification email: the `send_email` binding and its sender address. */
export interface Mailer {
  binding: SendEmail;
  from: string;
}

/**
 * A deployed env proves an address before its account can sign in, so it
 * cannot start without a way to send the proof.
 */
function deployedMailer(env: Env): Mailer {
  if (!env.EMAIL) throw new AuthConfigError('the EMAIL send_email binding is missing');
  const from = (env.EMAIL_FROM ?? '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(from) || from.endsWith('.invalid')) {
    throw new AuthConfigError('EMAIL_FROM is not an email address');
  }
  return { binding: env.EMAIL, from };
}

/** How long a verification link works (better-auth's default, stated). */
export const VERIFICATION_LINK_TTL_S = 60 * 60;

/**
 * The passkey relying-party id: the host passkeys are bound to. It defaults
 * to `BETTER_AUTH_URL`'s host; `PASSKEY_RP_ID` may widen it to a parent
 * domain (the apex), which then has to serve the app's `.well-known` files
 * too. Changing it later orphans every passkey already registered, so it is
 * chosen once, before the first deploy (#681).
 */
export function passkeyRpId(configured: string | undefined, host: string): string {
  const rpID = (configured ?? '').trim().toLowerCase() || host;
  if (rpID.endsWith('.invalid')) throw new AuthConfigError('PASSKEY_RP_ID is a placeholder');
  // WebAuthn §5.1.2: the origin's host or a parent domain of it (browsers
  // also refuse a public suffix such as `co.uk`).
  if (rpID !== host && !(host.endsWith(`.${rpID}`) && rpID.includes('.'))) {
    throw new AuthConfigError(`PASSKEY_RP_ID ${rpID} is not ${host} or a parent domain of it`);
  }
  return rpID;
}

/** `SIGNUP_ALLOWED_EMAILS` value that lets anyone sign up. */
export const SIGNUP_OPEN = '*';

/**
 * Who may create an account: `null` is anyone, otherwise the listed email
 * addresses, compared case-insensitively. A deployed env must say which,
 * so a forgotten setting closes sign-up rather than opening it; locally an
 * unset value leaves it open for development and tests.
 */
export function signupAllowlist(
  configured: string | undefined,
  deployed: boolean,
): Set<string> | null {
  const entries = list(configured).map((entry) => entry.toLowerCase());
  if (entries.length === 0) {
    if (deployed) throw new AuthConfigError('SIGNUP_ALLOWED_EMAILS is not set');
    return null;
  }
  if (entries.includes(SIGNUP_OPEN)) {
    if (entries.length > 1) {
      throw new AuthConfigError(`SIGNUP_ALLOWED_EMAILS mixes ${SIGNUP_OPEN} with addresses`);
    }
    return null;
  }
  return new Set(entries);
}

/** Refuses to create a user whose email is not on the list, whatever route creates it. */
export function checkSignupAllowed(allowed: Set<string> | null, email: string): void {
  if (allowed === null || allowed.has(email.trim().toLowerCase())) return;
  throw new APIError('FORBIDDEN', { message: 'Sign-up is closed', code: 'SIGNUP_CLOSED' });
}

const AUTH_BASE_PATH = '/api/auth';

/** Per client IP. The longest window any rule uses; the purge cron keeps rows this long. */
const SIGN_IN_UP_RULE = { window: 60, max: 5 };
/** Listing and revoking sessions: a stolen token should not sweep them unthrottled. */
const SESSION_ADMIN_RULE = { window: 60, max: 10 };
/**
 * Each call stores a challenge row. A browser asks again after every
 * cancelled or failed passkey prompt, so this is looser than sign-in.
 */
const PASSKEY_OPTIONS_RULE = { window: 60, max: 10 };
export const RATE_LIMIT_LONGEST_WINDOW_MS = 60_000;

/**
 * A sign-in that asks not to be remembered (`rememberMe: false`, which the
 * web app sends) lasts this long from sign-in and is never extended, so a
 * tab closed without Sign Out stops working and leaves the device list.
 * A phone's session keeps better-auth's 7 days, renewed by use.
 */
export const WEB_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

/** better-auth gives a not-remembered session 24 h; a phone's runs 7 days. */
const NOT_REMEMBERED_MAX_SPAN_MS = 24 * 60 * 60 * 1000;

export function isWebSession(session: { createdAt: Date; expiresAt: Date }): boolean {
  return session.expiresAt.getTime() - session.createdAt.getTime() <= NOT_REMEMBERED_MAX_SPAN_MS;
}

type HookContext = { body?: unknown; query?: unknown; context?: unknown } | null;

/**
 * Email sign-in says so in its body. The passkey endpoint's body schema
 * drops unknown fields, so a passkey sign-in says so in the query instead
 * (`?rememberMe=false`).
 */
export function asksNotToBeRemembered(ctx: HookContext): boolean {
  if ((ctx?.body as { rememberMe?: unknown } | undefined)?.rememberMe === false) return true;
  return (ctx?.query as { rememberMe?: unknown } | undefined)?.rememberMe === 'false';
}

function webSessionExpiry(
  session: { createdAt: Date },
  ctx: HookContext,
): { data: { expiresAt: Date } } | undefined {
  if (!asksNotToBeRemembered(ctx)) return undefined;
  return { data: { expiresAt: new Date(session.createdAt.getTime() + WEB_SESSION_TTL_MS) } };
}

/** get-session has already put the session it found on the context. */
function keepWebSessionExpiry(
  update: { expiresAt?: Date },
  ctx: HookContext,
): { data: { expiresAt: Date } } | undefined {
  const current = (ctx?.context as { session?: { session?: { createdAt: Date; expiresAt: Date } } })
    ?.session?.session;
  if (update.expiresAt === undefined || !current || !isWebSession(current)) return undefined;
  return { data: { ...update, expiresAt: current.expiresAt } };
}

/** Whether `path` (below /api/auth) is one of better-auth's endpoints; `:param` segments match any segment. */
export function isAuthEndpoint(path: string, endpointPaths: readonly string[]): boolean {
  const segments = path.split('/');
  return endpointPaths.some((endpoint) => {
    const parts = endpoint.split('/');
    return (
      parts.length === segments.length &&
      parts.every((part, i) => part.startsWith(':') || part === segments[i])
    );
  });
}

function authPathOf(request: Request): string {
  const pathname = new URL(request.url).pathname.replace(/\/+$/, '');
  return pathname.startsWith(`${AUTH_BASE_PATH}/`)
    ? pathname.slice(AUTH_BASE_PATH.length)
    : pathname;
}

function list(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

/**
 * See docs/specs/backend-auth-photos-spec.md §2. `bearer()` lets a mobile
 * client send `Authorization: Bearer <sessionToken>` instead of relying on
 * cookies, matching the shape `backend/src/auth.ts`'s `Authenticator`
 * interface already expects.
 *
 * Deployed envs (`ENVIRONMENT` other than `development`, backend/wrangler.jsonc)
 * set `BETTER_AUTH_URL` and `BETTER_AUTH_TRUSTED_ORIGINS`, and turn on the
 * rate limiter. Locally the base URL is taken from the request and the
 * secret defaults to `DEV_SECRET`.
 *
 * Passkeys (#681): the rp id is `passkeyRpId`'s, and a deployed env accepts
 * a ceremony only from its own web origin and from the Android app signed
 * with a key in `ANDROID_SIGNING_CERT_SHA256`. Locally the rp id is `localhost`
 * (open the web app at http://localhost:8787, not 127.0.0.1) and the
 * request's Origin is used, which better-auth has already checked against
 * the trusted origins.
 *
 * TODO(social-sign-in): needs real OAuth app registrations (Google/Apple
 * client id + secret) only the maintainer can create — `socialProviders`
 * would go here once those exist.
 */
/**
 * What the Worker uses of a better-auth instance. Named rather than inferred:
 * the inferred type reaches into `@simplewebauthn/server`'s types, which a
 * declaration file cannot name.
 */
export interface Auth {
  handler(request: Request): Promise<Response>;
  api: {
    getSession(args: { headers: Headers }): Promise<{ user: { id: string } } | null>;
  };
}

export function createAuth(env: Env): Auth {
  const deployed = env.ENVIRONMENT !== 'development';
  const { secret, baseURL, rpID, mailer } = deployed
    ? deployedConfig(env)
    : {
        secret: env.BETTER_AUTH_SECRET || DEV_SECRET,
        baseURL: env.BETTER_AUTH_URL || undefined,
        rpID: undefined,
        mailer: null,
      };
  // Deployed, an account signs in only once its email is confirmed; locally
  // there is no mail to send, so sign-up signs in at once.
  const verifyEmail = mailer !== null;
  const allowedSignups = signupAllowlist(env.SIGNUP_ALLOWED_EMAILS, deployed);
  // The web origin, and the Android app signed with each listed key (#681).
  const passkeyOrigins =
    deployed && baseURL
      ? [baseURL, ...signingFingerprints(env.ANDROID_SIGNING_CERT_SHA256).map(androidOrigin)]
      : null;
  // Filled in once the instance exists; the rate limiter reads it per request.
  let endpointPaths: string[] = [];
  const auth = betterAuth({
    database: drizzleAdapter(drizzle(env.DB), { provider: 'sqlite', schema: authSchema }),
    secret,
    baseURL,
    trustedOrigins: [...new Set([APP_ORIGIN, ...list(env.BETTER_AUTH_TRUSTED_ORIGINS)])],
    emailAndPassword: { enabled: true, requireEmailVerification: verifyEmail },
    ...(mailer && {
      emailVerification: {
        sendOnSignUp: true,
        // A sign-in that is refused for an unconfirmed address sends a new link.
        sendOnSignIn: true,
        expiresIn: VERIFICATION_LINK_TTL_S,
        sendVerificationEmail: async ({ user, url }: { user: { email: string }; url: string }) => {
          await mailer.binding.send({
            from: mailer.from,
            to: user.email,
            ...verificationEmail(url),
          });
        },
      },
    }),
    // Email sign-up is checked here, before better-auth: once verification
    // is on, it answers a sign-up that a `user.create` hook refuses with the
    // same success as a new one (anti-enumeration), so a stranger would wait
    // for an email that never comes. The hook below still covers every other
    // route that creates a user.
    //
    // A second sign-up for an address that is still waiting on its link is
    // refused, so whoever signed up first cannot be silently overtaken, and
    // the owner learns that a sign-up is pending (`purgeUnverifiedUsers`
    // frees the address after a day).
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== '/sign-up/email') return;
        const email = (ctx.body as { email?: unknown } | undefined)?.email;
        if (typeof email !== 'string') return;
        checkSignupAllowed(allowedSignups, email);
        if (!verifyEmail) return;
        const found = await ctx.context.internalAdapter.findUserByEmail(email.trim().toLowerCase());
        if (found && !found.user.emailVerified) {
          throw new APIError('CONFLICT', {
            message: 'A sign-up for this address is waiting for its email to be confirmed',
            code: 'SIGNUP_PENDING_VERIFICATION',
          });
        }
      }),
    },
    // Per-isolate memory would not limit anything on Workers, so the
    // counters live in D1 (`rate_limit`, purged by the cron in index.ts),
    // one row per IP and path. Only real endpoints are counted, so a client
    // cannot mint rows with made-up paths. Otherwise better-auth's defaults
    // apply: 100 requests per 10 s; change-password/change-email 3 per 10 s.
    // `/delete-user` is off (the app deletes through /account/delete) but
    // still answers, so it gets the strictest rule.
    rateLimit: {
      enabled: deployed,
      storage: 'database',
      customRules: {
        '/sign-in/email': SIGN_IN_UP_RULE,
        '/sign-up/email': SIGN_IN_UP_RULE,
        '/list-sessions': SESSION_ADMIN_RULE,
        '/revoke-session': SESSION_ADMIN_RULE,
        '/revoke-sessions': SESSION_ADMIN_RULE,
        '/revoke-other-sessions': SESSION_ADMIN_RULE,
        '/delete-user': SIGN_IN_UP_RULE,
        '/passkey/generate-authenticate-options': PASSKEY_OPTIONS_RULE,
        '/passkey/verify-authentication': SIGN_IN_UP_RULE,
        '/passkey/generate-register-options': SESSION_ADMIN_RULE,
        '/passkey/verify-registration': SESSION_ADMIN_RULE,
        '/passkey/delete-passkey': SESSION_ADMIN_RULE,
        '/passkey/update-passkey': SESSION_ADMIN_RULE,
        '/**': (request, current) => isAuthEndpoint(authPathOf(request), endpointPaths) && current,
      },
    },
    advanced: { ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] } },
    logger: redactingAuthLogger,
    // Otherwise its router console.errors an unexpected error whole, query
    // parameters included; thrown, it reaches `logSafeErrors` instead.
    onAPIError: { throw: true },
    plugins: [bearer(), passkey({ rpName: 'ShotLedger', rpID, origin: passkeyOrigins })],
    databaseHooks: {
      user: {
        create: {
          before: (user) => {
            checkSignupAllowed(allowedSignups, user.email);
            return Promise.resolve(undefined);
          },
        },
      },
      session: {
        create: { before: (session, ctx) => Promise.resolve(webSessionExpiry(session, ctx)) },
        // get-session renews a session by moving its expiry; a web one keeps it.
        update: { before: (update, ctx) => Promise.resolve(keepWebSessionExpiry(update, ctx)) },
      },
    },
  });
  endpointPaths = Object.values(auth.api as Record<string, { path?: string }>)
    .map((endpoint) => endpoint.path)
    .filter((path): path is string => typeof path === 'string');
  return auth;
}
