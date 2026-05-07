export const palette = {
  bg: '#0A0A0C',
  ink: '#E9E4DA',
  mute: '#6E6A60',
  rule: '#2A2722',
  accent: '#7B5FE2',
  signal: '#FF3D7F',
} as const;

export function avatarHue(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return h % 360;
}

// Mirrors the palette used by scripts/gen-image.mjs so the CSS fallback
// reads as the same visual family as the seeded PNG avatars.
const AVATAR_PALETTE = [
  '#7B5FE2', '#5B2A86', '#FF3D7F', '#C8412B',
  '#40A898', '#BAD64E', '#5884DC',
] as const;

function hash32(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Three-blob radial gradient over a palette color base, deterministic per seed.
export function avatarGradient(seed: string): string {
  const h = hash32(seed);
  const a = AVATAR_PALETTE[h % AVATAR_PALETTE.length]!;
  const b = AVATAR_PALETTE[(h >>> 8) % AVATAR_PALETTE.length]!;
  const c = AVATAR_PALETTE[(h >>> 16) % AVATAR_PALETTE.length]!;
  const px = 20 + ((h >>> 4) % 60);
  const py = 20 + ((h >>> 12) % 60);
  const qx = 20 + ((h >>> 20) % 60);
  const qy = 20 + ((h >>> 24) % 60);
  return [
    `radial-gradient(circle at ${px}% ${py}%, ${a} 0%, transparent 60%)`,
    `radial-gradient(circle at ${qx}% ${qy}%, ${b} 0%, transparent 65%)`,
    `radial-gradient(circle at 50% 50%, ${c} 0%, ${c} 100%)`,
  ].join(', ');
}

export function initials(handle: string): string {
  const clean = handle.replace(/^@/, '').trim();
  if (!clean) return '·';
  const parts = clean.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}
