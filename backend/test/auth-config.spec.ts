import {
  applyD1Migrations,
  createExecutionContext,
  createScheduledController,
  env,
  waitOnExecutionContext,
} from 'cloudflare:test';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { AuthConfigError, createAuth, DEV_SECRET } from '../src/auth/better-auth';
import { verificationEmail } from '../src/auth/verification-email';
import { UNVERIFIED_USER_TTL_MS } from '../src/db/expired-records-purge';
import { ALL_MIGRATIONS } from '../src/db/migrations';
import worker from '../src/index';
import { createOutbox } from './outbox';

const ORIGIN = 'https://localhost';
const outbox = createOutbox();

// What a deployed env looks like (backend/wrangler.jsonc `env.production`),
// with a stand-in for the secret `wrangler secret put` provides.
const deployedEnv: Env = {
  ...env,
  ENVIRONMENT: 'production',
  BETTER_AUTH_SECRET: 'test-only-secret-0123456789abcdefghijklmnopqrstuvwxyz',
  BETTER_AUTH_URL: ORIGIN,
  BETTER_AUTH_TRUSTED_ORIGINS: 'shotledger://',
  SIGNUP_ALLOWED_EMAILS: '*',
  EMAIL: outbox.binding,
  EMAIL_FROM: 'no-reply@example.com',
};

async function fetchApp(target: Env, path: string, init: RequestInit) {
  const ctx = createExecutionContext();
  const response = await worker.fetch(new Request(`${ORIGIN}${path}`, init), target, ctx);
  await waitOnExecutionContext(ctx);
  await response.text();
  return response;
}

function signIn(target: Env, ip: string, origin = ORIGIN) {
  return fetchApp(target, '/api/auth/sign-in/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin, 'cf-connecting-ip': ip },
    body: JSON.stringify({ email: 'nobody@example.com', password: 'wrong password 123' }),
  });
}

function signUp(target: Env, email: string, origin: string, ip = '192.0.2.50') {
  return fetchApp(target, '/api/auth/sign-up/email', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin, 'cf-connecting-ip': ip },
    body: JSON.stringify({ email, name: 'Test User', password: 'correct horse battery staple' }),
  });
}

beforeAll(async () => {
  await applyD1Migrations(env.DB, ALL_MIGRATIONS);
});

async function rateLimitKeys(ip: string): Promise<string[]> {
  const { results } = await env.DB.prepare('SELECT key FROM rate_limit WHERE key LIKE ?')
    .bind(`${ip}|%`)
    .all<{ key: string }>();
  return results.map((row) => row.key);
}

describe('better-auth rate limiting', () => {
  it('a deployed env refuses the sixth sign-in from one IP within 60 s', async () => {
    const results: number[] = [];
    for (let i = 0; i < 6; i += 1) results.push((await signIn(deployedEnv, '192.0.2.1')).status);
    expect(results.slice(0, 5)).not.toContain(429);
    expect(results[5]).toBe(429);
  });

  it('applies the same rule to sign-up', async () => {
    const results: number[] = [];
    for (let i = 0; i < 6; i += 1) {
      const response = await fetchApp(deployedEnv, '/api/auth/sign-up/email', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: ORIGIN,
          'cf-connecting-ip': '192.0.2.5',
        },
        body: JSON.stringify({ email: `s${i}@example.com`, name: 'T', password: 'short' }),
      });
      results.push(response.status);
    }
    expect(results.slice(0, 5)).not.toContain(429);
    expect(results[5]).toBe(429);
  });

  it('refuses the eleventh session-list request from one IP within 60 s', async () => {
    const results: number[] = [];
    for (let i = 0; i < 11; i += 1) {
      const response = await fetchApp(deployedEnv, '/api/auth/list-sessions', {
        headers: { 'cf-connecting-ip': '192.0.2.7' },
      });
      results.push(response.status);
    }
    expect(results.slice(0, 10)).not.toContain(429);
    expect(results[10]).toBe(429);
  });

  it('keeps no row for a path that is not an endpoint', async () => {
    for (const path of ['/api/auth/no-such-path', '/api/auth/sign-in/nowhere', '/api/auth/a/b/c']) {
      await fetchApp(deployedEnv, path, {
        method: 'POST',
        headers: { origin: ORIGIN, 'cf-connecting-ip': '192.0.2.6' },
      });
    }
    await fetchApp(deployedEnv, '/api/auth/get-session', {
      headers: { 'cf-connecting-ip': '192.0.2.6' },
    });
    expect(await rateLimitKeys('192.0.2.6')).toEqual(['192.0.2.6|/get-session']);
  });

  it('counts each client IP separately, in D1', async () => {
    for (let i = 0; i < 6; i += 1) await signIn(deployedEnv, '192.0.2.2');
    expect((await signIn(deployedEnv, '192.0.2.3')).status).not.toBe(429);

    const row = await env.DB.prepare('SELECT count FROM rate_limit WHERE key = ?')
      .bind('192.0.2.3|/sign-in/email')
      .first<{ count: number }>();
    expect(row?.count).toBe(1);
  });

  it('is off in local development', async () => {
    const results: number[] = [];
    for (let i = 0; i < 5; i += 1) results.push((await signIn(env, '192.0.2.4')).status);
    expect(results).not.toContain(429);
  });
});

describe('better-auth origins', () => {
  it('accepts the web origin and the app scheme, and refuses any other', async () => {
    expect((await signUp(deployedEnv, 'web@example.com', ORIGIN)).status).toBe(200);
    expect((await signUp(deployedEnv, 'app@example.com', 'shotledger://')).status).toBe(200);
    // The generic scheme any app can register is no longer trusted (#671).
    expect((await signUp(deployedEnv, 'old@example.com', 'app://')).status).toBe(403);
    expect((await signUp(deployedEnv, 'other@example.com', 'https://other.example')).status).toBe(
      403,
    );
  });
});

describe('sign-up allowlist', () => {
  const closedEnv: Env = {
    ...deployedEnv,
    SIGNUP_ALLOWED_EMAILS: ' Owner@Example.com , second@example.com ',
  };

  async function userCount(email: string): Promise<number> {
    const row = await env.DB.prepare('SELECT count(*) AS n FROM "user" WHERE email = ?')
      .bind(email)
      .first<{ n: number }>();
    return row?.n ?? 0;
  }

  it('lets a listed address sign up, whatever its case', async () => {
    expect((await signUp(closedEnv, 'OWNER@example.com', ORIGIN, '192.0.2.61')).status).toBe(200);
    expect((await signUp(closedEnv, 'second@example.com', ORIGIN, '192.0.2.62')).status).toBe(200);
  });

  it('refuses any other address and creates no user', async () => {
    const response = await signUp(closedEnv, 'stranger@example.com', ORIGIN, '192.0.2.63');
    expect(response.status).toBe(403);
    expect(await userCount('stranger@example.com')).toBe(0);
  });

  it('refuses a listed address with extra text around it', async () => {
    expect((await signUp(closedEnv, 'xowner@example.com', ORIGIN, '192.0.2.64')).status).toBe(403);
    expect((await signUp(closedEnv, 'owner@example.com.evil', ORIGIN, '192.0.2.65')).status).toBe(
      403,
    );
  });

  it('* lets anyone sign up', async () => {
    expect((await signUp(deployedEnv, 'anyone@example.com', ORIGIN, '192.0.2.66')).status).toBe(
      200,
    );
  });

  it('local development leaves sign-up open when unset', async () => {
    expect(env.SIGNUP_ALLOWED_EMAILS).toBeUndefined();
    expect((await signUp(env, 'local@example.com', ORIGIN, '192.0.2.67')).status).toBe(200);
  });
});

describe('email verification in a deployed env', () => {
  const PASSWORD = 'correct horse battery staple';
  let ipCounter = 100;
  const ip = () => `192.0.2.${(ipCounter += 1)}`;

  async function post(path: string, body: unknown) {
    const ctx = createExecutionContext();
    const response = await worker.fetch(
      new Request(`${ORIGIN}/api/auth${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: ORIGIN, 'cf-connecting-ip': ip() },
        body: JSON.stringify(body),
      }),
      deployedEnv,
      ctx,
    );
    await waitOnExecutionContext(ctx);
    return { response, json: await response.json<{ code?: string } | null>() };
  }

  async function open(link: string) {
    const ctx = createExecutionContext();
    const response = await worker.fetch(
      new Request(`${ORIGIN}${link}`, {
        redirect: 'manual',
        headers: { 'cf-connecting-ip': ip() },
      }),
      deployedEnv,
      ctx,
    );
    await waitOnExecutionContext(ctx);
    await response.text();
    return response;
  }

  const signUpAs = (email: string, password = PASSWORD) =>
    post('/sign-up/email', { email, name: email, password });
  const signInAs = (email: string, password = PASSWORD) =>
    post('/sign-in/email', { email, password });

  it('sends a link from EMAIL_FROM on sign-up and starts no session', async () => {
    const before = outbox.sent.length;
    const { response } = await signUpAs('verify-new@example.com');
    expect(response.status).toBe(200);
    expect(response.headers.get('set-auth-token')).toBeNull();
    const sent = outbox.sent.slice(before);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ from: 'no-reply@example.com', to: 'verify-new@example.com' });
    expect(outbox.linkFor('verify-new@example.com')).toMatch(/^\/api\/auth\/verify-email\?token=/);
  });

  it('refuses sign-in until the link is opened, and sends a new link on each try', async () => {
    await signUpAs('verify-later@example.com');
    const before = outbox.sent.length;
    const refused = await signInAs('verify-later@example.com');
    expect(refused.response.status).toBe(403);
    expect(refused.json?.code).toBe('EMAIL_NOT_VERIFIED');
    expect(refused.response.headers.get('set-auth-token')).toBeNull();
    expect(outbox.sent.length).toBe(before + 1);

    expect((await open(outbox.linkFor('verify-later@example.com')!)).status).toBe(302);
    const signedIn = await signInAs('verify-later@example.com');
    expect(signedIn.response.status).toBe(200);
    expect(signedIn.response.headers.get('set-auth-token')).toBeTruthy();
  });

  it('refuses a second sign-up while the first waits on its link, keeping the first password', async () => {
    await signUpAs('verify-race@example.com', 'first password 1234');
    const second = await signUpAs('verify-race@example.com', 'second password 1234');
    expect(second.response.status).toBe(409);
    expect(second.json?.code).toBe('SIGNUP_PENDING_VERIFICATION');

    await open(outbox.linkFor('verify-race@example.com')!);
    expect(
      (await signInAs('verify-race@example.com', 'second password 1234')).response.status,
    ).toBe(401);
    expect((await signInAs('verify-race@example.com', 'first password 1234')).response.status).toBe(
      200,
    );
  });

  it('answers a sign-up for a confirmed address like a new one, without a second email', async () => {
    await signUpAs('verify-done@example.com');
    await open(outbox.linkFor('verify-done@example.com')!);
    const before = outbox.sent.length;
    const again = await signUpAs('verify-done@example.com', 'another password 1234');
    expect(again.response.status).toBe(200);
    expect(again.response.headers.get('set-auth-token')).toBeNull();
    expect(outbox.sent.length).toBe(before);
  });

  it('refuses an address that is not on the list before anything is sent', async () => {
    const closed: Env = { ...deployedEnv, SIGNUP_ALLOWED_EMAILS: 'owner@example.com' };
    const before = outbox.sent.length;
    const response = await signUp(closed, 'verify-stranger@example.com', ORIGIN, ip());
    expect(response.status).toBe(403);
    expect(outbox.sent.length).toBe(before);
  });
});

describe('the verification email', () => {
  it('carries the link in both languages, escaped in the HTML part', () => {
    const mail = verificationEmail('https://example.com/verify?token=a&b="c"');
    expect(mail.text.split('https://example.com/verify?token=a&b="c"')).toHaveLength(3);
    expect(mail.html).toContain('href="https://example.com/verify?token=a&amp;b=&quot;c&quot;"');
    expect(mail.html).not.toContain('"c""');
    expect(mail.subject).toContain('ShotLedger');
  });
});

describe('the unverified-account purge', () => {
  const now = Date.now();
  const insert = (id: string, verified: number, createdAt: number) =>
    env.DB.prepare(
      `INSERT INTO "user" (id, name, email, email_verified, created_at, updated_at)
       VALUES (?1, ?1, ?1 || '@purge.example', ?2, ?3, ?3)`,
    ).bind(id, verified, createdAt);

  async function remaining(): Promise<string[]> {
    const { results } = await env.DB.prepare(
      `SELECT id FROM "user" WHERE email LIKE '%@purge.example' ORDER BY id`,
    ).all<{ id: string }>();
    return results.map((row) => row.id);
  }

  it("deletes a deployed env's accounts left unconfirmed for a day, and keeps the rest", async () => {
    await env.DB.batch([
      insert('stale-unverified', 0, now - UNVERIFIED_USER_TTL_MS - 1_000),
      insert('fresh-unverified', 0, now - UNVERIFIED_USER_TTL_MS + 60_000),
      insert('stale-verified', 1, now - UNVERIFIED_USER_TTL_MS - 1_000),
    ]);

    await worker.scheduled(createScheduledController(), env);
    expect(await remaining()).toContain('stale-unverified');

    await worker.scheduled(createScheduledController(), deployedEnv);
    expect(await remaining()).toEqual(['fresh-unverified', 'stale-verified']);
  });
});

describe('a deployed env without its own config', () => {
  it.each([
    ['the dev placeholder secret', { BETTER_AUTH_SECRET: DEV_SECRET }, /dev placeholder/],
    ['no secret', { BETTER_AUTH_SECRET: undefined }, /missing or shorter/],
    ['an empty secret', { BETTER_AUTH_SECRET: '' }, /missing or shorter/],
    ['a 31-character secret', { BETTER_AUTH_SECRET: 'x'.repeat(31) }, /missing or shorter/],
    ['no BETTER_AUTH_URL', { BETTER_AUTH_URL: undefined }, /BETTER_AUTH_URL/],
    ['an http BETTER_AUTH_URL', { BETTER_AUTH_URL: 'http://localhost' }, /BETTER_AUTH_URL/],
    [
      'the REPLACE_ME BETTER_AUTH_URL',
      { BETTER_AUTH_URL: 'https://REPLACE_ME.invalid' },
      /BETTER_AUTH_URL/,
    ],
    ['a BETTER_AUTH_URL that is not a URL', { BETTER_AUTH_URL: 'localhost' }, /BETTER_AUTH_URL/],
    ['no EMAIL binding', { EMAIL: undefined }, /EMAIL send_email binding/],
    ['no EMAIL_FROM', { EMAIL_FROM: undefined }, /EMAIL_FROM/],
    ['an EMAIL_FROM that is not an address', { EMAIL_FROM: 'ShotLedger' }, /EMAIL_FROM/],
    ['a placeholder EMAIL_FROM', { EMAIL_FROM: 'no-reply@REPLACE_ME.invalid' }, /EMAIL_FROM/],
    ['no SIGNUP_ALLOWED_EMAILS', { SIGNUP_ALLOWED_EMAILS: undefined }, /SIGNUP_ALLOWED_EMAILS/],
    ['an empty SIGNUP_ALLOWED_EMAILS', { SIGNUP_ALLOWED_EMAILS: ' , ' }, /SIGNUP_ALLOWED_EMAILS/],
    [
      'SIGNUP_ALLOWED_EMAILS mixing * with an address',
      { SIGNUP_ALLOWED_EMAILS: '*,me@example.com' },
      /SIGNUP_ALLOWED_EMAILS/,
    ],
  ])('refuses to start with %s', (_label, override, message) => {
    expect(() => createAuth({ ...deployedEnv, ...override })).toThrow(AuthConfigError);
    expect(() => createAuth({ ...deployedEnv, ...override })).toThrow(message);
  });

  it('answers 500 and logs why', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = await fetchApp(
      { ...deployedEnv, BETTER_AUTH_SECRET: undefined },
      '/api/auth/get-session',
      {},
    );
    expect(response.status).toBe(500);
    expect(logged.mock.calls.flat().join(' ')).toContain(
      'AuthConfigError: BETTER_AUTH_SECRET is missing',
    );
    logged.mockRestore();
  });

  it('local development needs no secret', () => {
    expect(env.BETTER_AUTH_SECRET).toBeUndefined();
    expect(() => createAuth(env)).not.toThrow();
  });
});

describe('the development config', () => {
  it.each(['https://localhost', 'http://127.0.0.1:8787', 'http://[::1]:8787'])(
    'serves %s',
    async (origin) => {
      const ctx = createExecutionContext();
      const response = await worker.fetch(new Request(`${origin}/api/auth/get-session`), env, ctx);
      await waitOnExecutionContext(ctx);
      expect(response.status).toBe(200);
    },
  );

  it('refuses any other host, so a stray deploy of the top level serves nothing', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const ctx = createExecutionContext();
    const response = await worker.fetch(
      new Request('https://shotledger-backend.example.workers.dev/api/auth/get-session'),
      env,
      ctx,
    );
    await waitOnExecutionContext(ctx);
    expect(response.status).toBe(500);
    expect(logged.mock.calls.flat().join(' ')).toContain('local hosts only');
    logged.mockRestore();
  });
});

describe('the rate-limit purge cron', () => {
  it('deletes rows whose longest window has passed and keeps the rest', async () => {
    const now = Date.now();
    await env.DB.batch([
      env.DB.prepare(
        'INSERT INTO rate_limit (id, key, count, last_request) VALUES (?, ?, 1, ?)',
      ).bind('stale', '198.51.100.1|/get-session', now - 61_000),
      env.DB.prepare(
        'INSERT INTO rate_limit (id, key, count, last_request) VALUES (?, ?, 1, ?)',
      ).bind('fresh', '198.51.100.2|/get-session', now - 1_000),
    ]);

    await worker.scheduled(createScheduledController(), env);

    const { results } = await env.DB.prepare(
      "SELECT id FROM rate_limit WHERE key LIKE '198.51.100.%'",
    ).all<{ id: string }>();
    expect(results.map((row) => row.id)).toEqual(['fresh']);
  });
});

describe("the Worker's own responses", () => {
  it.each([
    ['GET', '/api/auth/get-session'],
    ['POST', '/sync/pull'],
    ['GET', '/photos/usage'],
    ['POST', '/account/delete'],
  ])('%s %s is not cached or sniffed', async (method, path) => {
    const response = await fetchApp(env, path, { method });
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  });
});
