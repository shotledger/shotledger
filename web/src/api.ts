// Same-origin calls to the Worker (ARCHITECTURE.md § Web app). The token lives in
// sessionStorage, so it goes when the tab does, and a sign-in here asks not
// to be remembered, so the server ends it after a few hours as well.
import {
  startAuthentication,
  startRegistration,
  type PublicKeyCredentialCreationOptionsJSON,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/browser';
import { PROTOCOL_VERSION, type ClientChange } from '@shotledger/shared/src/sync';
import { pushChanges, type PushOutcome } from '@shotledger/shared/src/sync-client/direct-push';
import { discardRefused, type DiscardOutcome } from '@shotledger/shared/src/sync-client/discard';
import type { RowRef } from '@shotledger/shared/src/sync/family';
import {
  AuthError,
  createAccountApi,
  createHttpSyncTransport,
  createPhotoApi,
  type AccountDevice,
  type AccountPasskey,
  type PhotoUsage,
  type HttpClientConfig,
} from '@shotledger/shared/src/sync-client/http';

import { passkeyError, type PasskeyError } from './passkey-error';
import { createFetchPhoto } from './photo-fetch';
import { pullAll, type PulledAccount, type PulledTables, type WebTable } from './pull';

const TOKEN_KEY = 'shotledger.token';

function readToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeToken(token: string | null): void {
  try {
    if (token === null) sessionStorage.removeItem(TOKEN_KEY);
    else sessionStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Storage blocked: the session lasts as long as the page.
  }
}

let memoryToken = readToken();

const config: HttpClientConfig = {
  fetchImpl: (input, init) => fetch(input, init),
  baseUrl: window.location.origin,
  getToken: () => memoryToken,
};

const account = createAccountApi(config);
const transport = createHttpSyncTransport(config);
const photos = createPhotoApi(config);

export function hasSession(): boolean {
  return memoryToken !== null;
}

export type SignInError = 'invalidCredentials' | 'emailNotVerified' | 'network' | 'unknown';

export async function signIn(email: string, password: string): Promise<SignInError | null> {
  try {
    const session = await account.signIn(email, password, { remember: false });
    memoryToken = session.token;
    writeToken(session.token);
    return null;
  } catch (error: unknown) {
    return signInError(error);
  }
}

// Mirrors the app's mapping (features/account/use-account.ts).
function signInError(error: unknown): SignInError {
  if (error instanceof AuthError) {
    if (error.code === 'EMAIL_NOT_VERIFIED') return 'emailNotVerified';
    if ([400, 401, 403, 422].includes(error.status)) return 'invalidCredentials';
    return error.status >= 500 ? 'network' : 'unknown';
  }
  return 'network';
}

/** The inline sign-in on a writing page: the new user's id, or why not. */
export async function signInAgain(
  email: string,
  password: string,
): Promise<{ userId: string } | { error: SignInError }> {
  try {
    const session = await account.signIn(email, password, { remember: false });
    memoryToken = session.token;
    writeToken(session.token);
    return { userId: session.userId };
  } catch (error: unknown) {
    return { error: signInError(error) };
  }
}

/**
 * Signs in with a passkey; the browser asks which one. With `autofill` it
 * waits on the email field's suggestions instead (WebAuthn conditional UI),
 * until the passkey is picked or another ceremony aborts it.
 */
export async function signInWithPasskey(autofill = false): Promise<PasskeyError | null> {
  try {
    const ceremony = await account.passkeySignInOptions();
    const response = await startAuthentication({
      optionsJSON: ceremony.options as unknown as PublicKeyCredentialRequestOptionsJSON,
      useBrowserAutofill: autofill,
    });
    const session = await account.signInWithPasskey(ceremony, response, { remember: false });
    memoryToken = session.token;
    writeToken(session.token);
    return null;
  } catch (error: unknown) {
    return passkeyError(error);
  }
}

/** Adds a passkey from this browser to the signed-in account. */
export async function addPasskey(name: string): Promise<PasskeyError | null> {
  try {
    const ceremony = await account.passkeyRegistrationOptions();
    const response = await startRegistration({
      optionsJSON: ceremony.options as unknown as PublicKeyCredentialCreationOptionsJSON,
    });
    await account.addPasskey(ceremony, response, name);
    return null;
  } catch (error: unknown) {
    return passkeyError(error);
  }
}

export function listPasskeys(): Promise<AccountPasskey[]> {
  return account.listPasskeys();
}

export function removePasskey(id: string): Promise<void> {
  return account.removePasskey(id);
}

export async function signOut(): Promise<void> {
  try {
    await account.signOut();
  } catch {
    // The token is dropped either way.
  }
  memoryToken = null;
  writeToken(null);
}

export function loadAccount(onProgress?: (rows: number) => void): Promise<PulledAccount> {
  return pullAll(transport, PROTOCOL_VERSION, onProgress);
}

/** Only the given tables, from cursor 0. */
export function loadTables(only: readonly WebTable[]): Promise<PulledTables> {
  return pullAll(transport, PROTOCOL_VERSION, undefined, only);
}

/** One request, never retried here (ARCHITECTURE.md § Web app); Retry is the user's. */
export function pushRows(changes: readonly ClientChange[]): Promise<PushOutcome> {
  return pushChanges(transport, PROTOCOL_VERSION, changes);
}

/** Discard a refused change (docs/specs/sync-discard-refused-spec.md §2.4). */
export function discardRow(ref: RowRef): Promise<DiscardOutcome> {
  return discardRefused(transport, ref, new Date().toISOString(), () => crypto.randomUUID());
}

/** Null when the stored token is no longer a valid session. */
export async function currentUserId(): Promise<string | null> {
  return (await account.currentUser())?.userId ?? null;
}

/** The signed-in user, for the shell and for telling accounts apart (R22). */
export function currentAccount(): Promise<{ userId: string; email: string } | null> {
  return account.currentUser();
}

export function listDevices(): Promise<AccountDevice[]> {
  return account.listDevices();
}

export function revokeDevice(sessionToken: string): Promise<void> {
  return account.revokeDevice(sessionToken);
}

export function photoUsage(): Promise<PhotoUsage> {
  return photos.usage();
}

/** A series photo, as the phone's queue sends one: JPEG, to the series id (web-entry-photo C2). */
export async function uploadPhoto(photoId: string, blob: Blob): Promise<void> {
  await photos.upload(photoId, await blob.arrayBuffer(), 'image/jpeg');
}

export function downloadPhoto(photoId: string): Promise<ArrayBuffer> {
  return photos.download(photoId);
}

/** A photo for display: typed, and abortable when nothing shows it any more. */
export const fetchPhoto = createFetchPhoto(config.fetchImpl, config.baseUrl, config.getToken);

/** Counts per kind of server data. Once deleted, the session is gone too. */
export async function deleteAccount(dryRun: boolean): Promise<Record<string, number>> {
  const counts = await account.deleteAccount(dryRun);
  if (!dryRun) {
    memoryToken = null;
    writeToken(null);
  }
  return counts;
}
