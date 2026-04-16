import type { SupabaseClient, User } from "@supabase/supabase-js";
import type { UserProfile } from "../lib/lms.js";

declare global {
  namespace Express {
    interface Request {
      accessToken?: string;
      user?: User;
      supabase?: SupabaseClient;
      profile?: UserProfile;
    }
  }
}

export {};
