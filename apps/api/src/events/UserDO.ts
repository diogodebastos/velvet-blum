/// <reference types="@cloudflare/workers-types" />

// Per-user WebSocket fanout DO. Used to push real-time events (new DM, new
// notification) to whichever device(s) the user has open.
export class UserDO implements DurableObject {
  state: DurableObjectState;

  constructor(state: DurableObjectState, _env: unknown) {
    this.state = state;
  }

  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);

    if (url.pathname === "/broadcast" && req.method === "POST") {
      const body = await req.text();
      for (const ws of this.state.getWebSockets()) {
        try { ws.send(body); } catch { /* drop */ }
      }
      return new Response("ok");
    }

    if (req.headers.get("upgrade") === "websocket") {
      const pair = new WebSocketPair();
      const [client, server] = [pair[0], pair[1]];
      this.state.acceptWebSocket(server);
      return new Response(null, { status: 101, webSocket: client });
    }

    return new Response("not found", { status: 404 });
  }

  webSocketMessage(_ws: WebSocket, _msg: string | ArrayBuffer): void { /* ignore */ }

  webSocketClose(ws: WebSocket, code: number, _reason: string, _wasClean: boolean): void {
    try { ws.close(code, "bye"); } catch { /* tolerate */ }
  }
}
