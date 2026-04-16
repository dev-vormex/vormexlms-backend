import { Router } from "express";

import { env } from "../config/env.js";

export const healthRouter = Router();

healthRouter.get("/", (_request, response) => {
  return response.json({
    ok: true,
    service: "vormexlms-backend",
    environment: env.nodeEnv,
    timestamp: new Date().toISOString(),
    stack: {
      runtime: "Node.js",
      framework: "Express",
      language: "TypeScript",
      database: "Supabase Postgres",
      auth: "Supabase Auth",
    },
  });
});
