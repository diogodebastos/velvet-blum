import type { RequestHandler } from "@sveltejs/kit";

const API_BASE = "https://velvet-blum-api.diogobastos.workers.dev";

const proxy: RequestHandler = async ({ request, params, url }) => {
  const target = `${API_BASE}/${params.path ?? ""}${url.search}`;
  const init: RequestInit = {
    method: request.method,
    headers: request.headers,
    body: ["GET", "HEAD"].includes(request.method) ? undefined : await request.arrayBuffer(),
    redirect: "manual",
  };
  const res = await fetch(target, init);
  const headers = new Headers(res.headers);
  headers.delete("content-encoding");
  headers.delete("transfer-encoding");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
};

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const PUT = proxy;
export const DELETE = proxy;
export const OPTIONS = proxy;
