// ============================================
// LifeOS — Sync code and encryption
// The code is the only secret. Everything else is derived from it on the device.
// ============================================

/** No I, L, O or U, so a code copied by hand cannot be misread. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE_BYTES = 16;
const CODE_LENGTH = Math.ceil((CODE_BYTES * 8) / 5);

export interface SyncKeys {
  /** Shown to the server, which keeps only its hash. */
  secret: string;
  /** Names a record without telling the server what it is. */
  nameOf: (id: string) => Promise<string>;
  encrypt: (value: unknown) => Promise<string>;
  decrypt: (data: string) => Promise<unknown>;
}

export function createSyncCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_BYTES));
  let bits = 0n;
  for (const byte of bytes) bits = (bits << 8n) | BigInt(byte);
  bits <<= BigInt(CODE_LENGTH * 5 - CODE_BYTES * 8);
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) {
    code = ALPHABET[Number(bits & 31n)] + code;
    bits >>= 5n;
  }
  return code;
}

/** The code in groups of four, easier to read and type. */
export const formatSyncCode = (code: string) => code.match(/.{1,4}/g)?.join('-') ?? '';

/** Accepts any spacing and case. Null when it cannot be a code. */
export function parseSyncCode(input: string): string | null {
  const code = input.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  return code.length === CODE_LENGTH && [...code].every((c) => ALPHABET.includes(c)) ? code : null;
}

const toBase64 = (bytes: Uint8Array) => {
  let text = '';
  // In parts: a long note has more bytes than a call can take arguments.
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
};
const toBase64Url = (bytes: Uint8Array) =>
  toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromBase64 = (text: string) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

export async function deriveKeys(code: string): Promise<SyncKeys> {
  const utf8 = new TextEncoder();
  const root = await crypto.subtle.importKey('raw', utf8.encode(code), 'HKDF', false, ['deriveBits']);
  const derive = async (purpose: string) =>
    new Uint8Array(
      await crypto.subtle.deriveBits(
        { name: 'HKDF', hash: 'SHA-256', salt: utf8.encode('lifeos-sync-v1'), info: utf8.encode(purpose) },
        root,
        256
      )
    );
  const [secret, nameBytes, dataBytes] = await Promise.all([derive('secret'), derive('name'), derive('data')]);
  const nameKey = await crypto.subtle.importKey('raw', nameBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const dataKey = await crypto.subtle.importKey('raw', dataBytes, 'AES-GCM', false, ['encrypt', 'decrypt']);

  return {
    secret: toBase64Url(secret),
    nameOf: async (id) => toBase64Url(new Uint8Array(await crypto.subtle.sign('HMAC', nameKey, utf8.encode(id)))),
    encrypt: async (value) => {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, dataKey, utf8.encode(JSON.stringify(value)));
      const out = new Uint8Array(iv.length + sealed.byteLength);
      out.set(iv);
      out.set(new Uint8Array(sealed), iv.length);
      return toBase64(out);
    },
    decrypt: async (data) => {
      const bytes = fromBase64(data);
      const open = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.subarray(0, 12) }, dataKey, bytes.subarray(12));
      return JSON.parse(new TextDecoder().decode(open));
    },
  };
}
