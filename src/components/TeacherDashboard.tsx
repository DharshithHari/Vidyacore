import React, { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  Users,
  MessageSquareMore,
  CalendarClock,
  Megaphone,
  Plus,
  CheckCircle2,
  Trash2,
  CalendarCheck,
  Video,
  FileCheck2,
  Send,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Layout, type NavItem } from './Layout';
import { useApp } from '../context/AppContext';
import {
  Avatar,
  Badge,
  Card,
  EmptyState,
  Modal,
  SectionHeader,
  StatCard,
  StatusBadge,
  btnPrimary,
  btnSecondary,
  inputCls,
  labelCls,
} from './ui';
import {
  computeLetterGrade,
  DAYS_ORDER,
  formatDate,
  formatTime12,
  offsetDateISO,
  timeAgo,
  todayISO,
} from '../lib/utils';
import type { AttendanceStatus, DayOfWeek, DoubtSession, Homework } from '../types';

export const TeacherDashboard: React.FC = () => {
  const {
    db,
    currentUser,
    createHomework,
    deleteHomework,
    gradeSubmission,
    scheduleDoubt,
    resolveDoubt,
    createSchedule,
    reviewTimingRequest,
    markAttendanceBatch,
    createAnnouncement,
    replyParentMessage,
  } = useApp();

  const [tab, setTab] = useState('overview');

  // Assign Homework modal
  const [hwModalOpen, setHwModalOpen] = useState(false);
  const [hwBatchId, setHwBatchId] = useState('');
  const [hwSubject, setHwSubject] = useState('');
  const [hwTitle, setHwTitle] = useState('');
  const [hwDesc, setHwDesc] = useState('');
  const [hwInstructions, setHwInstructions] = useState('');
  const [hwMaxMarks, setHwMaxMarks] = useState(40);
  const [hwDueDate, setHwDueDate] = useState(offsetDateISO(5));

  // Grade / Correct homework modal
  const [selectedHw, setSelectedHw] = useState<Homework | null>(null);
  const [gradeTargetStudentId, setGradeTargetStudentId] = useState<string | null>(null);
  const [gradeMarks, setGradeMarks] = useState(0);
  const [gradeFeedback, setGradeFeedback] = useState('');
  const [gradeCorrections, setGradeCorrections] = useState('');
  const [gradeStatus, setGradeStatus] = useState<'graded' | 'revision_requested'>('graded');

  // Doubt modal
  const [activeDoubt, setActiveDoubt] = useState<DoubtSession | null>(null);
  const [doubtMode, setDoubtMode] = useState<'schedule' | 'resolve'>('resolve');
  const [doubtWhen, setDoubtWhen] = useState('');
  const [doubtLink, setDoubtLink] = useState('https://meet.vidyacore.edu/doubt-session');
  const [doubtAnswer, setDoubtAnswer] = useState('');

  // Attendance form
  const [attBatchId, setAttBatchId] = useState('');
  const [attSubject, setAttSubject] = useState('');
  const [attDate, setAttDate] = useState(todayISO());
  const [attMap, setAttMap] = useState<Record<string, AttendanceStatus>>({});

  // Class schedule modal
  const [schModalOpen, setSchModalOpen] = useState(false);
  const [sBatchId, setSBatchId] = useState('');
  const [sSubject, setSSubject] = useState('');
  const [sTopic, setSTopic] = useState('');
  const [sDay, setSDay] = useState<DayOfWeek>('Thursday');
  const [sStart, setSStart] = useState('16:00');
  const [sEnd, setSEnd] = useState('17:30');
  const [sRoom, setSRoom] = useState('https://meet.vidyacore.edu/class');
  const [sMode, setSMode] = useState<'offline' | 'online' | 'hybrid'>('hybrid');

  // Announcements & replies
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annBatchId, setAnnBatchId] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  if (!currentUser) return null;

  const myBatches = useMemo(
    () =>
      db.batches.filter(
        (b) =>
          currentUser.batchIds.includes(b.id) ||
          b.primaryTeacherId === currentUser.id ||
          b.teacherIds.includes(currentUser.id)
      ),
    [db.batches, currentUser]
  );

  const myBatchIds = useMemo(() => myBatches.map((b) => b.id), [myBatches]);

  const myStudents = useMemo(
    () => db.users.filter((u) => u.role === 'student' && u.batchIds.some((id) => myBatchIds.includes(id))),
    [db.users, myBatchIds]
  );

  const myHomework = useMemo(
    () => db.homework.filter((h) => myBatchIds.includes(h.batchId)),
    [db.homework, myBatchIds]
  );

  const pendingCorrections = useMemo(
    () =>
      db.submissions.filter(
        (s) => s.status === 'submitted' && myHomework.some((h) => h.id === s.homeworkId)
      ),
    [db.submissions, myHomework]
  );

  const myDoubts = useMemo(
    () => db.doubts.filter((d) => myBatchIds.includes(d.batchId)),
    [db.doubts, myBatchIds]
  );
  const openDoubts = myDoubts.filter((d) => d.status === 'pending' || d.status === 'scheduled');

  const mySchedules = useMemo(
    () => db.schedules.filter((s) => myBatchIds.includes(s.batchId)),
    [db.schedules, myBatchIds]
  );

  const myTimingReqs = useMemo(
    () => db.timingRequests.filter((tr) => myBatchIds.includes(tr.batchId) && tr.status === 'pending'),
    [db.timingRequests, myBatchIds]
  );

  const myParentMessages = useMemo(
    () => db.parentMessages.filter((pm) => pm.recipientId === currentUser.id),
    [db.parentMessages, currentUser.id]
  );

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'homework', label: 'Homework & Grading', icon: <ClipboardList className="h-4 w-4" />, badge: pendingCorrections.length },
    { id: 'batches', label: 'My Batches & Students', icon: <Users className="h-4 w-4" /> },
    { id: 'doubts', label: 'Doubt Queue', icon: <MessageSquareMore className="h-4 w-4" />, badge: openDoubts.length },
    { id: 'schedule', label: 'Timings & Attendance', icon: <CalendarClock className="h-4 w-4" />, badge: myTimingReqs.length },
    { id: 'notices', label: 'Notices & Parents', icon: <Megaphone className="h-4 w-4" /> },
  ];

  const batchChart = myBatches.map((b) => {
    const bHwIds = db.homework.filter((h) => h.batchId === b.id).map((h) => h.id);
    const graded = db.submissions.filter((s) => bHwIds.includes(s.homeworkId) && s.status === 'graded');
    const avg = graded.length
      ? Math.round(
          graded.reduce((acc, s) => {
            const hw = db.homework.find((h) => h.id === s.homeworkId);
            return acc + ((s.marksObtained ?? 0) / (hw?.maxMarks || 100)) * 100;
          }, 0) / graded.length
        )
      : 0;
    return { name: b.code, avgScore: avg, submissions: db.submissions.filter((s) => bHwIds.includes(s.homeworkId)).length };
  });

  const openNewHomeworkModal = () => {
    setHwBatchId(myBatches[0]?.id ?? '');
    setHwSubject(currentUser.specialization || myBatches[0]?.subjects[0] || 'Mathematics');
    setHwTitle('');
    setHwDesc('');
    setHwInstructions('');
    setHwMaxMarks(40);
    setHwDueDate(offsetDateISO(5));
    setHwModalOpen(true);
  };

  const openGradingForStudent = (hw: Homework, studentId: string) => {
    const existing = db.submissions.find((s) => s.homeworkId === hw.id && s.studentId === studentId);
    setSelectedHw(hw);
    setGradeTargetStudentId(studentId);
    setGradeMarks(existing?.marksObtained ?? Math.round(hw.maxMarks * 0.8));
    setGradeFeedback(existing?.feedback ?? '');
    setGradeCorrections(existing?.corrections ?? '');
    setGradeStatus('graded');
  };

  const handleSaveGrade = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedHw || !gradeTargetStudentId) return;
    const existing = db.submissions.find((s) => s.homeworkId === selectedHw.id && s.studentId === gradeTargetStudentId);
    gradeSubmission({
      submissionId: existing?.id,
      homeworkId: selectedHw.id,
      studentId: gradeTargetStudentId,
      marksObtained: Math.min(Math.max(0, Number(gradeMarks)), selectedHw.maxMarks),
      feedback: gradeFeedback.trim(),
      corrections: gradeCorrections.trim(),
      status: gradeStatus,
    });
    setGradeTargetStudentId(null);
  };

  const activeAttBatchId = attBatchId || myBatches[0]?.id || '';
  const activeAttStudents = myStudents.filter((s) => s.batchIds.includes(activeAttBatchId));

  const titles: Record<string, string> = {
    overview: 'Teacher Workspace',
    homework: 'Assign & Correct Homework',
    batches: 'My Batches & Student Roster',
    doubts: 'Doubt Solving Queue',
    schedule: 'Class Timings & Attendance',
    notices: 'Batch Notices & Parent Messages',
  };

  return (
    <Layout navItems={navItems} activeTab={tab} onSelectTab={setTab} title={titles[tab]}>
      {/* ---------------- OVERVIEW ---------------- */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-sky-600 to-indigo-600 p-6 text-white shadow-sm">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-100">
                {currentUser.specialization || 'Faculty Member'}
              </p>
              <h2 className="mt-1 text-2xl font-bold">Welcome back, {currentUser.fullName}</h2>
              <p className="mt-1 text-sm text-sky-100/90">
                You have {pendingCorrections.length} homework submission{pendingCorrections.length === 1 ? '' : 's'} waiting for correction and {openDoubts.length} open doubt{openDoubts.length === 1 ? '' : 's'}.
              </p>
            </div>
            <button
              onClick={openNewHomeworkModal}
              className="shrink-0 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 transition-colors"
            >
              <Plus className="h-4 w-4" /> Assign Homework
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="My Batches" value={myBatches.length} subtitle={`${myStudents.length} enrolled students`} icon={<Users className="h-5 w-5" />} accent="indigo" onClick={() => setTab('batches')} />
            <StatCard label="Pending Corrections" value={pendingCorrections.length} subtitle="Ready to review & grade" icon={<FileCheck2 className="h-5 w-5" />} accent="amber" onClick={() => setTab('homework')} />
            <StatCard label="Open Doubts" value={openDoubts.length} subtitle={`${myDoubts.filter((d) => d.status === 'resolved').length} resolved`} icon={<MessageSquareMore className="h-5 w-5" />} accent="violet" onClick={() => setTab('doubts')} />
            <StatCard label="Weekly Classes" value={mySchedules.length} subtitle={`${myTimingReqs.length} timing request(s)`} icon={<CalendarClock className="h-5 w-5" />} accent="sky" onClick={() => setTab('schedule')} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <Card className="lg:col-span-2 p-5">
              <h3 className="text-base font-bold text-slate-900">Batch Performance Snapshot</h3>
              <p className="text-xs text-slate-500 mb-4">Average corrected score (%) across your batches</p>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={batchChart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                    <Bar dataKey="avgScore" name="Avg Score %" fill="#0ea5e9" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="p-5">
              <h3 className="text-base font-bold text-slate-900 mb-3">Awaiting Grading</h3>
              {pendingCorrections.length === 0 ? (
                <p className="text-xs text-slate-500 py-8 text-center">All submitted homework has been graded!</p>
              ) : (
                <div className="space-y-3">
                  {pendingCorrections.slice(0, 4).map((sub) => {
                    const hw = myHomework.find((h) => h.id === sub.homeworkId);
                    const st = myStudents.find((s) => s.id === sub.studentId);
                    return (
                      <div key={sub.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                        <p className="text-xs font-bold text-slate-900">{st?.fullName}</p>
                        <p className="text-[11px] text-slate-500 truncate">{hw?.title}</p>
                        <button
                          onClick={() => hw && openGradingForStudent(hw, sub.studentId)}
                          className="mt-2 rounded-lg bg-indigo-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                        >
                          Correct Now
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* ---------------- HOMEWORK & GRADING ---------------- */}
      {tab === 'homework' && (
        <div className="space-y-5">
          <SectionHeader
            title="Homework & Corrections"
            subtitle="Assign homework to students in your batches and grade submissions with marks & detailed feedback."
            action={
              <button onClick={openNewHomeworkModal} className={btnPrimary}>
                <Plus className="h-4 w-4" /> Assign New Homework
              </button>
            }
          />

          {myHomework.length === 0 ? (
            <EmptyState
              icon={<ClipboardList className="h-6 w-6" />}
              title="No homework assigned yet"
              description="Click 'Assign New Homework' to send an assignment to students in your batches."
            />
          ) : (
            <div className="space-y-4">
              {myHomework.map((hw) => {
                const batch = myBatches.find((b) => b.id === hw.batchId);
                const batchStudents = myStudents.filter((s) => s.batchIds.includes(hw.batchId));
                const subs = db.submissions.filter((s) => s.homeworkId === hw.id);
                const gradedCount = subs.filter((s) => s.status === 'graded').length;
                const isOpen = selectedHw?.id === hw.id;

                return (
                  <Card key={hw.id} className="overflow-hidden">
                    <div className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone="indigo">{batch?.code}</Badge>
                          <Badge tone="sky">{hw.subject}</Badge>
                          <Badge tone="slate">Max {hw.maxMarks} marks</Badge>
                          <Badge tone="amber">Due {formatDate(hw.dueDate)}</Badge>
                        </div>
                        <h3 className="mt-2 text-base font-bold text-slate-900">{hw.title}</h3>
                        <p className="mt-1 text-xs text-slate-600 leading-relaxed">{hw.description}</p>
                      </div>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <div className="text-right text-xs mr-2">
                          <div className="font-bold text-slate-900">
                            {subs.length} / {batchStudents.length} submitted
                          </div>
                          <div className="text-emerald-600 font-semibold">{gradedCount} graded</div>
                        </div>
                        <button
                          onClick={() => setSelectedHw(isOpen ? null : hw)}
                          className={isOpen ? btnSecondary : btnPrimary}
                        >
                          {isOpen ? 'Hide Roster' : 'Review & Correct'}
                        </button>
                        <button
                          onClick={() => deleteHomework(hw.id)}
                          className="rounded-xl border border-slate-200 p-2.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                          title="Delete homework"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="border-t border-slate-100 bg-slate-50/70 p-4 space-y-2.5">
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 px-1">
                          Student Submissions ({batch?.code})
                        </p>
                        {batchStudents.map((st) => {
                          const sub = subs.find((s) => s.studentId === st.id);
                          return (
                            <div
                              key={st.id}
                              className="rounded-xl bg-white border border-slate-200/80 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="flex items-start gap-3 min-w-0">
                                <Avatar name={st.fullName} color={st.avatarColor} size="sm" />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-sm font-semibold text-slate-900">{st.fullName}</span>
                                    <StatusBadge status={sub?.status ?? 'pending'} />
                                    {sub?.marksObtained !== undefined && (
                                      <Badge tone="emerald">
                                        {sub.marksObtained}/{hw.maxMarks} ({sub.gradeLetter})
                                      </Badge>
                                    )}
                                  </div>
                                  {sub ? (
                                    <p className="text-xs text-slate-600 mt-1 line-clamp-2">{sub.answerText}</p>
                                  ) : (
                                    <p className="text-xs text-slate-400 mt-0.5 italic">Not submitted yet</p>
                                  )}
                                  {sub?.feedback && (
                                    <p className="text-[11px] text-emerald-700 mt-1">Feedback: {sub.feedback}</p>
                                  )}
                                </div>
                              </div>
                              <button
                                onClick={() => openGradingForStudent(hw, st.id)}
                                className="shrink-0 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                              >
                                {sub?.status === 'graded' ? 'Edit Grade' : 'Grade / Correct'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ---------------- BATCHES & STUDENTS ---------------- */}
      {tab === 'batches' && (
        <div className="space-y-6">
          <SectionHeader title="My Batches & Students" subtitle="Monitor every student enrolled in your assigned batches." />
          {myBatches.map((b) => {
            const roster = myStudents.filter((s) => s.batchIds.includes(b.id));
            return (
              <Card key={b.id} className="overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge tone="indigo">{b.code}</Badge>
                      <h3 className="text-base font-bold text-slate-900">{b.name}</h3>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{b.gradeLevel} · {b.roomOrLink}</p>
                  </div>
                  <span className="text-xs font-semibold text-slate-600">{roster.length} students</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase">
                      <tr>
                        <th className="px-5 py-3">Student</th>
                        <th className="px-5 py-3">Roll No</th>
                        <th className="px-5 py-3">Attendance</th>
                        <th className="px-5 py-3">HW Submitted</th>
                        <th className="px-5 py-3">Avg Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {roster.map((st) => {
                        const att = db.attendance.filter((a) => a.studentId === st.id && a.batchId === b.id);
                        const attPct = att.length
                          ? Math.round((att.filter((a) => a.status === 'present' || a.status === 'late').length / att.length) * 100)
                          : 100;
                        const bHw = db.homework.filter((h) => h.batchId === b.id);
                        const subs = db.submissions.filter((s) => s.studentId === st.id && bHw.some((h) => h.id === s.homeworkId));
                        const graded = subs.filter((s) => s.status === 'graded' && s.marksObtained !== undefined);
                        const avg = graded.length
                          ? Math.round(
                              graded.reduce((acc, s) => {
                                const h = bHw.find((x) => x.id === s.homeworkId);
                                return acc + ((s.marksObtained ?? 0) / (h?.maxMarks || 100)) * 100;
                              }, 0) / graded.length
                            )
                          : 0;
                        return (
                          <tr key={st.id} className="hover:bg-slate-50/70">
                            <td className="px-5 py-3">
                              <div className="flex items-center gap-2.5">
                                <Avatar name={st.fullName} color={st.avatarColor} size="sm" />
                                <div>
                                  <p className="font-semibold text-slate-900 text-xs">{st.fullName}</p>
                                  <p className="text-[11px] text-slate-500">{st.email}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-5 py-3 text-xs text-slate-600">{st.rollNumber || '—'}</td>
                            <td className="px-5 py-3 text-xs font-bold text-emerald-600">{attPct}%</td>
                            <td className="px-5 py-3 text-xs text-slate-700">{subs.length} / {bHw.length}</td>
                            <td className="px-5 py-3 text-xs font-bold text-slate-900">{avg > 0 ? `${avg}%` : '—'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* ---------------- DOUBT QUEUE ---------------- */}
      {tab === 'doubts' && (
        <div>
          <SectionHeader title="Student Doubt Queue" subtitle="Schedule live doubt-solving sessions or send detailed written answers." />
          {myDoubts.length === 0 ? (
            <EmptyState icon={<MessageSquareMore className="h-6 w-6" />} title="No doubts pending" description="Students from your batches haven’t posted any doubts yet." />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myDoubts.map((d) => {
                const st = myStudents.find((s) => s.id === d.studentId);
                return (
                  <Card key={d.id} className="p-5 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <StatusBadge status={d.status} />
                          <StatusBadge status={d.priority} />
                          <Badge tone="sky">{d.subject}</Badge>
                        </div>
                        <span className="text-[11px] text-slate-400">{timeAgo(d.createdAt)}</span>
                      </div>
                      <h3 className="mt-3 text-sm font-bold text-slate-900">{d.topic}</h3>
                      <p className="mt-1 text-xs text-slate-600 leading-relaxed">{d.question}</p>
                      <p className="mt-2 text-[11px] text-slate-500">
                        Asked by <strong>{st?.fullName}</strong> · Preferred slot: <strong>{d.preferredSlot}</strong>
                      </p>
                      {d.teacherAnswer && (
                        <div className="mt-3 rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-900">
                          <strong>Your Solution:</strong> {d.teacherAnswer}
                        </div>
                      )}
                      {d.meetingLink && d.status === 'scheduled' && (
                        <div className="mt-3 rounded-xl bg-sky-50 border border-sky-200 p-2.5 text-xs text-sky-900 flex items-center gap-2">
                          <Video className="h-4 w-4 shrink-0" />
                          <span className="truncate">{d.meetingLink}</span>
                        </div>
                      )}
                    </div>
                    {d.status !== 'resolved' && (
                      <div className="flex gap-2 pt-3 border-t border-slate-100">
                        <button
                          onClick={() => {
                            setActiveDoubt(d);
                            setDoubtMode('schedule');
                            setDoubtWhen(new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 16));
                          }}
                          className={`${btnSecondary} flex-1 py-2 text-xs`}
                        >
                          <Video className="h-3.5 w-3.5" /> Schedule Session
                        </button>
                        <button
                          onClick={() => {
                            setActiveDoubt(d);
                            setDoubtMode('resolve');
                            setDoubtAnswer('');
                          }}
                          className={`${btnPrimary} flex-1 py-2 text-xs`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Answer & Resolve
                        </button>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ---------------- TIMINGS & ATTENDANCE ---------------- */}
      {tab === 'schedule' && (
        <div className="space-y-6">
          <SectionHeader
            title="Class Timings & Attendance"
            subtitle="Manage your batch schedule, review student timing change requests, and take attendance."
            action={
              <button
                onClick={() => {
                  setSBatchId(myBatches[0]?.id ?? '');
                  setSSubject(currentUser.specialization || 'Mathematics');
                  setSchModalOpen(true);
                }}
                className={btnPrimary}
              >
                <Plus className="h-4 w-4" /> Add Class Slot
              </button>
            }
          />

          {/* Mark Attendance */}
          <Card className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <CalendarCheck className="h-5 w-5 text-indigo-600" />
              <h3 className="text-base font-bold text-slate-900">Mark Batch Attendance</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
              <select
                value={activeAttBatchId}
                onChange={(e) => setAttBatchId(e.target.value)}
                className={inputCls}
              >
                {myBatches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
              </select>
              <input
                value={attSubject || currentUser.specialization || 'Mathematics'}
                onChange={(e) => setAttSubject(e.target.value)}
                placeholder="Subject"
                className={inputCls}
              />
              <input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} className={inputCls} />
            </div>
            <div className="space-y-2 mb-4">
              {activeAttStudents.map((st) => {
                const status = attMap[st.id] ?? 'present';
                return (
                  <div key={st.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={st.fullName} color={st.avatarColor} size="sm" />
                      <span className="text-sm font-semibold text-slate-900">{st.fullName}</span>
                    </div>
                    <div className="flex gap-1.5">
                      {(['present', 'absent', 'late', 'excused'] as AttendanceStatus[]).map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setAttMap((p) => ({ ...p, [st.id]: opt }))}
                          className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize border transition-all ${
                            status === opt
                              ? opt === 'present'
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : opt === 'absent'
                                  ? 'bg-rose-600 border-rose-600 text-white'
                                  : opt === 'late'
                                    ? 'bg-amber-500 border-amber-500 text-white'
                                    : 'bg-sky-600 border-sky-600 text-white'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
            <button
              onClick={() => {
                const records: Record<string, { status: AttendanceStatus }> = {};
                activeAttStudents.forEach((s) => {
                  records[s.id] = { status: attMap[s.id] ?? 'present' };
                });
                markAttendanceBatch(
                  activeAttBatchId,
                  attSubject || currentUser.specialization || 'Mathematics',
                  attDate,
                  records
                );
              }}
              className={btnPrimary}
            >
              Save Attendance Record
            </button>
          </Card>

          {myTimingReqs.length > 0 && (
            <Card className="p-5 border-amber-200 bg-amber-50/40">
              <h3 className="text-base font-bold text-slate-900 mb-3">Pending Student Timing Requests</h3>
              <div className="space-y-3">
                {myTimingReqs.map((tr) => {
                  const st = myStudents.find((s) => s.id === tr.studentId);
                  return (
                    <div key={tr.id} className="rounded-xl bg-white border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="text-xs space-y-1">
                        <p className="font-bold text-slate-900">{st?.fullName} — {tr.subject}</p>
                        <p className="text-slate-600">{tr.currentSlot} → <strong className="text-indigo-700">{tr.requestedSlot}</strong></p>
                        <p className="text-slate-500">{tr.reason}</p>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => reviewTimingRequest(tr.id, 'rejected', 'Please attend the regular slot.')} className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50">Reject</button>
                        <button onClick={() => reviewTimingRequest(tr.id, 'approved', 'Recording & alternate slot approved.')} className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">Approve</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          )}

          <Card className="p-5">
            <h3 className="text-base font-bold text-slate-900 mb-3">Weekly Schedule</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {mySchedules.map((sch) => {
                const b = myBatches.find((x) => x.id === sch.batchId);
                return (
                  <div key={sch.id} className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
                    <div className="flex items-center justify-between">
                      <Badge tone="indigo">{b?.code}</Badge>
                      <Badge tone="slate" className="capitalize">{sch.mode}</Badge>
                    </div>
                    <p className="mt-2 text-sm font-bold text-slate-900">{sch.subject}</p>
                    <p className="text-xs text-slate-500">{sch.topic}</p>
                    <p className="mt-2 text-xs font-semibold text-indigo-700">
                      {sch.dayOfWeek} · {formatTime12(sch.startTime)} – {formatTime12(sch.endTime)}
                    </p>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      {/* ---------------- NOTICES & PARENTS ---------------- */}
      {tab === 'notices' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-5 h-fit">
            <h3 className="text-base font-bold text-slate-900 mb-3">Post Batch Announcement</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createAnnouncement({
                  title: annTitle,
                  content: annContent,
                  audience: 'batch',
                  batchId: annBatchId || myBatches[0]?.id,
                  priority: 'normal',
                });
                setAnnTitle('');
                setAnnContent('');
              }}
              className="space-y-3"
            >
              <select value={annBatchId || myBatches[0]?.id || ''} onChange={(e) => setAnnBatchId(e.target.value)} className={inputCls}>
                {myBatches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.name}</option>)}
              </select>
              <input required value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} placeholder="Notice title" className={inputCls} />
              <textarea required rows={3} value={annContent} onChange={(e) => setAnnContent(e.target.value)} placeholder="Share class updates, exam prep tips..." className={inputCls} />
              <button type="submit" className={btnPrimary}><Send className="h-4 w-4" /> Post Notice</button>
            </form>
          </Card>

          <Card className="p-5 h-fit">
            <h3 className="text-base font-bold text-slate-900 mb-3">Parent Messages</h3>
            {myParentMessages.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">No messages from parents yet.</p>
            ) : (
              <div className="space-y-3">
                {myParentMessages.map((pm) => {
                  const p = db.users.find((u) => u.id === pm.parentId);
                  return (
                    <div key={pm.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-2">
                      <div className="flex items-center justify-between">
                        <p className="text-xs font-bold text-slate-900">{pm.subject}</p>
                        <StatusBadge status={pm.status} />
                      </div>
                      <p className="text-xs text-slate-600">{p?.fullName}: {pm.message}</p>
                      {pm.reply ? (
                        <p className="text-xs bg-emerald-50 text-emerald-900 rounded-lg p-2"><strong>You replied:</strong> {pm.reply}</p>
                      ) : (
                        <div className="flex gap-2">
                          <input
                            className={`${inputCls} py-1.5 text-xs`}
                            placeholder="Write reply to parent..."
                            value={replyDrafts[pm.id] ?? ''}
                            onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [pm.id]: e.target.value }))}
                          />
                          <button
                            onClick={() => {
                              if (replyDrafts[pm.id]?.trim()) replyParentMessage(pm.id, replyDrafts[pm.id].trim());
                            }}
                            className="rounded-xl bg-indigo-600 px-3 text-xs font-semibold text-white"
                          >
                            Reply
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* ---------------- MODALS ---------------- */}
      <Modal open={hwModalOpen} onClose={() => setHwModalOpen(false)} title="Assign Homework to Batch" subtitle="Every student enrolled in the selected batch will receive an instant notification.">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createHomework({
              batchId: hwBatchId,
              subject: hwSubject,
              title: hwTitle,
              description: hwDesc,
              instructions: hwInstructions,
              maxMarks: Number(hwMaxMarks),
              dueDate: hwDueDate,
            });
            setHwModalOpen(false);
          }}
          className="space-y-3.5"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Target Batch *</label>
              <select required value={hwBatchId} onChange={(e) => setHwBatchId(e.target.value)} className={inputCls}>
                {myBatches.map((b) => <option key={b.id} value={b.id}>{b.code}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Subject *</label>
              <input required value={hwSubject} onChange={(e) => setHwSubject(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Homework Title *</label>
            <input required value={hwTitle} onChange={(e) => setHwTitle(e.target.value)} placeholder="e.g. Definite Integration Worksheet #5" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Description / Questions *</label>
            <textarea required rows={3} value={hwDesc} onChange={(e) => setHwDesc(e.target.value)} className={inputCls} placeholder="Detail the problems or chapters to complete..." />
          </div>
          <div>
            <label className={labelCls}>Instructions (Optional)</label>
            <input value={hwInstructions} onChange={(e) => setHwInstructions(e.target.value)} className={inputCls} placeholder="e.g. Show all steps clearly." />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Maximum Marks *</label>
              <input type="number" min={1} max={500} required value={hwMaxMarks} onChange={(e) => setHwMaxMarks(Number(e.target.value))} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Due Date *</label>
              <input type="date" required value={hwDueDate} onChange={(e) => setHwDueDate(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setHwModalOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Assign Homework</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(selectedHw && gradeTargetStudentId)}
        onClose={() => setGradeTargetStudentId(null)}
        title="Correct & Grade Submission"
        subtitle={selectedHw ? `${selectedHw.title} · Max ${selectedHw.maxMarks} marks` : ''}
      >
        {selectedHw && gradeTargetStudentId && (() => {
          const st = myStudents.find((s) => s.id === gradeTargetStudentId);
          const sub = db.submissions.find((s) => s.homeworkId === selectedHw.id && s.studentId === gradeTargetStudentId);
          return (
            <form onSubmit={handleSaveGrade} className="space-y-4">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1.5">
                <div className="font-bold text-slate-900">Student: {st?.fullName} ({st?.rollNumber})</div>
                {sub ? (
                  <>
                    <p className="text-slate-700 leading-relaxed">{sub.answerText}</p>
                    {sub.attachmentName && <Badge tone="sky">Attachment: {sub.attachmentName}</Badge>}
                  </>
                ) : (
                  <p className="italic text-slate-500">Offline/direct grading (no digital upload submitted).</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Marks Obtained (/{selectedHw.maxMarks})</label>
                  <input type="number" min={0} max={selectedHw.maxMarks} required value={gradeMarks} onChange={(e) => setGradeMarks(Number(e.target.value))} className={inputCls} />
                  <p className="mt-1 text-[11px] font-semibold text-indigo-600">
                    Computed Grade: {computeLetterGrade(Number(gradeMarks), selectedHw.maxMarks)}
                  </p>
                </div>
                <div>
                  <label className={labelCls}>Status</label>
                  <select value={gradeStatus} onChange={(e) => setGradeStatus(e.target.value as typeof gradeStatus)} className={inputCls}>
                    <option value="graded">Graded (Final)</option>
                    <option value="revision_requested">Request Revision</option>
                  </select>
                </div>
              </div>

              <div>
                <label className={labelCls}>Corrections / Line-by-Line Notes</label>
                <textarea rows={2} value={gradeCorrections} onChange={(e) => setGradeCorrections(e.target.value)} placeholder="e.g. Q4: Check sign convention on step 2." className={inputCls} />
              </div>

              <div>
                <label className={labelCls}>Overall Feedback *</label>
                <textarea required rows={2} value={gradeFeedback} onChange={(e) => setGradeFeedback(e.target.value)} placeholder="Constructive praise & areas to improve..." className={inputCls} />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setGradeTargetStudentId(null)} className={btnSecondary}>Cancel</button>
                <button type="submit" className={btnPrimary}>Save Correction</button>
              </div>
            </form>
          );
        })()}
      </Modal>

      <Modal
        open={Boolean(activeDoubt)}
        onClose={() => setActiveDoubt(null)}
        title={doubtMode === 'schedule' ? 'Schedule Doubt Solving Session' : 'Answer & Resolve Doubt'}
        subtitle={activeDoubt?.topic}
      >
        {activeDoubt && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (doubtMode === 'schedule') {
                scheduleDoubt(activeDoubt.id, doubtWhen ? new Date(doubtWhen).toISOString() : new Date().toISOString(), doubtLink);
              } else {
                resolveDoubt(activeDoubt.id, doubtAnswer);
              }
              setActiveDoubt(null);
            }}
            className="space-y-4"
          >
            <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700">{activeDoubt.question}</div>
            {doubtMode === 'schedule' ? (
              <>
                <div>
                  <label className={labelCls}>Session Date & Time *</label>
                  <input type="datetime-local" required value={doubtWhen} onChange={(e) => setDoubtWhen(e.target.value)} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Meeting Link *</label>
                  <input required value={doubtLink} onChange={(e) => setDoubtLink(e.target.value)} className={inputCls} />
                </div>
              </>
            ) : (
              <div>
                <label className={labelCls}>Written Solution / Explanation *</label>
                <textarea required rows={4} value={doubtAnswer} onChange={(e) => setDoubtAnswer(e.target.value)} placeholder="Write clear step-by-step explanation..." className={inputCls} />
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setActiveDoubt(null)} className={btnSecondary}>Cancel</button>
              <button type="submit" className={btnPrimary}>
                {doubtMode === 'schedule' ? 'Confirm Schedule' : 'Send Solution'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={schModalOpen} onClose={() => setSchModalOpen(false)} title="Add Class Schedule Slot">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createSchedule({
              batchId: sBatchId,
              teacherId: currentUser.id,
              subject: sSubject,
              topic: sTopic || `${sSubject} Session`,
              dayOfWeek: sDay,
              startTime: sStart,
              endTime: sEnd,
              roomOrLink: sRoom,
              mode: sMode,
            });
            setSchModalOpen(false);
          }}
          className="space-y-3.5"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Batch</label>
              <select value={sBatchId} onChange={(e) => setSBatchId(e.target.value)} className={inputCls}>
                {myBatches.map((b) => <option key={b.id} value={b.id}>{b.code}</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Subject</label>
              <input required value={sSubject} onChange={(e) => setSSubject(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <select value={sDay} onChange={(e) => setSDay(e.target.value as DayOfWeek)} className={inputCls}>
              {DAYS_ORDER.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <input type="time" required value={sStart} onChange={(e) => setSStart(e.target.value)} className={inputCls} />
            <input type="time" required value={sEnd} onChange={(e) => setSEnd(e.target.value)} className={inputCls} />
          </div>
          <input value={sTopic} onChange={(e) => setSTopic(e.target.value)} placeholder="Topic" className={inputCls} />
          <div className="grid grid-cols-2 gap-3">
            <input value={sRoom} onChange={(e) => setSRoom(e.target.value)} placeholder="Room or meeting link" className={inputCls} />
            <select value={sMode} onChange={(e) => setSMode(e.target.value as typeof sMode)} className={inputCls}>
              <option value="offline">Offline</option>
              <option value="online">Online</option>
              <option value="hybrid">Hybrid</option>
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSchModalOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Add Slot</button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
};
