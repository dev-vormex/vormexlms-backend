import { Router } from "express";

import { env } from "../config/env.js";

export const metaRouter = Router();

metaRouter.get("/", (_request, response) => {
  return response.json({
    name: "Vormex LMS API",
    version: "0.1.0",
    frontendOrigin: env.corsOrigins,
    endpoints: [
      "GET /api/v1/health",
      "GET /api/v1/meta",
      "GET /api/v1/auth/me",
      "GET /api/v1/auth/session",
      "GET /api/v1/auth/google/start",
      "GET /api/v1/auth/google/callback",
      "GET /api/v1/auth/google/exchange",
      "GET /api/v1/auth/logout",
      "GET /api/v1/lms/me",
      "GET /api/v1/lms/dashboard",
      "GET /api/v1/lms/courses",
      "GET /api/v1/lms/courses/:slug",
      "POST /api/v1/lms/courses/:courseId/enroll",
      "GET /api/v1/lms/lessons/:lessonId",
      "PUT /api/v1/lms/lessons/:lessonId/progress",
      "GET /api/v1/lms/assignments/:assignmentId",
      "PUT /api/v1/lms/assignments/:assignmentId/submission",
      "POST /api/v1/lms/courses",
      "PATCH /api/v1/lms/courses/:courseId",
      "POST /api/v1/lms/courses/:courseId/modules",
      "POST /api/v1/lms/modules/:moduleId/lessons",
      "POST /api/v1/lms/courses/:courseId/assignments",
      "GET /api/v1/admin/users",
    ],
    recommendedModules: [
      "Auth",
      "Users & Profiles",
      "Courses",
      "Modules",
      "Lessons",
      "Enrollments",
      "Assignments",
      "Progress Tracking",
      "Admin Dashboard",
    ],
  });
});
