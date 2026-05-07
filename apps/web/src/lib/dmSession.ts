import { writable, get } from "svelte/store";
import { api } from "./api";
import { loadCachedKeys, unwrapPrivateKey, cacheKeys, clearCachedKeys } from "./crypto";

export interface DMKeys {
  publicKey: string;
  privateKey: string;
}

export const dmKeys = writable<DMKeys | null>(null);

interface ServerBundle {
  publicKey: string;
  wrappedPrivKey: string;
  kdfSalt: string;
  kdfParams: string;
}

export async function fetchOwnBundle(): Promise<ServerBundle | null> {
  try {
    return await api<ServerBundle>("/dm/keys/me");
  } catch (e) {
    if ((e as Error).message.includes("404") || (e as Error).message.includes("no key bundle")) return null;
    throw e;
  }
}

// Hydrate dmKeys from IndexedDB if available. Returns true if hydrated.
export async function hydrateFromCache(): Promise<boolean> {
  const cached = await loadCachedKeys();
  if (!cached) return false;
  dmKeys.set(cached);
  return true;
}

export async function unlock(passphrase: string): Promise<void> {
  const bundle = await fetchOwnBundle();
  if (!bundle) throw new Error("no key bundle");
  const privateKey = await unwrapPrivateKey(
    bundle.wrappedPrivKey, bundle.kdfSalt, bundle.kdfParams, passphrase,
  );
  await cacheKeys(bundle.publicKey, privateKey);
  dmKeys.set({ publicKey: bundle.publicKey, privateKey });
}

export async function lock(): Promise<void> {
  await clearCachedKeys();
  dmKeys.set(null);
}

export function getKeys(): DMKeys | null {
  return get(dmKeys);
}
