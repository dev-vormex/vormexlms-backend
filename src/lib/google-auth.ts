import { env } from "../config/env.js";

type GoogleTokenResponse = {
  access_token?: string;
  id_token?: string;
  error?: string;
  error_description?: string;
};

type GoogleUserInfoResponse = {
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
  sub?: string;
};

function getGoogleCallbackUrl() {
  return new URL("/api/v1/auth/google/callback", env.backendPublicUrl).toString();
}

export function hasGoogleAuthConfig() {
  return Boolean(env.googleClientIdWeb && env.googleClientSecret);
}

export function createGoogleAuthorizationUrl(state: string) {
  if (!env.googleClientIdWeb || !env.googleClientSecret) {
    throw new Error("Google OAuth is not configured on the backend.");
  }

  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");

  url.searchParams.set("client_id", env.googleClientIdWeb);
  url.searchParams.set("redirect_uri", getGoogleCallbackUrl());
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "openid email profile");
  url.searchParams.set("state", state);
  url.searchParams.set("prompt", "select_account");

  return url.toString();
}

export async function exchangeCodeForGoogleIdentity(code: string) {
  if (!env.googleClientIdWeb || !env.googleClientSecret) {
    throw new Error("Google OAuth is not configured on the backend.");
  }

  const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
    body: new URLSearchParams({
      client_id: env.googleClientIdWeb,
      client_secret: env.googleClientSecret,
      code,
      grant_type: "authorization_code",
      redirect_uri: getGoogleCallbackUrl(),
    }),
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    method: "POST",
  });

  const tokenData = (await tokenResponse.json()) as GoogleTokenResponse;

  if (!tokenResponse.ok || !tokenData.access_token || !tokenData.id_token) {
    throw new Error(
      tokenData.error_description ??
        tokenData.error ??
        "Google token exchange failed.",
    );
  }

  const userInfoResponse = await fetch(
    "https://openidconnect.googleapis.com/v1/userinfo",
    {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
    },
  );

  const userInfo = (await userInfoResponse.json()) as GoogleUserInfoResponse;

  if (!userInfoResponse.ok || !userInfo.sub || !userInfo.email) {
    throw new Error("Google user profile lookup failed.");
  }

  if (!userInfo.email_verified) {
    throw new Error("Google account email is not verified.");
  }

  return {
    accessToken: tokenData.access_token,
    idToken: tokenData.id_token,
    user: {
      email: userInfo.email,
      id: userInfo.sub,
      name: userInfo.name ?? null,
      picture: userInfo.picture ?? null,
    },
  };
}
