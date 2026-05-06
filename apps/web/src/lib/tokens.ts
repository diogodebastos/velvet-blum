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

export function avatarColor(seed: string): { bg: string; ink: string } {
  const hue = avatarHue(seed);
  return {
    bg: `hsl(${hue} 28% 22%)`,
    ink: `hsl(${hue} 60% 82%)`,
  };
}

export function initials(handle: string): string {
  const clean = handle.replace(/^@/, '').trim();
  if (!clean) return '·';
  const parts = clean.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}
