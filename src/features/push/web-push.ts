/**
 * Server side of Web Push: encrypts a message for one browser (RFC 8291, aes128gcm) and signs
 * the request (VAPID, RFC 8292). Written on Web Crypto because the usual library, web-push,
 * needs Node modules that the hosting runtime only imitates. Pure, no app imports.
 */

type Bytes = Uint8Array<ArrayBuffer>;

export type PushTarget = { endpoint: string; p256dh: string; auth: string };
export type VapidKeys = { publicKey: string; privateKey: string; subject: string };

const encoder = new TextEncoder();
const utf8 = (text: string) => encoder.encode(text) as Bytes;

export function fromBase64Url(text: string): Bytes {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

export function toBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function concat(...parts: Uint8Array[]): Bytes {
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    all.set(part, offset);
    offset += part.length;
  }
  return all;
}

async function hkdf(salt: Bytes, secret: Bytes, info: Bytes, length: number): Promise<Bytes> {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8);
  return new Uint8Array(bits);
}

const ECDH = { name: 'ECDH', namedCurve: 'P-256' } as const;

/** The encrypted request body. `fixed` replaces the random parts, for tests only. */
export async function encryptPayload(
  payload: string,
  target: PushTarget,
  fixed?: { salt: Bytes; keys: CryptoKeyPair },
): Promise<Bytes> {
  const theirPublic = fromBase64Url(target.p256dh);
  const salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const keys = fixed?.keys ?? ((await crypto.subtle.generateKey(ECDH, true, ['deriveBits'])) as CryptoKeyPair);
  const ourPublic = new Uint8Array(await crypto.subtle.exportKey('raw', keys.publicKey));

  const theirKey = await crypto.subtle.importKey('raw', theirPublic, ECDH, false, []);
  const shared = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: theirKey }, keys.privateKey, 256),
  );
  const secret = await hkdf(
    fromBase64Url(target.auth),
    shared,
    concat(utf8('WebPush: info\0'), theirPublic, ourPublic),
    32,
  );
  const contentKey = await hkdf(salt, secret, utf8('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, secret, utf8('Content-Encoding: nonce\0'), 12);

  const aes = await crypto.subtle.importKey('raw', contentKey, 'AES-GCM', false, ['encrypt']);
  // One record; the 2 marks it as the last.
  const record = concat(utf8(payload), new Uint8Array([2]));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, record));

  const recordSize = new Uint8Array([0, 0, 0x10, 0]); // 4096
  return concat(salt, recordSize, new Uint8Array([ourPublic.length]), ourPublic, sealed);
}

/** The Authorization header that proves the message comes from this app's server. */
export async function vapidHeader(endpoint: string, vapid: VapidKeys): Promise<string> {
  const point = fromBase64Url(vapid.publicKey);
  const key = await crypto.subtle.importKey(
    'jwk',
    {
      kty: 'EC',
      crv: 'P-256',
      x: toBase64Url(point.slice(1, 33)),
      y: toBase64Url(point.slice(33, 65)),
      d: vapid.privateKey,
    },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const part = (value: object) => toBase64Url(utf8(JSON.stringify(value)));
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({
    aud: new URL(endpoint).origin,
    exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,
    sub: vapid.subject,
  })}`;
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, utf8(unsigned));
  return `vapid t=${unsigned}.${toBase64Url(new Uint8Array(signature))}, k=${vapid.publicKey}`;
}

/** Hands one message to the browser maker's push service, and returns its answer. */
export async function sendWebPush(
  target: PushTarget,
  message: object,
  vapid: VapidKeys,
  ttlSeconds: number,
): Promise<Response> {
  return fetch(target.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await vapidHeader(target.endpoint, vapid),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(ttlSeconds),
      // Deliver now, even to a phone that is asleep.
      Urgency: 'high',
    },
    body: await encryptPayload(JSON.stringify(message), target),
    signal: AbortSignal.timeout(10_000),
  });
}
