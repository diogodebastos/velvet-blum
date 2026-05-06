import type { Env } from "./env";

export async function sendMagicLink(env: Env, email: string, url: string): Promise<void> {
  if (!env.RESEND_API_KEY) {
    console.log(`[dev] magic link for ${email}: ${url}`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: "Velvet Blum <onboarding@resend.dev>",
      to: email,
      subject: "Sign in to Velvet Blum",
      html: `<p>Click to sign in:</p><p><a href="${url}">${url}</a></p><p>This link expires in 15 minutes.</p>`,
    }),
  });
  if (!res.ok) {
    console.error("resend failed", await res.text());
    throw new Error("email send failed");
  }
}
