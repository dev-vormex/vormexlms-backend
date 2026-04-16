import { Router } from "express";

import { mapProfile, profileSelect } from "../lib/lms.js";
import { supabaseAdmin } from "../lib/supabase.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";

export const adminRouter = Router();

adminRouter.get("/users", requireAuth, requireAdmin, async (_request, response) => {
  const { data, error } = await supabaseAdmin.auth.admin.listUsers({
    page: 1,
    perPage: 20,
  });

  if (error) {
    return response.status(500).json({
      error: "SupabaseError",
      message: error.message,
    });
  }

  const profileIds = data.users.map((user) => user.id);
  const profileResult =
    profileIds.length > 0
      ? await supabaseAdmin
          .from("profiles")
          .select(profileSelect)
          .in("id", profileIds)
      : { data: [], error: null };

  if (profileResult.error) {
    return response.status(500).json({
      error: "SupabaseError",
      message: profileResult.error.message,
    });
  }

  const profileMap = new Map(
    (profileResult.data ?? []).map((profile) => {
      const mappedProfile = mapProfile(profile as Record<string, unknown>);
      return [mappedProfile.id, mappedProfile] as const;
    }),
  );

  return response.json({
    users: data.users.map((user: (typeof data.users)[number]) => ({
      id: user.id,
      email: user.email,
      createdAt: user.created_at,
      role:
        profileMap.get(user.id)?.role ??
        user.app_metadata?.role ??
        user.user_metadata?.role ??
        null,
      profile: profileMap.get(user.id) ?? null,
    })),
  });
});
