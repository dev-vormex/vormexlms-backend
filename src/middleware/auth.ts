import type { NextFunction, Request, Response } from "express";

import type { AppRole } from "../lib/lms.js";
import { getCurrentProfile } from "../lib/lms.js";
import {
  createUserSupabaseClient,
  getUserFromAccessToken,
} from "../lib/supabase.js";

function extractBearerToken(authorizationHeader?: string) {
  if (!authorizationHeader) {
    return null;
  }

  const [scheme, token] = authorizationHeader.split(" ");

  if (scheme !== "Bearer" || !token) {
    return null;
  }

  return token;
}

export async function requireAuth(
  request: Request,
  response: Response,
  next: NextFunction,
) {
  try {
    const accessToken = extractBearerToken(request.headers.authorization);

    if (!accessToken) {
      return response.status(401).json({
        error: "Unauthorized",
        message: "Missing Bearer token.",
      });
    }

    const user = await getUserFromAccessToken(accessToken);
    const supabase = createUserSupabaseClient(accessToken);
    const { data: profile, error: profileError } = await getCurrentProfile(
      supabase,
      user.id,
    );

    if (profileError || !profile) {
      return response.status(403).json({
        error: "ProfileUnavailable",
        message:
          profileError?.message ??
          "The authenticated user does not have a profile yet.",
      });
    }

    request.accessToken = accessToken;
    request.user = user;
    request.supabase = supabase;
    request.profile = profile;

    return next();
  } catch (error) {
    return response.status(401).json({
      error: "Unauthorized",
      message: error instanceof Error ? error.message : "Invalid access token.",
    });
  }
}

export function requireRole(...roles: AppRole[]) {
  return function checkRole(
    request: Request,
    response: Response,
    next: NextFunction,
  ) {
    const role = request.profile?.role;

    if (!role || !roles.includes(role)) {
      return response.status(403).json({
        error: "Forbidden",
        message: `This route requires one of these roles: ${roles.join(", ")}.`,
      });
    }

    return next();
  };
}

export const requireAdmin = requireRole("admin");
