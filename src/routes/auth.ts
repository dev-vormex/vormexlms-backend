import { Router, type Response } from "express";

import { env } from "../config/env.js";
import {
  createGoogleAuthorizationUrl,
  exchangeCodeForGoogleIdentity,
  hasGoogleAuthConfig,
} from "../lib/google-auth.js";
import {
  clearGoogleOauthStateCookie,
  clearGoogleSessionCookie,
  clearGoogleSupabaseExchangeCookie,
  createGoogleOauthState,
  getSafeReturnOrigin,
  getSafeNextPath,
  readGoogleOauthState,
  readGoogleSession,
  readGoogleSupabaseExchange,
  setGoogleOauthStateCookie,
  setGoogleSupabaseExchangeCookie,
} from "../lib/google-session.js";
import { requireAuth } from "../middleware/auth.js";

export const authRouter = Router();

function getQueryValue(value: unknown) {
  return typeof value === "string" ? value : null;
}

function buildRedirectUrl(
  next: string,
  origin: string | null,
  error?: string,
) {
  const url = new URL(next, origin ?? env.webAppUrl);

  if (error) {
    url.searchParams.set("error", error);
  }

  return url.toString();
}

function redirectToAuthError(
  response: Response,
  error: string,
  origin: string | null = null,
) {
  return response.redirect(buildRedirectUrl("/auth", origin, error));
}

authRouter.get("/me", requireAuth, async (request, response) => {
  return response.json({
    user: {
      id: request.user!.id,
      email: request.user!.email,
      appMetadata: request.user!.app_metadata,
      userMetadata: request.user!.user_metadata,
      lastSignInAt: request.user!.last_sign_in_at,
    },
    profile: request.profile ?? null,
  });
});

authRouter.get("/session", (request, response) => {
  return response.json({
    user: readGoogleSession(request),
  });
});

authRouter.get("/google/exchange", (request, response) => {
  const exchange = readGoogleSupabaseExchange(request);

  clearGoogleSupabaseExchangeCookie(response);
  clearGoogleSessionCookie(response);

  if (!exchange) {
    return response.status(401).json({
      error: "Unauthorized",
      message: "Google sign-in exchange has expired. Please try again.",
    });
  }

  return response.json({
    accessToken: exchange.accessToken,
    idToken: exchange.idToken,
  });
});

authRouter.get("/google/start", (request, response) => {
  const origin = getSafeReturnOrigin(getQueryValue(request.query.origin));

  if (!hasGoogleAuthConfig()) {
    return redirectToAuthError(response, "google-config", origin);
  }

  const next = getSafeNextPath(getQueryValue(request.query.next));
  const state = createGoogleOauthState(next, origin);

  setGoogleOauthStateCookie(response, state.token);

  return response.redirect(createGoogleAuthorizationUrl(state.nonce));
});

authRouter.get("/google/callback", async (request, response) => {
  clearGoogleOauthStateCookie(response);
  const savedState = readGoogleOauthState(request);
  const redirectOrigin = savedState?.origin ?? null;

  if (!hasGoogleAuthConfig()) {
    return redirectToAuthError(response, "google-config", redirectOrigin);
  }

  const code = getQueryValue(request.query.code);
  const oauthError = getQueryValue(request.query.error);
  const state = getQueryValue(request.query.state);
  const next = savedState?.next ?? "/auth";

  if (oauthError || !code || !savedState || savedState.nonce !== state) {
    clearGoogleSessionCookie(response);
    clearGoogleSupabaseExchangeCookie(response);
    return response.redirect(buildRedirectUrl(next, redirectOrigin, "google-oauth"));
  }

  try {
    const identity = await exchangeCodeForGoogleIdentity(code);

    clearGoogleSessionCookie(response);
    setGoogleSupabaseExchangeCookie(response, {
      accessToken: identity.accessToken,
      idToken: identity.idToken,
    });

    const googleCallbackUrl = new URL(
      "/auth/google/callback",
      redirectOrigin ?? env.webAppUrl,
    );

    googleCallbackUrl.searchParams.set("next", next);

    return response.redirect(googleCallbackUrl.toString());
  } catch {
    clearGoogleSessionCookie(response);
    clearGoogleSupabaseExchangeCookie(response);
    return response.redirect(buildRedirectUrl(next, redirectOrigin, "google-oauth"));
  }
});

authRouter.get("/logout", (request, response) => {
  const next = getSafeNextPath(getQueryValue(request.query.next));
  const origin = getSafeReturnOrigin(getQueryValue(request.query.origin));

  clearGoogleSessionCookie(response);
  clearGoogleOauthStateCookie(response);
  clearGoogleSupabaseExchangeCookie(response);

  return response.redirect(new URL(next, origin ?? env.webAppUrl).toString());
});
