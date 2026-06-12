const B64URL_RE = /^[A-Za-z0-9_-]+$/;

export const toBase64Url = (bytes: Uint8Array): string => {
  const b64 = Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
};

export const fromBase64Url = (value: string): Uint8Array => {
  if (!B64URL_RE.test(value)) {
    throw new Error('Invalid base64url encoding');
  }
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return new Uint8Array(Buffer.from(padded, 'base64'));
};

export const utf8 = (value: string): Uint8Array => new TextEncoder().encode(value);
