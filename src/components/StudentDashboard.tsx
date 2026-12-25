import React, { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  CalendarClock,
  MessageSquareMore,
  ClipboardList,
  TrendingUp,
  Bell,
  BellOff,
  Plus,
  Video,
  Star,
  CheckCircle2,
  Trash2,
  Clock,
  ExternalLink,
  Megaphone,
  Upload,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Layout, type NavItem } from './Layout';
import { useApp } from '../context/AppContext';
import {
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
  DAYS_ORDER,
  formatDate,
  formatDateTime,
  formatTime12,
  timeAgo,
  todayISO,
} from '../lib/utils';
import type { DayOfWeek, DoubtPriority, Homework } from '../types';

export const StudentDashboard: React.FC = () => {
  const {
    db,
    currentUser,
    toggleScheduleReminder,
    createTimingRequest,
    addStudySlot,
    toggleStudySlotReminder,
    deleteStudySlot,
    submitHomework,
    createDoubt,
    rateDoubt,
  } = useApp();

  const [tab, setTab] = useState('overview');
  const [hwFilter, setHwFilter] = useState<'all' | 'pending' | 'submitted' | 'graded'>('all');
  const [doubtFilter, setDoubtFilter] = useState<'all' | 'pending' | 'scheduled' | 'resolved'>('all');

  // Timing request modal
  const [timingModalOpen, setTimingModalOpen] = useState(false);
  const [trSubject, setTrSubject] = useState('Mathematics');
  const [trCurrent, setTrCurrent] = useState('');
  const [trRequested, setTrRequested] = useState('');
  const [trReason, setTrReason] = useState('');
  const [trScheduleId, setTrScheduleId] = useState<string | undefined>(undefined);

  // Study slot modal
  const [slotModalOpen, setSlotModalOpen] = useState(false);
  const [slTitle, setSlTitle] = useState('');
  const [slSubject, setSlSubject] = useState('Mathematics');
  const [slDay, setSlDay] = useState<DayOfWeek>('Wednesday');
  const [slStart, setSlStart] = useState('18:00');
  const [slEnd, setSlEnd] = useState('19:30');
  const [slNotes, setSlNotes] = useState('');

  // Submit homework modal
  const [submittingHw, setSubmittingHw] = useState<Homework | null>(null);
  const [hwAnswer, setHwAnswer] = useState('');
  const [hwAttachName, setHwAttachName] = useState('');
  const [hwAttachUrl, setHwAttachUrl] = useState('');

  // Ask doubt modal
  const [doubtModalOpen, setDoubtModalOpen] = useState(false);
  const [dSubject, setDSubject] = useState('Mathematics');
  const [dTopic, setDTopic] = useState('');
  const [dQuestion, setDQuestion] = useState('');
  const [dPriority, setDPriority] = useState<DoubtPriority>('medium');
  const [dSlot, setDSlot] = useState('Tomorrow, 5:00 PM');

  if (!currentUser) return null;

  const myBatches = useMemo(
    () => db.batches.filter((b) => currentUser.batchIds.includes(b.id)),
    [db.batches, currentUser]
  );
  const myBatchIds = useMemo(() => myBatches.map((b) => b.id), [myBatches]);

  const mySchedules = useMemo(
    () =>
      db.schedules
        .filter((s) => myBatchIds.includes(s.batchId))
        .sort((a, b) => DAYS_ORDER.indexOf(a.dayOfWeek) - DAYS_ORDER.indexOf(b.dayOfWeek)),
    [db.schedules, myBatchIds]
  );

  const myTimingRequests = useMemo(
    () => db.timingRequests.filter((tr) => tr.studentId === currentUser.id),
    [db.timingRequests, currentUser.id]
  );

  const myStudySlots = useMemo(
    () => db.studySlots.filter((ss) => ss.studentId === currentUser.id),
    [db.studySlots, currentUser.id]
  );

  const myHomework = useMemo(
    () => db.homework.filter((h) => myBatchIds.includes(h.batchId)),
    [db.homework, myBatchIds]
  );

  const mySubmissions = useMemo(
    () => db.submissions.filter((s) => s.studentId === currentUser.id),
    [db.submissions, currentUser.id]
  );

  const myDoubts = useMemo(
    () => db.doubts.filter((d) => d.studentId === currentUser.id),
    [db.doubts, currentUser.id]
  );

  const myAttendance = useMemo(
    () => db.attendance.filter((a) => a.studentId === currentUser.id),
    [db.attendance, currentUser.id]
  );

  const myNotices = useMemo(
    () =>
      db.announcements.filter(
        (a) =>
          a.audience === 'all' ||
          a.audience === 'students' ||
          (a.audience === 'batch' && a.batchId && myBatchIds.includes(a.batchId))
      ),
    [db.announcements, myBatchIds]
  );

  const pendingHwCount = myHomework.filter((h) => {
    const sub = mySubmissions.find((s) => s.homeworkId === h.id);
    return !sub || sub.status === 'revision_requested';
  }).length;

  const gradedSubs = mySubmissions.filter((s) => s.status === 'graded' && s.marksObtained !== undefined);
  const avgScore = gradedSubs.length
    ? Math.round(
        gradedSubs.reduce((acc, s) => {
          const hw = myHomework.find((h) => h.id === s.homeworkId);
          return acc + ((s.marksObtained ?? 0) / (hw?.maxMarks || 100)) * 100;
        }, 0) / gradedSubs.length
      )
    : 0;

  const attPct = myAttendance.length
    ? Math.round(
        (myAttendance.filter((a) => a.status === 'present' || a.status === 'late').length /
          myAttendance.length) *
          100
      )
    : 100;

  const scoreChartData = gradedSubs.map((s) => {
    const hw = myHomework.find((h) => h.id === s.homeworkId);
    const pct = hw ? Math.round(((s.marksObtained ?? 0) / hw.maxMarks) * 100) : 0;
    return { name: hw?.subject.slice(0, 5) + ' · ' + (hw?.title.slice(0, 10) || ''), score: pct };
  });

  const openDoubtsCount = myDoubts.filter((d) => d.status !== 'resolved' && d.status !== 'cancelled').length;

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'timings', label: 'Class Timings', icon: <CalendarClock className="h-4 w-4" /> },
    { id: 'doubts', label: 'Doubt Sessions', icon: <MessageSquareMore className="h-4 w-4" />, badge: openDoubtsCount },
    { id: 'homework', label: 'Homework', icon: <ClipboardList className="h-4 w-4" />, badge: pendingHwCount },
    { id: 'progress', label: 'Progress & Notices', icon: <TrendingUp className="h-4 w-4" /> },
  ];

  const filteredHomework = myHomework.filter((hw) => {
    const sub = mySubmissions.find((s) => s.homeworkId === hw.id);
    if (hwFilter === 'all') return true;
    if (hwFilter === 'pending') return !sub || sub.status === 'revision_requested';
    if (hwFilter === 'submitted') return sub?.status === 'submitted';
    return sub?.status === 'graded';
  });

  const filteredDoubts = myDoubts.filter((d) => doubtFilter === 'all' || d.status === doubtFilter);

  const titles: Record<string, string> = {
    overview: 'Student Learning Hub',
    timings: 'Manage Class Timings & Study Plan',
    doubts: 'Doubt Solving Sessions',
    homework: 'My Homework & Teacher Corrections',
    progress: 'Performance, Attendance & Notices',
  };

  return (
    <Layout navItems={navItems} activeTab={tab} onSelectTab={setTab} title={titles[tab]}>
      {/* ---------------- OVERVIEW ---------------- */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
            <div>
              <div className="flex flex-wrap gap-2 mb-2">
                {myBatches.map((b) => (
                  <span key={b.id} className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold">
                    {b.code}
                  </span>
                ))}
                {currentUser.rollNumber && (
                  <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold">
                    Roll: {currentUser.rollNumber}
                  </span>
                )}
              </div>
              <h2 className="text-2xl font-bold">Hi, {currentUser.fullName}!</h2>
              <p className="mt-1 text-sm text-indigo-100">
                Stay on top of your {mySchedules.length} weekly classes, {pendingHwCount} pending assignment{pendingHwCount === 1 ? '' : 's'}, and {openDoubtsCount} active doubt{openDoubtsCount === 1 ? '' : 's'}.
              </p>
            </div>
            <button
              onClick={() => setDoubtModalOpen(true)}
              className="shrink-0 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-50"
            >
              <Plus className="h-4 w-4" /> Ask a Doubt
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Pending Homework" value={pendingHwCount} subtitle={`${gradedSubs.length} corrected & graded`} icon={<ClipboardList className="h-5 w-5" />} accent="amber" onClick={() => setTab('homework')} />
            <StatCard label="Active Doubts" value={openDoubtsCount} subtitle={`${myDoubts.filter((d) => d.status === 'resolved').length} resolved`} icon={<MessageSquareMore className="h-5 w-5" />} accent="violet" onClick={() => setTab('doubts')} />
            <StatCard label="Attendance Rate" value={`${attPct}%`} subtitle={`${myAttendance.length} recorded classes`} icon={<CalendarClock className="h-5 w-5" />} accent="emerald" onClick={() => setTab('progress')} />
            <StatCard label="Average Score" value={avgScore > 0 ? `${avgScore}%` : '—'} subtitle="From graded homework" icon={<TrendingUp className="h-5 w-5" />} accent="sky" onClick={() => setTab('progress')} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <Card className="lg:col-span-2 p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Upcoming Classes & Deadlines</h3>
                  <p className="text-xs text-slate-500">Your batch timetable at a glance</p>
                </div>
                <button onClick={() => setTab('timings')} className="text-xs font-semibold text-indigo-600 hover:underline">
                  Manage timings
                </button>
              </div>
              <div className="space-y-2.5">
                {mySchedules.slice(0, 4).map((sch) => {
                  const teacher = db.users.find((u) => u.id === sch.teacherId);
                  return (
                    <div key={sch.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge tone="indigo">{sch.dayOfWeek}</Badge>
                          <Badge tone="sky">{sch.subject}</Badge>
                          <span className="text-sm font-semibold text-slate-900">{sch.topic}</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          {formatTime12(sch.startTime)} – {formatTime12(sch.endTime)} · {teacher?.fullName} · {sch.mode}
                        </p>
                      </div>
                      <button
                        onClick={() => toggleScheduleReminder(sch.id)}
                        className={`shrink-0 inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold border ${
                          sch.reminderEnabled
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                            : 'bg-white border-slate-200 text-slate-500'
                        }`}
                      >
                        {sch.reminderEnabled ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
                        {sch.reminderEnabled ? 'Reminder On' : 'Muted'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card className="p-5">
              <h3 className="text-base font-bold text-slate-900 mb-3">Latest Notices</h3>
              <div className="space-y-3">
                {myNotices.slice(0, 3).map((n) => (
                  <div key={n.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge status={n.priority} />
                      <span className="text-[10px] text-slate-400">{timeAgo(n.createdAt)}</span>
                    </div>
                    <p className="mt-1.5 text-xs font-bold text-slate-900">{n.title}</p>
                    <p className="mt-1 text-xs text-slate-600 line-clamp-2">{n.content}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* ---------------- CLASS TIMINGS ---------------- */}
      {tab === 'timings' && (
        <div className="space-y-6">
          <SectionHeader
            title="Class Timings & Personal Study Planner"
            subtitle="Toggle reminders, request slot rescheduling from your teachers, and organize personal study blocks."
            action={
              <div className="flex flex-wrap gap-2">
                <button onClick={() => setSlotModalOpen(true)} className={btnSecondary}>
                  <Plus className="h-4 w-4" /> Add Study Slot
                </button>
                <button
                  onClick={() => {
                    setTrScheduleId(undefined);
                    setTrCurrent('Select or type current slot');
                    setTimingModalOpen(true);
                  }}
                  className={btnPrimary}
                >
                  <Clock className="h-4 w-4" /> Request Timing Change
                </button>
              </div>
            }
          />

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {mySchedules.map((sch) => {
              const teacher = db.users.find((u) => u.id === sch.teacherId);
              return (
                <Card key={sch.id} className="p-5 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone="indigo">{sch.dayOfWeek}</Badge>
                      <Badge tone="slate" className="capitalize">{sch.mode}</Badge>
                    </div>
                    <h3 className="mt-2.5 text-base font-bold text-slate-900">{sch.subject}</h3>
                    <p className="text-xs text-slate-600">{sch.topic}</p>
                    <p className="mt-2 text-xs font-bold text-indigo-700">
                      {formatTime12(sch.startTime)} – {formatTime12(sch.endTime)}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">{teacher?.fullName} · {sch.roomOrLink}</p>
                  </div>
                  <div className="flex items-center gap-2 pt-3 border-t border-slate-100">
                    <button
                      onClick={() => toggleScheduleReminder(sch.id)}
                      className={`flex-1 inline-flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold border transition-all ${
                        sch.reminderEnabled
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {sch.reminderEnabled ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
                      {sch.reminderEnabled ? 'Reminder On' : 'Set Reminder'}
                    </button>
                    <button
                      onClick={() => {
                        setTrScheduleId(sch.id);
                        setTrSubject(sch.subject);
                        setTrCurrent(`${sch.dayOfWeek} · ${formatTime12(sch.startTime)} – ${formatTime12(sch.endTime)}`);
                        setTrRequested('');
                        setTrReason('');
                        setTimingModalOpen(true);
                      }}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Reschedule
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Personal Study Slots */}
            <Card className="p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-base font-bold text-slate-900">My Personal Study Slots</h3>
                <button onClick={() => setSlotModalOpen(true)} className="text-xs font-semibold text-indigo-600 hover:underline">
                  + Add slot
                </button>
              </div>
              {myStudySlots.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">No personal study slots added yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {myStudySlots.map((slot) => (
                    <div key={slot.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{slot.title}</p>
                        <p className="text-xs text-slate-500">
                          {slot.dayOfWeek} · {formatTime12(slot.startTime)} – {formatTime12(slot.endTime)} · {slot.subject}
                        </p>
                        {slot.notes && <p className="text-[11px] text-slate-500 mt-0.5">{slot.notes}</p>}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => toggleStudySlotReminder(slot.id)}
                          className={`rounded-lg p-1.5 border ${slot.reminderEnabled ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-white border-slate-200 text-slate-400'}`}
                        >
                          {slot.reminderEnabled ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          onClick={() => deleteStudySlot(slot.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Timing Change Request History */}
            <Card className="p-5">
              <h3 className="text-base font-bold text-slate-900 mb-3">My Timing Change Requests</h3>
              {myTimingRequests.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">No timing change requests submitted.</p>
              ) : (
                <div className="space-y-2.5">
                  {myTimingRequests.map((tr) => (
                    <div key={tr.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">{tr.subject}</span>
                        <StatusBadge status={tr.status} />
                      </div>
                      <p className="text-xs text-slate-600">
                        {tr.currentSlot} → <strong>{tr.requestedSlot}</strong>
                      </p>
                      <p className="text-[11px] text-slate-500">{tr.reason}</p>
                      {tr.reviewNote && (
                        <p className="text-[11px] text-indigo-700 bg-indigo-50 rounded-md px-2 py-1 mt-1">
                          Teacher/Admin note: {tr.reviewNote}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* ---------------- DOUBT SESSIONS ---------------- */}
      {tab === 'doubts' && (
        <div>
          <SectionHeader
            title="Doubt Solving Sessions"
            subtitle="Post your questions to batch teachers, join live scheduled doubt sessions, and review solutions."
            action={
              <button onClick={() => setDoubtModalOpen(true)} className={btnPrimary}>
                <Plus className="h-4 w-4" /> Ask New Doubt
              </button>
            }
          />

          <div className="flex flex-wrap gap-2 mb-5">
            {(['all', 'pending', 'scheduled', 'resolved'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setDoubtFilter(f)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize border transition-all ${
                  doubtFilter === f
                    ? 'bg-indigo-600 border-indigo-600 text-white'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {filteredDoubts.length === 0 ? (
            <EmptyState
              icon={<MessageSquareMore className="h-6 w-6" />}
              title="No doubts found"
              description="Have a tricky problem or concept? Post a doubt for your teachers to schedule a session."
              action={<button onClick={() => setDoubtModalOpen(true)} className={btnPrimary}>Ask a Doubt</button>}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredDoubts.map((d) => {
                const teacher = db.users.find((u) => u.id === d.teacherId);
                return (
                  <Card key={d.id} className="p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-1.5">
                        <StatusBadge status={d.status} />
                        <StatusBadge status={d.priority} />
                        <Badge tone="sky">{d.subject}</Badge>
                      </div>
                      <span className="text-[11px] text-slate-400">{timeAgo(d.createdAt)}</span>
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">{d.topic}</h3>
                      <p className="mt-1 text-xs text-slate-600 leading-relaxed">{d.question}</p>
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Preferred slot: <strong>{d.preferredSlot}</strong>
                      {teacher && <> · Mentor: <strong>{teacher.fullName}</strong></>}
                    </p>

                    {d.status === 'scheduled' && (
                      <div className="rounded-xl bg-sky-50 border border-sky-200 p-3 flex items-center justify-between gap-2">
                        <div className="text-xs text-sky-900">
                          <div className="font-bold">Scheduled: {formatDateTime(d.scheduledAt)}</div>
                          <div className="text-[11px] truncate max-w-[200px]">{d.meetingLink}</div>
                        </div>
                        {d.meetingLink && (
                          <a
                            href={d.meetingLink}
                            target="_blank"
                            rel="noreferrer"
                            className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700"
                          >
                            <Video className="h-3.5 w-3.5" /> Join
                          </a>
                        )}
                      </div>
                    )}

                    {d.status === 'resolved' && d.teacherAnswer && (
                      <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 space-y-2">
                        <p className="text-xs text-emerald-900">
                          <strong>Teacher Solution:</strong> {d.teacherAnswer}
                        </p>
                        <div className="flex items-center gap-1 pt-1">
                          <span className="text-[11px] text-emerald-800 mr-1">Rate clarity:</span>
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              onClick={() => rateDoubt(d.id, star)}
                              className="p-0.5 hover:scale-110 transition-transform"
                            >
                              <Star
                                className={`h-4 w-4 ${
                                  (d.studentRating ?? 0) >= star
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-slate-300'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ---------------- HOMEWORK ---------------- */}
      {tab === 'homework' && (
        <div>
          <SectionHeader
            title="Homework & Teacher Corrections"
            subtitle="Submit your assignments and read detailed marks, corrections, and teacher feedback."
          />

          <div className="flex flex-wrap gap-2 mb-5">
            {(['all', 'pending', 'submitted', 'graded'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setHwFilter(f)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold capitalize border transition-all ${
                  hwFilter === f
                    ? 'bg-indigo-600 border-indigo-600 text-white'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            {filteredHomework.map((hw) => {
              const teacher = db.users.find((u) => u.id === hw.teacherId);
              const sub = mySubmissions.find((s) => s.homeworkId === hw.id);
              const isOverdue = !sub && hw.dueDate < todayISO();
              return (
                <Card key={hw.id} className="p-5 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="sky">{hw.subject}</Badge>
                        <StatusBadge status={sub ? sub.status : isOverdue ? 'overdue' : 'pending'} />
                        <Badge tone="slate">Due {formatDate(hw.dueDate)}</Badge>
                        <Badge tone="indigo">Max {hw.maxMarks} marks</Badge>
                      </div>
                      <h3 className="mt-2 text-base font-bold text-slate-900">{hw.title}</h3>
                      <p className="mt-1 text-xs text-slate-600 leading-relaxed">{hw.description}</p>
                      {hw.instructions && (
                        <p className="mt-1 text-xs text-slate-500 italic">Note: {hw.instructions}</p>
                      )}
                      <p className="mt-1.5 text-[11px] text-slate-400">Assigned by {teacher?.fullName}</p>
                    </div>
                    <div className="shrink-0 flex flex-col items-end gap-2">
                      {sub?.status === 'graded' && sub.marksObtained !== undefined && (
                        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2 text-center">
                          <div className="text-lg font-extrabold text-emerald-700">
                            {sub.marksObtained} / {hw.maxMarks}
                          </div>
                          <div className="text-[11px] font-bold text-emerald-600">Grade {sub.gradeLetter}</div>
                        </div>
                      )}
                      {hw.resourceUrl && (
                        <a
                          href={hw.resourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> Resource Sheet
                        </a>
                      )}
                      {sub?.status !== 'graded' && (
                        <button
                          onClick={() => {
                            setSubmittingHw(hw);
                            setHwAnswer(sub?.answerText ?? '');
                            setHwAttachName(sub?.attachmentName ?? '');
                            setHwAttachUrl(sub?.attachmentUrl ?? '');
                          }}
                          className={btnPrimary}
                        >
                          <Upload className="h-4 w-4" /> {sub ? 'Update Submission' : 'Submit Homework'}
                        </button>
                      )}
                    </div>
                  </div>

                  {sub && (
                    <div className="pt-3 border-t border-slate-100 space-y-2 text-xs">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="font-semibold text-slate-700 mb-1">Your Submission:</p>
                        <p className="text-slate-600">{sub.answerText}</p>
                        {sub.attachmentName && <Badge tone="sky" className="mt-1.5">{sub.attachmentName}</Badge>}
                      </div>
                      {(sub.feedback || sub.corrections) && (
                        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 space-y-1">
                          <p className="font-bold text-emerald-900 flex items-center gap-1.5">
                            <CheckCircle2 className="h-4 w-4" /> Teacher Correction & Feedback
                          </p>
                          {sub.feedback && <p className="text-emerald-900">{sub.feedback}</p>}
                          {sub.corrections && (
                            <p className="text-emerald-800"><strong>Notes:</strong> {sub.corrections}</p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* ---------------- PROGRESS & NOTICES ---------------- */}
      {tab === 'progress' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card className="p-5">
              <h3 className="text-base font-bold text-slate-900">Homework Score Trend</h3>
              <p className="text-xs text-slate-500 mb-4">Percentage scored across corrected homework</p>
              {scoreChartData.length === 0 ? (
                <p className="text-xs text-slate-500 py-12 text-center">No graded assignments yet.</p>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={scoreChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                      <Area type="monotone" dataKey="score" name="Score %" stroke="#4f46e5" fill="#e0e7ff" strokeWidth={2.5} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card className="p-5">
              <h3 className="text-base font-bold text-slate-900 mb-3">Attendance Log ({attPct}%)</h3>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {myAttendance.map((a) => (
                  <div key={a.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 text-xs">
                    <div>
                      <span className="font-semibold text-slate-900">{a.subject}</span>
                      <span className="text-slate-500 ml-2">{formatDate(a.sessionDate)}</span>
                    </div>
                    <StatusBadge status={a.status} />
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <Card className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <Megaphone className="h-5 w-5 text-indigo-600" />
              <h3 className="text-base font-bold text-slate-900">Academy Announcements</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {myNotices.map((n) => (
                <div key={n.id} className="p-4 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="flex items-center justify-between mb-1">
                    <StatusBadge status={n.priority} />
                    <span className="text-[11px] text-slate-400">{timeAgo(n.createdAt)}</span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">{n.title}</h4>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{n.content}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* ---------------- MODALS ---------------- */}
      <Modal open={timingModalOpen} onClose={() => setTimingModalOpen(false)} title="Request Class Timing Change">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createTimingRequest({
              scheduleId: trScheduleId,
              batchId: myBatchIds[0],
              subject: trSubject,
              currentSlot: trCurrent,
              requestedSlot: trRequested,
              reason: trReason,
            });
            setTimingModalOpen(false);
          }}
          className="space-y-3.5"
        >
          <div>
            <label className={labelCls}>Subject *</label>
            <input required value={trSubject} onChange={(e) => setTrSubject(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Current Class Slot *</label>
            <input required value={trCurrent} onChange={(e) => setTrCurrent(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Preferred New Slot *</label>
            <input required value={trRequested} onChange={(e) => setTrRequested(e.target.value)} placeholder="e.g. Thursday · 4:30 PM – 6:00 PM" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Reason *</label>
            <textarea required rows={3} value={trReason} onChange={(e) => setTrReason(e.target.value)} placeholder="Explain schedule overlap or preference..." className={inputCls} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTimingModalOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Send Request</button>
          </div>
        </form>
      </Modal>

      <Modal open={slotModalOpen} onClose={() => setSlotModalOpen(false)} title="Add Personal Study Slot">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addStudySlot({
              title: slTitle,
              subject: slSubject,
              dayOfWeek: slDay,
              startTime: slStart,
              endTime: slEnd,
              reminderEnabled: true,
              notes: slNotes,
            });
            setSlotModalOpen(false);
            setSlTitle('');
            setSlNotes('');
          }}
          className="space-y-3.5"
        >
          <input required value={slTitle} onChange={(e) => setSlTitle(e.target.value)} placeholder="Study goal (e.g. Revise Optics Formulas)" className={inputCls} />
          <div className="grid grid-cols-2 gap-3">
            <input required value={slSubject} onChange={(e) => setSlSubject(e.target.value)} placeholder="Subject" className={inputCls} />
            <select value={slDay} onChange={(e) => setSlDay(e.target.value as DayOfWeek)} className={inputCls}>
              {DAYS_ORDER.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input type="time" required value={slStart} onChange={(e) => setSlStart(e.target.value)} className={inputCls} />
            <input type="time" required value={slEnd} onChange={(e) => setSlEnd(e.target.value)} className={inputCls} />
          </div>
          <input value={slNotes} onChange={(e) => setSlNotes(e.target.value)} placeholder="Optional notes" className={inputCls} />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSlotModalOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Save Study Slot</button>
          </div>
        </form>
      </Modal>

      <Modal open={doubtModalOpen} onClose={() => setDoubtModalOpen(false)} title="Ask a Doubt / Request Session" subtitle="Your batch teachers will schedule a live session or send a written solution.">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createDoubt({
              batchId: myBatchIds[0],
              subject: dSubject,
              topic: dTopic,
              question: dQuestion,
              priority: dPriority,
              preferredSlot: dSlot,
            });
            setDoubtModalOpen(false);
            setDTopic('');
            setDQuestion('');
          }}
          className="space-y-3.5"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Subject *</label>
              <input required value={dSubject} onChange={(e) => setDSubject(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Priority</label>
              <select value={dPriority} onChange={(e) => setDPriority(e.target.value as DoubtPriority)} className={inputCls}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>
          <div>
            <label className={labelCls}>Topic *</label>
            <input required value={dTopic} onChange={(e) => setDTopic(e.target.value)} placeholder="e.g. Kirchhoff’s Voltage Law" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Describe Your Question *</label>
            <textarea required rows={3} value={dQuestion} onChange={(e) => setDQuestion(e.target.value)} placeholder="Explain what step you’re stuck on..." className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Preferred Doubt Session Time *</label>
            <input required value={dSlot} onChange={(e) => setDSlot(e.target.value)} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDoubtModalOpen(false)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Submit Doubt</button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(submittingHw)}
        onClose={() => setSubmittingHw(null)}
        title={`Submit: ${submittingHw?.title}`}
        subtitle={`${submittingHw?.subject} · Max ${submittingHw?.maxMarks} marks`}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!submittingHw) return;
            submitHomework({
              homeworkId: submittingHw.id,
              answerText: hwAnswer,
              attachmentName: hwAttachName || undefined,
              attachmentUrl: hwAttachUrl || undefined,
            });
            setSubmittingHw(null);
          }}
          className="space-y-3.5"
        >
          <div>
            <label className={labelCls}>Your Solution / Summary *</label>
            <textarea required rows={4} value={hwAnswer} onChange={(e) => setHwAnswer(e.target.value)} placeholder="Write your answers or summarize your uploaded solution..." className={inputCls} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Attachment Filename (Optional)</label>
              <input value={hwAttachName} onChange={(e) => setHwAttachName(e.target.value)} placeholder="e.g. my_solutions.pdf" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Drive / Document Link (Optional)</label>
              <input value={hwAttachUrl} onChange={(e) => setHwAttachUrl(e.target.value)} placeholder="https://..." className={inputCls} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSubmittingHw(null)} className={btnSecondary}>Cancel</button>
            <button type="submit" className={btnPrimary}>Submit for Correction</button>
          </div>
        </form>
      </Modal>
    </Layout>
  );
};
