export type UserRole = 'admin' | 'teacher' | 'student' | 'parent';
export type AccountStatus = 'active' | 'inactive' | 'suspended';
export type SignupStatus = 'pending' | 'approved' | 'rejected';
export type DayOfWeek =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday'
  | 'Sunday';
export type HomeworkStatus = 'active' | 'closed' | 'draft';
export type SubmissionStatus =
  | 'pending'
  | 'submitted'
  | 'late'
  | 'graded'
  | 'revision_requested';
export type DoubtStatus = 'pending' | 'scheduled' | 'resolved' | 'cancelled';
export type DoubtPriority = 'low' | 'medium' | 'high' | 'urgent';
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';
export type TimingRequestStatus = 'pending' | 'approved' | 'rejected';
export type AnnouncementAudience = 'all' | 'students' | 'teachers' | 'parents' | 'batch';

export interface UserProfile {
  id: string;
  email: string;
  /** Stored ONLY in local demo mode so Admin can view/issue credentials easily.
   *  In production Supabase mode, passwords live exclusively in auth.users. */
  password?: string;
  fullName: string;
  role: UserRole;
  phone: string;
  status: AccountStatus;
  avatarColor: string;
  // Student fields
  gradeLevel?: string;
  rollNumber?: string;
  batchIds: string[];
  // Teacher fields
  specialization?: string;
  qualification?: string;
  // Parent fields
  linkedStudentIds?: string[];
  // Metadata
  provisionedBy?: string;
  provisionedAt: string;
  lastLoginAt?: string;
  createdAt: string;
}

export interface SignupRequest {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  requestedRole: Exclude<UserRole, 'admin'>;
  preferredBatchCode?: string;
  gradeOrSubject?: string;
  linkedStudentEmail?: string;
  message?: string;
  status: SignupStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  adminNote?: string;
  provisionedEmail?: string;
  provisionedPassword?: string;
  provisionedUserId?: string;
  createdAt: string;
}

export interface Batch {
  id: string;
  code: string;
  name: string;
  gradeLevel: string;
  academicYear: string;
  subjects: string[];
  primaryTeacherId: string;
  teacherIds: string[];
  roomOrLink: string;
  maxCapacity: number;
  isActive: boolean;
  createdAt: string;
}

export interface ClassSchedule {
  id: string;
  batchId: string;
  teacherId: string;
  subject: string;
  topic: string;
  dayOfWeek: DayOfWeek;
  startTime: string; // HH:mm
  endTime: string;   // HH:mm
  roomOrLink: string;
  mode: 'online' | 'offline' | 'hybrid';
  reminderEnabled?: boolean;
  isActive: boolean;
}

export interface TimingRequest {
  id: string;
  scheduleId?: string;
  studentId: string;
  batchId: string;
  subject: string;
  currentSlot: string;
  requestedSlot: string;
  reason: string;
  status: TimingRequestStatus;
  reviewedBy?: string;
  reviewNote?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface StudySlot {
  id: string;
  studentId: string;
  title: string;
  subject: string;
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
  reminderEnabled: boolean;
  notes?: string;
}

export interface Homework {
  id: string;
  batchId: string;
  teacherId: string;
  subject: string;
  title: string;
  description: string;
  instructions?: string;
  resourceUrl?: string;
  maxMarks: number;
  dueDate: string; // YYYY-MM-DD
  status: HomeworkStatus;
  createdAt: string;
}

export interface HomeworkSubmission {
  id: string;
  homeworkId: string;
  studentId: string;
  answerText: string;
  attachmentName?: string;
  attachmentUrl?: string;
  status: SubmissionStatus;
  marksObtained?: number;
  gradeLetter?: string;
  feedback?: string;
  corrections?: string;
  gradedBy?: string;
  submittedAt: string;
  gradedAt?: string;
}

export interface DoubtSession {
  id: string;
  studentId: string;
  batchId: string;
  teacherId?: string;
  subject: string;
  topic: string;
  question: string;
  priority: DoubtPriority;
  preferredSlot: string;
  status: DoubtStatus;
  scheduledAt?: string;
  meetingLink?: string;
  teacherAnswer?: string;
  studentRating?: number;
  resolvedAt?: string;
  createdAt: string;
}

export interface AttendanceRecord {
  id: string;
  batchId: string;
  studentId: string;
  subject: string;
  sessionDate: string; // YYYY-MM-DD
  status: AttendanceStatus;
  remarks?: string;
  markedBy: string;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  audience: AnnouncementAudience;
  batchId?: string;
  priority: 'normal' | 'important' | 'urgent';
  authorId: string;
  createdAt: string;
}

export interface ParentMessage {
  id: string;
  parentId: string;
  studentId: string;
  recipientId: string;
  subject: string;
  message: string;
  reply?: string;
  repliedAt?: string;
  status: 'open' | 'replied';
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  body: string;
  category: 'signup' | 'homework' | 'grade' | 'doubt' | 'schedule' | 'general';
  isRead: boolean;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  actorId?: string;
  actorName: string;
  action: string;
  entityType: string;
  details: string;
  createdAt: string;
}

export interface AppDatabase {
  users: UserProfile[];
  signupRequests: SignupRequest[];
  batches: Batch[];
  schedules: ClassSchedule[];
  timingRequests: TimingRequest[];
  studySlots: StudySlot[];
  homework: Homework[];
  submissions: HomeworkSubmission[];
  doubts: DoubtSession[];
  attendance: AttendanceRecord[];
  announcements: Announcement[];
  parentMessages: ParentMessage[];
  notifications: NotificationItem[];
  activityLogs: ActivityLog[];
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  description?: string;
}
