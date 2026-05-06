import { writable } from "svelte/store";
import { api } from "./api";

export interface Me {
  id: string;
  handle: string;
  displayName: string;
  bio: string;
  avatarKey: string | null;
  email?: string;
}

export const me = writable<Me | null>(null);

export async function refreshMe(): Promise<Me | null> {
  try {
    const r = await api<{ user: Me }>("/me");
    me.set(r.user);
    return r.user;
  } catch {
    me.set(null);
    return null;
  }
}
