import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { Request, Response } from "express";

import { env } from "../config/env.js";

const GOOGLE_SESSION_COOKIE = "vormex_google_session";
const GOOGLE_OAUTH_STATE_COOKIE = "vormex_google_oauth_state";
const GOOGLE_SUPABASE_EXCHANGE_COOKIE = "vormex_google_supabase_exchange";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const GOOGLE_EXCHANGE_TTL_MS = 5 * 60 * 1000;

export type GoogleSessionUser = {
  provider: "google";
  id: string;
  email: string;
  name: string | null;
  picture: string | null;
};

type GoogleSessionPayload = GoogleSessionUser & {
  exp: number;
};

type GoogleOauthStatePayload = {
  exp: number;
  next: string;
  nonce: string;
  origin: string | null;
};

type GoogleSupabaseExchangePayload = {
  accessToken: string;
  exp: number;
  idToken: string;
};

function parseCookieHeader(cookieHeader?: string) {
  if (!cookieHeader) {
    return {};
  }

  return Object.fromEntries(
    cookieHeader
      .split(";")
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part) => {
        const separatorIndex = part.indexOf("=");

        if (separatorIndex === -1) {
          return [part, ""];
        }

        const name = part.slice(0, separatorIndex);
        const value = part.slice(separatorIndex + 1);

        return [name, decodeURIComponent(value)];
      }),
  );
}

function getCookieValue(request: Request, name: string) {
  const cookies = parseCookieHeader(request.headers.cookie);
  return cookies[name] ?? null;
}

function signValue(value: string) {
  return createHmac("sha256", env.authSessionSecret)
    .update(value)
    .digest("base64url");
}

function encodeSignedPayload(payload: object) {
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = signValue(encodedPayload);

  return `${encodedPayload}.${signature}`;
}

function decodeSignedPayload<T>(token: string | null): T | null {
  if (!token) {
    return null;
  }

  const [encodedPayload, signature] = token.split(".");

  if (!encodedPayload || !signature) {
    return null;
  }

  const expectedSignature = Buffer.from(signValue(encodedPayload), "base64url");
  const actualSignature = Buffer.from(signature, "base64url");

  if (
    expectedSignature.length !== actualSignature.length ||
    !timingSafeEqual(expectedSignature, actualSignature)
  ) {
    return null;
  }

  try {
    return JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8"),
    ) as T;
  } catch {
    return null;
  }
}

function getCookieOptions(maxAge: number, path = "/") {
  return {
    httpOnly: true,
    maxAge,
    path,
    sameSite: "lax" as const,
    secure: env.isProduction,
  };
}

export function getSafeNextPath(next: string | null | undefined) {
  if (!next || !next.startsWith("/")) {
    return "/auth";
  }

  return next;
}

export function getWebRedirectUrl(next: string) {
  return new URL(next, env.webAppUrl).toString();
}

export function getSafeReturnOrigin(origin: string | null | undefined) {
  if (!origin) {
    return null;
  }

  try {
    const parsedOrigin = new URL(origin);
    const normalizedOrigin = parsedOrigin.origin;
    const isLocalhost =
      parsedOrigin.hostname === "localhost" || parsedOrigin.hostname === "127.0.0.1";

    if (!["http:", "https:"].includes(parsedOrigin.protocol)) {
      return null;
    }

    if (
      normalizedOrigin === env.webAppUrl ||
      env.corsOrigins.includes(normalizedOrigin) ||
      (!env.isProduction && isLocalhost)
    ) {
      return normalizedOrigin;
    }

    return null;
  } catch {
    return null;
  }
}

export function createGoogleOauthState(next: string, origin: string | null) {
  const payload: GoogleOauthStatePayload = {
    exp: Date.now() + OAUTH_STATE_TTL_MS,
    next,
    nonce: randomUUID(),
    origin,
  };

  return {
    nonce: payload.nonce,
    token: encodeSignedPayload(payload),
  };
}

export function readGoogleOauthState(request: Request) {
  const payload = decodeSignedPayload<GoogleOauthStatePayload>(
    getCookieValue(request, GOOGLE_OAUTH_STATE_COOKIE),
  );

  if (!payload || payload.exp <= Date.now()) {
    return null;
  }

  return payload;
}

export function setGoogleOauthStateCookie(response: Response, token: string) {
  response.cookie(
    GOOGLE_OAUTH_STATE_COOKIE,
    token,
    getCookieOptions(OAUTH_STATE_TTL_MS, "/api/v1/auth/google"),
  );
}

export function clearGoogleOauthStateCookie(response: Response) {
  response.clearCookie(GOOGLE_OAUTH_STATE_COOKIE, {
    httpOnly: true,
    path: "/api/v1/auth/google",
    sameSite: "lax",
    secure: env.isProduction,
  });
}

export function readGoogleSupabaseExchange(request: Request) {
  const payload = decodeSignedPayload<GoogleSupabaseExchangePayload>(
    getCookieValue(request, GOOGLE_SUPABASE_EXCHANGE_COOKIE),
  );

  if (!payload || payload.exp <= Date.now()) {
    return null;
  }

  return payload;
}

export function setGoogleSupabaseExchangeCookie(
  response: Response,
  value: Omit<GoogleSupabaseExchangePayload, "exp">,
) {
  response.cookie(
    GOOGLE_SUPABASE_EXCHANGE_COOKIE,
    encodeSignedPayload({
      ...value,
      exp: Date.now() + GOOGLE_EXCHANGE_TTL_MS,
    }),
    getCookieOptions(GOOGLE_EXCHANGE_TTL_MS),
  );
}

export function clearGoogleSupabaseExchangeCookie(response: Response) {
  response.clearCookie(GOOGLE_SUPABASE_EXCHANGE_COOKIE, {
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secure: env.isProduction,
  });
}

export function readGoogleSession(request: Request) {
  const payload = decodeSignedPayload<GoogleSessionPayload>(
    getCookieValue(request, GOOGLE_SESSION_COOKIE),
  );

  if (!payload || payload.exp <= Date.now()) {
    return null;
  }

  const { exp: _exp, ...user } = payload;

  return user;
}

export function setGoogleSessionCookie(
  response: Response,
  user: Omit<GoogleSessionUser, "provider">,
) {
  const payload: GoogleSessionPayload = {
    ...user,
    provider: "google",
    exp: Date.now() + SESSION_TTL_MS,
  };

  response.cookie(
    GOOGLE_SESSION_COOKIE,
    encodeSignedPayload(payload),
    getCookieOptions(SESSION_TTL_MS),
  );
}

export function clearGoogleSessionCookie(response: Response) {
  response.clearCookie(GOOGLE_SESSION_COOKIE, {
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secure: env.isProduction,
  });
}
