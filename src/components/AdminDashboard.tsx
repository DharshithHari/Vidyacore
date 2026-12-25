import React, { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  UserPlus,
  Users,
  GraduationCap,
  Layers,
  BookOpen,
  Megaphone,
  KeyRound,
  Search,
  CheckCircle2,
  XCircle,
  Copy,
  Eye,
  EyeOff,
  Plus,
  Trash2,
  RefreshCw,
  Clock,
  CalendarClock,
  MessageSquareMore,
  ShieldCheck,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Layout, type NavItem } from './Layout';
import { useApp } from '../context/AppContext';
import {
  Avatar,
  Badge,
  Card,
  EmptyState,
  Modal,
  RoleBadge,
  SectionHeader,
  StatCard,
  StatusBadge,
  btnDanger,
  btnPrimary,
  btnSecondary,
  inputCls,
  labelCls,
} from './ui';
import {
  copyToClipboard,
  DAYS_ORDER,
  formatDate,
  formatTime12,
  generatePassword,
  timeAgo,
} from '../lib/utils';
import type { DayOfWeek, SignupRequest, UserProfile, UserRole } from '../types';

export const AdminDashboard: React.FC = () => {
  const {
    db,
    notify,
    approveSignupRequest,
    rejectSignupRequest,
    createUserByAdmin,
    updateUserStatus,
    resetUserPassword,
    createBatch,
    deleteBatch,
    createSchedule,
    deleteSchedule,
    reviewTimingRequest,
    createAnnouncement,
    replyParentMessage,
  } = useApp();

  const [tab, setTab] = useState('overview');
  const [search, setSearch] = useState('');
  const [signupFilter, setSignupFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  // Approve modal state
  const [approvingReq, setApprovingReq] = useState<SignupRequest | null>(null);
  const [issuedEmail, setIssuedEmail] = useState('');
  const [issuedPassword, setIssuedPassword] = useState('');
  const [assignBatchId, setAssignBatchId] = useState('');
  const [assignStudentId, setAssignStudentId] = useState('');
  const [approveNote, setApproveNote] = useState('');
  const [lastIssued, setLastIssued] = useState<{ name: string; role: string; email: string; password: string } | null>(null);

  // Reject modal state
  const [rejectingReq, setRejectingReq] = useState<SignupRequest | null>(null);
  const [rejectNote, setRejectNote] = useState('');

  // Create user modal
  const [createUserRole, setCreateUserRole] = useState<UserRole | null>(null);
  const [newUserName, setNewUserName] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserExtra, setNewUserExtra] = useState('');
  const [newUserBatchIds, setNewUserBatchIds] = useState<string[]>([]);
  const [newUserLinkedIds, setNewUserLinkedIds] = useState<string[]>([]);

  // Reset password modal
  const [resetTarget, setResetTarget] = useState<UserProfile | null>(null);
  const [resetPassValue, setResetPassValue] = useState('');

  // Create batch modal
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const [bCode, setBCode] = useState('');
  const [bName, setBName] = useState('');
  const [bGrade, setBGrade] = useState('Grade 12');
  const [bSubjects, setBSubjects] = useState('Mathematics, Physics, Chemistry');
  const [bTeacherId, setBTeacherId] = useState('');
  const [bRoom, setBRoom] = useState('Room 204');
  const [bCap, setBCap] = useState(35);

  // Create schedule modal
  const [schModalOpen, setSchModalOpen] = useState(false);
  const [sBatchId, setSBatchId] = useState(db.batches[0]?.id ?? '');
  const [sTeacherId, setSTeacherId] = useState('');
  const [sSubject, setSSubject] = useState('Mathematics');
  const [sTopic, setSTopic] = useState('');
  const [sDay, setSDay] = useState<DayOfWeek>('Monday');
  const [sStart, setSStart] = useState('09:00');
  const [sEnd, setSEnd] = useState('10:30');
  const [sRoom, setSRoom] = useState('Room 201');
  const [sMode, setSMode] = useState<'offline' | 'online' | 'hybrid'>('offline');

  // Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [annAudience, setAnnAudience] = useState<'all' | 'students' | 'teachers' | 'parents' | 'batch'>('all');
  const [annBatchId, setAnnBatchId] = useState(db.batches[0]?.id ?? '');
  const [annPriority, setAnnPriority] = useState<'normal' | 'important' | 'urgent'>('normal');

  // Parent message reply
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const teachers = useMemo(() => db.users.filter((u) => u.role === 'teacher'), [db.users]);
  const students = useMemo(() => db.users.filter((u) => u.role === 'student'), [db.users]);
  const parents = useMemo(() => db.users.filter((u) => u.role === 'parent'), [db.users]);
  const pendingSignups = useMemo(
    () => db.signupRequests.filter((r) => r.status === 'pending'),
    [db.signupRequests]
  );
  const openDoubtsCount = useMemo(
    () => db.doubts.filter((d) => d.status === 'pending' || d.status === 'scheduled').length,
    [db.doubts]
  );
  const pendingTimingReqs = useMemo(
    () => db.timingRequests.filter((t) => t.status === 'pending'),
    [db.timingRequests]
  );

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'signups', label: 'New Sign-Ups', icon: <UserPlus className="h-4 w-4" />, badge: pendingSignups.length },
    { id: 'teachers', label: 'Teachers', icon: <BookOpen className="h-4 w-4" /> },
    { id: 'students', label: 'Students', icon: <GraduationCap className="h-4 w-4" /> },
    { id: 'parents', label: 'Parents', icon: <Users className="h-4 w-4" /> },
    { id: 'batches', label: 'Batches & Timings', icon: <Layers className="h-4 w-4" />, badge: pendingTimingReqs.length },
    { id: 'oversight', label: 'Homework & Doubts', icon: <MessageSquareMore className="h-4 w-4" /> },
    { id: 'credentials', label: 'Credentials Vault', icon: <KeyRound className="h-4 w-4" /> },
    { id: 'announcements', label: 'Notices & Logs', icon: <Megaphone className="h-4 w-4" /> },
  ];

  // Charts data
  const batchChartData = db.batches.map((b) => ({
    name: b.code,
    students: students.filter((s) => s.batchIds.includes(b.id)).length,
    homework: db.homework.filter((h) => h.batchId === b.id).length,
    doubts: db.doubts.filter((d) => d.batchId === b.id).length,
  }));

  const roleChartData = [
    { name: 'Students', value: students.length, color: '#10b981' },
    { name: 'Teachers', value: teachers.length, color: '#0ea5e9' },
    { name: 'Parents', value: parents.length, color: '#8b5cf6' },
    { name: 'Pending Signups', value: pendingSignups.length, color: '#f59e0b' },
  ];

  const openApproveModal = (req: SignupRequest) => {
    setApprovingReq(req);
    const domainEmail = `${req.fullName
      .toLowerCase()
      .replace(/^(dr\.|prof\.|mr\.|mrs\.|ms\.)\s+/i, '')
      .replace(/[^a-z0-9]+/g, '.')
      .replace(/^\.+|\.+$/g, '')}@vidyacore.edu`;
    setIssuedEmail(domainEmail);
    setIssuedPassword(
      generatePassword(req.requestedRole === 'teacher' ? 'Teach' : req.requestedRole === 'parent' ? 'Parent' : 'Study')
    );
    const matchedBatch = db.batches.find((b) => b.code === req.preferredBatchCode);
    setAssignBatchId(matchedBatch?.id ?? db.batches[0]?.id ?? '');
    const matchedStudent = req.linkedStudentEmail
      ? students.find((s) => s.email.toLowerCase() === req.linkedStudentEmail?.toLowerCase())
      : undefined;
    setAssignStudentId(matchedStudent?.id ?? students[0]?.id ?? '');
    setApproveNote('Welcome to VidyaCore! Your login credentials have been issued.');
  };

  const confirmApprove = (e: React.FormEvent) => {
    e.preventDefault();
    if (!approvingReq) return;
    const res = approveSignupRequest({
      requestId: approvingReq.id,
      issuedEmail,
      issuedPassword,
      batchId: approvingReq.requestedRole !== 'parent' ? assignBatchId : undefined,
      linkedStudentId: approvingReq.requestedRole === 'parent' ? assignStudentId : undefined,
      adminNote: approveNote,
    });
    if (res.ok) {
      setLastIssued({
        name: approvingReq.fullName,
        role: approvingReq.requestedRole,
        email: issuedEmail,
        password: issuedPassword,
      });
      setApprovingReq(null);
    } else {
      notify({ type: 'error', title: 'Approval failed', description: res.error });
    }
  };

  const confirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingReq) return;
    rejectSignupRequest(rejectingReq.id, rejectNote || 'Application declined.');
    setRejectingReq(null);
    setRejectNote('');
  };

  const openCreateUser = (role: UserRole) => {
    setCreateUserRole(role);
    setNewUserName('');
    setNewUserEmail('');
    setNewUserPassword(generatePassword(role === 'teacher' ? 'Teach' : role === 'parent' ? 'Parent' : 'Study'));
    setNewUserPhone('+91 ');
    setNewUserExtra(role === 'teacher' ? 'Mathematics' : 'Grade 12');
    setNewUserBatchIds(role !== 'parent' && db.batches[0] ? [db.batches[0].id] : []);
    setNewUserLinkedIds(role === 'parent' && students[0] ? [students[0].id] : []);
  };

  const submitCreateUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!createUserRole) return;
    const res = createUserByAdmin({
      fullName: newUserName,
      email: newUserEmail,
      password: newUserPassword,
      role: createUserRole,
      phone: newUserPhone,
      gradeLevel: createUserRole === 'student' ? newUserExtra : undefined,
      specialization: createUserRole === 'teacher' ? newUserExtra : undefined,
      batchIds: createUserRole === 'parent' ? [] : newUserBatchIds,
      linkedStudentIds: createUserRole === 'parent' ? newUserLinkedIds : [],
    });
    if (res.ok) {
      setLastIssued({ name: newUserName, role: createUserRole, email: newUserEmail, password: newUserPassword });
      setCreateUserRole(null);
    } else {
      notify({ type: 'error', title: 'Could not create user', description: res.error });
    }
  };

  const handleCopyCredentials = async (email: string, password: string, label: string) => {
    const ok = await copyToClipboard(`VidyaCore Login (${label})\nEmail: ${email}\nPassword: ${password}`);
    notify({
      type: ok ? 'success' : 'info',
      title: ok ? 'Credentials copied to clipboard!' : `Email: ${email} | Pass: ${password}`,
    });
  };

  const filteredSignups = db.signupRequests.filter((r) => {
    const matchesStatus = signupFilter === 'all' || r.status === signupFilter;
    const q = search.toLowerCase();
    const matchesQ =
      !q ||
      r.fullName.toLowerCase().includes(q) ||
      r.email.toLowerCase().includes(q) ||
      r.requestedRole.toLowerCase().includes(q);
    return matchesStatus && matchesQ;
  });

  const getStudentStats = (studentId: string) => {
    const student = students.find((s) => s.id === studentId);
    const assignedHw = db.homework.filter((h) => student?.batchIds.includes(h.batchId));
    const subs = db.submissions.filter((s) => s.studentId === studentId);
    const graded = subs.filter((s) => s.status === 'graded' && s.marksObtained !== undefined);
    const avgPct = graded.length
      ? Math.round(
          graded.reduce((acc, s) => {
            const hw = db.homework.find((h) => h.id === s.homeworkId);
            return acc + ((s.marksObtained ?? 0) / (hw?.maxMarks || 100)) * 100;
          }, 0) / graded.length
        )
      : 0;
    const att = db.attendance.filter((a) => a.studentId === studentId);
    const attPct = att.length
      ? Math.round((att.filter((a) => a.status === 'present' || a.status === 'late').length / att.length) * 100)
      : 100;
    return { assigned: assignedHw.length, submitted: subs.length, avgPct, attPct };
  };

  const titles: Record<string, string> = {
    overview: 'Admin Command Center',
    signups: 'New Sign-Ups & Approval Queue',
    teachers: 'Teachers Monitor',
    students: 'Students Monitor',
    parents: 'Parents & Family Links',
    batches: 'Batches & Master Timetables',
    oversight: 'Homework & Doubts Oversight',
    credentials: 'Provisioned Credentials Vault',
    announcements: 'Announcements, Messages & Logs',
  };

  return (
    <Layout navItems={navItems} activeTab={tab} onSelectTab={setTab} title={titles[tab]}>
      {/* Banner after approving or creating credentials */}
      {lastIssued && (
        <div className="mb-5 rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-start gap-3">
            <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold text-emerald-900">
                Credentials Ready for {lastIssued.name} ({lastIssued.role})
              </p>
              <p className="text-xs text-emerald-800 mt-0.5 font-mono">
                Email: <strong>{lastIssued.email}</strong> &nbsp;|&nbsp; Password:{' '}
                <strong>{lastIssued.password}</strong>
              </p>
              <p className="text-[11px] text-emerald-700 mt-0.5">
                Share these credentials with the user—they can sign in immediately from the Login page.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => handleCopyCredentials(lastIssued.email, lastIssued.password, lastIssued.name)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Copy className="h-3.5 w-3.5" /> Copy Login
            </button>
            <button
              onClick={() => setLastIssued(null)}
              className="rounded-xl border border-emerald-300 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* ---------------- OVERVIEW ---------------- */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Total Students"
              value={students.length}
              subtitle={`${students.filter((s) => s.status === 'active').length} active`}
              icon={<GraduationCap className="h-5 w-5" />}
              accent="emerald"
              onClick={() => setTab('students')}
            />
            <StatCard
              label="Total Teachers"
              value={teachers.length}
              subtitle={`Across ${db.batches.length} batches`}
              icon={<BookOpen className="h-5 w-5" />}
              accent="sky"
              onClick={() => setTab('teachers')}
            />
            <StatCard
              label="Pending Sign-Ups"
              value={pendingSignups.length}
              subtitle="Awaiting credential issue"
              icon={<UserPlus className="h-5 w-5" />}
              accent={pendingSignups.length > 0 ? 'amber' : 'indigo'}
              onClick={() => setTab('signups')}
            />
            <StatCard
              label="Open Doubts"
              value={openDoubtsCount}
              subtitle={`${db.doubts.filter((d) => d.status === 'resolved').length} resolved`}
              icon={<MessageSquareMore className="h-5 w-5" />}
              accent="violet"
              onClick={() => setTab('oversight')}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <Card className="lg:col-span-2 p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Batch Activity Overview</h3>
                  <p className="text-xs text-slate-500">Students, homework assignments & doubts per batch</p>
                </div>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={batchChartData} barGap={6}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }}
                    />
                    <Bar dataKey="students" name="Students" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="homework" name="Homework" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="doubts" name="Doubts" fill="#10b981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5">
              <h3 className="text-base font-bold text-slate-900">User Distribution</h3>
              <p className="text-xs text-slate-500 mb-3">Active members & pending applicants</p>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={roleChartData} dataKey="value" innerRadius={48} outerRadius={74} paddingAngle={3}>
                      {roleChartData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-2 mt-2">
                {roleChartData.map((item) => (
                  <div key={item.name} className="flex items-center justify-between text-xs px-2 py-1 rounded-lg bg-slate-50">
                    <span className="flex items-center gap-1.5 text-slate-600">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                      {item.name}
                    </span>
                    <span className="font-bold text-slate-900">{item.value}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Pending Sign-Ups Quick Queue */}
            <Card className="p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Recent Sign-Up Requests</h3>
                  <p className="text-xs text-slate-500">Approve to provision email & password</p>
                </div>
                <button
                  onClick={() => setTab('signups')}
                  className="text-xs font-semibold text-indigo-600 hover:underline"
                >
                  View all ({pendingSignups.length})
                </button>
              </div>
              {pendingSignups.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">No pending sign-up requests right now.</p>
              ) : (
                <div className="space-y-3">
                  {pendingSignups.slice(0, 4).map((req) => (
                    <div
                      key={req.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50/80 border border-slate-100"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-semibold text-slate-900">{req.fullName}</p>
                          <RoleBadge role={req.requestedRole} />
                        </div>
                        <p className="text-xs text-slate-500 truncate mt-0.5">
                          {req.email} · {req.preferredBatchCode || req.linkedStudentEmail || req.gradeOrSubject || 'General'}
                        </p>
                      </div>
                      <button
                        onClick={() => openApproveModal(req)}
                        className="shrink-0 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        Approve & Issue
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Recent System Activity */}
            <Card className="p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Recent Academy Activity</h3>
                  <p className="text-xs text-slate-500">Live log of provisioning, grading & doubts</p>
                </div>
                <Activity className="h-4 w-4 text-slate-400" />
              </div>
              <div className="space-y-3">
                {db.activityLogs.slice(0, 5).map((log) => (
                  <div key={log.id} className="flex items-start gap-3 text-xs">
                    <span className="h-2 w-2 rounded-full bg-indigo-500 mt-1.5 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-slate-800">
                        <span className="font-semibold">{log.actorName}</span> · {log.action}
                      </p>
                      <p className="text-slate-500 truncate">{log.details}</p>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0">{timeAgo(log.createdAt)}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* ---------------- SIGN-UPS QUEUE ---------------- */}
      {tab === 'signups' && (
        <div>
          <SectionHeader
            title="New Sign-Up Requests"
            subtitle="All registrations submitted from the Sign Up page arrive here for Admin review and credential provisioning."
            action={
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search applicants..."
                  className={`${inputCls} pl-9 py-2 w-56`}
                />
              </div>
            }
          />

          <div className="flex flex-wrap gap-2 mb-5">
            {(['pending', 'approved', 'rejected', 'all'] as const).map((f) => {
              const count =
                f === 'all'
                  ? db.signupRequests.length
                  : db.signupRequests.filter((r) => r.status === f).length;
              return (
                <button
                  key={f}
                  onClick={() => setSignupFilter(f)}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize border transition-all ${
                    signupFilter === f
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {f} ({count})
                </button>
              );
            })}
          </div>

          {filteredSignups.length === 0 ? (
            <EmptyState
              icon={<UserPlus className="h-6 w-6" />}
              title="No sign-up requests here"
              description="New applications from students, teachers, and parents submitted via the login page will appear in this queue."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredSignups.map((req) => (
                <Card key={req.id} className="p-5 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={req.fullName} color="#4f46e5" />
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-slate-900 truncate">{req.fullName}</h3>
                          <p className="text-xs text-slate-500 truncate">{req.email}</p>
                        </div>
                      </div>
                      <StatusBadge status={req.status} />
                    </div>

                    <div className="mt-4 flex flex-wrap gap-2">
                      <RoleBadge role={req.requestedRole} />
                      {req.gradeOrSubject && <Badge tone="slate">{req.gradeOrSubject}</Badge>}
                      {req.preferredBatchCode && <Badge tone="indigo">{req.preferredBatchCode}</Badge>}
                      <Badge tone="slate">{req.phone}</Badge>
                    </div>

                    {req.linkedStudentEmail && (
                      <p className="mt-3 text-xs text-slate-600 bg-violet-50 border border-violet-100 rounded-lg px-3 py-1.5">
                        Linked student email: <strong>{req.linkedStudentEmail}</strong>
                      </p>
                    )}

                    {req.message && (
                      <p className="mt-3 text-xs text-slate-600 leading-relaxed bg-slate-50 rounded-lg p-3">
                        “{req.message}”
                      </p>
                    )}

                    {req.status === 'approved' && req.provisionedEmail && (
                      <div className="mt-3 rounded-xl bg-emerald-50 border border-emerald-200 p-3 flex items-center justify-between gap-2">
                        <div className="text-xs text-emerald-900 font-mono min-w-0 truncate">
                          <div>Email: <strong>{req.provisionedEmail}</strong></div>
                          <div>Pass: <strong>{req.provisionedPassword || '••••••••'}</strong></div>
                        </div>
                        <button
                          onClick={() =>
                            handleCopyCredentials(
                              req.provisionedEmail!,
                              req.provisionedPassword || '',
                              req.fullName
                            )
                          }
                          className="shrink-0 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}

                    {req.status === 'rejected' && req.adminNote && (
                      <p className="mt-3 text-xs text-rose-700 bg-rose-50 rounded-lg px-3 py-2">
                        Reason: {req.adminNote}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    <span className="text-[11px] text-slate-400 flex items-center gap-1">
                      <Clock className="h-3 w-3" /> {timeAgo(req.createdAt)}
                    </span>
                    {req.status === 'pending' && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setRejectingReq(req);
                            setRejectNote('');
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                        >
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>
                        <button
                          onClick={() => openApproveModal(req)}
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve & Issue Login
                        </button>
                      </div>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ---------------- TEACHERS ---------------- */}
      {tab === 'teachers' && (
        <div>
          <SectionHeader
            title={`Teachers Directory (${teachers.length})`}
            subtitle="Monitor faculty workload, assigned batches, homework grading, and account credentials."
            action={
              <button onClick={() => openCreateUser('teacher')} className={btnPrimary}>
                <Plus className="h-4 w-4" /> Add Teacher
              </button>
            }
          />
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-5 py-3.5">Teacher</th>
                    <th className="px-5 py-3.5">Specialization & Batches</th>
                    <th className="px-5 py-3.5">Homework</th>
                    <th className="px-5 py-3.5">Doubts</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teachers.map((t) => {
                    const hwCount = db.homework.filter((h) => h.teacherId === t.id).length;
                    const gradedCount = db.submissions.filter((s) => s.gradedBy === t.id).length;
                    const resolvedDoubts = db.doubts.filter((d) => d.teacherId === t.id && d.status === 'resolved').length;
                    return (
                      <tr key={t.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <Avatar name={t.fullName} color={t.avatarColor} />
                            <div>
                              <p className="font-semibold text-slate-900">{t.fullName}</p>
                              <p className="text-xs text-slate-500">{t.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="text-xs font-medium text-slate-800">{t.specialization || 'General'}</p>
                          <div className="flex flex-wrap gap-1 mt-1">
                            {t.batchIds.map((bid) => {
                              const b = db.batches.find((x) => x.id === bid);
                              return b ? <Badge key={bid} tone="indigo">{b.code}</Badge> : null;
                            })}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600">
                          <div><strong>{hwCount}</strong> assigned</div>
                          <div><strong>{gradedCount}</strong> graded</div>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600">
                          <strong>{resolvedDoubts}</strong> resolved
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={t.status} />
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => {
                                setResetTarget(t);
                                setResetPassValue(generatePassword('Teach'));
                              }}
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              Reset Pass
                            </button>
                            <button
                              onClick={() =>
                                updateUserStatus(t.id, t.status === 'active' ? 'suspended' : 'active')
                              }
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              {t.status === 'active' ? 'Suspend' : 'Activate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* ---------------- STUDENTS ---------------- */}
      {tab === 'students' && (
        <div>
          <SectionHeader
            title={`Students Directory (${students.length})`}
            subtitle="Track newly enrolled students, batch assignments, attendance, and homework performance."
            action={
              <button onClick={() => openCreateUser('student')} className={btnPrimary}>
                <Plus className="h-4 w-4" /> Add Student
              </button>
            }
          />
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-5 py-3.5">Student</th>
                    <th className="px-5 py-3.5">Batch & Roll No</th>
                    <th className="px-5 py-3.5">Attendance</th>
                    <th className="px-5 py-3.5">Homework & Score</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((s) => {
                    const stats = getStudentStats(s.id);
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <Avatar name={s.fullName} color={s.avatarColor} />
                            <div>
                              <p className="font-semibold text-slate-900">{s.fullName}</p>
                              <p className="text-xs text-slate-500">{s.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex flex-wrap gap-1">
                            {s.batchIds.map((bid) => {
                              const b = db.batches.find((x) => x.id === bid);
                              return b ? <Badge key={bid} tone="sky">{b.code}</Badge> : null;
                            })}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-1">{s.rollNumber || 'VC-NEW'} · {s.gradeLevel || 'Grade 12'}</p>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className={`text-xs font-bold ${stats.attPct >= 75 ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {stats.attPct}%
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600">
                          <div>{stats.submitted}/{stats.assigned} submitted</div>
                          <div>Avg: <strong>{stats.avgPct > 0 ? `${stats.avgPct}%` : '—'}</strong></div>
                        </td>
                        <td className="px-5 py-3.5">
                          <StatusBadge status={s.status} />
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => {
                                setResetTarget(s);
                                setResetPassValue(generatePassword('Study'));
                              }}
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              Reset Pass
                            </button>
                            <button
                              onClick={() =>
                                updateUserStatus(s.id, s.status === 'active' ? 'suspended' : 'active')
                              }
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                            >
                              {s.status === 'active' ? 'Suspend' : 'Activate'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* ---------------- PARENTS ---------------- */}
      {tab === 'parents' && (
        <div>
          <SectionHeader
            title={`Parents Directory (${parents.length})`}
            subtitle="Manage parent accounts linked to student progress portals."
            action={
              <button onClick={() => openCreateUser('parent')} className={btnPrimary}>
                <Plus className="h-4 w-4" /> Add Parent
              </button>
            }
          />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {parents.map((p) => {
              const children = students.filter((s) => p.linkedStudentIds?.includes(s.id));
              return (
                <Card key={p.id} className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <Avatar name={p.fullName} color={p.avatarColor} />
                      <div>
                        <p className="text-sm font-bold text-slate-900">{p.fullName}</p>
                        <p className="text-xs text-slate-500">{p.email}</p>
                      </div>
                    </div>
                    <StatusBadge status={p.status} />
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-2">
                      Linked Student(s)
                    </p>
                    {children.length === 0 ? (
                      <p className="text-xs text-slate-500">No student linked yet.</p>
                    ) : (
                      <div className="space-y-1.5">
                        {children.map((c) => (
                          <div key={c.id} className="flex items-center justify-between text-xs bg-slate-50 rounded-lg px-3 py-2">
                            <span className="font-semibold text-slate-800">{c.fullName}</span>
                            <span className="text-slate-500">{c.rollNumber}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* ---------------- BATCHES & TIMINGS ---------------- */}
      {tab === 'batches' && (
        <div className="space-y-6">
          <SectionHeader
            title="Batches & Class Timings"
            subtitle="Create batches, assign faculty, manage the master timetable, and review student timing requests."
            action={
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setSBatchId(db.batches[0]?.id ?? '');
                    setSTeacherId(teachers[0]?.id ?? '');
                    setSchModalOpen(true);
                  }}
                  className={btnSecondary}
                >
                  <CalendarClock className="h-4 w-4" /> Add Class Slot
                </button>
                <button
                  onClick={() => {
                    setBTeacherId(teachers[0]?.id ?? '');
                    setBatchModalOpen(true);
                  }}
                  className={btnPrimary}
                >
                  <Plus className="h-4 w-4" /> Create Batch
                </button>
              </div>
            }
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {db.batches.map((b) => {
              const bStudents = students.filter((s) => s.batchIds.includes(b.id));
              const primary = teachers.find((t) => t.id === b.primaryTeacherId);
              return (
                <Card key={b.id} className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Badge tone="indigo">{b.code}</Badge>
                      <h3 className="mt-2 text-base font-bold text-slate-900">{b.name}</h3>
                      <p className="text-xs text-slate-500">{b.gradeLevel} · {b.roomOrLink}</p>
                    </div>
                    <button
                      onClick={() => deleteBatch(b.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                      title="Delete batch"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {b.subjects.map((sub) => (
                      <Badge key={sub} tone="slate">{sub}</Badge>
                    ))}
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                    <span>Lead: <strong>{primary?.fullName || 'Unassigned'}</strong></span>
                    <span><strong>{bStudents.length}</strong>/{b.maxCapacity} students</span>
                  </div>
                </Card>
              );
            })}
          </div>

          {pendingTimingReqs.length > 0 && (
            <Card className="p-5 border-amber-200 bg-amber-50/30">
              <h3 className="text-base font-bold text-slate-900 mb-3">
                Student Timing Change Requests ({pendingTimingReqs.length} pending)
              </h3>
              <div className="space-y-3">
                {pendingTimingReqs.map((tr) => {
                  const st = students.find((s) => s.id === tr.studentId);
                  return (
                    <div
                      key={tr.id}
                      className="rounded-xl bg-white border border-amber-200/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="text-xs space-y-1">
                        <p className="font-bold text-slate-900">
                          {st?.fullName} — {tr.subject}
                        </p>
                        <p className="text-slate-600">
                          <span className="line-through text-slate-400">{tr.currentSlot}</span> →{' '}
                          <strong className="text-indigo-700">{tr.requestedSlot}</strong>
                        </p>
                        <p className="text-slate-500">Reason: {tr.reason}</p>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <button
                          onClick={() => reviewTimingRequest(tr.id, 'rejected', 'Slot conflict with batch schedule.')}
                          className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                        >
                          Reject
                        </button>
                        <button
                          onClick={() => reviewTimingRequest(tr.id, 'approved', 'Timing exception approved by Admin.')}
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          Approve
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          <Card className="overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">Master Timetable</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-3">Day & Time</th>
                    <th className="px-5 py-3">Batch</th>
                    <th className="px-5 py-3">Subject & Topic</th>
                    <th className="px-5 py-3">Teacher</th>
                    <th className="px-5 py-3">Mode</th>
                    <th className="px-5 py-3 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {db.schedules.map((sch) => {
                    const b = db.batches.find((x) => x.id === sch.batchId);
                    const t = teachers.find((x) => x.id === sch.teacherId);
                    return (
                      <tr key={sch.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3 text-xs">
                          <div className="font-semibold text-slate-900">{sch.dayOfWeek}</div>
                          <div className="text-slate-500">
                            {formatTime12(sch.startTime)} – {formatTime12(sch.endTime)}
                          </div>
                        </td>
                        <td className="px-5 py-3"><Badge tone="indigo">{b?.code || '—'}</Badge></td>
                        <td className="px-5 py-3 text-xs">
                          <div className="font-semibold text-slate-900">{sch.subject}</div>
                          <div className="text-slate-500">{sch.topic}</div>
                        </td>
                        <td className="px-5 py-3 text-xs text-slate-700">{t?.fullName || '—'}</td>
                        <td className="px-5 py-3"><Badge tone="slate" className="capitalize">{sch.mode}</Badge></td>
                        <td className="px-5 py-3 text-right">
                          <button
                            onClick={() => deleteSchedule(sch.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* ---------------- OVERSIGHT ---------------- */}
      {tab === 'oversight' && (
        <div className="space-y-6">
          <SectionHeader
            title="Institution Homework & Doubt Oversight"
            subtitle="Monitor every assignment, correction rate, and student doubt session across batches."
          />
          <Card className="p-5">
            <h3 className="text-base font-bold text-slate-900 mb-3">All Homework Assignments</h3>
            <div className="space-y-2.5">
              {db.homework.map((hw) => {
                const b = db.batches.find((x) => x.id === hw.batchId);
                const t = teachers.find((x) => x.id === hw.teacherId);
                const subs = db.submissions.filter((s) => s.homeworkId === hw.id);
                const graded = subs.filter((s) => s.status === 'graded').length;
                return (
                  <div key={hw.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge tone="indigo">{b?.code}</Badge>
                        <Badge tone="sky">{hw.subject}</Badge>
                        <span className="text-sm font-semibold text-slate-900">{hw.title}</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        By {t?.fullName} · Due {formatDate(hw.dueDate)} · Max {hw.maxMarks} marks
                      </p>
                    </div>
                    <div className="text-xs font-semibold text-slate-700 shrink-0">
                      {subs.length} submitted · <span className="text-emerald-600">{graded} graded</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-base font-bold text-slate-900 mb-3">All Doubt Sessions</h3>
            <div className="space-y-2.5">
              {db.doubts.map((d) => {
                const s = students.find((x) => x.id === d.studentId);
                const t = teachers.find((x) => x.id === d.teacherId);
                return (
                  <div key={d.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <StatusBadge status={d.status} />
                        <StatusBadge status={d.priority} />
                        <span className="text-sm font-semibold text-slate-900">{d.topic}</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        Student: {s?.fullName} · {d.subject} · Assigned to: {t?.fullName || 'Unassigned'}
                      </p>
                    </div>
                    <span className="text-xs text-slate-400">{timeAgo(d.createdAt)}</span>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      {/* ---------------- CREDENTIALS VAULT ---------------- */}
      {tab === 'credentials' && (
        <div>
          <SectionHeader
            title="Provisioned Credentials Vault"
            subtitle="All email addresses & passwords issued by Admin for Teachers, Students, and Parents. (Local demo mode—in Supabase production passwords live securely as bcrypt hashes inside auth.users.)"
          />
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase">
                  <tr>
                    <th className="px-5 py-3.5">User</th>
                    <th className="px-5 py-3.5">Role</th>
                    <th className="px-5 py-3.5">Login Email</th>
                    <th className="px-5 py-3.5">Password</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {db.users.map((u) => {
                    const shown = Boolean(revealedIds[u.id]);
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="px-5 py-3 font-semibold text-slate-900 text-xs">{u.fullName}</td>
                        <td className="px-5 py-3"><RoleBadge role={u.role} /></td>
                        <td className="px-5 py-3 font-mono text-xs text-slate-700">{u.email}</td>
                        <td className="px-5 py-3 font-mono text-xs text-slate-800">
                          {shown ? u.password : '••••••••••'}
                        </td>
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex gap-1.5">
                            <button
                              onClick={() => setRevealedIds((p) => ({ ...p, [u.id]: !p[u.id] }))}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                              title={shown ? 'Hide password' : 'Show password'}
                            >
                              {shown ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                            </button>
                            <button
                              onClick={() => handleCopyCredentials(u.email, u.password || '', u.fullName)}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                              title="Copy credentials"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* ---------------- ANNOUNCEMENTS & LOGS ---------------- */}
      {tab === 'announcements' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-5">
            <Card className="p-5">
              <h3 className="text-base font-bold text-slate-900 mb-3">Broadcast Announcement</h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  createAnnouncement({
                    title: annTitle,
                    content: annBody,
                    audience: annAudience,
                    batchId: annAudience === 'batch' ? annBatchId : undefined,
                    priority: annPriority,
                  });
                  setAnnTitle('');
                  setAnnBody('');
                }}
                className="space-y-3"
              >
                <div>
                  <label className={labelCls}>Title</label>
                  <input required value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} className={inputCls} placeholder="e.g. Exam Schedule Update" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Audience</label>
                    <select value={annAudience} onChange={(e) => setAnnAudience(e.target.value as typeof annAudience)} className={inputCls}>
                      <option value="all">Everyone</option>
                      <option value="students">Students Only</option>
                      <option value="teachers">Teachers Only</option>
                      <option value="parents">Parents Only</option>
                      <option value="batch">Specific Batch</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Priority</label>
                    <select value={annPriority} onChange={(e) => setAnnPriority(e.target.value as typeof annPriority)} className={inputCls}>
                      <option value="normal">Normal</option>
                      <option value="important">Important</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                </div>
                {annAudience === 'batch' && (
                  <select value={annBatchId} onChange={(e) => setAnnBatchId(e.target.value)} className={inputCls}>
                    {db.batches.map((b) => (
                      <option key={b.id} value={b.id}>{b.code} — {b.name}</option>
                    ))}
                  </select>
                )}
                <div>
                  <label className={labelCls}>Message</label>
                  <textarea required rows={3} value={annBody} onChange={(e) => setAnnBody(e.target.value)} className={inputCls} placeholder="Write announcement details..." />
                </div>
                <button type="submit" className={btnPrimary}>Publish Announcement</button>
              </form>
            </Card>

            <Card className="p-5">
              <h3 className="text-base font-bold text-slate-900 mb-3">Parent Inquiries</h3>
              {db.parentMessages.map((pm) => {
                const p = parents.find((x) => x.id === pm.parentId);
                return (
                  <div key={pm.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 mb-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-slate-900">{pm.subject}</p>
                      <StatusBadge status={pm.status} />
                    </div>
                    <p className="text-xs text-slate-600">From {p?.fullName}: {pm.message}</p>
                    {pm.reply ? (
                      <p className="text-xs text-emerald-800 bg-emerald-50 rounded-lg p-2">Reply: {pm.reply}</p>
                    ) : (
                      <div className="flex gap-2">
                        <input
                          className={`${inputCls} py-1.5 text-xs`}
                          placeholder="Write reply..."
                          value={replyDrafts[pm.id] ?? ''}
                          onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [pm.id]: e.target.value }))}
                        />
                        <button
                          onClick={() => {
                            if (!replyDrafts[pm.id]?.trim()) return;
                            replyParentMessage(pm.id, replyDrafts[pm.id].trim());
                          }}
                          className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          Send
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </Card>
          </div>

          <Card className="p-5 h-fit">
            <h3 className="text-base font-bold text-slate-900 mb-3">System Audit Log</h3>
            <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
              {db.activityLogs.map((log) => (
                <div key={log.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900">{log.action}</span>
                    <span className="text-[11px] text-slate-400">{timeAgo(log.createdAt)}</span>
                  </div>
                  <p className="text-slate-600 mt-0.5">{log.details}</p>
                  <p className="text-[11px] text-slate-400 mt-1">Actor: {log.actorName}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* ---------------- MODALS ---------------- */}
      <Modal
        open={Boolean(approvingReq)}
        onClose={() => setApprovingReq(null)}
        title="Approve & Provision Credentials"
        subtitle={approvingReq ? `Assign login email, password & access for ${approvingReq.fullName} (${approvingReq.requestedRole}).` : ''}
      >
        {approvingReq && (
          <form onSubmit={confirmApprove} className="space-y-4">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
              <div><strong>Applicant:</strong> {approvingReq.fullName} ({approvingReq.phone})</div>
              <div><strong>Contact Email:</strong> {approvingReq.email}</div>
              <div><strong>Requested Role:</strong> <span className="capitalize">{approvingReq.requestedRole}</span></div>
            </div>

            <div>
              <label className={labelCls}>Issued Login Email Address *</label>
              <input type="email" required value={issuedEmail} onChange={(e) => setIssuedEmail(e.target.value)} className={inputCls} />
            </div>

            <div>
              <label className={labelCls}>Issued Password *</label>
              <div className="flex gap-2">
                <input type="text" required value={issuedPassword} onChange={(e) => setIssuedPassword(e.target.value)} className={`${inputCls} font-mono`} />
                <button
                  type="button"
                  onClick={() => setIssuedPassword(generatePassword(approvingReq.requestedRole === 'teacher' ? 'Teach' : 'Study'))}
                  className={btnSecondary}
                  title="Generate strong password"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
              </div>
            </div>

            {approvingReq.requestedRole === 'parent' ? (
              <div>
                <label className={labelCls}>Link to Student Account</label>
                <select value={assignStudentId} onChange={(e) => setAssignStudentId(e.target.value)} className={inputCls}>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>{s.fullName} ({s.email})</option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className={labelCls}>Assign Batch</label>
                <select value={assignBatchId} onChange={(e) => setAssignBatchId(e.target.value)} className={inputCls}>
                  {db.batches.map((b) => (
                    <option key={b.id} value={b.id}>{b.code} — {b.name}</option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className={labelCls}>Admin Note</label>
              <input value={approveNote} onChange={(e) => setApproveNote(e.target.value)} className={inputCls} />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setApprovingReq(null)} className={btnSecondary}>Cancel</button>
              <button type="submit" className={btnPrimary}>Approve & Issue Credentials</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(rejectingReq)} onClose={() => setRejectingReq(null)} title="Reject Sign-Up Request">
        <form onSubmit={confirmReject} className="space-y-4">
          <p className="text-sm text-slate-600">
            Provide a reason for declining <strong>{rejectingReq?.fullName}</strong>’s application:
          </p>
          <textarea required rows={3} value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} className={inputCls} placeholder="e.g. Batch currently at full capacity." />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRejectingReq(null)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnDanger}>Confirm Rejection</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(createUserRole)}
        onClose={() => setCreateUserRole(null)}
        title={`Provision New ${createUserRole ? createUserRole.charAt(0).toUpperCase() + createUserRole.slice(1) : ''} Account`}
        subtitle="Create email and password credentials directly as Administrator."
      >
        <form onSubmit={submitCreateUser} className="space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Full Name *</label>
              <input required value={newUserName} onChange={(e) => setNewUserName(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Phone *</label>
              <input required value={newUserPhone} onChange={(e) => setNewUserPhone(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Assigned Email Address *</label>
            <input type="email" required value={newUserEmail} onChange={(e) => setNewUserEmail(e.target.value)} className={inputCls} placeholder="user@vidyacore.edu" />
          </div>
          <div>
            <label className={labelCls}>Assigned Password *</label>
            <div className="flex gap-2">
              <input required value={newUserPassword} onChange={(e) => setNewUserPassword(e.target.value)} className={`${inputCls} font-mono`} />
              <button type="button" onClick={() => setNewUserPassword(generatePassword('VC'))} className={btnSecondary}>
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
          </div>
          {createUserRole !== 'parent' && (
            <>
              <div>
                <label className={labelCls}>{createUserRole === 'teacher' ? 'Subject Specialization' : 'Grade Level'}</label>
                <input value={newUserExtra} onChange={(e) => setNewUserExtra(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>Assign Batches</label>
                <div className="flex flex-wrap gap-2">
                  {db.batches.map((b) => {
                    const checked = newUserBatchIds.includes(b.id);
                    return (
                      <button
                        type="button"
                        key={b.id}
                        onClick={() =>
                          setNewUserBatchIds((prev) =>
                            checked ? prev.filter((id) => id !== b.id) : [...prev, b.id]
                          )
                        }
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold border ${
                          checked ? 'bg-indigo-50 border-indigo-500 text-indigo-700' : 'bg-white border-slate-200 text-slate-600'
                        }`}
                      >
                        {b.code}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
          {createUserRole === 'parent' && (
            <div>
              <label className={labelCls}>Link Student</label>
              <select
                value={newUserLinkedIds[0] ?? ''}
                onChange={(e) => setNewUserLinkedIds(e.target.value ? [e.target.value] : [])}
                className={inputCls}
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>{s.fullName} ({s.rollNumber})</option>
                ))}
              </select>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCreateUserRole(null)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Create Account</button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(resetTarget)} onClose={() => setResetTarget(null)} title={`Reset Password — ${resetTarget?.fullName}`}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!resetTarget) return;
            resetUserPassword(resetTarget.id, resetPassValue);
            setLastIssued({
              name: resetTarget.fullName,
              role: resetTarget.role,
              email: resetTarget.email,
              password: resetPassValue,
            });
            setResetTarget(null);
          }}
          className="space-y-4"
        >
          <p className="text-xs text-slate-500">Account email: <strong>{resetTarget?.email}</strong></p>
          <div className="flex gap-2">
            <input required value={resetPassValue} onChange={(e) => setResetPassValue(e.target.value)} className={`${inputCls} font-mono`} />
            <button type="button" onClick={() => setResetPassValue(generatePassword('Reset'))} className={btnSecondary}>
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setResetTarget(null)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Update Password</button>
          </div>
        </form>
      </Modal>

      <Modal open={batchModalOpen} onClose={() => setBatchModalOpen(false)} title="Create New Batch">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createBatch({
              code: bCode.toUpperCase().trim(),
              name: bName.trim(),
              gradeLevel: bGrade,
              academicYear: '2026-27',
              subjects: bSubjects.split(',').map((s) => s.trim()).filter(Boolean),
              primaryTeacherId: bTeacherId,
              teacherIds: bTeacherId ? [bTeacherId] : [],
              roomOrLink: bRoom,
              maxCapacity: bCap,
            });
            setBatchModalOpen(false);
            setBCode('');
            setBName('');
          }}
          className="space-y-3.5"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Batch Code *</label>
              <input required value={bCode} onChange={(e) => setBCode(e.target.value)} placeholder="NEET-2026-B" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Grade Level *</label>
              <input required value={bGrade} onChange={(e) => setBGrade(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Batch Name *</label>
            <input required value={bName} onChange={(e) => setBName(e.target.value)} placeholder="NEET Biology Intensive" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Subjects (comma separated)</label>
            <input value={bSubjects} onChange={(e) => setBSubjects(e.target.value)} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Lead Teacher</label>
              <select value={bTeacherId} onChange={(e) => setBTeacherId(e.target.value)} className={inputCls}>
                {teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Max Capacity</label>
              <input type="number" min={5} max={200} value={bCap} onChange={(e) => setBCap(Number(e.target.value))} className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Room / Meeting Link</label>
            <input value={bRoom} onChange={(e) => setBRoom(e.target.value)} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setBatchModalOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Create Batch</button>
          </div>
        </form>
      </Modal>

      <Modal open={schModalOpen} onClose={() => setSchModalOpen(false)} title="Add Class Schedule Slot">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createSchedule({
              batchId: sBatchId,
              teacherId: sTeacherId,
              subject: sSubject,
              topic: sTopic || `${sSubject} Lecture`,
              dayOfWeek: sDay,
              startTime: sStart,
              endTime: sEnd,
              roomOrLink: sRoom,
              mode: sMode,
            });
            setSchModalOpen(false);
            setSTopic('');
          }}
          className="space-y-3.5"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Batch</label>
              <select value={sBatchId} onChange={(e) => setSBatchId(e.target.value)} className={inputCls}>
                {db.batches.map((b) => <option key={b.id} value={b.id}>{b.code}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Teacher</label>
              <select value={sTeacherId} onChange={(e) => setSTeacherId(e.target.value)} className={inputCls}>
                {teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Subject</label>
              <input required value={sSubject} onChange={(e) => setSSubject(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Day</label>
              <select value={sDay} onChange={(e) => setSDay(e.target.value as DayOfWeek)} className={inputCls}>
                {DAYS_ORDER.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Start</label>
              <input type="time" required value={sStart} onChange={(e) => setSStart(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>End</label>
              <input type="time" required value={sEnd} onChange={(e) => setSEnd(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Mode</label>
              <select value={sMode} onChange={(e) => setSMode(e.target.value as typeof sMode)} className={inputCls}>
                <option value="offline">Offline</option>
                <option value="online">Online</option>
                <option value="hybrid">Hybrid</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>Topic</label>
            <input value={sTopic} onChange={(e) => setSTopic(e.target.value)} placeholder="e.g. Organic Reaction Mechanisms" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Room / Link</label>
            <input value={sRoom} onChange={(e) => setSRoom(e.target.value)} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setSchModalOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Add Class Slot</button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
};
