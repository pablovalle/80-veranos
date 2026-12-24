// Cifrado Web Crypto (PBKDF2-HMAC-SHA256 + AES-256-GCM).
// Compatible con `scripts/encrypt-token.mjs` (Node 20+).

const encoder = new TextEncoder();
const decoder = new TextDecoder();

const SALT_BYTES = 16;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const MAX_ITERATIONS = 10_000_000;

function getCrypto() {
  const c = globalThis.crypto;
  if (!c || !c.subtle) {
    throw new Error('Web Crypto no está disponible en este entorno.');
  }
  return c;
}

function bytesToBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(value, field) {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Cifrado inválido: falta el campo "${field}".`);
  }
  const clean = value.trim();
  if (clean.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) {
    throw new Error(`Cifrado inválido: "${field}" no es base64 válido.`);
  }
  let binary;
  try {
    binary = atob(clean);
  } catch {
    throw new Error(`Cifrado inválido: "${field}" no es base64 válido.`);
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function validatePayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Cifrado inválido: se esperaba un objeto con salt, iv, ciphertext e iterations.');
  }
  const iterations = Number(payload.iterations);
  if (!Number.isInteger(iterations) || iterations < 1 || iterations > MAX_ITERATIONS) {
    throw new Error('Cifrado inválido: "iterations" debe ser un entero positivo razonable.');
  }
  const salt = base64ToBytes(payload.salt, 'salt');
  const iv = base64ToBytes(payload.iv, 'iv');
  const ciphertext = base64ToBytes(payload.ciphertext, 'ciphertext');

  if (salt.length !== SALT_BYTES) {
    throw new Error(`Cifrado inválido: "salt" debe tener ${SALT_BYTES} bytes.`);
  }
  if (iv.length !== IV_BYTES) {
    throw new Error(`Cifrado inválido: "iv" debe tener ${IV_BYTES} bytes.`);
  }
  if (ciphertext.length < TAG_BYTES) {
    throw new Error('Cifrado inválido: "ciphertext" está incompleto.');
  }
  return { salt, iv, ciphertext, iterations };
}

async function deriveKey(passphrase, salt, iterations, usages) {
  const subtle = getCrypto().subtle;
  const material = await subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    usages,
  );
}

/**
 * Cifra un token con PBKDF2-HMAC-SHA256 + AES-256-GCM.
 * @param {string} token
 * @param {string} passphrase
 * @param {number} [iterations=600000]
 * @returns {Promise<{ salt: string, iv: string, ciphertext: string, iterations: number }>}
 */
export async function encryptToken(token, passphrase, iterations = 600000) {
  if (typeof token !== 'string' || token.length === 0) {
    throw new Error('El token a cifrar no puede estar vacío.');
  }
  if (typeof passphrase !== 'string' || passphrase.length === 0) {
    throw new Error('La contraseña no puede estar vacía.');
  }
  if (!Number.isInteger(iterations) || iterations < 1 || iterations > MAX_ITERATIONS) {
    throw new Error(
      `Las iteraciones deben ser un entero entre 1 y ${MAX_ITERATIONS}.`,
    );
  }

  const webCrypto = getCrypto();
  const salt = webCrypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = webCrypto.getRandomValues(new Uint8Array(IV_BYTES));

  const key = await deriveKey(passphrase, salt, iterations, ['encrypt']);
  const encrypted = await webCrypto.subtle.encrypt(
    { name: 'AES-GCM', iv, tagLength: TAG_BYTES * 8 },
    key,
    encoder.encode(token),
  );

  return {
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
    iterations,
  };
}

/**
 * Descifra un payload generado por encryptToken o encrypt-token.mjs.
 * @param {{ salt: string, iv: string, ciphertext: string, iterations: number }} payload
 * @param {string} passphrase
 * @returns {Promise<string>}
 */
/**
 * Verifica una contraseña contra un hash PBKDF2-HMAC-SHA256 (32 bytes).
 * @param {{ salt: string, hash: string, iterations: number }} passphraseAuth
 * @param {string} passphrase
 * @returns {Promise<boolean>}
 */
export async function verifyPassphrase(passphraseAuth, passphrase) {
  if (!passphraseAuth || typeof passphraseAuth !== 'object') {
    throw new Error('Verificación inválida: se esperaba un objeto con salt, hash e iterations.');
  }
  const iterations = Number(passphraseAuth.iterations);
  if (!Number.isInteger(iterations) || iterations < 1 || iterations > MAX_ITERATIONS) {
    throw new Error('Verificación inválida: "iterations" debe ser un entero positivo razonable.');
  }
  const salt = base64ToBytes(passphraseAuth.salt, 'salt');
  const expected = base64ToBytes(passphraseAuth.hash, 'hash');
  if (salt.length === 0) {
    throw new Error('Verificación inválida: "salt" está vacío.');
  }
  if (expected.length !== 32) {
    throw new Error('Verificación inválida: "hash" debe tener 32 bytes.');
  }
  if (typeof passphrase !== 'string' || passphrase.length === 0) return false;

  const subtle = getCrypto().subtle;
  const material = await subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const derived = new Uint8Array(
    await subtle.deriveBits(
      { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
      material,
      256,
    ),
  );
  if (derived.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) {
    diff |= derived[i] ^ expected[i];
  }
  return diff === 0;
}

export async function decryptToken(payload, passphrase) {
  const { salt, iv, ciphertext, iterations } = validatePayload(payload);
  if (typeof passphrase !== 'string' || passphrase.length === 0) {
    throw new Error('Introduce la contraseña para descifrar el token.');
  }

  const webCrypto = getCrypto();
  const key = await deriveKey(passphrase, salt, iterations, ['decrypt']);

  let plain;
  try {
    plain = await webCrypto.subtle.decrypt(
      { name: 'AES-GCM', iv, tagLength: TAG_BYTES * 8 },
      key,
      ciphertext,
    );
  } catch {
    throw new Error(
      'Contraseña incorrecta o token cifrado dañado. No se pudo descifrar.',
    );
  }
  return decoder.decode(plain);
}
