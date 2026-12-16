// Round-trip tests for webpush.ts: play the browser's part and check it can read what
// we send. Run with `npm run test:push` (Node) or `deno test` in this folder.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  b64urlDecode,
  b64urlEncode,
  concat,
  encryptPayload,
  hkdf,
  vapidAuthorization,
} from './webpush.ts';

const enc = new TextEncoder();

/** A browser's push subscription keys. */
async function browserKeys() {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
    'deriveBits',
  ])) as CryptoKeyPair;
  const publicRaw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const auth = crypto.getRandomValues(new Uint8Array(16));
  return {
    pair,
    p256dh: b64urlEncode(publicRaw),
    auth: b64urlEncode(auth),
    publicRaw,
    authRaw: auth,
  };
}

/** What the browser does with an aes128gcm push body (RFC 8291). */
async function decrypt(body: Uint8Array, keys: Awaited<ReturnType<typeof browserKeys>>) {
  const salt = body.slice(0, 16);
  const rs = new DataView(body.buffer, body.byteOffset).getUint32(16, false);
  const idLength = body[20];
  const asPublic = body.slice(21, 21 + idLength);
  const ciphertext = body.slice(21 + idLength);
  assert.equal(rs, 4096);
  assert.equal(idLength, 65);

  const asKey = await crypto.subtle.importKey(
    'raw',
    asPublic,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );
  const ecdh = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: asKey }, keys.pair.privateKey, 256),
  );
  const info = concat(enc.encode('WebPush: info\0'), keys.publicRaw, asPublic);
  const ikm = await hkdf(keys.authRaw, ecdh, info, 32);
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']);
  const plain = new Uint8Array(
    await crypto.subtle.decrypt({ name: 'AES-GCM', iv: nonce }, key, ciphertext),
  );
  // Strip the 0x02 last-record delimiter.
  assert.equal(plain[plain.length - 1], 2);
  return new TextDecoder().decode(plain.slice(0, -1));
}

test('base64url round-trips', () => {
  const bytes = crypto.getRandomValues(new Uint8Array(65));
  assert.deepEqual(b64urlDecode(b64urlEncode(bytes)), bytes);
  assert.ok(!/[+/=]/.test(b64urlEncode(bytes)));
});

test('the browser can decrypt the notification', async () => {
  const keys = await browserKeys();
  const message = JSON.stringify({ title: 'Moment', body: 'New moment from @riya', url: '/view' });
  const body = await encryptPayload(enc.encode(message), keys.p256dh, keys.auth);
  assert.equal(await decrypt(body, keys), message);
});

test('every message uses a fresh key and salt', async () => {
  const keys = await browserKeys();
  const a = await encryptPayload(enc.encode('x'), keys.p256dh, keys.auth);
  const b = await encryptPayload(enc.encode('x'), keys.p256dh, keys.auth);
  assert.notDeepEqual(a.slice(0, 86), b.slice(0, 86));
});

test('the VAPID signature verifies with the public key', async () => {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ])) as CryptoKeyPair;
  const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
  const publicRaw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const publicKey = b64urlEncode(publicRaw);

  const header = await vapidAuthorization(
    'https://web.push.apple.com/abc123',
    'https://moment.example',
    publicKey,
    jwk,
    Date.UTC(2026, 11, 16),
  );
  const match = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(header);
  assert.ok(match, header);
  const [, h, c, s, k] = match;
  assert.equal(k, publicKey);

  const claims = JSON.parse(new TextDecoder().decode(b64urlDecode(c)));
  assert.equal(claims.aud, 'https://web.push.apple.com');
  assert.equal(claims.sub, 'https://moment.example');
  assert.equal(claims.exp, Date.UTC(2026, 11, 16) / 1000 + 12 * 3600);

  const ok = await crypto.subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    pair.publicKey,
    b64urlDecode(s),
    enc.encode(`${h}.${c}`),
  );
  assert.ok(ok, 'signature should verify');
});
