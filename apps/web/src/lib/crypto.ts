// E2E DM crypto: X25519 sealed-box (libsodium crypto_box_seal) for messages,
// Argon2id-derived key + secretbox to wrap private key with passphrase.
import sodium from "libsodium-wrappers-sumo";
import { get, set, del } from "idb-keyval";

const PRIV_KEY_CACHE = "vb_dm_privkey_v1";
const PUB_KEY_CACHE = "vb_dm_pubkey_v1";

let ready: Promise<void> | null = null;
function ensureReady(): Promise<void> {
  if (!ready) ready = sodium.ready;
  return ready;
}

export interface KdfParams {
  alg: "argon2id";
  opslimit: number;
  memlimit: number;
}

export interface KeypairB64 {
  publicKey: string;
  privateKey: string;
}

export interface WrappedBundle {
  publicKey: string;
  wrappedPrivKey: string;
  kdfSalt: string;
  kdfParams: string; // JSON KdfParams
}

function b64encode(u8: Uint8Array): string {
  return sodium.to_base64(u8, sodium.base64_variants.URLSAFE_NO_PADDING);
}
function b64decode(s: string): Uint8Array {
  return sodium.from_base64(s, sodium.base64_variants.URLSAFE_NO_PADDING);
}

export async function generateKeypair(): Promise<KeypairB64> {
  await ensureReady();
  const kp = sodium.crypto_box_keypair();
  return {
    publicKey: b64encode(kp.publicKey),
    privateKey: b64encode(kp.privateKey),
  };
}

export async function wrapPrivateKey(
  privateKeyB64: string,
  passphrase: string,
): Promise<WrappedBundle & { privateKey: string }> {
  await ensureReady();
  const salt = sodium.randombytes_buf(sodium.crypto_pwhash_SALTBYTES);
  const params: KdfParams = {
    alg: "argon2id",
    opslimit: sodium.crypto_pwhash_OPSLIMIT_MODERATE,
    memlimit: sodium.crypto_pwhash_MEMLIMIT_MODERATE,
  };
  const kdfKey = sodium.crypto_pwhash(
    sodium.crypto_secretbox_KEYBYTES,
    passphrase,
    salt,
    params.opslimit,
    params.memlimit,
    sodium.crypto_pwhash_ALG_ARGON2ID13,
  );
  const nonce = sodium.randombytes_buf(sodium.crypto_secretbox_NONCEBYTES);
  const ct = sodium.crypto_secretbox_easy(b64decode(privateKeyB64), nonce, kdfKey);
  // Pack nonce + ciphertext together
  const packed = new Uint8Array(nonce.length + ct.length);
  packed.set(nonce, 0);
  packed.set(ct, nonce.length);
  // public key is derived from the private key
  const priv = b64decode(privateKeyB64);
  const pub = sodium.crypto_scalarmult_base(priv);
  return {
    publicKey: b64encode(pub),
    wrappedPrivKey: b64encode(packed),
    kdfSalt: b64encode(salt),
    kdfParams: JSON.stringify(params),
    privateKey: privateKeyB64,
  };
}

export async function unwrapPrivateKey(
  wrappedPrivKeyB64: string,
  kdfSaltB64: string,
  kdfParamsJSON: string,
  passphrase: string,
): Promise<string> {
  await ensureReady();
  const params = JSON.parse(kdfParamsJSON) as KdfParams;
  const salt = b64decode(kdfSaltB64);
  const kdfKey = sodium.crypto_pwhash(
    sodium.crypto_secretbox_KEYBYTES,
    passphrase,
    salt,
    params.opslimit,
    params.memlimit,
    sodium.crypto_pwhash_ALG_ARGON2ID13,
  );
  const packed = b64decode(wrappedPrivKeyB64);
  const nonce = packed.slice(0, sodium.crypto_secretbox_NONCEBYTES);
  const ct = packed.slice(sodium.crypto_secretbox_NONCEBYTES);
  const priv = sodium.crypto_secretbox_open_easy(ct, nonce, kdfKey);
  return b64encode(priv);
}

export async function sealForRecipient(plaintext: string, recipientPubKeyB64: string): Promise<string> {
  await ensureReady();
  const ct = sodium.crypto_box_seal(
    new TextEncoder().encode(plaintext),
    b64decode(recipientPubKeyB64),
  );
  return b64encode(ct);
}

export async function sealForGroup(
  plaintext: string,
  recipients: { userId: string; publicKey: string }[],
): Promise<Record<string, string>> {
  await ensureReady();
  const out: Record<string, string> = {};
  for (const r of recipients) out[r.userId] = await sealForRecipient(plaintext, r.publicKey);
  return out;
}

export async function openSealed(
  ciphertextB64: string,
  ownPubKeyB64: string,
  ownPrivKeyB64: string,
): Promise<string> {
  await ensureReady();
  const pt = sodium.crypto_box_seal_open(
    b64decode(ciphertextB64),
    b64decode(ownPubKeyB64),
    b64decode(ownPrivKeyB64),
  );
  return new TextDecoder().decode(pt);
}

// IndexedDB cache for unwrapped private key (per-device)
export async function cacheKeys(publicKey: string, privateKey: string): Promise<void> {
  await set(PUB_KEY_CACHE, publicKey);
  await set(PRIV_KEY_CACHE, privateKey);
}
export async function loadCachedKeys(): Promise<{ publicKey: string; privateKey: string } | null> {
  const publicKey = await get<string>(PUB_KEY_CACHE);
  const privateKey = await get<string>(PRIV_KEY_CACHE);
  if (!publicKey || !privateKey) return null;
  return { publicKey, privateKey };
}
export async function clearCachedKeys(): Promise<void> {
  await del(PUB_KEY_CACHE);
  await del(PRIV_KEY_CACHE);
}
