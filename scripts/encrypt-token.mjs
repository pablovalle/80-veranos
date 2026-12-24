#!/usr/bin/env node
// Cifra un GitHub Classic PAT (solo scope "gist") con PBKDF2-HMAC-SHA256 + AES-256-GCM.
// Compatible con js/crypto.js (Web Crypto del navegador).
// Uso interactivo:  node scripts/encrypt-token.mjs
// Uso con flags:    node scripts/encrypt-token.mjs --token <PAT> --passphrase <frase> --gist-id <id> [--iterations 600000]
// Autotest:         node scripts/encrypt-token.mjs --self-test

import {
  pbkdf2Sync,
  randomBytes,
  createCipheriv,
  createDecipheriv,
  webcrypto,
} from 'node:crypto';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

const SALT_BYTES = 16;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const DEFAULT_ITERATIONS = 600000;
const MAX_ITERATIONS = 10_000_000;

function parseArgs(argv) {
  const args = {
    token: undefined,
    passphrase: undefined,
    gistId: undefined,
    iterations: undefined,
    selfTest: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith('--')) {
        throw new Error(`Falta el valor para ${arg}.`);
      }
      i += 1;
      return value;
    };
    switch (arg) {
      case '--token':
        args.token = next();
        break;
      case '--passphrase':
        args.passphrase = next();
        break;
      case '--gist-id':
        args.gistId = next();
        break;
      case '--iterations':
        args.iterations = next();
        break;
      case '--self-test':
        args.selfTest = true;
        break;
      case '--help':
      case '-h':
        args.help = true;
        break;
      default:
        throw new Error(`Opción desconocida: ${arg}`);
    }
  }
  return args;
}

function parseIterations(value) {
  if (value === undefined || value === null || value === '') {
    return DEFAULT_ITERATIONS;
  }
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > MAX_ITERATIONS) {
    throw new Error(
      `--iterations debe ser un entero entre 1 y ${MAX_ITERATIONS}.`,
    );
  }
  return n;
}

function encryptNode(token, passphrase, iterations) {
  const salt = randomBytes(SALT_BYTES);
  const iv = randomBytes(IV_BYTES);
  const key = pbkdf2Sync(passphrase, salt, iterations, 32, 'sha256');
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(token, 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();
  return {
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    // Web Crypto espera ciphertext || authTag en un único bloque.
    ciphertext: Buffer.concat([encrypted, authTag]).toString('base64'),
    iterations,
  };
}

function decryptNode(payload, passphrase) {
  const salt = Buffer.from(payload.salt, 'base64');
  const iv = Buffer.from(payload.iv, 'base64');
  const combined = Buffer.from(payload.ciphertext, 'base64');
  const authTag = combined.subarray(combined.length - TAG_BYTES);
  const encrypted = combined.subarray(0, combined.length - TAG_BYTES);
  const key = pbkdf2Sync(passphrase, salt, payload.iterations, 32, 'sha256');
  const decipher = createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]).toString('utf8');
}

function getWebCrypto() {
  if (globalThis.crypto?.subtle) return globalThis.crypto;
  if (webcrypto?.subtle) return webcrypto;
  throw new Error('Web Crypto no está disponible en este Node.');
}

async function encryptWebCrypto(token, passphrase, iterations) {
  const wc = getWebCrypto();
  const salt = wc.getRandomValues(new Uint8Array(SALT_BYTES));
  const iv = wc.getRandomValues(new Uint8Array(IV_BYTES));
  const encoder = new TextEncoder();
  const material = await wc.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const key = await wc.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt'],
  );
  const encrypted = await wc.subtle.encrypt(
    { name: 'AES-GCM', iv, tagLength: 128 },
    key,
    encoder.encode(token),
  );
  return {
    salt: Buffer.from(salt).toString('base64'),
    iv: Buffer.from(iv).toString('base64'),
    ciphertext: Buffer.from(encrypted).toString('base64'),
    iterations,
  };
}

async function decryptWebCrypto(payload, passphrase) {
  const wc = getWebCrypto();
  const encoder = new TextEncoder();
  const salt = new Uint8Array(Buffer.from(payload.salt, 'base64'));
  const iv = new Uint8Array(Buffer.from(payload.iv, 'base64'));
  const ciphertext = new Uint8Array(Buffer.from(payload.ciphertext, 'base64'));
  const material = await wc.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey'],
  );
  const key = await wc.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: payload.iterations, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  );
  const plain = await wc.subtle.decrypt(
    { name: 'AES-GCM', iv, tagLength: 128 },
    key,
    ciphertext,
  );
  return new TextDecoder().decode(plain);
}

async function selfTest() {
  const token = 'ghp_selfTestToken0123456789abcdefghijklmn';
  const passphrase = 'frase-de-prueba-80-veranos';
  const iterations = 10000;

  // 1) Node cifra -> Web Crypto descifra.
  const nodePayload = encryptNode(token, passphrase, iterations);
  const viaWeb = await decryptWebCrypto(nodePayload, passphrase);
  if (viaWeb !== token) {
    throw new Error('Roundtrip Node -> Web Crypto falló.');
  }

  // 2) Web Crypto cifra -> Node descifra.
  const webPayload = await encryptWebCrypto(token, passphrase, iterations);
  const viaNode = decryptNode(webPayload, passphrase);
  if (viaNode !== token) {
    throw new Error('Roundtrip Web Crypto -> Node falló.');
  }

  // 3) Contraseña incorrecta debe fallar en ambos sentidos.
  let failedWeb = false;
  try {
    await decryptWebCrypto(nodePayload, 'contraseña-mala');
  } catch {
    failedWeb = true;
  }
  if (!failedWeb) throw new Error('Web Crypto aceptó una contraseña incorrecta.');

  let failedNode = false;
  try {
    decryptNode(webPayload, 'contraseña-mala');
  } catch {
    failedNode = true;
  }
  if (!failedNode) throw new Error('Node aceptó una contraseña incorrecta.');

  console.log('✅ Self-test OK: compatible Node <-> Web Crypto (AES-256-GCM).');
  console.log(`   - Node cifra -> Web Crypto descifra: OK`);
  console.log(`   - Web Crypto cifra -> Node descifra: OK`);
  console.log(`   - Contraseña incorrecta rechazada: OK`);
}

function printSnippet({ gistId, payload }) {
  const lines = [];
  if (gistId) {
    lines.push(`  gistId: '${gistId.replace(/'/g, "\\'")}',`);
  } else {
    lines.push(`  gistId: '', // <-- pega aquí el ID de tu Gist secreto`);
  }
  lines.push(`  encryptedToken: {`);
  lines.push(`    salt: '${payload.salt}',`);
  lines.push(`    iv: '${payload.iv}',`);
  lines.push(`    ciphertext: '${payload.ciphertext}',`);
  lines.push(`    iterations: ${payload.iterations},`);
  lines.push(`  },`);
  console.log('\nPega este bloque dentro de CONFIG en config.js:\n');
  console.log(lines.join('\n'));
  console.log(
    '\nRecuerda: guarda la contraseña en un lugar seguro. Sin ella no se puede recuperar el token cifrado.',
  );
}

function printHelp() {
  console.log(`Uso:
  node scripts/encrypt-token.mjs
  node scripts/encrypt-token.mjs --token <PAT> --passphrase <frase> [--gist-id <id>] [--iterations 600000]
  node scripts/encrypt-token.mjs --self-test

Opciones:
  --token <PAT>        GitHub Classic PAT (solo scope "gist"). Si falta, se pide por consola.
  --passphrase <texto> Contraseña que se usará en la web para desbloquear. Si falta, se pide por consola.
  --gist-id <id>       ID del Gist secreto (opcional, se incluye en el bloque de config.js).
  --iterations <n>     Iteraciones PBKDF2 (por defecto ${DEFAULT_ITERATIONS}).
  --self-test          Comprueba compatibilidad Node <-> Web Crypto.
  -h, --help           Muestra esta ayuda.`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }
  if (args.selfTest) {
    await selfTest();
    return;
  }

  let token = args.token;
  let passphrase = args.passphrase;
  let gistId = args.gistId;
  const iterations = parseIterations(args.iterations);

  const needsPrompt =
    token === undefined ||
    token === '' ||
    passphrase === undefined ||
    passphrase === '' ||
    gistId === undefined;

  if (needsPrompt) {
    const rl = createInterface({ input, output });
    try {
      if (!token) {
        token = (await rl.question('GitHub Classic PAT (solo scope gist): ')).trim();
      }
      if (!passphrase) {
        passphrase = await rl.question(
          'Contraseña para cifrar (la usarás en la web): ',
        );
      }
      if (gistId === undefined) {
        gistId = (
          await rl.question('ID del Gist secreto (opcional, Enter para omitir): ')
        ).trim();
      }
    } finally {
      rl.close();
    }
  }

  if (!token || !token.trim()) {
    throw new Error('El token no puede estar vacío.');
  }
  if (typeof passphrase !== 'string' || passphrase.length === 0) {
    throw new Error('La contraseña no puede estar vacía.');
  }
  const payload = encryptNode(token.trim(), passphrase, iterations);
  printSnippet({ gistId: gistId?.trim(), payload });
}

main().catch((err) => {
  console.error(`\n❌ Error: ${err?.message || err}`);
  process.exitCode = 1;
});
