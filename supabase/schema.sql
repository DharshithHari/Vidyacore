-- =============================================================================
-- VIDYACORE — COMPLETE SUPABASE DATABASE SCHEMA, RLS POLICIES, RPCS & SEED DATA
-- =============================================================================
-- Run this entire script inside the Supabase SQL Editor on a fresh project.
-- It creates:
--   1. Extensions & custom ENUM types
--   2. Core tables (profiles, signup_requests, batches, schedules, homework,
--      submissions, doubt_sessions, attendance, announcements, messages, etc.)
--   3. Indexes & updated_at triggers
--   4. SECURITY DEFINER helper functions (zero RLS recursion)
--   5. Row Level Security (RLS) policies for Admin, Teacher, Student & Parent
--   6. Admin RPC functions to approve/reject sign-ups & provision accounts
--   7. Automatic notification triggers
--   8. Complete sample seed data (auth.users + profiles + academic data)
--
-- IMPORTANT SECURITY NOTE:
--   In production, passwords should ONLY live inside Supabase Auth (auth.users)
--   as bcrypt hashes. The helper column `temp_initial_password` on
--   `signup_requests` is cleared on approval, and admins issue credentials via
--   a secure Edge Function or Supabase Admin API (`auth.admin.createUser`).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. EXTENSIONS & ENUMS
-- -----------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM ('admin', 'teacher', 'student', 'parent');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.account_status AS ENUM ('active', 'inactive', 'suspended');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.signup_status AS ENUM ('pending', 'approved', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.day_of_week AS ENUM (
    'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.homework_status AS ENUM ('active', 'closed', 'draft');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.submission_status AS ENUM (
    'pending', 'submitted', 'late', 'graded', 'revision_requested'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.doubt_status AS ENUM ('pending', 'scheduled', 'resolved', 'cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.doubt_priority AS ENUM ('low', 'medium', 'high', 'urgent');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.attendance_status AS ENUM ('present', 'absent', 'late', 'excused');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.timing_request_status AS ENUM ('pending', 'approved', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.announcement_audience AS ENUM ('all', 'students', 'teachers', 'parents', 'batch');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- -----------------------------------------------------------------------------
-- 2. TABLES
-- -----------------------------------------------------------------------------

-- 2.1 Profiles (extends auth.users 1-to-1)
CREATE TABLE IF NOT EXISTS public.profiles (
  id                UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email             TEXT NOT NULL UNIQUE,
  full_name         TEXT NOT NULL,
  role              public.user_role NOT NULL,
  phone             TEXT,
  status            public.account_status NOT NULL DEFAULT 'active',
  avatar_color      TEXT DEFAULT '#4f46e5',
  -- Student fields
  grade_level       TEXT,
  roll_number       TEXT,
  -- Teacher fields
  specialization    TEXT,
  qualification     TEXT,
  -- Provisioning metadata (tracks admin who issued the account)
  provisioned_by    UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  provisioned_at    TIMESTAMPTZ DEFAULT NOW(),
  must_change_pass  BOOLEAN NOT NULL DEFAULT FALSE,
  last_login_at     TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.2 New Sign-Up Requests (Public Sign-Up Form -> Admin Approval Queue)
CREATE TABLE IF NOT EXISTS public.signup_requests (
  id                     UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  full_name              TEXT NOT NULL,
  email                  TEXT NOT NULL,
  phone                  TEXT NOT NULL,
  requested_role         public.user_role NOT NULL CHECK (requested_role IN ('student', 'teacher', 'parent')),
  preferred_batch_code   TEXT,
  grade_or_subject       TEXT,
  linked_student_email   TEXT,
  message                TEXT,
  status                 public.signup_status NOT NULL DEFAULT 'pending',
  reviewed_by            UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at            TIMESTAMPTZ,
  admin_note             TEXT,
  provisioned_email      TEXT,
  provisioned_user_id    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.3 Batches
CREATE TABLE IF NOT EXISTS public.batches (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code          TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  grade_level   TEXT NOT NULL,
  academic_year TEXT NOT NULL DEFAULT '2026-27',
  subjects      TEXT[] NOT NULL DEFAULT '{}',
  teacher_id    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  room_or_link  TEXT,
  max_capacity  INTEGER NOT NULL DEFAULT 40 CHECK (max_capacity > 0),
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.4 Batch Teachers (allows multiple subject teachers per batch)
CREATE TABLE IF NOT EXISTS public.batch_teachers (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  batch_id    UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  teacher_id  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject     TEXT NOT NULL,
  is_primary  BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (batch_id, teacher_id, subject)
);

-- 2.5 Batch Students (enrollments)
CREATE TABLE IF NOT EXISTS public.batch_students (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  batch_id    UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  student_id  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  enrolled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (batch_id, student_id)
);

-- 2.6 Parent-Student Links
CREATE TABLE IF NOT EXISTS public.parent_student_links (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  parent_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  relationship  TEXT NOT NULL DEFAULT 'Parent',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (parent_id, student_id)
);

-- 2.7 Class Schedules (Timetable)
CREATE TABLE IF NOT EXISTS public.class_schedules (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  batch_id        UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  teacher_id      UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject         TEXT NOT NULL,
  topic           TEXT,
  day_of_week     public.day_of_week NOT NULL,
  start_time      TIME NOT NULL,
  end_time        TIME NOT NULL,
  room_or_link    TEXT NOT NULL DEFAULT 'Room 101',
  mode            TEXT NOT NULL DEFAULT 'offline' CHECK (mode IN ('online', 'offline', 'hybrid')),
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_time > start_time)
);

-- 2.8 Student Class Timing Change Requests & Reminders
CREATE TABLE IF NOT EXISTS public.timing_requests (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  schedule_id     UUID REFERENCES public.class_schedules(id) ON DELETE SET NULL,
  student_id      UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  batch_id        UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  subject         TEXT NOT NULL,
  current_slot    TEXT NOT NULL,
  requested_slot  TEXT NOT NULL,
  reason          TEXT NOT NULL,
  status          public.timing_request_status NOT NULL DEFAULT 'pending',
  reviewed_by     UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  review_note     TEXT,
  reviewed_at     TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.9 Student Personal Schedule Reminders / Study Slots
CREATE TABLE IF NOT EXISTS public.study_slots (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id        UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  schedule_id       UUID REFERENCES public.class_schedules(id) ON DELETE SET NULL,
  title             TEXT NOT NULL,
  subject           TEXT,
  day_of_week       public.day_of_week NOT NULL,
  start_time        TIME NOT NULL,
  end_time          TIME NOT NULL,
  reminder_enabled  BOOLEAN NOT NULL DEFAULT TRUE,
  notes             TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.10 Homework Assignments
CREATE TABLE IF NOT EXISTS public.homework (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  batch_id        UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  teacher_id      UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject         TEXT NOT NULL,
  title           TEXT NOT NULL,
  description     TEXT NOT NULL,
  instructions    TEXT,
  resource_url    TEXT,
  max_marks       INTEGER NOT NULL DEFAULT 100 CHECK (max_marks > 0),
  due_date        DATE NOT NULL,
  status          public.homework_status NOT NULL DEFAULT 'active',
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.11 Homework Submissions & Teacher Corrections
CREATE TABLE IF NOT EXISTS public.homework_submissions (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  homework_id     UUID NOT NULL REFERENCES public.homework(id) ON DELETE CASCADE,
  student_id      UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  answer_text     TEXT NOT NULL,
  attachment_url  TEXT,
  attachment_name TEXT,
  status          public.submission_status NOT NULL DEFAULT 'submitted',
  marks_obtained  NUMERIC(6,2),
  grade_letter    TEXT,
  feedback        TEXT,
  corrections     TEXT,
  graded_by       UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  submitted_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  graded_at       TIMESTAMPTZ,
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (homework_id, student_id)
);

-- 2.12 Doubt Solving Sessions
CREATE TABLE IF NOT EXISTS public.doubt_sessions (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  student_id        UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  batch_id          UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  teacher_id        UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  subject           TEXT NOT NULL,
  topic             TEXT NOT NULL,
  question          TEXT NOT NULL,
  priority          public.doubt_priority NOT NULL DEFAULT 'medium',
  preferred_slot    TEXT,
  status            public.doubt_status NOT NULL DEFAULT 'pending',
  scheduled_at      TIMESTAMPTZ,
  meeting_link      TEXT,
  teacher_answer    TEXT,
  student_rating    INTEGER CHECK (student_rating BETWEEN 1 AND 5),
  resolved_at       TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.13 Attendance Records
CREATE TABLE IF NOT EXISTS public.attendance_records (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  batch_id      UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  student_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  schedule_id   UUID REFERENCES public.class_schedules(id) ON DELETE SET NULL,
  subject       TEXT NOT NULL,
  session_date  DATE NOT NULL,
  status        public.attendance_status NOT NULL DEFAULT 'present',
  remarks       TEXT,
  marked_by     UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (batch_id, student_id, subject, session_date)
);

-- 2.14 Announcements
CREATE TABLE IF NOT EXISTS public.announcements (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title       TEXT NOT NULL,
  content     TEXT NOT NULL,
  audience    public.announcement_audience NOT NULL DEFAULT 'all',
  batch_id    UUID REFERENCES public.batches(id) ON DELETE CASCADE,
  priority    TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'important', 'urgent')),
  author_id   UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.15 Parent Messages (Parent <-> Teacher / Admin Communication)
CREATE TABLE IF NOT EXISTS public.parent_messages (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  parent_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  student_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_id  UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  subject       TEXT NOT NULL,
  message       TEXT NOT NULL,
  reply         TEXT,
  replied_at    TIMESTAMPTZ,
  status        TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'replied')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.16 Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  body        TEXT NOT NULL,
  category    TEXT NOT NULL DEFAULT 'general',
  is_read     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.17 Admin Activity / Audit Logs
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor_id    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_name  TEXT NOT NULL,
  action      TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id   TEXT,
  details     TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 3. INDEXES
-- -----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_status ON public.profiles(status);
CREATE INDEX IF NOT EXISTS idx_signup_requests_status ON public.signup_requests(status);
CREATE INDEX IF NOT EXISTS idx_batch_students_student ON public.batch_students(student_id);
CREATE INDEX IF NOT EXISTS idx_batch_students_batch ON public.batch_students(batch_id);
CREATE INDEX IF NOT EXISTS idx_batch_teachers_teacher ON public.batch_teachers(teacher_id);
CREATE INDEX IF NOT EXISTS idx_parent_links_parent ON public.parent_student_links(parent_id);
CREATE INDEX IF NOT EXISTS idx_class_schedules_batch ON public.class_schedules(batch_id);
CREATE INDEX IF NOT EXISTS idx_class_schedules_teacher ON public.class_schedules(teacher_id);
CREATE INDEX IF NOT EXISTS idx_homework_batch ON public.homework(batch_id);
CREATE INDEX IF NOT EXISTS idx_homework_teacher ON public.homework(teacher_id);
CREATE INDEX IF NOT EXISTS idx_submissions_homework ON public.homework_submissions(homework_id);
CREATE INDEX IF NOT EXISTS idx_submissions_student ON public.homework_submissions(student_id);
CREATE INDEX IF NOT EXISTS idx_doubts_student ON public.doubt_sessions(student_id);
CREATE INDEX IF NOT EXISTS idx_doubts_batch ON public.doubt_sessions(batch_id);
CREATE INDEX IF NOT EXISTS idx_doubts_status ON public.doubt_sessions(status);
CREATE INDEX IF NOT EXISTS idx_attendance_student_date ON public.attendance_records(student_id, session_date);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(user_id, is_read);

-- -----------------------------------------------------------------------------
-- 4. UPDATED_AT TRIGGERS
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'profiles', 'signup_requests', 'batches', 'class_schedules',
    'timing_requests', 'homework', 'homework_submissions',
    'doubt_sessions', 'announcements'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%s_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- 5. SECURITY DEFINER HELPERS (Avoid recursive RLS policies)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin' AND status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_teacher_of_batch(target_batch UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.batches b
    WHERE b.id = target_batch AND b.teacher_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM public.batch_teachers bt
    WHERE bt.batch_id = target_batch AND bt.teacher_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_student_in_batch(target_batch UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.batch_students bs
    WHERE bs.batch_id = target_batch AND bs.student_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_parent_of_student(target_student UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.parent_student_links psl
    WHERE psl.parent_id = auth.uid() AND psl.student_id = target_student
  );
$$;

-- -----------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY (RLS) POLICIES
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.signup_requests      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batches              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batch_teachers       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batch_students       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parent_student_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.class_schedules      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timing_requests      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_slots          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homework             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homework_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doubt_sessions       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_records   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.parent_messages      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs        ENABLE ROW LEVEL SECURITY;

-- Profiles
DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles FOR SELECT USING (
  id = auth.uid()
  OR public.is_admin()
  OR public.is_parent_of_student(id)
  OR (public.current_user_role() = 'teacher' AND role = 'student' AND EXISTS (
    SELECT 1 FROM public.batch_students bs
    WHERE bs.student_id = profiles.id AND public.is_teacher_of_batch(bs.batch_id)
  ))
  OR (public.current_user_role() = 'student' AND role = 'teacher')
);

DROP POLICY IF EXISTS profiles_admin_write ON public.profiles;
CREATE POLICY profiles_admin_write ON public.profiles FOR ALL USING (public.is_admin());

DROP POLICY IF EXISTS profiles_self_update ON public.profiles;
CREATE POLICY profiles_self_update ON public.profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND role = public.current_user_role());

-- Signup Requests (Anyone can submit a new request; ONLY Admin can read/update/delete)
DROP POLICY IF EXISTS signup_insert_public ON public.signup_requests;
CREATE POLICY signup_insert_public ON public.signup_requests FOR INSERT
  WITH CHECK (status = 'pending');

DROP POLICY IF EXISTS signup_admin_all ON public.signup_requests;
CREATE POLICY signup_admin_all ON public.signup_requests FOR ALL
  USING (public.is_admin());

-- Batches
DROP POLICY IF EXISTS batches_select ON public.batches;
CREATE POLICY batches_select ON public.batches FOR SELECT USING (
  public.is_admin()
  OR public.is_teacher_of_batch(id)
  OR public.is_student_in_batch(id)
  OR EXISTS (
    SELECT 1 FROM public.batch_students bs
    WHERE bs.batch_id = batches.id AND public.is_parent_of_student(bs.student_id)
  )
);

DROP POLICY IF EXISTS batches_admin_write ON public.batches;
CREATE POLICY batches_admin_write ON public.batches FOR ALL USING (public.is_admin());

-- Batch Teachers
DROP POLICY IF EXISTS batch_teachers_select ON public.batch_teachers;
CREATE POLICY batch_teachers_select ON public.batch_teachers FOR SELECT USING (
  public.is_admin() OR teacher_id = auth.uid() OR public.is_student_in_batch(batch_id)
);

DROP POLICY IF EXISTS batch_teachers_admin ON public.batch_teachers;
CREATE POLICY batch_teachers_admin ON public.batch_teachers FOR ALL USING (public.is_admin());

-- Batch Students
DROP POLICY IF EXISTS batch_students_select ON public.batch_students;
CREATE POLICY batch_students_select ON public.batch_students FOR SELECT USING (
  public.is_admin()
  OR student_id = auth.uid()
  OR public.is_teacher_of_batch(batch_id)
  OR public.is_parent_of_student(student_id)
);

DROP POLICY IF EXISTS batch_students_admin ON public.batch_students;
CREATE POLICY batch_students_admin ON public.batch_students FOR ALL USING (public.is_admin());

-- Parent-Student Links
DROP POLICY IF EXISTS parent_links_select ON public.parent_student_links;
CREATE POLICY parent_links_select ON public.parent_student_links FOR SELECT USING (
  public.is_admin() OR parent_id = auth.uid() OR student_id = auth.uid()
);

DROP POLICY IF EXISTS parent_links_admin ON public.parent_student_links;
CREATE POLICY parent_links_admin ON public.parent_student_links FOR ALL USING (public.is_admin());

-- Class Schedules
DROP POLICY IF EXISTS schedules_select ON public.class_schedules;
CREATE POLICY schedules_select ON public.class_schedules FOR SELECT USING (
  public.is_admin()
  OR teacher_id = auth.uid()
  OR public.is_student_in_batch(batch_id)
  OR EXISTS (
    SELECT 1 FROM public.batch_students bs
    WHERE bs.batch_id = class_schedules.batch_id AND public.is_parent_of_student(bs.student_id)
  )
);

DROP POLICY IF EXISTS schedules_teacher_manage ON public.class_schedules;
CREATE POLICY schedules_teacher_manage ON public.class_schedules FOR ALL USING (
  public.is_admin() OR public.is_teacher_of_batch(batch_id)
);

-- Timing Requests
DROP POLICY IF EXISTS timing_req_select ON public.timing_requests;
CREATE POLICY timing_req_select ON public.timing_requests FOR SELECT USING (
  public.is_admin()
  OR student_id = auth.uid()
  OR public.is_teacher_of_batch(batch_id)
  OR public.is_parent_of_student(student_id)
);

DROP POLICY IF EXISTS timing_req_student_insert ON public.timing_requests;
CREATE POLICY timing_req_student_insert ON public.timing_requests FOR INSERT
  WITH CHECK (student_id = auth.uid() AND public.is_student_in_batch(batch_id));

DROP POLICY IF EXISTS timing_req_review ON public.timing_requests;
CREATE POLICY timing_req_review ON public.timing_requests FOR UPDATE
  USING (public.is_admin() OR public.is_teacher_of_batch(batch_id));

-- Study Slots
DROP POLICY IF EXISTS study_slots_own ON public.study_slots;
CREATE POLICY study_slots_own ON public.study_slots FOR ALL
  USING (student_id = auth.uid() OR public.is_admin());

-- Homework
DROP POLICY IF EXISTS homework_select ON public.homework;
CREATE POLICY homework_select ON public.homework FOR SELECT USING (
  public.is_admin()
  OR teacher_id = auth.uid()
  OR public.is_teacher_of_batch(batch_id)
  OR public.is_student_in_batch(batch_id)
  OR EXISTS (
    SELECT 1 FROM public.batch_students bs
    WHERE bs.batch_id = homework.batch_id AND public.is_parent_of_student(bs.student_id)
  )
);

DROP POLICY IF EXISTS homework_teacher_write ON public.homework;
CREATE POLICY homework_teacher_write ON public.homework FOR ALL USING (
  public.is_admin() OR public.is_teacher_of_batch(batch_id)
);

-- Homework Submissions
DROP POLICY IF EXISTS submissions_select ON public.homework_submissions;
CREATE POLICY submissions_select ON public.homework_submissions FOR SELECT USING (
  public.is_admin()
  OR student_id = auth.uid()
  OR public.is_parent_of_student(student_id)
  OR EXISTS (
    SELECT 1 FROM public.homework h
    WHERE h.id = homework_submissions.homework_id AND public.is_teacher_of_batch(h.batch_id)
  )
);

DROP POLICY IF EXISTS submissions_student_insert ON public.homework_submissions;
CREATE POLICY submissions_student_insert ON public.homework_submissions FOR INSERT
  WITH CHECK (student_id = auth.uid());

DROP POLICY IF EXISTS submissions_student_or_teacher_update ON public.homework_submissions;
CREATE POLICY submissions_student_or_teacher_update ON public.homework_submissions FOR UPDATE USING (
  public.is_admin()
  OR student_id = auth.uid()
  OR EXISTS (
    SELECT 1 FROM public.homework h
    WHERE h.id = homework_submissions.homework_id AND public.is_teacher_of_batch(h.batch_id)
  )
);

-- Doubt Sessions
DROP POLICY IF EXISTS doubts_select ON public.doubt_sessions;
CREATE POLICY doubts_select ON public.doubt_sessions FOR SELECT USING (
  public.is_admin()
  OR student_id = auth.uid()
  OR teacher_id = auth.uid()
  OR public.is_teacher_of_batch(batch_id)
  OR public.is_parent_of_student(student_id)
);

DROP POLICY IF EXISTS doubts_student_insert ON public.doubt_sessions;
CREATE POLICY doubts_student_insert ON public.doubt_sessions FOR INSERT
  WITH CHECK (student_id = auth.uid() AND public.is_student_in_batch(batch_id));

DROP POLICY IF EXISTS doubts_update ON public.doubt_sessions;
CREATE POLICY doubts_update ON public.doubt_sessions FOR UPDATE USING (
  public.is_admin()
  OR student_id = auth.uid()
  OR public.is_teacher_of_batch(batch_id)
);

-- Attendance
DROP POLICY IF EXISTS attendance_select ON public.attendance_records;
CREATE POLICY attendance_select ON public.attendance_records FOR SELECT USING (
  public.is_admin()
  OR student_id = auth.uid()
  OR public.is_teacher_of_batch(batch_id)
  OR public.is_parent_of_student(student_id)
);

DROP POLICY IF EXISTS attendance_teacher_write ON public.attendance_records;
CREATE POLICY attendance_teacher_write ON public.attendance_records FOR ALL USING (
  public.is_admin() OR public.is_teacher_of_batch(batch_id)
);

-- Announcements
DROP POLICY IF EXISTS announcements_select ON public.announcements;
CREATE POLICY announcements_select ON public.announcements FOR SELECT USING (
  public.is_admin()
  OR audience = 'all'
  OR (audience = 'students' AND public.current_user_role() = 'student')
  OR (audience = 'teachers' AND public.current_user_role() = 'teacher')
  OR (audience = 'parents' AND public.current_user_role() = 'parent')
  OR (audience = 'batch' AND (public.is_student_in_batch(batch_id) OR public.is_teacher_of_batch(batch_id)))
);

DROP POLICY IF EXISTS announcements_write ON public.announcements;
CREATE POLICY announcements_write ON public.announcements FOR ALL USING (
  public.is_admin() OR (public.current_user_role() = 'teacher' AND author_id = auth.uid())
);

-- Parent Messages
DROP POLICY IF EXISTS parent_messages_select ON public.parent_messages;
CREATE POLICY parent_messages_select ON public.parent_messages FOR SELECT USING (
  public.is_admin() OR parent_id = auth.uid() OR recipient_id = auth.uid()
);

DROP POLICY IF EXISTS parent_messages_insert ON public.parent_messages;
CREATE POLICY parent_messages_insert ON public.parent_messages FOR INSERT
  WITH CHECK (parent_id = auth.uid() AND public.is_parent_of_student(student_id));

DROP POLICY IF EXISTS parent_messages_reply ON public.parent_messages;
CREATE POLICY parent_messages_reply ON public.parent_messages FOR UPDATE
  USING (public.is_admin() OR recipient_id = auth.uid());

-- Notifications
DROP POLICY IF EXISTS notifications_own ON public.notifications;
CREATE POLICY notifications_own ON public.notifications FOR ALL
  USING (user_id = auth.uid() OR public.is_admin());

-- Activity Logs
DROP POLICY IF EXISTS logs_admin_only ON public.activity_logs;
CREATE POLICY logs_admin_only ON public.activity_logs FOR ALL USING (public.is_admin());

-- -----------------------------------------------------------------------------
-- 7. NOTIFICATION & SIGNUP TRIGGERS
-- -----------------------------------------------------------------------------

-- Notify all admins when a new sign-up request arrives
CREATE OR REPLACE FUNCTION public.notify_admins_on_signup()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.notifications (user_id, title, body, category)
  SELECT
    p.id,
    'New Sign-Up Request',
    NEW.full_name || ' requested a ' || NEW.requested_role || ' account (' || NEW.email || ').',
    'signup'
  FROM public.profiles p
  WHERE p.role = 'admin' AND p.status = 'active';
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_admins_signup ON public.signup_requests;
CREATE TRIGGER trg_notify_admins_signup
  AFTER INSERT ON public.signup_requests
  FOR EACH ROW EXECUTE FUNCTION public.notify_admins_on_signup();

-- Notify batch students when new homework is assigned
CREATE OR REPLACE FUNCTION public.notify_students_on_homework()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.notifications (user_id, title, body, category)
  SELECT
    bs.student_id,
    'New Homework: ' || NEW.subject,
    '"' || NEW.title || '" is due on ' || TO_CHAR(NEW.due_date, 'Mon DD, YYYY') || '.',
    'homework'
  FROM public.batch_students bs
  WHERE bs.batch_id = NEW.batch_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_students_homework ON public.homework;
CREATE TRIGGER trg_notify_students_homework
  AFTER INSERT ON public.homework
  FOR EACH ROW EXECUTE FUNCTION public.notify_students_on_homework();

-- Notify student & parent when homework is graded
CREATE OR REPLACE FUNCTION public.notify_on_homework_graded()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  hw_title TEXT;
BEGIN
  IF NEW.status = 'graded' AND (OLD.status IS DISTINCT FROM 'graded') THEN
    SELECT title INTO hw_title FROM public.homework WHERE id = NEW.homework_id;

    INSERT INTO public.notifications (user_id, title, body, category)
    VALUES (
      NEW.student_id,
      'Homework Graded',
      '"' || COALESCE(hw_title, 'Assignment') || '" graded: ' || COALESCE(NEW.marks_obtained::TEXT, '-') || ' marks.',
      'grade'
    );

    INSERT INTO public.notifications (user_id, title, body, category)
    SELECT
      psl.parent_id,
      'Child Homework Graded',
      '"' || COALESCE(hw_title, 'Assignment') || '" graded: ' || COALESCE(NEW.marks_obtained::TEXT, '-') || ' marks.',
      'grade'
    FROM public.parent_student_links psl
    WHERE psl.student_id = NEW.student_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_notify_homework_graded ON public.homework_submissions;
CREATE TRIGGER trg_notify_homework_graded
  AFTER UPDATE ON public.homework_submissions
  FOR EACH ROW EXECUTE FUNCTION public.notify_on_homework_graded();

-- -----------------------------------------------------------------------------
-- 8. ADMIN RPCS (Approve / Reject Sign-Ups & Provision Auth Users)
-- -----------------------------------------------------------------------------

-- Reject a pending sign-up request
CREATE OR REPLACE FUNCTION public.reject_signup_request(
  p_request_id UUID,
  p_admin_note TEXT DEFAULT 'Application not approved at this time.'
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can reject sign-up requests.';
  END IF;

  UPDATE public.signup_requests
  SET
    status = 'rejected',
    reviewed_by = auth.uid(),
    reviewed_at = NOW(),
    admin_note = p_admin_note
  WHERE id = p_request_id AND status = 'pending';

  INSERT INTO public.activity_logs (actor_id, actor_name, action, entity_type, entity_id, details)
  SELECT auth.uid(), full_name, 'Rejected sign-up request', 'signup_request', p_request_id::TEXT, p_admin_note
  FROM public.profiles WHERE id = auth.uid();
END;
$$;

-- Approve a sign-up request & provision auth.users + public.profiles atomically
-- Note: For production cloud deployments, prefer calling supabase.auth.admin.createUser
-- from a secured Supabase Edge Function. This RPC works cleanly when executed as
-- an authenticated admin or service role.
CREATE OR REPLACE FUNCTION public.approve_signup_request(
  p_request_id UUID,
  p_issued_email TEXT,
  p_issued_password TEXT,
  p_batch_id UUID DEFAULT NULL,
  p_linked_student_id UUID DEFAULT NULL,
  p_admin_note TEXT DEFAULT 'Approved and credentials issued.'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  req public.signup_requests%ROWTYPE;
  new_uid UUID := gen_random_uuid();
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can approve sign-up requests.';
  END IF;

  SELECT * INTO req FROM public.signup_requests WHERE id = p_request_id AND status = 'pending';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pending sign-up request not found.';
  END IF;

  IF LENGTH(COALESCE(p_issued_password, '')) < 6 THEN
    RAISE EXCEPTION 'Issued password must be at least 6 characters.';
  END IF;

  -- Create Auth user with bcrypt password
  INSERT INTO auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    new_uid,
    'authenticated',
    'authenticated',
    LOWER(TRIM(p_issued_email)),
    crypt(p_issued_password, gen_salt('bf')),
    NOW(),
    '{"provider":"email","providers":["email"]}'::JSONB,
    jsonb_build_object('full_name', req.full_name, 'role', req.requested_role),
    NOW(),
    NOW()
  );

  -- Create Auth identity record so email/password sign-in works immediately
  INSERT INTO auth.identities (
    id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
  ) VALUES (
    gen_random_uuid(),
    new_uid,
    jsonb_build_object('sub', new_uid::TEXT, 'email', LOWER(TRIM(p_issued_email))),
    'email',
    LOWER(TRIM(p_issued_email)),
    NOW(),
    NOW(),
    NOW()
  );

  -- Create Profile
  INSERT INTO public.profiles (
    id, email, full_name, role, phone, status,
    grade_level, specialization, provisioned_by, provisioned_at
  ) VALUES (
    new_uid,
    LOWER(TRIM(p_issued_email)),
    req.full_name,
    req.requested_role,
    req.phone,
    'active',
    CASE WHEN req.requested_role = 'student' THEN req.grade_or_subject ELSE NULL END,
    CASE WHEN req.requested_role = 'teacher' THEN req.grade_or_subject ELSE NULL END,
    auth.uid(),
    NOW()
  );

  -- Link batch or parent relationship
  IF req.requested_role = 'student' AND p_batch_id IS NOT NULL THEN
    INSERT INTO public.batch_students (batch_id, student_id)
    VALUES (p_batch_id, new_uid)
    ON CONFLICT DO NOTHING;
  ELSIF req.requested_role = 'teacher' AND p_batch_id IS NOT NULL THEN
    INSERT INTO public.batch_teachers (batch_id, teacher_id, subject, is_primary)
    VALUES (p_batch_id, new_uid, COALESCE(req.grade_or_subject, 'General'), FALSE)
    ON CONFLICT DO NOTHING;
  ELSIF req.requested_role = 'parent' AND p_linked_student_id IS NOT NULL THEN
    INSERT INTO public.parent_student_links (parent_id, student_id, relationship)
    VALUES (new_uid, p_linked_student_id, 'Parent')
    ON CONFLICT DO NOTHING;
  END IF;

  -- Update signup request
  UPDATE public.signup_requests
  SET
    status = 'approved',
    reviewed_by = auth.uid(),
    reviewed_at = NOW(),
    admin_note = p_admin_note,
    provisioned_email = LOWER(TRIM(p_issued_email)),
    provisioned_user_id = new_uid
  WHERE id = p_request_id;

  -- Log action
  INSERT INTO public.activity_logs (actor_id, actor_name, action, entity_type, entity_id, details)
  SELECT auth.uid(), full_name, 'Approved sign-up & issued credentials', 'profile', new_uid::TEXT,
         req.full_name || ' (' || req.requested_role || ') -> ' || LOWER(TRIM(p_issued_email))
  FROM public.profiles WHERE id = auth.uid();

  RETURN new_uid;
END;
$$;

-- -----------------------------------------------------------------------------
-- 9. SAMPLE SEED DATA (IDEMPOTENT)
-- -----------------------------------------------------------------------------
-- Sample Login Credentials:
--   ADMIN   : admin@vidyacore.edu        / Admin@123
--   TEACHER : arjun.sharma@vidyacore.edu / Teacher@123
--   TEACHER : priya.menon@vidyacore.edu  / Teacher@123
--   TEACHER : rohan.desai@vidyacore.edu  / Teacher@123
--   STUDENT : aarav.kumar@vidyacore.edu  / Student@123
--   STUDENT : diya.patel@vidyacore.edu   / Student@123
--   STUDENT : kabir.verma@vidyacore.edu  / Student@123
--   STUDENT : ananya.iyer@vidyacore.edu  / Student@123
--   STUDENT : vihaan.reddy@vidyacore.edu / Student@123
--   STUDENT : sana.khan@vidyacore.edu    / Student@123
--   PARENT  : rajesh.kumar@vidyacore.edu / Parent@123
--   PARENT  : sneha.patel@vidyacore.edu  / Parent@123
--   PARENT  : vikram.verma@vidyacore.edu / Parent@123
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  -- Deterministic UUIDs
  u_admin   UUID := '11111111-1111-1111-1111-111111111101';
  u_t1      UUID := '22222222-2222-2222-2222-222222222201';
  u_t2      UUID := '22222222-2222-2222-2222-222222222202';
  u_t3      UUID := '22222222-2222-2222-2222-222222222203';
  u_s1      UUID := '33333333-3333-3333-3333-333333333301';
  u_s2      UUID := '33333333-3333-3333-3333-333333333302';
  u_s3      UUID := '33333333-3333-3333-3333-333333333303';
  u_s4      UUID := '33333333-3333-3333-3333-333333333304';
  u_s5      UUID := '33333333-3333-3333-3333-333333333305';
  u_s6      UUID := '33333333-3333-3333-3333-333333333306';
  u_p1      UUID := '44444444-4444-4444-4444-444444444401';
  u_p2      UUID := '44444444-4444-4444-4444-444444444402';
  u_p3      UUID := '44444444-4444-4444-4444-444444444403';

  b_jee     UUID := '55555555-5555-5555-5555-555555555501';
  b_12      UUID := '55555555-5555-5555-5555-555555555502';
  b_11      UUID := '55555555-5555-5555-5555-555555555503';

  hw_1      UUID := '66666666-6666-6666-6666-666666666601';
  hw_2      UUID := '66666666-6666-6666-6666-666666666602';
  hw_3      UUID := '66666666-6666-6666-6666-666666666603';
  hw_4      UUID := '66666666-6666-6666-6666-666666666604';

  sch_1     UUID := '77777777-7777-7777-7777-777777777701';
  sch_2     UUID := '77777777-7777-7777-7777-777777777702';
  sch_3     UUID := '77777777-7777-7777-7777-777777777703';

  rec       RECORD;
BEGIN
  -- Helper insert into auth.users + auth.identities
  FOR rec IN
    SELECT * FROM (VALUES
      (u_admin, 'admin@vidyacore.edu',        'Admin@123',   'Dr. Meera Nair',     'admin'),
      (u_t1,    'arjun.sharma@vidyacore.edu', 'Teacher@123', 'Prof. Arjun Sharma', 'teacher'),
      (u_t2,    'priya.menon@vidyacore.edu',  'Teacher@123', 'Dr. Priya Menon',    'teacher'),
      (u_t3,    'rohan.desai@vidyacore.edu',  'Teacher@123', 'Mr. Rohan Desai',    'teacher'),
      (u_s1,    'aarav.kumar@vidyacore.edu',  'Student@123', 'Aarav Kumar',        'student'),
      (u_s2,    'diya.patel@vidyacore.edu',   'Student@123', 'Diya Patel',         'student'),
      (u_s3,    'kabir.verma@vidyacore.edu',  'Student@123', 'Kabir Verma',        'student'),
      (u_s4,    'ananya.iyer@vidyacore.edu',  'Student@123', 'Ananya Iyer',        'student'),
      (u_s5,    'vihaan.reddy@vidyacore.edu', 'Student@123', 'Vihaan Reddy',       'student'),
      (u_s6,    'sana.khan@vidyacore.edu',    'Student@123', 'Sana Khan',          'student'),
      (u_p1,    'rajesh.kumar@vidyacore.edu', 'Parent@123',  'Mr. Rajesh Kumar',   'parent'),
      (u_p2,    'sneha.patel@vidyacore.edu',  'Parent@123',  'Mrs. Sneha Patel',   'parent'),
      (u_p3,    'vikram.verma@vidyacore.edu', 'Parent@123',  'Mr. Vikram Verma',   'parent')
    ) AS t(uid, email, pwd, fname, urole)
  LOOP
    INSERT INTO auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      rec.uid, 'authenticated', 'authenticated', rec.email,
      crypt(rec.pwd, gen_salt('bf')), NOW(),
      '{"provider":"email","providers":["email"]}'::JSONB,
      jsonb_build_object('full_name', rec.fname, 'role', rec.urole),
      NOW(), NOW()
    ) ON CONFLICT (id) DO NOTHING;

    INSERT INTO auth.identities (
      id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
    ) VALUES (
      gen_random_uuid(), rec.uid,
      jsonb_build_object('sub', rec.uid::TEXT, 'email', rec.email),
      'email', rec.email, NOW(), NOW(), NOW()
    ) ON CONFLICT DO NOTHING;
  END LOOP;

  -- Profiles
  INSERT INTO public.profiles (id, email, full_name, role, phone, grade_level, roll_number, specialization, avatar_color, provisioned_by) VALUES
    (u_admin, 'admin@vidyacore.edu',        'Dr. Meera Nair',     'admin',   '+91 98200 10001', NULL,       NULL,     'Administration', '#4f46e5', u_admin),
    (u_t1,    'arjun.sharma@vidyacore.edu', 'Prof. Arjun Sharma', 'teacher', '+91 98200 20001', NULL,       NULL,     'Mathematics',    '#0ea5e9', u_admin),
    (u_t2,    'priya.menon@vidyacore.edu',  'Dr. Priya Menon',    'teacher', '+91 98200 20002', NULL,       NULL,     'Physics',        '#8b5cf6', u_admin),
    (u_t3,    'rohan.desai@vidyacore.edu',  'Mr. Rohan Desai',    'teacher', '+91 98200 20003', NULL,       NULL,     'Chemistry',      '#10b981', u_admin),
    (u_s1,    'aarav.kumar@vidyacore.edu',  'Aarav Kumar',        'student', '+91 98200 30001', 'Grade 12', 'VC-101', NULL,             '#6366f1', u_admin),
    (u_s2,    'diya.patel@vidyacore.edu',   'Diya Patel',         'student', '+91 98200 30002', 'Grade 12', 'VC-102', NULL,             '#ec4899', u_admin),
    (u_s3,    'kabir.verma@vidyacore.edu',  'Kabir Verma',        'student', '+91 98200 30003', 'Grade 12', 'VC-201', NULL,             '#f59e0b', u_admin),
    (u_s4,    'ananya.iyer@vidyacore.edu',  'Ananya Iyer',        'student', '+91 98200 30004', 'Grade 12', 'VC-202', NULL,             '#14b8a6', u_admin),
    (u_s5,    'vihaan.reddy@vidyacore.edu', 'Vihaan Reddy',       'student', '+91 98200 30005', 'Grade 11', 'VC-301', NULL,             '#3b82f6', u_admin),
    (u_s6,    'sana.khan@vidyacore.edu',    'Sana Khan',          'student', '+91 98200 30006', 'Grade 11', 'VC-302', NULL,             '#a855f7', u_admin),
    (u_p1,    'rajesh.kumar@vidyacore.edu', 'Mr. Rajesh Kumar',   'parent',  '+91 98200 40001', NULL,       NULL,     NULL,             '#0f766e', u_admin),
    (u_p2,    'sneha.patel@vidyacore.edu',  'Mrs. Sneha Patel',   'parent',  '+91 98200 40002', NULL,       NULL,     NULL,             '#be185d', u_admin),
    (u_p3,    'vikram.verma@vidyacore.edu', 'Mr. Vikram Verma',   'parent',  '+91 98200 40003', NULL,       NULL,     NULL,             '#b45309', u_admin)
  ON CONFLICT (id) DO NOTHING;

  -- Batches
  INSERT INTO public.batches (id, code, name, grade_level, subjects, teacher_id, room_or_link, max_capacity) VALUES
    (b_jee, 'JEE-2026-A',     'JEE Advanced Cohort A', 'Grade 12', ARRAY['Mathematics','Physics','Chemistry'], u_t1, 'Room 201 / meet.vidyacore.edu/jee-a', 35),
    (b_12,  'CLASS-12-SCI',   'Class 12 Science Core', 'Grade 12', ARRAY['Mathematics','Chemistry','Physics'], u_t3, 'Room 104 / meet.vidyacore.edu/c12-sci', 40),
    (b_11,  'CLASS-11-FOUND', 'Class 11 Foundation',   'Grade 11', ARRAY['Physics','Chemistry','Mathematics'], u_t2, 'Room 108 / meet.vidyacore.edu/c11-fnd', 35)
  ON CONFLICT (id) DO NOTHING;

  -- Batch Teachers
  INSERT INTO public.batch_teachers (batch_id, teacher_id, subject, is_primary) VALUES
    (b_jee, u_t1, 'Mathematics', TRUE),
    (b_jee, u_t2, 'Physics',     FALSE),
    (b_12,  u_t1, 'Mathematics', FALSE),
    (b_12,  u_t3, 'Chemistry',   TRUE),
    (b_11,  u_t2, 'Physics',     TRUE),
    (b_11,  u_t3, 'Chemistry',   FALSE)
  ON CONFLICT DO NOTHING;

  -- Batch Students
  INSERT INTO public.batch_students (batch_id, student_id) VALUES
    (b_jee, u_s1), (b_jee, u_s2),
    (b_12,  u_s3), (b_12,  u_s4),
    (b_11,  u_s5), (b_11,  u_s6)
  ON CONFLICT DO NOTHING;

  -- Parent-Student Links
  INSERT INTO public.parent_student_links (parent_id, student_id, relationship) VALUES
    (u_p1, u_s1, 'Father'),
    (u_p2, u_s2, 'Mother'),
    (u_p3, u_s3, 'Father')
  ON CONFLICT DO NOTHING;

  -- Class Schedules
  INSERT INTO public.class_schedules (id, batch_id, teacher_id, subject, topic, day_of_week, start_time, end_time, room_or_link, mode) VALUES
    (sch_1, b_jee, u_t1, 'Mathematics', 'Definite Integration',   'Monday',    '09:00', '10:30', 'Room 201', 'offline'),
    (sch_2, b_jee, u_t2, 'Physics',     'Electromagnetic Waves',  'Monday',    '11:00', '12:30', 'https://meet.vidyacore.edu/phy-jee', 'online'),
    (sch_3, b_jee, u_t1, 'Mathematics', 'Differential Equations', 'Wednesday', '09:00', '10:30', 'Room 201', 'hybrid'),
    (gen_random_uuid(), b_jee, u_t2, 'Physics',   'Ray Optics',       'Thursday', '14:00', '15:30', 'Lab B', 'offline'),
    (gen_random_uuid(), b_12,  u_t3, 'Chemistry', 'Electrochemistry', 'Tuesday',  '10:00', '11:30', 'Room 104', 'offline'),
    (gen_random_uuid(), b_12,  u_t1, 'Mathematics', 'Matrices & Det.', 'Friday',  '09:30', '11:00', 'Room 104', 'offline'),
    (gen_random_uuid(), b_11,  u_t2, 'Physics',   'Rotational Motion', 'Tuesday', '15:00', '16:30', 'Room 108', 'hybrid'),
    (gen_random_uuid(), b_11,  u_t3, 'Chemistry', 'Chemical Bonding', 'Thursday', '10:00', '11:30', 'https://meet.vidyacore.edu/chem-11', 'online')
  ON CONFLICT (id) DO NOTHING;

  -- Homework Assignments
  INSERT INTO public.homework (id, batch_id, teacher_id, subject, title, description, instructions, max_marks, due_date) VALUES
    (hw_1, b_jee, u_t1, 'Mathematics', 'Definite Integrals Problem Set #4', 'Solve 15 JEE-level definite integration problems covering King property and Leibniz rule.', 'Show complete steps and box final answers.', 50, CURRENT_DATE + 3),
    (hw_2, b_jee, u_t2, 'Physics',     'EMI & Lenz Law Worksheet', 'Numerical worksheet on Faraday law, motional EMF, and self-inductance.', 'Attach scanned solution or detailed typed derivation.', 40, CURRENT_DATE - 1),
    (hw_3, b_12,  u_t3, 'Chemistry',   'Electrochemistry Nernst Equation Lab', 'Complete 10 numerical problems on Nernst equation and conductance.', 'Include units in every intermediate calculation.', 30, CURRENT_DATE + 4),
    (hw_4, b_11,  u_t2, 'Physics',     'Moment of Inertia Derivations', 'Derive moment of inertia for rod, disc, ring, and solid sphere.', 'Include neat free-body / axis diagrams.', 25, CURRENT_DATE + 2)
  ON CONFLICT (id) DO NOTHING;

  -- Homework Submissions
  INSERT INTO public.homework_submissions (homework_id, student_id, answer_text, status, marks_obtained, grade_letter, feedback, corrections, graded_by, graded_at) VALUES
    (hw_2, u_s1, 'Solved all 8 numericals using ε = -dΦ/dt and verified polarity via Lenz law.', 'graded', 37, 'A+', 'Excellent conceptual clarity on induced current direction.', 'Q6: minor sign convention note; final magnitude correct.', u_t2, NOW() - INTERVAL '1 day'),
    (hw_2, u_s2, 'Completed worksheet Q1-Q8 with circuit diagrams for motional EMF.', 'submitted', NULL, NULL, NULL, NULL, NULL, NULL),
    (hw_1, u_s1, 'Completed Q1-Q12 using substitution & symmetry property.', 'submitted', NULL, NULL, NULL, NULL, NULL, NULL),
    (hw_3, u_s3, 'Nernst equation solutions attached with molar conductivity table.', 'graded', 26, 'A', 'Well-structured numericals and correct unit conversions.', 'Q8: recheck log10(0.02) rounding.', u_t3, NOW() - INTERVAL '2 days')
  ON CONFLICT (homework_id, student_id) DO NOTHING;

  -- Doubt Sessions
  INSERT INTO public.doubt_sessions (student_id, batch_id, teacher_id, subject, topic, question, priority, preferred_slot, status, scheduled_at, meeting_link, teacher_answer) VALUES
    (u_s1, b_jee, u_t1, 'Mathematics', 'Integration by Parts', 'Why do we choose inverse trig before polynomial in the ILATE rule?', 'medium', 'Today, 5:30 PM', 'scheduled', NOW() + INTERVAL '5 hours', 'https://meet.vidyacore.edu/doubt-math-101', NULL),
    (u_s2, b_jee, u_t2, 'Physics',     'Lenz Law Direction',   'Struggling to determine induced current when loop exits a non-uniform magnetic field.', 'high', 'Tomorrow, 4:00 PM', 'pending', NULL, NULL, NULL),
    (u_s3, b_12,  u_t3, 'Chemistry',   'Kohlrausch Law',       'How to compute molar conductivity of weak electrolyte like CH3COOH?', 'low', 'Any evening slot', 'resolved', NOW() - INTERVAL '2 days', NULL, 'Combine λ°(CH3COONa) + λ°(HCl) - λ°(NaCl) to cancel spectator ions.')
  ON CONFLICT DO NOTHING;

  -- Attendance Records (recent dates)
  INSERT INTO public.attendance_records (batch_id, student_id, subject, session_date, status, marked_by) VALUES
    (b_jee, u_s1, 'Mathematics', CURRENT_DATE - 3, 'present', u_t1),
    (b_jee, u_s1, 'Physics',     CURRENT_DATE - 2, 'present', u_t2),
    (b_jee, u_s1, 'Mathematics', CURRENT_DATE - 1, 'late',    u_t1),
    (b_jee, u_s2, 'Mathematics', CURRENT_DATE - 3, 'present', u_t1),
    (b_jee, u_s2, 'Physics',     CURRENT_DATE - 2, 'absent',  u_t2),
    (b_12,  u_s3, 'Chemistry',   CURRENT_DATE - 2, 'present', u_t3),
    (b_12,  u_s4, 'Chemistry',   CURRENT_DATE - 2, 'present', u_t3),
    (b_11,  u_s5, 'Physics',     CURRENT_DATE - 1, 'present', u_t2),
    (b_11,  u_s6, 'Physics',     CURRENT_DATE - 1, 'present', u_t2)
  ON CONFLICT DO NOTHING;

  -- Timing Change Requests
  INSERT INTO public.timing_requests (schedule_id, student_id, batch_id, subject, current_slot, requested_slot, reason, status) VALUES
    (sch_3, u_s1, b_jee, 'Mathematics', 'Wed 09:00–10:30', 'Wed 16:00–17:30', 'School practical exam overlaps with morning slot.', 'pending')
  ON CONFLICT DO NOTHING;

  -- Announcements
  INSERT INTO public.announcements (title, content, audience, batch_id, priority, author_id) VALUES
    ('Winter Mock Test Series Schedule', 'Full syllabus mock tests begin next Monday at 9:00 AM. Ensure all homework is submitted beforehand.', 'all', NULL, 'important', u_admin),
    ('Parent-Teacher Review Meet', 'One-on-one progress meetings will be hosted this Saturday from 10:00 AM to 2:00 PM.', 'parents', NULL, 'normal', u_admin),
    ('Doubt Solving Marathon — JEE Cohort A', 'Extended 2-hour live doubt clinic covering Integration & EMI this Friday at 5:00 PM.', 'batch', b_jee, 'important', u_t1)
  ON CONFLICT DO NOTHING;

  -- Pending Sign-Up Requests (shows up immediately in Admin Dashboard)
  INSERT INTO public.signup_requests (full_name, email, phone, requested_role, preferred_batch_code, grade_or_subject, linked_student_email, message, status) VALUES
    ('Ishita Bose',      'ishita.bose@gmail.com',   '+91 98111 22334', 'student', 'JEE-2026-A',     'Grade 12', NULL,                         'Looking to join JEE Advanced batch for Physics & Maths.', 'pending'),
    ('Dr. Neha Kulkarni','neha.kulkarni@gmail.com', '+91 98222 33445', 'teacher', 'CLASS-12-SCI',   'Biology',  NULL,                         '8 years teaching NEET & Class 12 Biology.',              'pending'),
    ('Mr. Suresh Iyer',  'suresh.iyer@gmail.com',   '+91 98333 44556', 'parent',  NULL,             NULL,       'ananya.iyer@vidyacore.edu',  'Requesting parent portal access for my daughter Ananya.',  'pending'),
    ('Dev Malhotra',     'dev.malhotra@gmail.com',  '+91 98444 55667', 'student', 'CLASS-11-FOUND', 'Grade 11', NULL,                         'Interested in evening foundation classes.',                'pending')
  ON CONFLICT DO NOTHING;

END $$;
