// Makes the VAPID key pair for web push (Implementation 7a). Writes an env file for
// `npx supabase secrets set --env-file <file>` to the path you give, outside the repo.
// The private key is a secret: never commit it.
//
//   node scripts/make-vapid-keys.mjs <out-file> <subject, e.g. https://your-app.vercel.app>
import { webcrypto } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const [out, subject] = process.argv.slice(2);
if (!out || !subject || !/^(https:\/\/|mailto:)/.test(subject)) {
  console.error('usage: node scripts/make-vapid-keys.mjs <out-file> <https://… or mailto:…>');
  process.exit(1);
}

const { subtle } = webcrypto;
const pair = await subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
  'sign',
  'verify',
]);
const jwk = await subtle.exportKey('jwk', pair.privateKey);
const publicRaw = Buffer.from(await subtle.exportKey('raw', pair.publicKey));
const publicKey = publicRaw.toString('base64url');

writeFileSync(
  out,
  [
    `VAPID_PUBLIC_KEY=${publicKey}`,
    `VAPID_PRIVATE_JWK=${JSON.stringify({ kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, d: jwk.d })}`,
    `VAPID_SUBJECT=${subject}`,
    '',
  ].join('\n'),
  { mode: 0o600 },
);
console.log(`wrote ${out}`);
console.log(`public key (also set EXPO_PUBLIC_VAPID_PUBLIC_KEY to this):\n${publicKey}`);
