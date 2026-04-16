import type { SupabaseClient } from "@supabase/supabase-js";

export type AppRole = "admin" | "instructor" | "student";
export type CourseStatus = "draft" | "published" | "archived";
export type CourseLevel = "beginner" | "intermediate" | "advanced";
export type LessonKind = "article" | "video" | "quiz" | "live";
export type EnrollmentStatus =
  | "pending"
  | "active"
  | "completed"
  | "withdrawn";
export type AssignmentType = "text" | "file" | "link";
export type SubmissionStatus = "draft" | "submitted" | "reviewed" | "returned";

type RawRecord = Record<string, unknown>;

export interface UserProfile {
  id: string;
  email: string | null;
  fullName: string | null;
  avatarUrl: string | null;
  bio: string | null;
  role: AppRole;
  onboardingComplete: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CourseSummary {
  id: string;
  slug: string;
  title: string;
  shortDescription: string | null;
  description: string | null;
  status: CourseStatus;
  level: CourseLevel;
  thumbnailUrl: string | null;
  estimatedMinutes: number;
  enrollmentOpen: boolean;
  instructorId: string;
  createdBy: string | null;
  updatedBy: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CourseModule {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  position: number;
  dripDays: number;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CourseLesson {
  id: string;
  moduleId: string;
  title: string;
  summary: string | null;
  kind: LessonKind;
  position: number;
  durationMinutes: number;
  content: unknown;
  videoUrl: string | null;
  isPreview: boolean;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EnrollmentRecord {
  id: string;
  courseId: string;
  studentId: string;
  status: EnrollmentStatus;
  progressPercent: number;
  enrolledAt: string;
  completedAt: string | null;
  lastAccessedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LessonProgressRecord {
  id: string;
  lessonId: string;
  studentId: string;
  progressPercent: number;
  timeSpentSeconds: number;
  isCompleted: boolean;
  completedAt: string | null;
  lastViewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LessonNoteRecord {
  id: string;
  lessonKey: string;
  studentId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface AssignmentRecord {
  id: string;
  courseId: string;
  moduleId: string | null;
  lessonId: string | null;
  title: string;
  instructions: string | null;
  submissionType: AssignmentType;
  pointsPossible: number;
  dueAt: string | null;
  allowLateSubmissions: boolean;
  isPublished: boolean;
  createdBy: string | null;
  reviewedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SubmissionRecord {
  id: string;
  assignmentId: string;
  studentId: string;
  status: SubmissionStatus;
  textResponse: string | null;
  attachmentUrl: string | null;
  linkUrl: string | null;
  submittedAt: string | null;
  reviewedAt: string | null;
  score: number | null;
  feedback: string | null;
  reviewedBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export const profileSelect =
  "id, email, full_name, avatar_url, bio, role, onboarding_complete, created_at, updated_at";

export const courseSelect =
  "id, slug, title, short_description, description, status, level, thumbnail_url, estimated_minutes, enrollment_open, instructor_id, created_by, updated_by, published_at, created_at, updated_at";

export const moduleSelect =
  "id, course_id, title, description, position, drip_days, is_published, created_at, updated_at";

export const lessonSelect =
  "id, module_id, title, summary, kind, position, duration_minutes, content, video_url, is_preview, is_published, created_at, updated_at";

export const enrollmentSelect =
  "id, course_id, student_id, status, progress_percent, enrolled_at, completed_at, last_accessed_at, created_at, updated_at";

export const lessonProgressSelect =
  "id, lesson_id, student_id, progress_percent, time_spent_seconds, is_completed, completed_at, last_viewed_at, created_at, updated_at";

export const lessonNoteSelect =
  "id, lesson_key, student_id, content, created_at, updated_at";

export const assignmentSelect =
  "id, course_id, module_id, lesson_id, title, instructions, submission_type, points_possible, due_at, allow_late_submissions, is_published, created_by, reviewed_by, created_at, updated_at";

export const submissionSelect =
  "id, assignment_id, student_id, status, text_response, attachment_url, link_url, submitted_at, reviewed_at, score, feedback, reviewed_by, created_at, updated_at";

export async function getCurrentProfile(
  supabase: SupabaseClient,
  userId: string,
) {
  const { data, error } = await supabase
    .from("profiles")
    .select(profileSelect)
    .eq("id", userId)
    .maybeSingle();

  return {
    data: data ? mapProfile(data) : null,
    error,
  };
}

export function mapProfile(raw: RawRecord): UserProfile {
  return {
    id: String(raw.id),
    email: readNullableString(raw.email),
    fullName: readNullableString(raw.full_name),
    avatarUrl: readNullableString(raw.avatar_url),
    bio: readNullableString(raw.bio),
    role: String(raw.role) as AppRole,
    onboardingComplete: Boolean(raw.onboarding_complete),
    createdAt: String(raw.created_at),
    updatedAt: String(raw.updated_at),
  };
}

export function mapCourse(raw: RawRecord): CourseSummary {
  return {
    id: String(raw.id),
    slug: String(raw.slug),
    title: String(raw.title),
    shortDescription: readNullableString(raw.short_description),
    description: readNullableString(raw.description),
    status: String(raw.status) as CourseStatus,
    level: String(raw.level) as CourseLevel,
    thumbnailUrl: readNullableString(raw.thumbnail_url),
    estimatedMinutes: readNumber(raw.estimated_minutes),
    enrollmentOpen: Boolean(raw.enrollment_open),
    instructorId: String(raw.instructor_id),
    createdBy: readNullableString(raw.created_by),
    updatedBy: readNullableString(raw.updated_by),
    publishedAt: readNullableString(raw.published_at),
    createdAt: String(raw.created_at),
    updatedAt: String(raw.updated_at),
  };
}

export function mapModule(raw: RawRecord): CourseModule {
  return {
    id: String(raw.id),
    courseId: String(raw.course_id),
    title: String(raw.title),
    description: readNullableString(raw.description),
    position: readNumber(raw.position),
    dripDays: readNumber(raw.drip_days),
    isPublished: Boolean(raw.is_published),
    createdAt: String(raw.created_at),
    updatedAt: String(raw.updated_at),
  };
}

export function mapLesson(raw: RawRecord): CourseLesson {
  return {
    id: String(raw.id),
    moduleId: String(raw.module_id),
    title: String(raw.title),
    summary: readNullableString(raw.summary),
    kind: String(raw.kind) as LessonKind,
    position: readNumber(raw.position),
    durationMinutes: readNumber(raw.duration_minutes),
    content: raw.content ?? {},
    videoUrl: readNullableString(raw.video_url),
    isPreview: Boolean(raw.is_preview),
    isPublished: Boolean(raw.is_published),
    createdAt: String(raw.created_at),
    updatedAt: String(raw.updated_at),
  };
}

export function mapEnrollment(raw: RawRecord): EnrollmentRecord {
  return {
    id: String(raw.id),
    courseId: String(raw.course_id),
    studentId: String(raw.student_id),
    status: String(raw.status) as EnrollmentStatus,
    progressPercent: readNumber(raw.progress_percent),
    enrolledAt: String(raw.enrolled_at),
    completedAt: readNullableString(raw.completed_at),
    lastAccessedAt: readNullableString(raw.last_accessed_at),
    createdAt: String(raw.created_at),
    updatedAt: String(raw.updated_at),
  };
}

export function mapLessonProgress(raw: RawRecord): LessonProgressRecord {
  return {
    id: String(raw.id),
    lessonId: String(raw.lesson_id),
    studentId: String(raw.student_id),
    progressPercent: readNumber(raw.progress_percent),
    timeSpentSeconds: readNumber(raw.time_spent_seconds),
    isCompleted: Boolean(raw.is_completed),
    completedAt: readNullableString(raw.completed_at),
    lastViewedAt: readNullableString(raw.last_viewed_at),
    createdAt: String(raw.created_at),
    updatedAt: String(raw.updated_at),
  };
}

export function mapLessonNote(raw: RawRecord): LessonNoteRecord {
  return {
    id: String(raw.id),
    lessonKey: String(raw.lesson_key),
    studentId: String(raw.student_id),
    content: typeof raw.content === "string" ? raw.content : "",
    createdAt: String(raw.created_at),
    updatedAt: String(raw.updated_at),
  };
}

export function mapAssignment(raw: RawRecord): AssignmentRecord {
  return {
    id: String(raw.id),
    courseId: String(raw.course_id),
    moduleId: readNullableString(raw.module_id),
    lessonId: readNullableString(raw.lesson_id),
    title: String(raw.title),
    instructions: readNullableString(raw.instructions),
    submissionType: String(raw.submission_type) as AssignmentType,
    pointsPossible: readNumber(raw.points_possible),
    dueAt: readNullableString(raw.due_at),
    allowLateSubmissions: Boolean(raw.allow_late_submissions),
    isPublished: Boolean(raw.is_published),
    createdBy: readNullableString(raw.created_by),
    reviewedBy: readNullableString(raw.reviewed_by),
    createdAt: String(raw.created_at),
    updatedAt: String(raw.updated_at),
  };
}

export function mapSubmission(raw: RawRecord): SubmissionRecord {
  return {
    id: String(raw.id),
    assignmentId: String(raw.assignment_id),
    studentId: String(raw.student_id),
    status: String(raw.status) as SubmissionStatus,
    textResponse: readNullableString(raw.text_response),
    attachmentUrl: readNullableString(raw.attachment_url),
    linkUrl: readNullableString(raw.link_url),
    submittedAt: readNullableString(raw.submitted_at),
    reviewedAt: readNullableString(raw.reviewed_at),
    score: readNullableNumber(raw.score),
    feedback: readNullableString(raw.feedback),
    reviewedBy: readNullableString(raw.reviewed_by),
    createdAt: String(raw.created_at),
    updatedAt: String(raw.updated_at),
  };
}

export function isManager(
  profile: UserProfile,
  userId: string,
  instructorId: string,
) {
  return (
    profile.role === "admin" ||
    (profile.role === "instructor" && instructorId === userId)
  );
}

export function uniqueStrings(values: Array<string | null | undefined>) {
  return Array.from(
    new Set(values.filter((value): value is string => Boolean(value))),
  );
}

export function calculatePercent(completed: number, total: number) {
  if (total <= 0) {
    return 0;
  }

  return Number(((completed / total) * 100).toFixed(2));
}

export function nowIsoString() {
  return new Date().toISOString();
}

function readNullableString(value: unknown) {
  return typeof value === "string" ? value : null;
}

function readNumber(value: unknown) {
  if (typeof value === "number") {
    return value;
  }

  if (typeof value === "string") {
    return Number(value);
  }

  return 0;
}

function readNullableNumber(value: unknown) {
  if (value === null || value === undefined) {
    return null;
  }

  return readNumber(value);
}
