import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import type {
  Announcement,
  AppDatabase,
  AttendanceStatus,
  Batch,
  ClassSchedule,
  DoubtSession,
  Homework,
  SignupRequest,
  StudySlot,
  ToastMessage,
  UserProfile,
  UserRole,
} from '../types';
import { createSeedDatabase } from '../data/seed';
import { AVATAR_COLORS, computeLetterGrade, uid } from '../lib/utils';

const DB_STORAGE_KEY = 'vidyacore_db_v1';
const SESSION_STORAGE_KEY = 'vidyacore_session_user_id';

function loadDatabase(): AppDatabase {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppDatabase;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.batches)) {
        return parsed;
      }
    }
  } catch {
    // Fallback to seed
  }
  const seed = createSeedDatabase();
  localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(seed));
  return seed;
}

interface LoginResult {
  ok: boolean;
  error?: string;
}

interface AppContextValue {
  db: AppDatabase;
  currentUser: UserProfile | null;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (toast: Omit<ToastMessage, 'id'>) => void;

  // Auth
  login: (email: string, password: string) => LoginResult;
  logout: () => void;
  submitSignupRequest: (payload: Omit<SignupRequest, 'id' | 'status' | 'createdAt'>) => { ok: boolean; error?: string };
  resetDemoData: () => void;

  // Admin: Signups & Provisioning
  approveSignupRequest: (params: {
    requestId: string;
    issuedEmail: string;
    issuedPassword: string;
    batchId?: string;
    linkedStudentId?: string;
    adminNote?: string;
  }) => { ok: boolean; error?: string; user?: UserProfile };
  rejectSignupRequest: (requestId: string, adminNote: string) => void;
  createUserByAdmin: (payload: {
    fullName: string;
    email: string;
    password: string;
    role: UserRole;
    phone: string;
    gradeLevel?: string;
    rollNumber?: string;
    specialization?: string;
    qualification?: string;
    batchIds: string[];
    linkedStudentIds?: string[];
  }) => { ok: boolean; error?: string };
  updateUserStatus: (userId: string, status: UserProfile['status']) => void;
  resetUserPassword: (userId: string, newPassword: string) => void;
  updateUserBatches: (userId: string, batchIds: string[]) => void;

  // Admin: Batches
  createBatch: (payload: Omit<Batch, 'id' | 'createdAt' | 'isActive'>) => void;
  deleteBatch: (batchId: string) => void;

  // Schedules & Timing Requests & Study Slots
  createSchedule: (payload: Omit<ClassSchedule, 'id' | 'isActive'>) => void;
  deleteSchedule: (scheduleId: string) => void;
  toggleScheduleReminder: (scheduleId: string) => void;
  createTimingRequest: (payload: {
    scheduleId?: string;
    batchId: string;
    subject: string;
    currentSlot: string;
    requestedSlot: string;
    reason: string;
  }) => void;
  reviewTimingRequest: (requestId: string, status: 'approved' | 'rejected', reviewNote: string) => void;
  addStudySlot: (payload: Omit<StudySlot, 'id' | 'studentId'>) => void;
  toggleStudySlotReminder: (slotId: string) => void;
  deleteStudySlot: (slotId: string) => void;

  // Homework & Corrections
  createHomework: (payload: Omit<Homework, 'id' | 'createdAt' | 'teacherId' | 'status'>) => void;
  deleteHomework: (homeworkId: string) => void;
  submitHomework: (payload: {
    homeworkId: string;
    answerText: string;
    attachmentName?: string;
    attachmentUrl?: string;
  }) => void;
  gradeSubmission: (payload: {
    submissionId?: string;
    homeworkId: string;
    studentId: string;
    marksObtained: number;
    feedback: string;
    corrections: string;
    status: 'graded' | 'revision_requested';
  }) => void;

  // Doubts
  createDoubt: (payload: {
    batchId: string;
    subject: string;
    topic: string;
    question: string;
    priority: DoubtSession['priority'];
    preferredSlot: string;
  }) => void;
  scheduleDoubt: (doubtId: string, scheduledAt: string, meetingLink: string) => void;
  resolveDoubt: (doubtId: string, teacherAnswer: string) => void;
  rateDoubt: (doubtId: string, rating: number) => void;

  // Attendance
  markAttendanceBatch: (
    batchId: string,
    subject: string,
    sessionDate: string,
    records: Record<string, { status: AttendanceStatus; remarks?: string }>
  ) => void;

  // Announcements & Parent Messages & Notifications
  createAnnouncement: (payload: Omit<Announcement, 'id' | 'authorId' | 'createdAt'>) => void;
  sendParentMessage: (payload: { studentId: string; recipientId: string; subject: string; message: string }) => void;
  replyParentMessage: (messageId: string, reply: string) => void;
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<AppDatabase>(() => loadDatabase());
  const [sessionUserId, setSessionUserId] = useState<string | null>(() =>
    localStorage.getItem(SESSION_STORAGE_KEY)
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
  }, [db]);

  useEffect(() => {
    if (sessionUserId) {
      localStorage.setItem(SESSION_STORAGE_KEY, sessionUserId);
    } else {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  }, [sessionUserId]);

  const currentUser = sessionUserId
    ? db.users.find((u) => u.id === sessionUserId) ?? null
    : null;

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = uid('toast');
    setToasts((prev) => [...prev, { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const pushLog = (
    draft: AppDatabase,
    actorName: string,
    action: string,
    entityType: string,
    details: string,
    actorId?: string
  ) => {
    draft.activityLogs.unshift({
      id: uid('log'),
      actorId,
      actorName,
      action,
      entityType,
      details,
      createdAt: new Date().toISOString(),
    });
  };

  const pushNotification = (
    draft: AppDatabase,
    userId: string,
    title: string,
    body: string,
    category: 'signup' | 'homework' | 'grade' | 'doubt' | 'schedule' | 'general'
  ) => {
    draft.notifications.unshift({
      id: uid('n'),
      userId,
      title,
      body,
      category,
      isRead: false,
      createdAt: new Date().toISOString(),
    });
  };

  const mutate = useCallback((updater: (draft: AppDatabase) => void) => {
    setDb((prev) => {
      const next: AppDatabase = JSON.parse(JSON.stringify(prev));
      updater(next);
      return next;
    });
  }, []);

  // Auth
  const login = (email: string, password: string): LoginResult => {
    const normalized = email.trim().toLowerCase();
    const user = db.users.find((u) => u.email.toLowerCase() === normalized);
    if (!user) {
      const pending = db.signupRequests.find(
        (r) => r.email.toLowerCase() === normalized && r.status === 'pending'
      );
      if (pending) {
        return {
          ok: false,
          error:
            'Your sign-up request is still pending Admin approval. Once approved, use the email & password issued by the Admin.',
        };
      }
      const rejected = db.signupRequests.find(
        (r) => r.email.toLowerCase() === normalized && r.status === 'rejected'
      );
      if (rejected) {
        return {
          ok: false,
          error: `Your sign-up request was declined: ${rejected.adminNote || 'Contact administration.'}`,
        };
      }
      return { ok: false, error: 'No provisioned account found with this email address.' };
    }
    if (user.password !== password) {
      return { ok: false, error: 'Incorrect password. Please use the credentials issued by your Admin.' };
    }
    if (user.status === 'suspended') {
      return { ok: false, error: 'This account is suspended. Please contact the Administrator.' };
    }
    if (user.status === 'inactive') {
      return { ok: false, error: 'This account is currently inactive.' };
    }
    setSessionUserId(user.id);
    mutate((d) => {
      const target = d.users.find((u) => u.id === user.id);
      if (target) target.lastLoginAt = new Date().toISOString();
    });
    notify({ type: 'success', title: `Welcome back, ${user.fullName}`, description: `Signed in as ${user.role.toUpperCase()}` });
    return { ok: true };
  };

  const logout = () => {
    setSessionUserId(null);
    notify({ type: 'info', title: 'Signed out successfully' });
  };

  const submitSignupRequest = (payload: Omit<SignupRequest, 'id' | 'status' | 'createdAt'>) => {
    const emailLower = payload.email.trim().toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === emailLower)) {
      return { ok: false, error: 'An active account with this email already exists. Please sign in.' };
    }
    if (db.signupRequests.some((r) => r.email.toLowerCase() === emailLower && r.status === 'pending')) {
      return { ok: false, error: 'A pending sign-up request with this email is already under Admin review.' };
    }
    mutate((d) => {
      const req: SignupRequest = {
        ...payload,
        email: emailLower,
        id: uid('sr'),
        status: 'pending',
        createdAt: new Date().toISOString(),
      };
      d.signupRequests.unshift(req);
      d.users
        .filter((u) => u.role === 'admin' && u.status === 'active')
        .forEach((admin) => {
          pushNotification(
            d,
            admin.id,
            'New Sign-Up Request Received',
            `${payload.fullName} requested a ${payload.requestedRole} account (${emailLower}).`,
            'signup'
          );
        });
      pushLog(d, payload.fullName, 'Submitted Sign-Up Request', 'signup_request', `${payload.requestedRole} request (${emailLower}) sent to Admin queue.`);
    });
    notify({
      type: 'success',
      title: 'Sign-up request sent to Admin!',
      description: 'The Admin will review your request and issue your login email & password.',
    });
    return { ok: true };
  };

  const resetDemoData = () => {
    const seed = createSeedDatabase();
    setDb(seed);
    setSessionUserId(null);
    localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(seed));
    localStorage.removeItem(SESSION_STORAGE_KEY);
    notify({ type: 'info', title: 'Demo database reset to default sample data' });
  };

  // Admin actions
  const approveSignupRequest: AppContextValue['approveSignupRequest'] = ({
    requestId,
    issuedEmail,
    issuedPassword,
    batchId,
    linkedStudentId,
    adminNote,
  }) => {
    const req = db.signupRequests.find((r) => r.id === requestId && r.status === 'pending');
    if (!req) return { ok: false, error: 'Pending request not found.' };
    const cleanEmail = issuedEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { ok: false, error: 'Please provide a valid email address.' };
    }
    if (issuedPassword.length < 6) {
      return { ok: false, error: 'Password must be at least 6 characters.' };
    }
    if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      return { ok: false, error: 'That issued email address is already assigned to another user.' };
    }

    const newUser: UserProfile = {
      id: uid(`u-${req.requestedRole}`),
      email: cleanEmail,
      password: issuedPassword,
      fullName: req.fullName,
      role: req.requestedRole,
      phone: req.phone,
      status: 'active',
      avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
      gradeLevel: req.requestedRole === 'student' ? req.gradeOrSubject || 'Grade 12' : undefined,
      rollNumber: req.requestedRole === 'student' ? `VC-${Math.floor(400 + Math.random() * 599)}` : undefined,
      specialization: req.requestedRole === 'teacher' ? req.gradeOrSubject || 'General' : undefined,
      batchIds: req.requestedRole !== 'parent' && batchId ? [batchId] : [],
      linkedStudentIds: req.requestedRole === 'parent' && linkedStudentId ? [linkedStudentId] : [],
      provisionedBy: currentUser?.id,
      provisionedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };

    mutate((d) => {
      d.users.unshift(newUser);
      if (req.requestedRole === 'teacher' && batchId) {
        const batch = d.batches.find((b) => b.id === batchId);
        if (batch && !batch.teacherIds.includes(newUser.id)) {
          batch.teacherIds.push(newUser.id);
        }
      }
      const targetReq = d.signupRequests.find((r) => r.id === requestId);
      if (targetReq) {
        targetReq.status = 'approved';
        targetReq.reviewedBy = currentUser?.id;
        targetReq.reviewedAt = new Date().toISOString();
        targetReq.adminNote = adminNote || 'Approved and login credentials provisioned.';
        targetReq.provisionedEmail = cleanEmail;
        targetReq.provisionedPassword = issuedPassword;
        targetReq.provisionedUserId = newUser.id;
      }
      pushNotification(
        d,
        newUser.id,
        'Welcome to VidyaCore!',
        'Your account has been approved and provisioned by Administration.',
        'general'
      );
      pushLog(
        d,
        currentUser?.fullName || 'Admin',
        'Approved Sign-Up & Issued Credentials',
        'signup_request',
        `${req.fullName} (${req.requestedRole}) -> ${cleanEmail}`,
        currentUser?.id
      );
    });

    notify({
      type: 'success',
      title: `Approved ${req.fullName}`,
      description: `Issued credentials: ${cleanEmail}`,
    });
    return { ok: true, user: newUser };
  };

  const rejectSignupRequest = (requestId: string, adminNote: string) => {
    const req = db.signupRequests.find((r) => r.id === requestId);
    mutate((d) => {
      const target = d.signupRequests.find((r) => r.id === requestId);
      if (target) {
        target.status = 'rejected';
        target.reviewedBy = currentUser?.id;
        target.reviewedAt = new Date().toISOString();
        target.adminNote = adminNote || 'Request declined by Admin.';
      }
      pushLog(
        d,
        currentUser?.fullName || 'Admin',
        'Rejected Sign-Up Request',
        'signup_request',
        `${req?.fullName || requestId}: ${adminNote}`,
        currentUser?.id
      );
    });
    notify({ type: 'info', title: 'Sign-up request rejected' });
  };

  const createUserByAdmin: AppContextValue['createUserByAdmin'] = (payload) => {
    const cleanEmail = payload.email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { ok: false, error: 'Please enter a valid email address.' };
    }
    if (payload.password.length < 6) {
      return { ok: false, error: 'Password must be at least 6 characters.' };
    }
    if (db.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      return { ok: false, error: 'A user with this email already exists.' };
    }
    const newUser: UserProfile = {
      id: uid(`u-${payload.role}`),
      email: cleanEmail,
      password: payload.password,
      fullName: payload.fullName.trim(),
      role: payload.role,
      phone: payload.phone.trim(),
      status: 'active',
      avatarColor: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
      gradeLevel: payload.gradeLevel,
      rollNumber: payload.rollNumber || (payload.role === 'student' ? `VC-${Math.floor(400 + Math.random() * 599)}` : undefined),
      specialization: payload.specialization,
      qualification: payload.qualification,
      batchIds: payload.batchIds,
      linkedStudentIds: payload.linkedStudentIds || [],
      provisionedBy: currentUser?.id,
      provisionedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    mutate((d) => {
      d.users.unshift(newUser);
      if (payload.role === 'teacher') {
        payload.batchIds.forEach((bId) => {
          const b = d.batches.find((x) => x.id === bId);
          if (b && !b.teacherIds.includes(newUser.id)) b.teacherIds.push(newUser.id);
        });
      }
      pushLog(
        d,
        currentUser?.fullName || 'Admin',
        `Provisioned ${payload.role} account`,
        'user',
        `${newUser.fullName} (${cleanEmail})`,
        currentUser?.id
      );
    });
    notify({ type: 'success', title: `${payload.role.toUpperCase()} account created`, description: `Login: ${cleanEmail}` });
    return { ok: true };
  };

  const updateUserStatus = (userId: string, status: UserProfile['status']) => {
    mutate((d) => {
      const user = d.users.find((u) => u.id === userId);
      if (!user) return;
      user.status = status;
      pushLog(d, currentUser?.fullName || 'Admin', 'Updated User Status', 'user', `${user.fullName} set to ${status}`, currentUser?.id);
    });
    notify({ type: 'success', title: `Account marked as ${status}` });
  };

  const resetUserPassword = (userId: string, newPassword: string) => {
    if (newPassword.length < 6) {
      notify({ type: 'error', title: 'Password must be at least 6 characters' });
      return;
    }
    mutate((d) => {
      const user = d.users.find((u) => u.id === userId);
      if (!user) return;
      user.password = newPassword;
      pushLog(d, currentUser?.fullName || 'Admin', 'Reset User Password', 'user', `Updated credentials for ${user.email}`, currentUser?.id);
    });
    notify({ type: 'success', title: 'Password updated successfully' });
  };

  const updateUserBatches = (userId: string, batchIds: string[]) => {
    mutate((d) => {
      const user = d.users.find((u) => u.id === userId);
      if (!user) return;
      user.batchIds = batchIds;
      if (user.role === 'teacher') {
        d.batches.forEach((b) => {
          const has = batchIds.includes(b.id);
          if (has && !b.teacherIds.includes(user.id)) b.teacherIds.push(user.id);
          if (!has) b.teacherIds = b.teacherIds.filter((tid) => tid !== user.id);
        });
      }
      pushLog(d, currentUser?.fullName || 'Admin', 'Updated Batch Assignments', 'user', `${user.fullName} updated`, currentUser?.id);
    });
    notify({ type: 'success', title: 'Batch assignment updated' });
  };

  const createBatch = (payload: Omit<Batch, 'id' | 'createdAt' | 'isActive'>) => {
    mutate((d) => {
      const batch: Batch = {
        ...payload,
        id: uid('b'),
        isActive: true,
        createdAt: new Date().toISOString(),
      };
      d.batches.unshift(batch);
      payload.teacherIds.forEach((tid) => {
        const t = d.users.find((u) => u.id === tid);
        if (t && !t.batchIds.includes(batch.id)) t.batchIds.push(batch.id);
      });
      pushLog(d, currentUser?.fullName || 'Admin', 'Created Batch', 'batch', `${batch.code} — ${batch.name}`, currentUser?.id);
    });
    notify({ type: 'success', title: `Batch ${payload.code} created` });
  };

  const deleteBatch = (batchId: string) => {
    mutate((d) => {
      d.batches = d.batches.filter((b) => b.id !== batchId);
      d.users.forEach((u) => {
        u.batchIds = u.batchIds.filter((id) => id !== batchId);
      });
    });
    notify({ type: 'info', title: 'Batch removed' });
  };

  // Schedules & Timing Requests & Study Slots
  const createSchedule = (payload: Omit<ClassSchedule, 'id' | 'isActive'>) => {
    mutate((d) => {
      d.schedules.push({ ...payload, id: uid('sch'), isActive: true, reminderEnabled: true });
      d.users
        .filter((u) => u.role === 'student' && u.batchIds.includes(payload.batchId))
        .forEach((s) => {
          pushNotification(
            d,
            s.id,
            `New Class Scheduled: ${payload.subject}`,
            `${payload.dayOfWeek} · ${payload.startTime}–${payload.endTime} (${payload.topic})`,
            'schedule'
          );
        });
      pushLog(d, currentUser?.fullName || 'Staff', 'Added Class Timing', 'schedule', `${payload.subject} on ${payload.dayOfWeek} ${payload.startTime}`, currentUser?.id);
    });
    notify({ type: 'success', title: 'Class timing added to timetable' });
  };

  const deleteSchedule = (scheduleId: string) => {
    mutate((d) => {
      d.schedules = d.schedules.filter((s) => s.id !== scheduleId);
    });
    notify({ type: 'info', title: 'Class slot removed' });
  };

  const toggleScheduleReminder = (scheduleId: string) => {
    mutate((d) => {
      const sch = d.schedules.find((s) => s.id === scheduleId);
      if (sch) sch.reminderEnabled = !sch.reminderEnabled;
    });
  };

  const createTimingRequest: AppContextValue['createTimingRequest'] = (payload) => {
    if (!currentUser) return;
    mutate((d) => {
      d.timingRequests.unshift({
        ...payload,
        id: uid('tr'),
        studentId: currentUser.id,
        status: 'pending',
        createdAt: new Date().toISOString(),
      });
      d.users
        .filter((u) => (u.role === 'teacher' && u.batchIds.includes(payload.batchId)) || u.role === 'admin')
        .forEach((t) => {
          pushNotification(
            d,
            t.id,
            'Class Timing Request',
            `${currentUser.fullName} requested changing ${payload.subject} to ${payload.requestedSlot}.`,
            'schedule'
          );
        });
    });
    notify({ type: 'success', title: 'Timing change request sent to Teacher & Admin' });
  };

  const reviewTimingRequest = (requestId: string, status: 'approved' | 'rejected', reviewNote: string) => {
    mutate((d) => {
      const req = d.timingRequests.find((r) => r.id === requestId);
      if (!req) return;
      req.status = status;
      req.reviewedBy = currentUser?.id;
      req.reviewNote = reviewNote;
      req.reviewedAt = new Date().toISOString();
      pushNotification(
        d,
        req.studentId,
        `Timing Request ${status === 'approved' ? 'Approved' : 'Declined'}`,
        `${req.subject}: ${reviewNote || `Marked as ${status}.`}`,
        'schedule'
      );
    });
    notify({ type: 'success', title: `Timing request ${status}` });
  };

  const addStudySlot = (payload: Omit<StudySlot, 'id' | 'studentId'>) => {
    if (!currentUser) return;
    mutate((d) => {
      d.studySlots.push({ ...payload, id: uid('ss'), studentId: currentUser.id });
    });
    notify({ type: 'success', title: 'Personal study slot added' });
  };

  const toggleStudySlotReminder = (slotId: string) => {
    mutate((d) => {
      const s = d.studySlots.find((x) => x.id === slotId);
      if (s) s.reminderEnabled = !s.reminderEnabled;
    });
  };

  const deleteStudySlot = (slotId: string) => {
    mutate((d) => {
      d.studySlots = d.studySlots.filter((x) => x.id !== slotId);
    });
    notify({ type: 'info', title: 'Study slot removed' });
  };

  // Homework
  const createHomework = (payload: Omit<Homework, 'id' | 'createdAt' | 'teacherId' | 'status'>) => {
    if (!currentUser) return;
    mutate((d) => {
      const hw: Homework = {
        ...payload,
        id: uid('hw'),
        teacherId: currentUser.id,
        status: 'active',
        createdAt: new Date().toISOString(),
      };
      d.homework.unshift(hw);
      d.users
        .filter((u) => u.role === 'student' && u.batchIds.includes(payload.batchId))
        .forEach((student) => {
          pushNotification(
            d,
            student.id,
            `New Homework: ${payload.subject}`,
            `"${payload.title}" due ${payload.dueDate}.`,
            'homework'
          );
        });
      const b = d.batches.find((x) => x.id === payload.batchId);
      pushLog(
        d,
        currentUser.fullName,
        'Assigned Homework',
        'homework',
        `"${payload.title}" to ${b?.code || payload.batchId}`,
        currentUser.id
      );
    });
    notify({ type: 'success', title: 'Homework assigned to batch students!' });
  };

  const deleteHomework = (homeworkId: string) => {
    mutate((d) => {
      d.homework = d.homework.filter((h) => h.id !== homeworkId);
      d.submissions = d.submissions.filter((s) => s.homeworkId !== homeworkId);
    });
    notify({ type: 'info', title: 'Homework deleted' });
  };

  const submitHomework: AppContextValue['submitHomework'] = ({
    homeworkId,
    answerText,
    attachmentName,
    attachmentUrl,
  }) => {
    if (!currentUser) return;
    const hw = db.homework.find((h) => h.id === homeworkId);
    if (!hw) return;
    mutate((d) => {
      const existing = d.submissions.find(
        (s) => s.homeworkId === homeworkId && s.studentId === currentUser.id
      );
      if (existing) {
        existing.answerText = answerText;
        existing.attachmentName = attachmentName;
        existing.attachmentUrl = attachmentUrl;
        existing.status = 'submitted';
        existing.submittedAt = new Date().toISOString();
      } else {
        d.submissions.unshift({
          id: uid('sub'),
          homeworkId,
          studentId: currentUser.id,
          answerText,
          attachmentName,
          attachmentUrl,
          status: 'submitted',
          submittedAt: new Date().toISOString(),
        });
      }
      pushNotification(
        d,
        hw.teacherId,
        'Homework Submitted',
        `${currentUser.fullName} submitted "${hw.title}".`,
        'homework'
      );
    });
    notify({ type: 'success', title: 'Homework submitted for teacher correction!' });
  };

  const gradeSubmission: AppContextValue['gradeSubmission'] = ({
    submissionId,
    homeworkId,
    studentId,
    marksObtained,
    feedback,
    corrections,
    status,
  }) => {
    const hw = db.homework.find((h) => h.id === homeworkId);
    if (!hw || !currentUser) return;
    const gradeLetter = computeLetterGrade(marksObtained, hw.maxMarks);

    mutate((d) => {
      let sub = submissionId
        ? d.submissions.find((s) => s.id === submissionId)
        : d.submissions.find((s) => s.homeworkId === homeworkId && s.studentId === studentId);
      if (!sub) {
        sub = {
          id: uid('sub'),
          homeworkId,
          studentId,
          answerText: '(Graded directly / offline submission)',
          status,
          submittedAt: new Date().toISOString(),
        };
        d.submissions.unshift(sub);
      }
      sub.marksObtained = marksObtained;
      sub.gradeLetter = gradeLetter;
      sub.feedback = feedback;
      sub.corrections = corrections;
      sub.status = status;
      sub.gradedBy = currentUser.id;
      sub.gradedAt = new Date().toISOString();

      pushNotification(
        d,
        studentId,
        status === 'graded' ? `Homework Graded (${gradeLetter})` : 'Revision Requested',
        `"${hw.title}" — ${marksObtained}/${hw.maxMarks}. ${feedback}`,
        'grade'
      );
      d.users
        .filter((u) => u.role === 'parent' && u.linkedStudentIds?.includes(studentId))
        .forEach((p) => {
          pushNotification(
            d,
            p.id,
            'Child Homework Corrected',
            `"${hw.title}": ${marksObtained}/${hw.maxMarks} (${gradeLetter}).`,
            'grade'
          );
        });
      const student = d.users.find((u) => u.id === studentId);
      pushLog(
        d,
        currentUser.fullName,
        'Corrected Homework',
        'submission',
        `${student?.fullName || studentId} on "${hw.title}" (${marksObtained}/${hw.maxMarks})`,
        currentUser.id
      );
    });
    notify({
      type: 'success',
      title: status === 'graded' ? `Graded ${marksObtained}/${hw.maxMarks} (${gradeLetter})` : 'Returned for revision',
    });
  };

  // Doubts
  const createDoubt: AppContextValue['createDoubt'] = (payload) => {
    if (!currentUser) return;
    mutate((d) => {
      d.doubts.unshift({
        ...payload,
        id: uid('d'),
        studentId: currentUser.id,
        status: 'pending',
        createdAt: new Date().toISOString(),
      });
      d.users
        .filter((u) => u.role === 'teacher' && u.batchIds.includes(payload.batchId))
        .forEach((t) => {
          pushNotification(
            d,
            t.id,
            `New ${payload.priority.toUpperCase()} Doubt: ${payload.subject}`,
            `${currentUser.fullName} asked about "${payload.topic}".`,
            'doubt'
          );
        });
    });
    notify({ type: 'success', title: 'Doubt submitted to your batch teachers!' });
  };

  const scheduleDoubt = (doubtId: string, scheduledAt: string, meetingLink: string) => {
    mutate((d) => {
      const doubt = d.doubts.find((x) => x.id === doubtId);
      if (!doubt) return;
      doubt.status = 'scheduled';
      doubt.teacherId = currentUser?.id;
      doubt.scheduledAt = scheduledAt;
      doubt.meetingLink = meetingLink;
      pushNotification(
        d,
        doubt.studentId,
        'Doubt Session Scheduled',
        `Your "${doubt.topic}" doubt session is scheduled.`,
        'doubt'
      );
    });
    notify({ type: 'success', title: 'Doubt session scheduled' });
  };

  const resolveDoubt = (doubtId: string, teacherAnswer: string) => {
    mutate((d) => {
      const doubt = d.doubts.find((x) => x.id === doubtId);
      if (!doubt) return;
      doubt.status = 'resolved';
      doubt.teacherId = currentUser?.id;
      doubt.teacherAnswer = teacherAnswer;
      doubt.resolvedAt = new Date().toISOString();
      pushNotification(
        d,
        doubt.studentId,
        'Doubt Resolved',
        `Your teacher answered "${doubt.topic}".`,
        'doubt'
      );
    });
    notify({ type: 'success', title: 'Doubt marked as resolved' });
  };

  const rateDoubt = (doubtId: string, rating: number) => {
    mutate((d) => {
      const doubt = d.doubts.find((x) => x.id === doubtId);
      if (doubt) doubt.studentRating = rating;
    });
    notify({ type: 'success', title: 'Thanks for rating the doubt session!' });
  };

  // Attendance
  const markAttendanceBatch: AppContextValue['markAttendanceBatch'] = (
    batchId,
    subject,
    sessionDate,
    records
  ) => {
    if (!currentUser) return;
    mutate((d) => {
      Object.entries(records).forEach(([studentId, val]) => {
        const existing = d.attendance.find(
          (a) =>
            a.batchId === batchId &&
            a.studentId === studentId &&
            a.subject === subject &&
            a.sessionDate === sessionDate
        );
        if (existing) {
          existing.status = val.status;
          existing.remarks = val.remarks;
          existing.markedBy = currentUser.id;
        } else {
          d.attendance.unshift({
            id: uid('att'),
            batchId,
            studentId,
            subject,
            sessionDate,
            status: val.status,
            remarks: val.remarks,
            markedBy: currentUser.id,
          });
        }
      });
      pushLog(d, currentUser.fullName, 'Marked Attendance', 'attendance', `${subject} (${sessionDate}) for batch`, currentUser.id);
    });
    notify({ type: 'success', title: 'Attendance saved successfully' });
  };

  // Announcements, Parent Messages, Notifications
  const createAnnouncement = (payload: Omit<Announcement, 'id' | 'authorId' | 'createdAt'>) => {
    if (!currentUser) return;
    mutate((d) => {
      d.announcements.unshift({
        ...payload,
        id: uid('ann'),
        authorId: currentUser.id,
        createdAt: new Date().toISOString(),
      });
      pushLog(d, currentUser.fullName, 'Posted Announcement', 'announcement', payload.title, currentUser.id);
    });
    notify({ type: 'success', title: 'Announcement published' });
  };

  const sendParentMessage: AppContextValue['sendParentMessage'] = (payload) => {
    if (!currentUser) return;
    mutate((d) => {
      d.parentMessages.unshift({
        ...payload,
        id: uid('pm'),
        parentId: currentUser.id,
        status: 'open',
        createdAt: new Date().toISOString(),
      });
      pushNotification(
        d,
        payload.recipientId,
        'New Message from Parent',
        `${currentUser.fullName}: ${payload.subject}`,
        'general'
      );
    });
    notify({ type: 'success', title: 'Message sent to teacher/admin' });
  };

  const replyParentMessage = (messageId: string, reply: string) => {
    mutate((d) => {
      const msg = d.parentMessages.find((m) => m.id === messageId);
      if (!msg) return;
      msg.reply = reply;
      msg.status = 'replied';
      msg.repliedAt = new Date().toISOString();
      pushNotification(d, msg.parentId, 'Reply Received', `Response to "${msg.subject}".`, 'general');
    });
    notify({ type: 'success', title: 'Reply sent to parent' });
  };

  const markNotificationRead = (notificationId: string) => {
    mutate((d) => {
      const n = d.notifications.find((x) => x.id === notificationId);
      if (n) n.isRead = true;
    });
  };

  const markAllNotificationsRead = () => {
    if (!currentUser) return;
    mutate((d) => {
      d.notifications.forEach((n) => {
        if (n.userId === currentUser.id) n.isRead = true;
      });
    });
  };

  return (
    <AppContext.Provider
      value={{
        db,
        currentUser,
        toasts,
        dismissToast,
        notify,
        login,
        logout,
        submitSignupRequest,
        resetDemoData,
        approveSignupRequest,
        rejectSignupRequest,
        createUserByAdmin,
        updateUserStatus,
        resetUserPassword,
        updateUserBatches,
        createBatch,
        deleteBatch,
        createSchedule,
        deleteSchedule,
        toggleScheduleReminder,
        createTimingRequest,
        reviewTimingRequest,
        addStudySlot,
        toggleStudySlotReminder,
        deleteStudySlot,
        createHomework,
        deleteHomework,
        submitHomework,
        gradeSubmission,
        createDoubt,
        scheduleDoubt,
        resolveDoubt,
        rateDoubt,
        markAttendanceBatch,
        createAnnouncement,
        sendParentMessage,
        replyParentMessage,
        markNotificationRead,
        markAllNotificationsRead,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
