import "dotenv/config";

import { z } from "zod";

const rawEnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().positive().default(5000),
  CORS_ORIGIN: z.string().default("http://localhost:3000"),
  BACKEND_PUBLIC_URL: z.string().url().optional(),
  WEB_APP_URL: z.string().url().optional(),
  AUTH_SESSION_SECRET: z.string().min(1).optional(),
  SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  SUPABASE_PUBLISHABLE_KEY: z.string().min(1).optional(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1).optional(),
  SUPABASE_ANON_KEY: z.string().min(1).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  GOOGLE_CLIENT_ID_WEB: z.string().min(1).optional(),
  GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
});

const parsedEnv = rawEnvSchema.parse(process.env);

const supabaseUrl =
  parsedEnv.SUPABASE_URL ?? parsedEnv.NEXT_PUBLIC_SUPABASE_URL;
const supabasePublishableKey =
  parsedEnv.SUPABASE_PUBLISHABLE_KEY ??
  parsedEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  parsedEnv.SUPABASE_ANON_KEY;

if (!supabaseUrl) {
  throw new Error(
    "Missing Supabase URL. Use SUPABASE_URL or NEXT_PUBLIC_SUPABASE_URL in the backend env.",
  );
}

if (!supabasePublishableKey) {
  throw new Error(
    "Missing Supabase publishable key. Use SUPABASE_PUBLISHABLE_KEY, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, or SUPABASE_ANON_KEY.",
  );
}

if (!parsedEnv.SUPABASE_SERVICE_ROLE_KEY) {
  throw new Error(
    "Missing SUPABASE_SERVICE_ROLE_KEY. The backend needs a server-only service role key.",
  );
}

function parseCorsOrigins(value: string) {
  return value
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export const env = {
  nodeEnv: parsedEnv.NODE_ENV,
  isProduction: parsedEnv.NODE_ENV === "production",
  port: parsedEnv.PORT,
  corsOrigins: parseCorsOrigins(parsedEnv.CORS_ORIGIN),
  backendPublicUrl:
    parsedEnv.BACKEND_PUBLIC_URL ?? `http://localhost:${parsedEnv.PORT}`,
  webAppUrl:
    parsedEnv.WEB_APP_URL ??
    parseCorsOrigins(parsedEnv.CORS_ORIGIN)[0] ??
    "http://localhost:3000",
  authSessionSecret:
    parsedEnv.AUTH_SESSION_SECRET ??
    parsedEnv.GOOGLE_CLIENT_SECRET ??
    "vormex-dev-session-secret",
  supabaseUrl,
  supabasePublishableKey,
  supabaseServiceRoleKey: parsedEnv.SUPABASE_SERVICE_ROLE_KEY,
  googleClientIdWeb: parsedEnv.GOOGLE_CLIENT_ID_WEB ?? null,
  googleClientSecret: parsedEnv.GOOGLE_CLIENT_SECRET ?? null,
};
