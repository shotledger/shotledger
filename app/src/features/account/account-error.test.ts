import { AuthError } from '@shotledger/shared';

import { errorKeyFor } from './account-error';

const refusal = (status: number, code: string) =>
  new AuthError(status, JSON.stringify({ code, message: 'm' }));

describe('email sign-in and sign-up errors on the phone', () => {
  it.each([
    ['signIn', refusal(403, 'EMAIL_NOT_VERIFIED'), 'emailNotVerified'],
    ['signUp', refusal(409, 'SIGNUP_PENDING_VERIFICATION'), 'signUpPending'],
    ['signUp', refusal(403, 'SIGNUP_CLOSED'), 'signUpClosed'],
    ['signIn', refusal(401, 'INVALID_EMAIL_OR_PASSWORD'), 'invalidCredentials'],
    ['signIn', new AuthError(403, 'x'), 'invalidCredentials'],
    ['signUp', new AuthError(422, 'x'), 'emailInUse'],
    ['signIn', new AuthError(400, 'x'), 'invalidCredentials'],
    ['signUp', new AuthError(503, 'x'), 'network'],
    ['signUp', new AuthError(409, 'x'), 'unknown'],
  ] as const)('%s answered %o is %s', (intent, error, expected) => {
    expect(errorKeyFor(error, intent)).toBe(expected);
  });

  it('a request that never reached the server is a network failure', () => {
    expect(errorKeyFor(new TypeError('Network request failed'), 'signIn')).toBe('network');
  });
});
