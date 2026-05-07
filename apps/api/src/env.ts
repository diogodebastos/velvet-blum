export interface Env {
  DB: D1Database;
  SESSIONS: KVNamespace;
  MEDIA: R2Bucket;
  APP_ORIGIN: string;
  MEDIA_PUBLIC_BASE: string;
  RESEND_API_KEY?: string;
  SESSION_SECRET: string;
  INVITE_SECRET?: string;
  CONVERSATION: DurableObjectNamespace;
  USER: DurableObjectNamespace;
}

export type AppContext = {
  Bindings: Env;
  Variables: {
    userId?: string;
  };
};
