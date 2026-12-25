import React, { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  ClipboardList,
  CalendarClock,
  MessageSquareMore,
  Send,
  Megaphone,
  CheckCircle2,
  TrendingUp,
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
  SectionHeader,
  StatCard,
  StatusBadge,
  btnPrimary,
  inputCls,
  labelCls,
} from './ui';
import { formatDate, formatTime12, timeAgo } from '../lib/utils';

export const ParentDashboard: React.FC = () => {
  const { db, currentUser, sendParentMessage } = useApp();
  const [tab, setTab] = useState('overview');

  const linkedChildren = useMemo(
    () =>
      db.users.filter(
        (u) => u.role === 'student' && currentUser?.linkedStudentIds?.includes(u.id)
      ),
    [db.users, currentUser]
  );

  const [selectedChildId, setSelectedChildId] = useState(linkedChildren[0]?.id ?? '');
  const child = linkedChildren.find((c) => c.id === selectedChildId) ?? linkedChildren[0];

  // Message form
  const [msgRecipientId, setMsgRecipientId] = useState('');
  const [msgSubject, setMsgSubject] = useState('');
  const [msgBody, setMsgBody] = useState('');

  if (!currentUser) return null;

  const navItems: NavItem[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'homework', label: 'Homework & Marks', icon: <ClipboardList className="h-4 w-4" /> },
    { id: 'schedule', label: 'Timetable & Attendance', icon: <CalendarClock className="h-4 w-4" /> },
    { id: 'doubts', label: 'Doubt Sessions', icon: <MessageSquareMore className="h-4 w-4" /> },
    { id: 'connect', label: 'Teachers & Notices', icon: <Send className="h-4 w-4" /> },
  ];

  const childBatches = child ? db.batches.filter((b) => child.batchIds.includes(b.id)) : [];
  const childBatchIds = childBatches.map((b) => b.id);
  const childHomework = db.homework.filter((h) => childBatchIds.includes(h.batchId));
  const childSubs = child ? db.submissions.filter((s) => s.studentId === child.id) : [];
  const childGraded = childSubs.filter((s) => s.status === 'graded' && s.marksObtained !== undefined);
  const childAtt = child ? db.attendance.filter((a) => a.studentId === child.id) : [];
  const childDoubts = child ? db.doubts.filter((d) => d.studentId === child.id) : [];
  const childSchedules = db.schedules.filter((s) => childBatchIds.includes(s.batchId));

  const attPct = childAtt.length
    ? Math.round(
        (childAtt.filter((a) => a.status === 'present' || a.status === 'late').length /
          childAtt.length) *
          100
      )
    : 100;

  const avgScore = childGraded.length
    ? Math.round(
        childGraded.reduce((acc, s) => {
          const hw = childHomework.find((h) => h.id === s.homeworkId);
          return acc + ((s.marksObtained ?? 0) / (hw?.maxMarks || 100)) * 100;
        }, 0) / childGraded.length
      )
    : 0;

  const subjectChart = useMemo(() => {
    const map: Record<string, { totalPct: number; count: number }> = {};
    childGraded.forEach((s) => {
      const hw = childHomework.find((h) => h.id === s.homeworkId);
      if (!hw) return;
      const pct = ((s.marksObtained ?? 0) / hw.maxMarks) * 100;
      if (!map[hw.subject]) map[hw.subject] = { totalPct: 0, count: 0 };
      map[hw.subject].totalPct += pct;
      map[hw.subject].count += 1;
    });
    return Object.entries(map).map(([subject, v]) => ({
      subject,
      score: Math.round(v.totalPct / v.count),
    }));
  }, [childGraded, childHomework]);

  const contactOptions = db.users.filter(
    (u) =>
      u.role === 'admin' ||
      (u.role === 'teacher' && u.batchIds.some((bid) => childBatchIds.includes(bid)))
  );

  const myMessages = db.parentMessages.filter((pm) => pm.parentId === currentUser.id);
  const notices = db.announcements.filter(
    (a) =>
      a.audience === 'all' ||
      a.audience === 'parents' ||
      (a.audience === 'batch' && a.batchId && childBatchIds.includes(a.batchId))
  );

  const titles: Record<string, string> = {
    overview: 'Parent Monitoring Portal',
    homework: 'Homework & Teacher Feedback',
    schedule: 'Class Timetable & Attendance',
    doubts: 'Doubt Solving Progress',
    connect: 'Contact Teachers & Notices',
  };

  return (
    <Layout navItems={navItems} activeTab={tab} onSelectTab={setTab} title={titles[tab]}>
      {!child ? (
        <EmptyState
          icon={<LayoutDashboard className="h-6 w-6" />}
          title="No student linked yet"
          description="Please contact the Administrator to link your child’s student account to your parent portal."
        />
      ) : (
        <>
          {/* Linked Child Header */}
          <Card className="p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Avatar name={child.fullName} color={child.avatarColor} size="lg" />
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-violet-600">
                  Monitoring Student
                </p>
                <h2 className="text-lg font-bold text-slate-900">{child.fullName}</h2>
                <p className="text-xs text-slate-500">
                  {child.rollNumber} · {child.gradeLevel} ·{' '}
                  {childBatches.map((b) => b.code).join(', ')}
                </p>
              </div>
            </div>
            {linkedChildren.length > 1 && (
              <select
                value={child.id}
                onChange={(e) => setSelectedChildId(e.target.value)}
                className={`${inputCls} sm:w-56`}
              >
                {linkedChildren.map((c) => (
                  <option key={c.id} value={c.id}>{c.fullName}</option>
                ))}
              </select>
            )}
          </Card>

          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <StatCard label="Attendance Rate" value={`${attPct}%`} subtitle={`${childAtt.length} classes logged`} icon={<CalendarClock className="h-5 w-5" />} accent="emerald" onClick={() => setTab('schedule')} />
                <StatCard label="Average Score" value={avgScore > 0 ? `${avgScore}%` : '—'} subtitle={`${childGraded.length} graded assignments`} icon={<TrendingUp className="h-5 w-5" />} accent="indigo" onClick={() => setTab('homework')} />
                <StatCard label="Homework Submitted" value={`${childSubs.length} / ${childHomework.length}`} subtitle="Batch assignments" icon={<ClipboardList className="h-5 w-5" />} accent="sky" onClick={() => setTab('homework')} />
                <StatCard label="Doubt Sessions" value={childDoubts.length} subtitle={`${childDoubts.filter((d) => d.status === 'resolved').length} resolved`} icon={<MessageSquareMore className="h-5 w-5" />} accent="violet" onClick={() => setTab('doubts')} />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                <Card className="lg:col-span-2 p-5">
                  <h3 className="text-base font-bold text-slate-900">Subject-Wise Performance</h3>
                  <p className="text-xs text-slate-500 mb-4">Average marks (%) from teacher-corrected homework</p>
                  {subjectChart.length === 0 ? (
                    <p className="text-xs text-slate-500 py-10 text-center">No graded assignments recorded yet.</p>
                  ) : (
                    <div className="h-56">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={subjectChart}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                          <XAxis dataKey="subject" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                          <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }} />
                          <Bar dataKey="score" name="Avg Score %" fill="#8b5cf6" radius={[8, 8, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </Card>

                <Card className="p-5">
                  <h3 className="text-base font-bold text-slate-900 mb-3">Latest Teacher Feedback</h3>
                  {childGraded.length === 0 ? (
                    <p className="text-xs text-slate-500 py-8 text-center">No feedback posted yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {childGraded.slice(0, 3).map((s) => {
                        const hw = childHomework.find((h) => h.id === s.homeworkId);
                        return (
                          <div key={s.id} className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200/80 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-slate-900">{hw?.subject}</span>
                              <Badge tone="emerald">{s.marksObtained}/{hw?.maxMarks} ({s.gradeLetter})</Badge>
                            </div>
                            <p className="mt-1 text-slate-700">{s.feedback}</p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Card>
              </div>
            </div>
          )}

          {tab === 'homework' && (
            <div className="space-y-4">
              <SectionHeader title={`${child.fullName}’s Homework & Corrections`} subtitle="Track completion, grades, and teacher remarks." />
              {childHomework.map((hw) => {
                const sub = childSubs.find((s) => s.homeworkId === hw.id);
                const teacher = db.users.find((u) => u.id === hw.teacherId);
                return (
                  <Card key={hw.id} className="p-5 space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap gap-2">
                          <Badge tone="sky">{hw.subject}</Badge>
                          <StatusBadge status={sub?.status ?? 'pending'} />
                          <Badge tone="slate">Due {formatDate(hw.dueDate)}</Badge>
                        </div>
                        <h3 className="mt-2 text-base font-bold text-slate-900">{hw.title}</h3>
                        <p className="text-xs text-slate-500 mt-0.5">Teacher: {teacher?.fullName}</p>
                      </div>
                      {sub?.marksObtained !== undefined && (
                        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-1.5 text-center shrink-0">
                          <div className="text-sm font-extrabold text-emerald-700">
                            {sub.marksObtained} / {hw.maxMarks}
                          </div>
                          <div className="text-[11px] font-bold text-emerald-600">Grade {sub.gradeLetter}</div>
                        </div>
                      )}
                    </div>
                    {sub?.feedback && (
                      <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-3 text-xs text-emerald-900">
                        <strong className="inline-flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> Teacher Feedback:</strong> {sub.feedback}
                        {sub.corrections && <p className="mt-1 text-emerald-800">Corrections: {sub.corrections}</p>}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}

          {tab === 'schedule' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <Card className="p-5">
                <h3 className="text-base font-bold text-slate-900 mb-3">Weekly Class Timetable</h3>
                <div className="space-y-2.5">
                  {childSchedules.map((sch) => {
                    const t = db.users.find((u) => u.id === sch.teacherId);
                    return (
                      <div key={sch.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                        <div className="flex items-center justify-between">
                          <Badge tone="indigo">{sch.dayOfWeek}</Badge>
                          <span className="font-semibold text-indigo-700">
                            {formatTime12(sch.startTime)} – {formatTime12(sch.endTime)}
                          </span>
                        </div>
                        <p className="mt-1.5 font-bold text-slate-900 text-sm">{sch.subject} — {sch.topic}</p>
                        <p className="text-slate-500 mt-0.5">{t?.fullName} · {sch.mode}</p>
                      </div>
                    );
                  })}
                </div>
              </Card>
              <Card className="p-5">
                <h3 className="text-base font-bold text-slate-900 mb-3">Attendance History ({attPct}%)</h3>
                <div className="space-y-2">
                  {childAtt.map((a) => (
                    <div key={a.id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 text-xs">
                      <div>
                        <span className="font-semibold text-slate-900">{a.subject}</span>
                        <span className="text-slate-500 ml-2">{formatDate(a.sessionDate)}</span>
                        {a.remarks && <p className="text-[11px] text-slate-400">{a.remarks}</p>}
                      </div>
                      <StatusBadge status={a.status} />
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )}

          {tab === 'doubts' && (
            <div>
              <SectionHeader title="Doubt Solving Sessions" subtitle={`Monitor ${child.fullName}’s questions and mentor explanations.`} />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {childDoubts.map((d) => {
                  const t = db.users.find((u) => u.id === d.teacherId);
                  return (
                    <Card key={d.id} className="p-5 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex gap-1.5">
                          <StatusBadge status={d.status} />
                          <Badge tone="sky">{d.subject}</Badge>
                        </div>
                        <span className="text-[11px] text-slate-400">{timeAgo(d.createdAt)}</span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900">{d.topic}</h3>
                      <p className="text-xs text-slate-600">{d.question}</p>
                      <p className="text-[11px] text-slate-500">Teacher: {t?.fullName || 'Pending assignment'}</p>
                      {d.teacherAnswer && (
                        <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-xs text-emerald-900">
                          <strong>Answer:</strong> {d.teacherAnswer}
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'connect' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-5">
                <Card className="p-5">
                  <h3 className="text-base font-bold text-slate-900 mb-3">Message a Teacher or Admin</h3>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      sendParentMessage({
                        studentId: child.id,
                        recipientId: msgRecipientId || contactOptions[0]?.id || '',
                        subject: msgSubject,
                        message: msgBody,
                      });
                      setMsgSubject('');
                      setMsgBody('');
                    }}
                    className="space-y-3"
                  >
                    <div>
                      <label className={labelCls}>Recipient</label>
                      <select
                        value={msgRecipientId || contactOptions[0]?.id || ''}
                        onChange={(e) => setMsgRecipientId(e.target.value)}
                        className={inputCls}
                      >
                        {contactOptions.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.fullName} ({c.role})
                          </option>
                        ))}
                      </select>
                    </div>
                    <input required value={msgSubject} onChange={(e) => setMsgSubject(e.target.value)} placeholder="Subject" className={inputCls} />
                    <textarea required rows={3} value={msgBody} onChange={(e) => setMsgBody(e.target.value)} placeholder={`Ask about ${child.fullName}’s progress, attendance, or timings...`} className={inputCls} />
                    <button type="submit" className={btnPrimary}><Send className="h-4 w-4" /> Send Message</button>
                  </form>
                </Card>

                <Card className="p-5">
                  <h3 className="text-base font-bold text-slate-900 mb-3">My Conversation History</h3>
                  {myMessages.map((pm) => {
                    const rec = db.users.find((u) => u.id === pm.recipientId);
                    return (
                      <div key={pm.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 mb-3 space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-900">{pm.subject}</span>
                          <StatusBadge status={pm.status} />
                        </div>
                        <p className="text-slate-600">To {rec?.fullName}: {pm.message}</p>
                        {pm.reply && (
                          <p className="rounded-lg bg-emerald-50 border border-emerald-200 p-2 text-emerald-900">
                            <strong>Reply:</strong> {pm.reply}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </Card>
              </div>

              <Card className="p-5 h-fit">
                <div className="flex items-center gap-2 mb-3">
                  <Megaphone className="h-5 w-5 text-violet-600" />
                  <h3 className="text-base font-bold text-slate-900">Announcements for Parents</h3>
                </div>
                <div className="space-y-3">
                  {notices.map((n) => (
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
        </>
      )}
    </Layout>
  );
};
