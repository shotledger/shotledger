import { describe, expect, it } from 'vitest';

import { AuthError, createAccountApi } from './index';

const api = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  createAccountApi({
    fetchImpl: async () => new Response(JSON.stringify(body), { status, headers }),
    baseUrl: 'https://example.invalid',
    getToken: () => null,
  });

const user = { id: 'u1', email: 'a@example.invalid' };

describe('signUp', () => {
  it('answers the session when the server signs the new account in', async () => {
    await expect(
      api(200, { token: 't', user }, { 'set-auth-token': 't' }).signUp(
        'a@example.invalid',
        'pw',
        'A',
      ),
    ).resolves.toEqual({ token: 't', userId: 'u1', email: 'a@example.invalid' });
  });

  it('answers null when the server asks for the email to be confirmed first', async () => {
    await expect(
      api(200, { token: null, user }).signUp('a@example.invalid', 'pw', 'A'),
    ).resolves.toBeNull();
  });

  it('still refuses a success that carries neither a session nor a null token', async () => {
    await expect(api(200, { user }).signUp('a@example.invalid', 'pw', 'A')).rejects.toBeInstanceOf(
      AuthError,
    );
  });
});

describe('AuthError', () => {
  it("carries better-auth's error code", () => {
    expect(new AuthError(403, '{"code":"EMAIL_NOT_VERIFIED","message":"x"}').code).toBe(
      'EMAIL_NOT_VERIFIED',
    );
  });

  it.each(['', 'not json', 'null', '{"code":3}'])('has no code for %j', (body) => {
    expect(new AuthError(400, body).code).toBeNull();
  });
});
