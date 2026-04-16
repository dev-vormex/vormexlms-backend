import { createClient } from "@supabase/supabase-js";

import { env } from "../config/env.js";

const sharedOptions = {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
};

export const supabaseAdmin = createClient(
  env.supabaseUrl,
  env.supabaseServiceRoleKey,
  sharedOptions,
);

export const supabasePublic = createClient(
  env.supabaseUrl,
  env.supabasePublishableKey,
  sharedOptions,
);

export function createUserSupabaseClient(accessToken: string) {
  return createClient(env.supabaseUrl, env.supabasePublishableKey, {
    ...sharedOptions,
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });
}

export async function getUserFromAccessToken(accessToken: string) {
  const { data, error } = await supabasePublic.auth.getUser(accessToken);

  if (error) {
    throw error;
  }

  return data.user;
}
