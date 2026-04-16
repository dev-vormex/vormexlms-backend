import { Router, type Request, type Response } from "express";
import { z } from "zod";

import {
  assignmentSelect,
  calculatePercent,
  courseSelect,
  enrollmentSelect,
  getCurrentProfile,
  isManager,
  lessonNoteSelect,
  lessonProgressSelect,
  lessonSelect,
  mapAssignment,
  mapCourse,
  mapEnrollment,
  mapLesson,
  mapLessonNote,
  mapLessonProgress,
  mapModule,
  mapProfile,
  mapSubmission,
  moduleSelect,
  nowIsoString,
  profileSelect,
  submissionSelect,
  uniqueStrings,
  type AppRole,
} from "../lib/lms.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const courseStatusSchema = z.enum(["draft", "published", "archived"]);
const courseLevelSchema = z.enum(["beginner", "intermediate", "advanced"]);
const lessonKindSchema = z.enum(["article", "video", "quiz", "live"]);
const assignmentTypeSchema = z.enum(["text", "file", "link"]);
const submissionWriteStatusSchema = z.enum(["draft", "submitted"]);

const courseIdParamsSchema = z.object({
  courseId: z.string().uuid(),
});

const moduleIdParamsSchema = z.object({
  moduleId: z.string().uuid(),
});

const lessonIdParamsSchema = z.object({
  lessonId: z.string().uuid(),
});

const lessonNoteKeyParamsSchema = z.object({
  lessonKey: z.string().trim().min(1).max(180).regex(/^[a-zA-Z0-9_-]+$/),
});

const assignmentIdParamsSchema = z.object({
  assignmentId: z.string().uuid(),
});

const courseSlugParamsSchema = z.object({
  slug: z.string().trim().min(1).max(120),
});

const coursesQuerySchema = z.object({
  scope: z.enum(["accessible", "enrolled", "teaching"]).default("accessible"),
  status: courseStatusSchema.optional(),
  search: z.string().trim().min(1).max(120).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(24),
  instructorId: z.string().uuid().optional(),
});

const profilesQuerySchema = z.object({
  role: z.enum(["admin", "instructor", "student"]).optional(),
  search: z.string().trim().min(1).max(120).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(24),
});

const courseCreateSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(3)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().trim().min(3).max(160),
  shortDescription: z.string().trim().max(280).optional().nullable(),
  description: z.string().trim().max(5000).optional().nullable(),
  status: courseStatusSchema.default("draft"),
  level: courseLevelSchema.default("beginner"),
  thumbnailUrl: z.string().trim().url().optional().nullable(),
  estimatedMinutes: z.coerce.number().int().min(0).default(0),
  enrollmentOpen: z.boolean().default(true),
  instructorId: z.string().uuid().optional(),
  publishedAt: z.string().datetime().optional().nullable(),
});

const courseUpdateSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .min(3)
      .max(120)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .optional(),
    title: z.string().trim().min(3).max(160).optional(),
    shortDescription: z.string().trim().max(280).optional().nullable(),
    description: z.string().trim().max(5000).optional().nullable(),
    status: courseStatusSchema.optional(),
    level: courseLevelSchema.optional(),
    thumbnailUrl: z.string().trim().url().optional().nullable(),
    estimatedMinutes: z.coerce.number().int().min(0).optional(),
    enrollmentOpen: z.boolean().optional(),
    instructorId: z.string().uuid().optional(),
    publishedAt: z.string().datetime().optional().nullable(),
  })
  .refine(
    (value) => Object.values(value).some((item) => item !== undefined),
    "At least one field is required.",
  );

const moduleCreateSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().max(2000).optional().nullable(),
  position: z.coerce.number().int().min(1),
  dripDays: z.coerce.number().int().min(0).default(0),
  isPublished: z.boolean().default(false),
});

const moduleUpdateSchema = z
  .object({
    title: z.string().trim().min(3).max(160).optional(),
    description: z.string().trim().max(2000).optional().nullable(),
    position: z.coerce.number().int().min(1).optional(),
    dripDays: z.coerce.number().int().min(0).optional(),
    isPublished: z.boolean().optional(),
  })
  .refine(
    (value) => Object.values(value).some((item) => item !== undefined),
    "At least one field is required.",
  );

const lessonCreateSchema = z.object({
  title: z.string().trim().min(3).max(160),
  summary: z.string().trim().max(1000).optional().nullable(),
  kind: lessonKindSchema.default("article"),
  position: z.coerce.number().int().min(1),
  durationMinutes: z.coerce.number().int().min(0).default(0),
  content: z.unknown().optional(),
  videoUrl: z.string().trim().url().optional().nullable(),
  isPreview: z.boolean().default(false),
  isPublished: z.boolean().default(false),
});

const lessonUpdateSchema = z
  .object({
    title: z.string().trim().min(3).max(160).optional(),
    summary: z.string().trim().max(1000).optional().nullable(),
    kind: lessonKindSchema.optional(),
    position: z.coerce.number().int().min(1).optional(),
    durationMinutes: z.coerce.number().int().min(0).optional(),
    content: z.unknown().optional(),
    videoUrl: z.string().trim().url().optional().nullable(),
    isPreview: z.boolean().optional(),
    isPublished: z.boolean().optional(),
  })
  .refine(
    (value) => Object.values(value).some((item) => item !== undefined),
    "At least one field is required.",
  );

const assignmentCreateSchema = z.object({
  moduleId: z.string().uuid().optional().nullable(),
  lessonId: z.string().uuid().optional().nullable(),
  title: z.string().trim().min(3).max(160),
  instructions: z.string().trim().max(5000).optional().nullable(),
  submissionType: assignmentTypeSchema.default("text"),
  pointsPossible: z.coerce.number().int().min(0).default(100),
  dueAt: z.string().datetime().optional().nullable(),
  allowLateSubmissions: z.boolean().default(false),
  isPublished: z.boolean().default(false),
});

const assignmentUpdateSchema = z
  .object({
    moduleId: z.string().uuid().optional().nullable(),
    lessonId: z.string().uuid().optional().nullable(),
    title: z.string().trim().min(3).max(160).optional(),
    instructions: z.string().trim().max(5000).optional().nullable(),
    submissionType: assignmentTypeSchema.optional(),
    pointsPossible: z.coerce.number().int().min(0).optional(),
    dueAt: z.string().datetime().optional().nullable(),
    allowLateSubmissions: z.boolean().optional(),
    isPublished: z.boolean().optional(),
  })
  .refine(
    (value) => Object.values(value).some((item) => item !== undefined),
    "At least one field is required.",
  );

const progressUpdateSchema = z.object({
  progressPercent: z.coerce.number().min(0).max(100),
  timeSpentSeconds: z.coerce.number().int().min(0).default(0),
  isCompleted: z.boolean().optional(),
});

const lessonNoteUpsertSchema = z.object({
  content: z.string().max(20000),
});

const submissionUpsertSchema = z
  .object({
    status: submissionWriteStatusSchema.default("draft"),
    textResponse: z.string().trim().max(15000).optional().nullable(),
    attachmentUrl: z.string().trim().url().optional().nullable(),
    linkUrl: z.string().trim().url().optional().nullable(),
  })
  .refine(
    (value) =>
      value.textResponse !== undefined ||
      value.attachmentUrl !== undefined ||
      value.linkUrl !== undefined ||
      value.status !== undefined,
    "At least one submission field is required.",
  );

export const lmsRouter = Router();

lmsRouter.use(requireAuth);

lmsRouter.get("/me", (request, response) => {
  return response.json({
    profile: request.profile,
    auth: {
      id: request.user!.id,
      email: request.user!.email ?? null,
      lastSignInAt: request.user!.last_sign_in_at ?? null,
    },
  });
});

lmsRouter.get("/profiles", requireRole("admin"), async (request, response) => {
  const { supabase } = getActor(request);
  const query = parseSchema(profilesQuerySchema, request.query, response);

  if (!query) {
    return;
  }

  let profileQuery = supabase
    .from("profiles")
    .select(profileSelect)
    .order("updated_at", { ascending: false })
    .limit(query.limit);

  if (query.role) {
    profileQuery = profileQuery.eq("role", query.role);
  }

  if (query.search) {
    const term = escapeLike(query.search);
    profileQuery = profileQuery.or(
      `full_name.ilike.%${term}%,email.ilike.%${term}%`,
    );
  }

  const result = await profileQuery;

  if (result.error) {
    return sendSupabaseError(response, result.error);
  }

  return response.json({
    profiles: (result.data ?? []).map((row) => mapProfile(asRecord(row))),
  });
});

lmsRouter.get("/dashboard", async (request, response) => {
  const { supabase, user, profile } = getActor(request);

  if (profile.role === "student") {
    const [
      enrollmentCountResult,
      completedLessonCountResult,
      submissionCountResult,
      enrollmentRowsResult,
      assignmentRowsResult,
    ] = await Promise.all([
      supabase
        .from("enrollments")
        .select("id", { count: "exact", head: true })
        .eq("student_id", user.id),
      supabase
        .from("lesson_progress")
        .select("id", { count: "exact", head: true })
        .eq("student_id", user.id)
        .eq("is_completed", true),
      supabase
        .from("submissions")
        .select("id", { count: "exact", head: true })
        .eq("student_id", user.id)
        .in("status", ["submitted", "reviewed"]),
      supabase
        .from("enrollments")
        .select(enrollmentSelect)
        .eq("student_id", user.id)
        .order("last_accessed_at", { ascending: false, nullsFirst: false })
        .limit(6),
      supabase
        .from("assignments")
        .select(assignmentSelect)
        .order("due_at", { ascending: true, nullsFirst: false })
        .limit(6),
    ]);

    const firstError =
      enrollmentCountResult.error ??
      completedLessonCountResult.error ??
      submissionCountResult.error ??
      enrollmentRowsResult.error ??
      assignmentRowsResult.error;

    if (firstError) {
      return sendSupabaseError(response, firstError);
    }

    const enrollments = (enrollmentRowsResult.data ?? []).map((row) =>
      mapEnrollment(asRecord(row)),
    );
    const assignments = (assignmentRowsResult.data ?? []).map((row) =>
      mapAssignment(asRecord(row)),
    );

    const courseMap = await loadCourseMap(
      supabase,
      enrollments.map((enrollment) => enrollment.courseId),
    );

    if (courseMap.error) {
      return sendSupabaseError(response, courseMap.error);
    }

    const assignmentCourseMap = await loadCourseMap(
      supabase,
      assignments.map((assignment) => assignment.courseId),
    );

    if (assignmentCourseMap.error) {
      return sendSupabaseError(response, assignmentCourseMap.error);
    }

    const submissionMapResult = await loadOwnSubmissionMap(
      supabase,
      user.id,
      assignments.map((assignment) => assignment.id),
    );

    if (submissionMapResult.error) {
      return sendSupabaseError(response, submissionMapResult.error);
    }

    return response.json({
      profile,
      stats: {
        activeEnrollments: enrollmentCountResult.count ?? 0,
        completedLessons: completedLessonCountResult.count ?? 0,
        submittedAssignments: submissionCountResult.count ?? 0,
      },
      recentCourses: enrollments
        .map((enrollment) => {
          const course = courseMap.data.get(enrollment.courseId);

          if (!course) {
            return null;
          }

          return {
            ...course,
            enrollment,
          };
        })
        .filter((course): course is NonNullable<typeof course> => Boolean(course)),
      upcomingAssignments: assignments.map((assignment) => ({
        ...assignment,
        course: assignmentCourseMap.data.get(assignment.courseId) ?? null,
        submission: submissionMapResult.data.get(assignment.id) ?? null,
      })),
    });
  }

  const recentCoursesResult =
    profile.role === "admin"
      ? await supabase
          .from("courses")
          .select(courseSelect)
          .order("updated_at", { ascending: false })
          .limit(6)
      : await supabase
          .from("courses")
          .select(courseSelect)
          .eq("instructor_id", user.id)
          .order("updated_at", { ascending: false })
          .limit(6);

  if (recentCoursesResult.error) {
    return sendSupabaseError(response, recentCoursesResult.error);
  }

  const recentCourses = (recentCoursesResult.data ?? []).map((row) =>
    mapCourse(asRecord(row)),
  );

  const managedCourseIdsResult =
    profile.role === "instructor"
      ? await supabase
          .from("courses")
          .select("id")
          .eq("instructor_id", user.id)
      : { data: [], error: null };

  if (managedCourseIdsResult.error) {
    return sendSupabaseError(response, managedCourseIdsResult.error);
  }

  const managedCourseIds =
    profile.role === "instructor"
      ? (managedCourseIdsResult.data ?? [])
          .map((row) => readString(row.id))
          .filter(Boolean)
      : [];

  const totalCoursesResult =
    profile.role === "admin"
      ? await supabase
          .from("courses")
          .select("id", { count: "exact", head: true })
      : await supabase
          .from("courses")
          .select("id", { count: "exact", head: true })
          .eq("instructor_id", user.id);

  const publishedCoursesResult =
    profile.role === "admin"
      ? await supabase
          .from("courses")
          .select("id", { count: "exact", head: true })
          .eq("status", "published")
      : await supabase
          .from("courses")
          .select("id", { count: "exact", head: true })
          .eq("instructor_id", user.id)
          .eq("status", "published");

  if (totalCoursesResult.error || publishedCoursesResult.error) {
    return sendSupabaseError(
      response,
      totalCoursesResult.error ?? publishedCoursesResult.error!,
    );
  }

  let enrollmentCount = 0;
  let pendingReviewCount = 0;

  if (profile.role === "admin") {
    const [enrollmentCountResult, pendingReviewResult] = await Promise.all([
      supabase.from("enrollments").select("id", { count: "exact", head: true }),
      supabase
        .from("submissions")
        .select("id", { count: "exact", head: true })
        .eq("status", "submitted"),
    ]);

    if (enrollmentCountResult.error || pendingReviewResult.error) {
      return sendSupabaseError(
        response,
        enrollmentCountResult.error ?? pendingReviewResult.error!,
      );
    }

    enrollmentCount = enrollmentCountResult.count ?? 0;
    pendingReviewCount = pendingReviewResult.count ?? 0;
  } else if (managedCourseIds.length > 0) {
    const assignmentIdsResult = await supabase
      .from("assignments")
      .select("id")
      .in("course_id", managedCourseIds);

    if (assignmentIdsResult.error) {
      return sendSupabaseError(response, assignmentIdsResult.error);
    }

    const assignmentIds = (assignmentIdsResult.data ?? [])
      .map((row) => readString(row.id))
      .filter(Boolean);

    const enrollmentCountResult = await supabase
      .from("enrollments")
      .select("id", { count: "exact", head: true })
      .in("course_id", managedCourseIds);

    if (enrollmentCountResult.error) {
      return sendSupabaseError(response, enrollmentCountResult.error);
    }

    enrollmentCount = enrollmentCountResult.count ?? 0;

    if (assignmentIds.length > 0) {
      const pendingReviewResult = await supabase
        .from("submissions")
        .select("id", { count: "exact", head: true })
        .in("assignment_id", assignmentIds)
        .eq("status", "submitted");

      if (pendingReviewResult.error) {
        return sendSupabaseError(response, pendingReviewResult.error);
      }

      pendingReviewCount = pendingReviewResult.count ?? 0;
    }
  }

  return response.json({
    profile,
    stats: {
      managedCourses: totalCoursesResult.count ?? 0,
      publishedCourses: publishedCoursesResult.count ?? 0,
      totalEnrollments: enrollmentCount,
      pendingReviews: pendingReviewCount,
    },
    recentCourses,
  });
});

lmsRouter.get("/courses", async (request, response) => {
  const { supabase, user, profile } = getActor(request);
  const query = parseSchema(coursesQuerySchema, request.query, response);

  if (!query) {
    return;
  }

  if (query.scope === "teaching" && !isTeachingRole(profile.role)) {
    return response.status(403).json({
      error: "Forbidden",
      message: "Teaching scope requires an instructor or admin role.",
    });
  }

  if (query.scope === "enrolled") {
    const enrollmentsResult = await supabase
      .from("enrollments")
      .select(enrollmentSelect)
      .eq("student_id", user.id)
      .order("last_accessed_at", { ascending: false, nullsFirst: false })
      .limit(query.limit);

    if (enrollmentsResult.error) {
      return sendSupabaseError(response, enrollmentsResult.error);
    }

    const enrollments = (enrollmentsResult.data ?? []).map((row) =>
      mapEnrollment(asRecord(row)),
    );

    const courseMapResult = await loadCourseMap(
      supabase,
      enrollments.map((enrollment) => enrollment.courseId),
    );

    if (courseMapResult.error) {
      return sendSupabaseError(response, courseMapResult.error);
    }

    const instructorMapResult = await loadInstructorMap(
      supabase,
      Array.from(courseMapResult.data.values()),
    );

    if (instructorMapResult.error) {
      return sendSupabaseError(response, instructorMapResult.error);
    }

    const filteredCourses = enrollments
      .map((enrollment) => {
        const course = courseMapResult.data.get(enrollment.courseId);

        if (!course || !matchesCourseFilters(course, query.search, query.status)) {
          return null;
        }

        return {
          ...course,
          enrollment,
          instructor:
            instructorMapResult.data.get(course.instructorId) ?? null,
        };
      })
      .filter((course): course is NonNullable<typeof course> => Boolean(course));

    return response.json({
      scope: query.scope,
      courses: filteredCourses,
    });
  }

  let courseQuery = supabase.from("courses").select(courseSelect);

  if (query.scope === "teaching") {
    if (profile.role === "admin" && query.instructorId) {
      courseQuery = courseQuery.eq("instructor_id", query.instructorId);
    } else if (profile.role !== "admin") {
      courseQuery = courseQuery.eq("instructor_id", user.id);
    }
  }

  if (query.status) {
    courseQuery = courseQuery.eq("status", query.status);
  }

  if (query.search) {
    const term = escapeLike(query.search);
    courseQuery = courseQuery.or(
      `title.ilike.%${term}%,slug.ilike.%${term}%,short_description.ilike.%${term}%`,
    );
  }

  const coursesResult = await courseQuery
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("updated_at", { ascending: false })
    .limit(query.limit);

  if (coursesResult.error) {
    return sendSupabaseError(response, coursesResult.error);
  }

  const courses = (coursesResult.data ?? []).map((row) => mapCourse(asRecord(row)));
  const [instructorMapResult, enrollmentMapResult] = await Promise.all([
    loadInstructorMap(supabase, courses),
    loadEnrollmentMap(
      supabase,
      user.id,
      courses.map((course) => course.id),
    ),
  ]);

  if (instructorMapResult.error || enrollmentMapResult.error) {
    return sendSupabaseError(
      response,
      instructorMapResult.error ?? enrollmentMapResult.error!,
    );
  }

  return response.json({
    scope: query.scope,
    courses: courses.map((course) => ({
      ...course,
      instructor: instructorMapResult.data.get(course.instructorId) ?? null,
      enrollment: enrollmentMapResult.data.get(course.id) ?? null,
      canManage: isManager(profile, user.id, course.instructorId),
    })),
  });
});

lmsRouter.get("/courses/:slug", async (request, response) => {
  const { supabase, user, profile } = getActor(request);
  const params = parseSchema(courseSlugParamsSchema, request.params, response);

  if (!params) {
    return;
  }

  const courseResult = await supabase
    .from("courses")
    .select(courseSelect)
    .eq("slug", params.slug)
    .maybeSingle();

  if (courseResult.error) {
    return sendSupabaseError(response, courseResult.error);
  }

  if (!courseResult.data) {
    return response.status(404).json({
      error: "NotFound",
      message: "Course not found.",
    });
  }

  const course = mapCourse(asRecord(courseResult.data));
  const [instructorResult, modulesResult, assignmentsResult, enrollmentResult] =
    await Promise.all([
      supabase
        .from("profiles")
        .select(profileSelect)
        .eq("id", course.instructorId)
        .maybeSingle(),
      supabase
        .from("modules")
        .select(moduleSelect)
        .eq("course_id", course.id)
        .order("position", { ascending: true }),
      supabase
        .from("assignments")
        .select(assignmentSelect)
        .eq("course_id", course.id)
        .order("due_at", { ascending: true, nullsFirst: false }),
      supabase
        .from("enrollments")
        .select(enrollmentSelect)
        .eq("course_id", course.id)
        .eq("student_id", user.id)
        .maybeSingle(),
    ]);

  const firstError =
    instructorResult.error ??
    modulesResult.error ??
    assignmentsResult.error ??
    enrollmentResult.error;

  if (firstError) {
    return sendSupabaseError(response, firstError);
  }

  const modules = (modulesResult.data ?? []).map((row) => mapModule(asRecord(row)));
  const lessonsResult =
    modules.length > 0
      ? await supabase
          .from("lessons")
          .select(lessonSelect)
          .in(
            "module_id",
            modules.map((module) => module.id),
          )
          .order("position", { ascending: true })
      : { data: [], error: null };

  if (lessonsResult.error) {
    return sendSupabaseError(response, lessonsResult.error);
  }

  const lessons = (lessonsResult.data ?? []).map((row) => mapLesson(asRecord(row)));
  const progressMapResult = await loadLessonProgressMap(
    supabase,
    user.id,
    lessons.map((lesson) => lesson.id),
  );

  if (progressMapResult.error) {
    return sendSupabaseError(response, progressMapResult.error);
  }

  const assignments = (assignmentsResult.data ?? []).map((row) =>
    mapAssignment(asRecord(row)),
  );
  const enrollment = enrollmentResult.data
    ? mapEnrollment(asRecord(enrollmentResult.data))
    : null;
  const canManage = isManager(profile, user.id, course.instructorId);

  return response.json({
    course: {
      ...course,
      instructor: instructorResult.data
        ? mapProfile(asRecord(instructorResult.data))
        : null,
      modules: modules.map((module) => ({
        ...module,
        lessons: lessons
          .filter((lesson) => lesson.moduleId === module.id)
          .map((lesson) => ({
            ...lesson,
            progress: progressMapResult.data.get(lesson.id) ?? null,
          })),
      })),
      assignments,
    },
    viewer: {
      role: profile.role,
      canManage,
      canEnroll:
        !enrollment &&
        course.status === "published" &&
        course.enrollmentOpen === true,
      enrollment,
    },
  });
});

lmsRouter.post("/courses/:courseId/enroll", async (request, response) => {
  const { supabase, user } = getActor(request);
  const params = parseSchema(courseIdParamsSchema, request.params, response);

  if (!params) {
    return;
  }

  const courseResult = await supabase
    .from("courses")
    .select(courseSelect)
    .eq("id", params.courseId)
    .maybeSingle();

  if (courseResult.error) {
    return sendSupabaseError(response, courseResult.error);
  }

  if (!courseResult.data) {
    return response.status(404).json({
      error: "NotFound",
      message: "Course not found.",
    });
  }

  const course = mapCourse(asRecord(courseResult.data));
  const existingEnrollmentResult = await supabase
    .from("enrollments")
    .select(enrollmentSelect)
    .eq("course_id", course.id)
    .eq("student_id", user.id)
    .maybeSingle();

  if (existingEnrollmentResult.error) {
    return sendSupabaseError(response, existingEnrollmentResult.error);
  }

  if (existingEnrollmentResult.data) {
    return response.json({
      enrollment: mapEnrollment(asRecord(existingEnrollmentResult.data)),
      course,
      created: false,
    });
  }

  const now = nowIsoString();
  const enrollmentInsertResult = await supabase
    .from("enrollments")
    .insert({
      course_id: course.id,
      student_id: user.id,
      status: "active",
      progress_percent: 0,
      enrolled_at: now,
      last_accessed_at: now,
    })
    .select(enrollmentSelect)
    .single();

  if (enrollmentInsertResult.error) {
    return sendSupabaseError(response, enrollmentInsertResult.error, 400);
  }

  return response.status(201).json({
    enrollment: mapEnrollment(asRecord(enrollmentInsertResult.data)),
    course,
    created: true,
  });
});

lmsRouter.get("/lessons/:lessonId", async (request, response) => {
  const { supabase, user, profile } = getActor(request);
  const params = parseSchema(lessonIdParamsSchema, request.params, response);

  if (!params) {
    return;
  }

  const lessonResult = await supabase
    .from("lessons")
    .select(lessonSelect)
    .eq("id", params.lessonId)
    .maybeSingle();

  if (lessonResult.error) {
    return sendSupabaseError(response, lessonResult.error);
  }

  if (!lessonResult.data) {
    return response.status(404).json({
      error: "NotFound",
      message: "Lesson not found.",
    });
  }

  const lesson = mapLesson(asRecord(lessonResult.data));
  const moduleResult = await supabase
    .from("modules")
    .select(moduleSelect)
    .eq("id", lesson.moduleId)
    .maybeSingle();

  if (moduleResult.error) {
    return sendSupabaseError(response, moduleResult.error);
  }

  if (!moduleResult.data) {
    return response.status(404).json({
      error: "NotFound",
      message: "Lesson module not found.",
    });
  }

  const module = mapModule(asRecord(moduleResult.data));
  const [courseResult, progressResult, assignmentsResult] = await Promise.all([
    supabase
      .from("courses")
      .select(courseSelect)
      .eq("id", module.courseId)
      .maybeSingle(),
    supabase
      .from("lesson_progress")
      .select(lessonProgressSelect)
      .eq("lesson_id", lesson.id)
      .eq("student_id", user.id)
      .maybeSingle(),
    supabase
      .from("assignments")
      .select(assignmentSelect)
      .eq("lesson_id", lesson.id)
      .order("due_at", { ascending: true, nullsFirst: false }),
  ]);

  const firstError =
    courseResult.error ?? progressResult.error ?? assignmentsResult.error;

  if (firstError) {
    return sendSupabaseError(response, firstError);
  }

  if (!courseResult.data) {
    return response.status(404).json({
      error: "NotFound",
      message: "Lesson course not found.",
    });
  }

  const course = mapCourse(asRecord(courseResult.data));

  return response.json({
    lesson,
    module,
    course,
    progress: progressResult.data
      ? mapLessonProgress(asRecord(progressResult.data))
      : null,
    assignments: (assignmentsResult.data ?? []).map((row) =>
      mapAssignment(asRecord(row)),
    ),
    viewer: {
      role: profile.role,
      canManage: isManager(profile, user.id, course.instructorId),
    },
  });
});

lmsRouter.put("/lessons/:lessonId/progress", async (request, response) => {
  const { supabase, user } = getActor(request);
  const params = parseSchema(lessonIdParamsSchema, request.params, response);
  const body = parseSchema(progressUpdateSchema, request.body, response);

  if (!params || !body) {
    return;
  }

  const lessonResult = await supabase
    .from("lessons")
    .select(lessonSelect)
    .eq("id", params.lessonId)
    .maybeSingle();

  if (lessonResult.error) {
    return sendSupabaseError(response, lessonResult.error);
  }

  if (!lessonResult.data) {
    return response.status(404).json({
      error: "NotFound",
      message: "Lesson not found.",
    });
  }

  const lesson = mapLesson(asRecord(lessonResult.data));
  const moduleResult = await supabase
    .from("modules")
    .select(moduleSelect)
    .eq("id", lesson.moduleId)
    .maybeSingle();

  if (moduleResult.error) {
    return sendSupabaseError(response, moduleResult.error);
  }

  if (!moduleResult.data) {
    return response.status(404).json({
      error: "NotFound",
      message: "Lesson module not found.",
    });
  }

  const module = mapModule(asRecord(moduleResult.data));
  const now = nowIsoString();
  const isCompleted = body.isCompleted ?? body.progressPercent >= 100;

  const progressUpsertResult = await supabase
    .from("lesson_progress")
    .upsert(
      {
        lesson_id: lesson.id,
        student_id: user.id,
        progress_percent: body.progressPercent,
        time_spent_seconds: body.timeSpentSeconds,
        is_completed: isCompleted,
        completed_at: isCompleted ? now : null,
        last_viewed_at: now,
      },
      {
        onConflict: "lesson_id,student_id",
      },
    )
    .select(lessonProgressSelect)
    .single();

  if (progressUpsertResult.error) {
    return sendSupabaseError(response, progressUpsertResult.error, 400);
  }

  const enrollmentResult = await supabase
    .from("enrollments")
    .select(enrollmentSelect)
    .eq("course_id", module.courseId)
    .eq("student_id", user.id)
    .maybeSingle();

  if (enrollmentResult.error) {
    return sendSupabaseError(response, enrollmentResult.error);
  }

  let enrollment = enrollmentResult.data
    ? mapEnrollment(asRecord(enrollmentResult.data))
    : null;

  if (enrollment) {
    const modulesResult = await supabase
      .from("modules")
      .select("id")
      .eq("course_id", module.courseId);

    if (modulesResult.error) {
      return sendSupabaseError(response, modulesResult.error);
    }

    const courseModuleIds = (modulesResult.data ?? [])
      .map((row) => readString(row.id))
      .filter(Boolean);

    if (courseModuleIds.length > 0) {
      const lessonsResult = await supabase
        .from("lessons")
        .select("id")
        .in("module_id", courseModuleIds);

      if (lessonsResult.error) {
        return sendSupabaseError(response, lessonsResult.error);
      }

      const lessonIds = (lessonsResult.data ?? [])
        .map((row) => readString(row.id))
        .filter(Boolean);

      const progressRowsResult =
        lessonIds.length > 0
          ? await supabase
              .from("lesson_progress")
              .select("lesson_id, is_completed")
              .eq("student_id", user.id)
              .in("lesson_id", lessonIds)
          : { data: [], error: null };

      if (progressRowsResult.error) {
        return sendSupabaseError(response, progressRowsResult.error);
      }

      const completedLessons = (progressRowsResult.data ?? []).filter(
        (row) => Boolean(row.is_completed),
      ).length;
      const progressPercent = calculatePercent(completedLessons, lessonIds.length);
      const enrollmentUpdateResult = await supabase
        .from("enrollments")
        .update({
          progress_percent: progressPercent,
          last_accessed_at: now,
          completed_at: progressPercent >= 100 ? now : null,
          status: progressPercent >= 100 ? "completed" : enrollment.status,
        })
        .eq("id", enrollment.id)
        .select(enrollmentSelect)
        .single();

      if (enrollmentUpdateResult.error) {
        return sendSupabaseError(response, enrollmentUpdateResult.error, 400);
      }

      enrollment = mapEnrollment(asRecord(enrollmentUpdateResult.data));
    }
  }

  return response.json({
    progress: mapLessonProgress(asRecord(progressUpsertResult.data)),
    enrollment,
  });
});

lmsRouter.get("/lesson-notes/:lessonKey", async (request, response) => {
  const { supabase, user } = getActor(request);
  const params = parseSchema(lessonNoteKeyParamsSchema, request.params, response);

  if (!params) {
    return;
  }

  const noteResult = await supabase
    .from("lesson_notes")
    .select(lessonNoteSelect)
    .eq("lesson_key", params.lessonKey)
    .eq("student_id", user.id)
    .maybeSingle();

  if (noteResult.error) {
    return sendSupabaseError(response, noteResult.error);
  }

  return response.json({
    note: noteResult.data ? mapLessonNote(asRecord(noteResult.data)) : null,
  });
});

lmsRouter.put("/lesson-notes/:lessonKey", async (request, response) => {
  const { supabase, user } = getActor(request);
  const params = parseSchema(lessonNoteKeyParamsSchema, request.params, response);
  const body = parseSchema(lessonNoteUpsertSchema, request.body, response);

  if (!params || !body) {
    return;
  }

  const noteResult = await supabase
    .from("lesson_notes")
    .upsert(
      {
        lesson_key: params.lessonKey,
        student_id: user.id,
        content: body.content,
      },
      {
        onConflict: "lesson_key,student_id",
      },
    )
    .select(lessonNoteSelect)
    .single();

  if (noteResult.error) {
    return sendSupabaseError(response, noteResult.error, 400);
  }

  return response.json({
    note: mapLessonNote(asRecord(noteResult.data)),
  });
});

lmsRouter.get("/assignments/:assignmentId", async (request, response) => {
  const { supabase, user, profile } = getActor(request);
  const params = parseSchema(assignmentIdParamsSchema, request.params, response);

  if (!params) {
    return;
  }

  const assignmentResult = await supabase
    .from("assignments")
    .select(assignmentSelect)
    .eq("id", params.assignmentId)
    .maybeSingle();

  if (assignmentResult.error) {
    return sendSupabaseError(response, assignmentResult.error);
  }

  if (!assignmentResult.data) {
    return response.status(404).json({
      error: "NotFound",
      message: "Assignment not found.",
    });
  }

  const assignment = mapAssignment(asRecord(assignmentResult.data));
  const [courseResult, moduleResult, lessonResult] = await Promise.all([
    supabase
      .from("courses")
      .select(courseSelect)
      .eq("id", assignment.courseId)
      .maybeSingle(),
    assignment.moduleId
      ? supabase
          .from("modules")
          .select(moduleSelect)
          .eq("id", assignment.moduleId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    assignment.lessonId
      ? supabase
          .from("lessons")
          .select(lessonSelect)
          .eq("id", assignment.lessonId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  const firstError =
    courseResult.error ?? moduleResult.error ?? lessonResult.error;

  if (firstError) {
    return sendSupabaseError(response, firstError);
  }

  if (!courseResult.data) {
    return response.status(404).json({
      error: "NotFound",
      message: "Assignment course not found.",
    });
  }

  const course = mapCourse(asRecord(courseResult.data));
  const canManage = isManager(profile, user.id, course.instructorId);
  const submissionsResult = canManage
    ? await supabase
        .from("submissions")
        .select(submissionSelect)
        .eq("assignment_id", assignment.id)
        .order("updated_at", { ascending: false })
        .limit(50)
    : await supabase
        .from("submissions")
        .select(submissionSelect)
        .eq("assignment_id", assignment.id)
        .eq("student_id", user.id)
        .limit(1);

  if (submissionsResult.error) {
    return sendSupabaseError(response, submissionsResult.error);
  }

  const submissions = (submissionsResult.data ?? []).map((row) =>
    mapSubmission(asRecord(row)),
  );

  let studentMap = new Map();

  if (canManage) {
    const studentProfilesResult = await loadProfileMap(
      supabase,
      submissions.map((submission) => submission.studentId),
    );

    if (studentProfilesResult.error) {
      return sendSupabaseError(response, studentProfilesResult.error);
    }

    studentMap = studentProfilesResult.data;
  }

  return response.json({
    assignment,
    course,
    module: moduleResult.data ? mapModule(asRecord(moduleResult.data)) : null,
    lesson: lessonResult.data ? mapLesson(asRecord(lessonResult.data)) : null,
    viewer: {
      role: profile.role,
      canManage,
      canSubmit: !canManage,
    },
    submission: canManage ? null : submissions[0] ?? null,
    submissions: canManage
      ? submissions.map((submission) => ({
          ...submission,
          student: studentMap.get(submission.studentId) ?? null,
        }))
      : undefined,
  });
});

lmsRouter.put(
  "/assignments/:assignmentId/submission",
  async (request, response) => {
    const { supabase, user } = getActor(request);
    const params = parseSchema(assignmentIdParamsSchema, request.params, response);
    const body = parseSchema(submissionUpsertSchema, request.body, response);

    if (!params || !body) {
      return;
    }

    const assignmentResult = await supabase
      .from("assignments")
      .select(assignmentSelect)
      .eq("id", params.assignmentId)
      .maybeSingle();

    if (assignmentResult.error) {
      return sendSupabaseError(response, assignmentResult.error);
    }

    if (!assignmentResult.data) {
      return response.status(404).json({
        error: "NotFound",
        message: "Assignment not found.",
      });
    }

    const assignment = mapAssignment(asRecord(assignmentResult.data));
    const now = nowIsoString();

    if (
      body.status === "submitted" &&
      assignment.dueAt &&
      assignment.allowLateSubmissions === false &&
      new Date(assignment.dueAt).getTime() < Date.now()
    ) {
      return response.status(400).json({
        error: "ValidationError",
        message: "This assignment is past due and does not accept late submissions.",
      });
    }

    const submissionResult = await supabase
      .from("submissions")
      .upsert(
        {
          assignment_id: assignment.id,
          student_id: user.id,
          status: body.status,
          text_response: body.textResponse ?? null,
          attachment_url: body.attachmentUrl ?? null,
          link_url: body.linkUrl ?? null,
          submitted_at: body.status === "submitted" ? now : null,
        },
        {
          onConflict: "assignment_id,student_id",
        },
      )
      .select(submissionSelect)
      .single();

    if (submissionResult.error) {
      return sendSupabaseError(response, submissionResult.error, 400);
    }

    return response.json({
      assignment,
      submission: mapSubmission(asRecord(submissionResult.data)),
    });
  },
);

lmsRouter.post("/courses", requireRole("admin", "instructor"), async (request, response) => {
  const { supabase, user, profile } = getActor(request);
  const body = parseSchema(courseCreateSchema, request.body, response);

  if (!body) {
    return;
  }

  const now = nowIsoString();
  const instructorId =
    profile.role === "admin" ? body.instructorId ?? user.id : user.id;
  const insertResult = await supabase
    .from("courses")
    .insert({
      slug: body.slug,
      title: body.title,
      short_description: body.shortDescription ?? null,
      description: body.description ?? null,
      status: body.status,
      level: body.level,
      thumbnail_url: body.thumbnailUrl ?? null,
      estimated_minutes: body.estimatedMinutes,
      enrollment_open: body.enrollmentOpen,
      instructor_id: instructorId,
      created_by: user.id,
      updated_by: user.id,
      published_at:
        body.status === "published" ? body.publishedAt ?? now : body.publishedAt ?? null,
    })
    .select(courseSelect)
    .single();

  if (insertResult.error) {
    return sendSupabaseError(response, insertResult.error, 400);
  }

  const createdCourse = mapCourse(asRecord(insertResult.data));
  const refreshedProfile = await getCurrentProfile(supabase, createdCourse.instructorId);

  return response.status(201).json({
    course: createdCourse,
    instructor: refreshedProfile.data,
  });
});

lmsRouter.patch(
  "/courses/:courseId",
  requireRole("admin", "instructor"),
  async (request, response) => {
    const { supabase, user, profile } = getActor(request);
    const params = parseSchema(courseIdParamsSchema, request.params, response);
    const body = parseSchema(courseUpdateSchema, request.body, response);

    if (!params || !body) {
      return;
    }

    const courseResult = await supabase
      .from("courses")
      .select(courseSelect)
      .eq("id", params.courseId)
      .maybeSingle();

    if (courseResult.error) {
      return sendSupabaseError(response, courseResult.error);
    }

    if (!courseResult.data) {
      return response.status(404).json({
        error: "NotFound",
        message: "Course not found.",
      });
    }

    const existingCourse = mapCourse(asRecord(courseResult.data));
    const nextStatus = body.status ?? existingCourse.status;
    const updateResult = await supabase
      .from("courses")
      .update({
        slug: body.slug,
        title: body.title,
        short_description: body.shortDescription,
        description: body.description,
        status: body.status,
        level: body.level,
        thumbnail_url: body.thumbnailUrl,
        estimated_minutes: body.estimatedMinutes,
        enrollment_open: body.enrollmentOpen,
        instructor_id:
          profile.role === "admin" ? body.instructorId : undefined,
        updated_by: user.id,
        published_at:
          nextStatus === "published"
            ? body.publishedAt ?? existingCourse.publishedAt ?? nowIsoString()
            : body.publishedAt,
      })
      .eq("id", existingCourse.id)
      .select(courseSelect)
      .single();

    if (updateResult.error) {
      return sendSupabaseError(response, updateResult.error, 400);
    }

    return response.json({
      course: mapCourse(asRecord(updateResult.data)),
    });
  },
);

lmsRouter.post(
  "/courses/:courseId/modules",
  requireRole("admin", "instructor"),
  async (request, response) => {
    const { supabase } = getActor(request);
    const params = parseSchema(courseIdParamsSchema, request.params, response);
    const body = parseSchema(moduleCreateSchema, request.body, response);

    if (!params || !body) {
      return;
    }

    const courseResult = await supabase
      .from("courses")
      .select("id")
      .eq("id", params.courseId)
      .maybeSingle();

    if (courseResult.error) {
      return sendSupabaseError(response, courseResult.error);
    }

    if (!courseResult.data) {
      return response.status(404).json({
        error: "NotFound",
        message: "Course not found.",
      });
    }

    const moduleInsertResult = await supabase
      .from("modules")
      .insert({
        course_id: params.courseId,
        title: body.title,
        description: body.description ?? null,
        position: body.position,
        drip_days: body.dripDays,
        is_published: body.isPublished,
      })
      .select(moduleSelect)
      .single();

    if (moduleInsertResult.error) {
      return sendSupabaseError(response, moduleInsertResult.error, 400);
    }

    return response.status(201).json({
      module: mapModule(asRecord(moduleInsertResult.data)),
    });
  },
);

lmsRouter.patch(
  "/modules/:moduleId",
  requireRole("admin", "instructor"),
  async (request, response) => {
    const { supabase } = getActor(request);
    const params = parseSchema(moduleIdParamsSchema, request.params, response);
    const body = parseSchema(moduleUpdateSchema, request.body, response);

    if (!params || !body) {
      return;
    }

    const moduleResult = await supabase
      .from("modules")
      .select(moduleSelect)
      .eq("id", params.moduleId)
      .maybeSingle();

    if (moduleResult.error) {
      return sendSupabaseError(response, moduleResult.error);
    }

    if (!moduleResult.data) {
      return response.status(404).json({
        error: "NotFound",
        message: "Module not found.",
      });
    }

    const updateResult = await supabase
      .from("modules")
      .update({
        title: body.title,
        description: body.description,
        position: body.position,
        drip_days: body.dripDays,
        is_published: body.isPublished,
      })
      .eq("id", params.moduleId)
      .select(moduleSelect)
      .single();

    if (updateResult.error) {
      return sendSupabaseError(response, updateResult.error, 400);
    }

    return response.json({
      module: mapModule(asRecord(updateResult.data)),
    });
  },
);

lmsRouter.post(
  "/modules/:moduleId/lessons",
  requireRole("admin", "instructor"),
  async (request, response) => {
    const { supabase } = getActor(request);
    const params = parseSchema(moduleIdParamsSchema, request.params, response);
    const body = parseSchema(lessonCreateSchema, request.body, response);

    if (!params || !body) {
      return;
    }

    const moduleResult = await supabase
      .from("modules")
      .select("id")
      .eq("id", params.moduleId)
      .maybeSingle();

    if (moduleResult.error) {
      return sendSupabaseError(response, moduleResult.error);
    }

    if (!moduleResult.data) {
      return response.status(404).json({
        error: "NotFound",
        message: "Module not found.",
      });
    }

    const lessonInsertResult = await supabase
      .from("lessons")
      .insert({
        module_id: params.moduleId,
        title: body.title,
        summary: body.summary ?? null,
        kind: body.kind,
        position: body.position,
        duration_minutes: body.durationMinutes,
        content: body.content ?? {},
        video_url: body.videoUrl ?? null,
        is_preview: body.isPreview,
        is_published: body.isPublished,
      })
      .select(lessonSelect)
      .single();

    if (lessonInsertResult.error) {
      return sendSupabaseError(response, lessonInsertResult.error, 400);
    }

    return response.status(201).json({
      lesson: mapLesson(asRecord(lessonInsertResult.data)),
    });
  },
);

lmsRouter.patch(
  "/lessons/:lessonId",
  requireRole("admin", "instructor"),
  async (request, response) => {
    const { supabase } = getActor(request);
    const params = parseSchema(lessonIdParamsSchema, request.params, response);
    const body = parseSchema(lessonUpdateSchema, request.body, response);

    if (!params || !body) {
      return;
    }

    const lessonResult = await supabase
      .from("lessons")
      .select(lessonSelect)
      .eq("id", params.lessonId)
      .maybeSingle();

    if (lessonResult.error) {
      return sendSupabaseError(response, lessonResult.error);
    }

    if (!lessonResult.data) {
      return response.status(404).json({
        error: "NotFound",
        message: "Lesson not found.",
      });
    }

    const updateResult = await supabase
      .from("lessons")
      .update({
        title: body.title,
        summary: body.summary,
        kind: body.kind,
        position: body.position,
        duration_minutes: body.durationMinutes,
        content: body.content,
        video_url: body.videoUrl,
        is_preview: body.isPreview,
        is_published: body.isPublished,
      })
      .eq("id", params.lessonId)
      .select(lessonSelect)
      .single();

    if (updateResult.error) {
      return sendSupabaseError(response, updateResult.error, 400);
    }

    return response.json({
      lesson: mapLesson(asRecord(updateResult.data)),
    });
  },
);

lmsRouter.post(
  "/courses/:courseId/assignments",
  requireRole("admin", "instructor"),
  async (request, response) => {
    const { supabase, user } = getActor(request);
    const params = parseSchema(courseIdParamsSchema, request.params, response);
    const body = parseSchema(assignmentCreateSchema, request.body, response);

    if (!params || !body) {
      return;
    }

    const courseResult = await supabase
      .from("courses")
      .select("id")
      .eq("id", params.courseId)
      .maybeSingle();

    if (courseResult.error) {
      return sendSupabaseError(response, courseResult.error);
    }

    if (!courseResult.data) {
      return response.status(404).json({
        error: "NotFound",
        message: "Course not found.",
      });
    }

    if (body.moduleId) {
      const moduleResult = await supabase
        .from("modules")
        .select("id, course_id")
        .eq("id", body.moduleId)
        .maybeSingle();

      if (moduleResult.error) {
        return sendSupabaseError(response, moduleResult.error);
      }

      if (!moduleResult.data || readString(moduleResult.data.course_id) !== params.courseId) {
        return response.status(400).json({
          error: "ValidationError",
          message: "The assignment module must belong to the same course.",
        });
      }
    }

    if (body.lessonId) {
      const lessonResult = await supabase
        .from("lessons")
        .select("id, module_id")
        .eq("id", body.lessonId)
        .maybeSingle();

      if (lessonResult.error) {
        return sendSupabaseError(response, lessonResult.error);
      }

      if (!lessonResult.data) {
        return response.status(400).json({
          error: "ValidationError",
          message: "The assignment lesson does not exist.",
        });
      }

      const lessonModuleId = readString(lessonResult.data.module_id);

      if (body.moduleId && lessonModuleId !== body.moduleId) {
        return response.status(400).json({
          error: "ValidationError",
          message: "The assignment lesson must belong to the provided module.",
        });
      }

      const lessonModuleResult = await supabase
        .from("modules")
        .select("id, course_id")
        .eq("id", lessonModuleId)
        .maybeSingle();

      if (lessonModuleResult.error) {
        return sendSupabaseError(response, lessonModuleResult.error);
      }

      if (
        !lessonModuleResult.data ||
        readString(lessonModuleResult.data.course_id) !== params.courseId
      ) {
        return response.status(400).json({
          error: "ValidationError",
          message: "The assignment lesson must belong to the same course.",
        });
      }
    }

    const assignmentInsertResult = await supabase
      .from("assignments")
      .insert({
        course_id: params.courseId,
        module_id: body.moduleId ?? null,
        lesson_id: body.lessonId ?? null,
        title: body.title,
        instructions: body.instructions ?? null,
        submission_type: body.submissionType,
        points_possible: body.pointsPossible,
        due_at: body.dueAt ?? null,
        allow_late_submissions: body.allowLateSubmissions,
        is_published: body.isPublished,
        created_by: user.id,
      })
      .select(assignmentSelect)
      .single();

    if (assignmentInsertResult.error) {
      return sendSupabaseError(response, assignmentInsertResult.error, 400);
    }

    return response.status(201).json({
      assignment: mapAssignment(asRecord(assignmentInsertResult.data)),
    });
  },
);

lmsRouter.patch(
  "/assignments/:assignmentId",
  requireRole("admin", "instructor"),
  async (request, response) => {
    const { supabase } = getActor(request);
    const params = parseSchema(assignmentIdParamsSchema, request.params, response);
    const body = parseSchema(assignmentUpdateSchema, request.body, response);

    if (!params || !body) {
      return;
    }

    const assignmentResult = await supabase
      .from("assignments")
      .select(assignmentSelect)
      .eq("id", params.assignmentId)
      .maybeSingle();

    if (assignmentResult.error) {
      return sendSupabaseError(response, assignmentResult.error);
    }

    if (!assignmentResult.data) {
      return response.status(404).json({
        error: "NotFound",
        message: "Assignment not found.",
      });
    }

    const existingAssignment = mapAssignment(asRecord(assignmentResult.data));
    const nextModuleId =
      body.moduleId !== undefined ? body.moduleId ?? null : existingAssignment.moduleId;
    const nextLessonId =
      body.lessonId !== undefined ? body.lessonId ?? null : existingAssignment.lessonId;

    if (nextModuleId) {
      const moduleResult = await supabase
        .from("modules")
        .select("id, course_id")
        .eq("id", nextModuleId)
        .maybeSingle();

      if (moduleResult.error) {
        return sendSupabaseError(response, moduleResult.error);
      }

      if (
        !moduleResult.data ||
        readString(moduleResult.data.course_id) !== existingAssignment.courseId
      ) {
        return response.status(400).json({
          error: "ValidationError",
          message: "The assignment module must belong to the same course.",
        });
      }
    }

    if (nextLessonId) {
      const lessonResult = await supabase
        .from("lessons")
        .select("id, module_id")
        .eq("id", nextLessonId)
        .maybeSingle();

      if (lessonResult.error) {
        return sendSupabaseError(response, lessonResult.error);
      }

      if (!lessonResult.data) {
        return response.status(400).json({
          error: "ValidationError",
          message: "The assignment lesson does not exist.",
        });
      }

      const lessonModuleId = readString(lessonResult.data.module_id);

      if (nextModuleId && lessonModuleId !== nextModuleId) {
        return response.status(400).json({
          error: "ValidationError",
          message: "The assignment lesson must belong to the provided module.",
        });
      }

      const lessonModuleResult = await supabase
        .from("modules")
        .select("id, course_id")
        .eq("id", lessonModuleId)
        .maybeSingle();

      if (lessonModuleResult.error) {
        return sendSupabaseError(response, lessonModuleResult.error);
      }

      if (
        !lessonModuleResult.data ||
        readString(lessonModuleResult.data.course_id) !== existingAssignment.courseId
      ) {
        return response.status(400).json({
          error: "ValidationError",
          message: "The assignment lesson must belong to the same course.",
        });
      }
    }

    const updateResult = await supabase
      .from("assignments")
      .update({
        module_id: body.moduleId === undefined ? undefined : body.moduleId ?? null,
        lesson_id: body.lessonId === undefined ? undefined : body.lessonId ?? null,
        title: body.title,
        instructions: body.instructions,
        submission_type: body.submissionType,
        points_possible: body.pointsPossible,
        due_at: body.dueAt === undefined ? undefined : body.dueAt ?? null,
        allow_late_submissions: body.allowLateSubmissions,
        is_published: body.isPublished,
      })
      .eq("id", params.assignmentId)
      .select(assignmentSelect)
      .single();

    if (updateResult.error) {
      return sendSupabaseError(response, updateResult.error, 400);
    }

    return response.json({
      assignment: mapAssignment(asRecord(updateResult.data)),
    });
  },
);

function getActor(request: Request) {
  return {
    supabase: request.supabase!,
    user: request.user!,
    profile: request.profile!,
  };
}

function parseSchema<T>(
  schema: z.ZodType<T>,
  value: unknown,
  response: Response,
) {
  const result = schema.safeParse(value);

  if (!result.success) {
    response.status(400).json({
      error: "ValidationError",
      message: "Invalid request.",
      details: result.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    });
    return null;
  }

  return result.data;
}

function sendSupabaseError(
  response: Response,
  error: { message: string; code?: string | null },
  status = 500,
) {
  const normalizedMessage = error.message.toLowerCase();
  const missingSchema =
    normalizedMessage.includes("schema cache") ||
    normalizedMessage.includes("could not find the table 'public.");

  if (missingSchema) {
    return response.status(503).json({
      error: "LmsSchemaNotReady",
      message:
        "The LMS database schema is not initialized in Supabase yet. Run the Phase 1 migration, then run the seed file if you want demo courses to appear.",
      code: error.code ?? null,
    });
  }

  return response.status(status).json({
    error: "SupabaseError",
    message: error.message,
    code: error.code ?? null,
  });
}

async function loadCourseMap(
  supabase: ReturnType<typeof getActor>["supabase"],
  courseIds: string[],
) {
  if (courseIds.length === 0) {
    return {
      data: new Map<string, ReturnType<typeof mapCourse>>(),
      error: null,
    };
  }

  const result = await supabase
    .from("courses")
    .select(courseSelect)
    .in("id", uniqueStrings(courseIds));

  if (result.error) {
    return { data: null, error: result.error };
  }

  return {
    data: new Map(
      (result.data ?? []).map((row) => {
        const course = mapCourse(asRecord(row));
        return [course.id, course] as const;
      }),
    ),
    error: null,
  };
}

async function loadInstructorMap(
  supabase: ReturnType<typeof getActor>["supabase"],
  courses: Array<ReturnType<typeof mapCourse>>,
) {
  return loadProfileMap(
    supabase,
    courses.map((course) => course.instructorId),
  );
}

async function loadProfileMap(
  supabase: ReturnType<typeof getActor>["supabase"],
  profileIds: Array<string | null | undefined>,
) {
  const ids = uniqueStrings(profileIds);

  if (ids.length === 0) {
    return {
      data: new Map<string, ReturnType<typeof mapProfile>>(),
      error: null,
    };
  }

  const result = await supabase
    .from("profiles")
    .select(profileSelect)
    .in("id", ids);

  if (result.error) {
    return { data: null, error: result.error };
  }

  return {
    data: new Map(
      (result.data ?? []).map((row) => {
        const profile = mapProfile(asRecord(row));
        return [profile.id, profile] as const;
      }),
    ),
    error: null,
  };
}

async function loadEnrollmentMap(
  supabase: ReturnType<typeof getActor>["supabase"],
  userId: string,
  courseIds: string[],
) {
  if (courseIds.length === 0) {
    return {
      data: new Map<string, ReturnType<typeof mapEnrollment>>(),
      error: null,
    };
  }

  const result = await supabase
    .from("enrollments")
    .select(enrollmentSelect)
    .eq("student_id", userId)
    .in("course_id", uniqueStrings(courseIds));

  if (result.error) {
    return { data: null, error: result.error };
  }

  return {
    data: new Map(
      (result.data ?? []).map((row) => {
        const enrollment = mapEnrollment(asRecord(row));
        return [enrollment.courseId, enrollment] as const;
      }),
    ),
    error: null,
  };
}

async function loadLessonProgressMap(
  supabase: ReturnType<typeof getActor>["supabase"],
  userId: string,
  lessonIds: string[],
) {
  if (lessonIds.length === 0) {
    return {
      data: new Map<string, ReturnType<typeof mapLessonProgress>>(),
      error: null,
    };
  }

  const result = await supabase
    .from("lesson_progress")
    .select(lessonProgressSelect)
    .eq("student_id", userId)
    .in("lesson_id", uniqueStrings(lessonIds));

  if (result.error) {
    return { data: null, error: result.error };
  }

  return {
    data: new Map(
      (result.data ?? []).map((row) => {
        const progress = mapLessonProgress(asRecord(row));
        return [progress.lessonId, progress] as const;
      }),
    ),
    error: null,
  };
}

async function loadOwnSubmissionMap(
  supabase: ReturnType<typeof getActor>["supabase"],
  userId: string,
  assignmentIds: string[],
) {
  if (assignmentIds.length === 0) {
    return {
      data: new Map<string, ReturnType<typeof mapSubmission>>(),
      error: null,
    };
  }

  const result = await supabase
    .from("submissions")
    .select(submissionSelect)
    .eq("student_id", userId)
    .in("assignment_id", uniqueStrings(assignmentIds));

  if (result.error) {
    return { data: null, error: result.error };
  }

  return {
    data: new Map(
      (result.data ?? []).map((row) => {
        const submission = mapSubmission(asRecord(row));
        return [submission.assignmentId, submission] as const;
      }),
    ),
    error: null,
  };
}

function matchesCourseFilters(
  course: ReturnType<typeof mapCourse>,
  search?: string,
  status?: z.infer<typeof courseStatusSchema>,
) {
  if (status && course.status !== status) {
    return false;
  }

  if (!search) {
    return true;
  }

  const normalizedSearch = search.toLowerCase();
  const haystack = [
    course.title,
    course.slug,
    course.shortDescription ?? "",
  ]
    .join(" ")
    .toLowerCase();

  return haystack.includes(normalizedSearch);
}

function isTeachingRole(role: AppRole) {
  return role === "admin" || role === "instructor";
}

function escapeLike(value: string) {
  return value.replaceAll("%", "\\%").replaceAll(",", "\\,");
}

function asRecord(value: unknown) {
  return value as Record<string, unknown>;
}

function readString(value: unknown) {
  return typeof value === "string" ? value : "";
}
