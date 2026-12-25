import React, { useState } from 'react';
import {
  GraduationCap,
  ShieldCheck,
  BookOpen,
  Users,
  Eye,
  EyeOff,
  ArrowRight,
  CheckCircle2,
  Mail,
  Lock,
  UserPlus,
  Clock,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { btnPrimary, inputCls, labelCls } from './ui';
import type { UserRole } from '../types';

const DEMO_ACCOUNTS = [
  { role: 'Admin', name: 'Dr. Meera Nair', email: 'admin@vidyacore.edu', password: 'Admin@123', color: 'bg-indigo-600' },
  { role: 'Teacher', name: 'Prof. Arjun Sharma', email: 'arjun.sharma@vidyacore.edu', password: 'Teacher@123', color: 'bg-sky-600' },
  { role: 'Student', name: 'Aarav Kumar', email: 'aarav.kumar@vidyacore.edu', password: 'Student@123', color: 'bg-emerald-600' },
  { role: 'Parent', name: 'Mr. Rajesh Kumar', email: 'rajesh.kumar@vidyacore.edu', password: 'Parent@123', color: 'bg-violet-600' },
];

export const AuthPage: React.FC = () => {
  const { db, login, submitSignupRequest, resetDemoData } = useApp();
  const [mode, setMode] = useState<'login' | 'signup'>('login');

  // Login form
  const [email, setEmail] = useState('admin@vidyacore.edu');
  const [password, setPassword] = useState('Admin@123');
  const [showPass, setShowPass] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Signup form
  const [fullName, setFullName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [requestedRole, setRequestedRole] = useState<Exclude<UserRole, 'admin'>>('student');
  const [preferredBatchCode, setPreferredBatchCode] = useState(db.batches[0]?.code ?? '');
  const [gradeOrSubject, setGradeOrSubject] = useState('Grade 12');
  const [linkedStudentEmail, setLinkedStudentEmail] = useState('');
  const [message, setMessage] = useState('');
  const [signupError, setSignupError] = useState('');
  const [signupDone, setSignupDone] = useState(false);

  const pendingCount = db.signupRequests.filter((r) => r.status === 'pending').length;

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const res = login(email, password);
    if (!res.ok) setLoginError(res.error ?? 'Unable to sign in.');
  };

  const handleSignup = (e: React.FormEvent) => {
    e.preventDefault();
    setSignupError('');
    if (!fullName.trim() || !signupEmail.trim() || !phone.trim()) {
      setSignupError('Please fill in your full name, email address, and phone number.');
      return;
    }
    const res = submitSignupRequest({
      fullName: fullName.trim(),
      email: signupEmail.trim(),
      phone: phone.trim(),
      requestedRole,
      preferredBatchCode: requestedRole === 'parent' ? undefined : preferredBatchCode,
      gradeOrSubject: requestedRole === 'parent' ? undefined : gradeOrSubject.trim(),
      linkedStudentEmail: requestedRole === 'parent' ? linkedStudentEmail.trim() : undefined,
      message: message.trim(),
    });
    if (!res.ok) {
      setSignupError(res.error ?? 'Could not submit request.');
      return;
    }
    setSignupDone(true);
    setFullName('');
    setSignupEmail('');
    setPhone('');
    setMessage('');
    setLinkedStudentEmail('');
  };

  const fillDemo = (acc: (typeof DEMO_ACCOUNTS)[number]) => {
    setMode('login');
    setEmail(acc.email);
    setPassword(acc.password);
    setLoginError('');
  };

  return (
    <div className="min-h-screen bg-[#f4f6fb] flex flex-col lg:flex-row">
      {/* Left Brand Showcase */}
      <div className="lg:w-[46%] bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 text-white p-8 lg:p-12 flex flex-col justify-between relative overflow-hidden">
        <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 h-80 w-80 rounded-full bg-sky-500/15 blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-indigo-500 flex items-center justify-center shadow-lg shadow-indigo-500/30">
              <GraduationCap className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight">VidyaCore</h1>
              <p className="text-xs text-indigo-200/80">Unified Academic Command Center</p>
            </div>
          </div>

          <div className="mt-10 lg:mt-14">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-xs font-medium text-indigo-200">
              <ShieldCheck className="h-3.5 w-3.5" /> Admin-Provisioned Access Portal
            </span>
            <h2 className="mt-5 text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight">
              One connected workspace for every role in your academy.
            </h2>
            <p className="mt-4 text-sm text-slate-300 leading-relaxed max-w-md">
              Manage class timings, doubt-solving clinics, batch homework, grading, attendance,
              and parent progress updates—all governed by admin-approved email & password accounts.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-lg">
            {[
              { icon: <ShieldCheck className="h-4 w-4 text-indigo-300" />, title: 'Admin Governance', desc: 'Review sign-ups & issue credentials' },
              { icon: <BookOpen className="h-4 w-4 text-sky-300" />, title: 'Teacher Studio', desc: 'Assign batch homework & grade' },
              { icon: <GraduationCap className="h-4 w-4 text-emerald-300" />, title: 'Student Hub', desc: 'Timings, doubts & homework' },
              { icon: <Users className="h-4 w-4 text-violet-300" />, title: 'Parent Connect', desc: 'Live attendance, marks & chats' },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-xl bg-white/[0.06] border border-white/10 p-3.5 backdrop-blur-xs"
              >
                <div className="flex items-center gap-2 font-semibold text-sm text-white">
                  {item.icon}
                  {item.title}
                </div>
                <p className="mt-1 text-xs text-slate-300/90">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Sample Credentials Quick Fill */}
        <div className="relative z-10 mt-10 pt-6 border-t border-white/10">
          <div className="flex items-center justify-between mb-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-200">
              Sample Accounts (Click to Autofill)
            </p>
            <button
              onClick={resetDemoData}
              className="inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white transition-colors"
              title="Reset local demo database"
            >
              <RotateCcw className="h-3 w-3" /> Reset Data
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => fillDemo(acc)}
                className="text-left rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 px-3 py-2.5 transition-all group"
              >
                <div className="flex items-center justify-between">
                  <span className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-bold text-white ${acc.color}`}>
                    {acc.role}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                </div>
                <p className="mt-1.5 text-xs font-medium text-white truncate">{acc.email}</p>
                <p className="text-[11px] text-slate-300/80 font-mono">{acc.password}</p>
              </button>
            ))}
          </div>
          {pendingCount > 0 && (
            <p className="mt-3 text-[11px] text-amber-300/90 flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" />
              {pendingCount} pending sign-up request{pendingCount > 1 ? 's' : ''} currently waiting in Admin’s approval queue.
            </p>
          )}
        </div>
      </div>

      {/* Right Auth Form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">
          {/* Tabs */}
          <div className="bg-white border border-slate-200 rounded-2xl p-1.5 grid grid-cols-2 gap-1 mb-6 shadow-xs">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setSignupDone(false);
              }}
              className={`rounded-xl py-2.5 text-sm font-semibold transition-all ${
                mode === 'login'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setLoginError('');
              }}
              className={`rounded-xl py-2.5 text-sm font-semibold transition-all flex items-center justify-center gap-1.5 ${
                mode === 'signup'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              <UserPlus className="h-4 w-4" /> Sign Up
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-6 sm:p-8">
            {mode === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                    Sign in to VidyaCore
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Enter the email address and password provided by your Administrator.
                  </p>
                </div>

                {loginError && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                    {loginError}
                  </div>
                )}

                <div>
                  <label className={labelCls}>Email Address</label>
                  <div className="relative">
                    <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@vidyacore.edu"
                      className={`${inputCls} pl-10`}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelCls}>Password</label>
                  <div className="relative">
                    <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className={`${inputCls} pl-10 pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(!showPass)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    >
                      {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button type="submit" className={`${btnPrimary} w-full mt-2`}>
                  Sign In to Dashboard <ArrowRight className="h-4 w-4" />
                </button>

                <p className="text-center text-xs text-slate-500 pt-2">
                  New student, teacher, or parent?{' '}
                  <button
                    type="button"
                    onClick={() => setMode('signup')}
                    className="font-semibold text-indigo-600 hover:underline"
                  >
                    Submit a Sign-Up Request
                  </button>
                </p>
              </form>
            ) : signupDone ? (
              <div className="text-center py-6 space-y-3 animate-fade-in">
                <div className="mx-auto h-14 w-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <h3 className="text-xl font-bold text-slate-900">Request Sent to Admin!</h3>
                <p className="text-sm text-slate-500 leading-relaxed">
                  Your registration application has been delivered to the Administrator’s approval
                  queue. Once reviewed, the Admin will approve your account and issue your login
                  email & password.
                </p>
                <div className="pt-3 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      fillDemo(DEMO_ACCOUNTS[0]);
                    }}
                    className={`${btnPrimary} w-full`}
                  >
                    Sign In as Admin to Review Now
                  </button>
                  <button
                    type="button"
                    onClick={() => setSignupDone(false)}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800 py-1.5"
                  >
                    Submit another sign-up request
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSignup} className="space-y-3.5">
                <div>
                  <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                    Request Portal Access
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                    New sign-ups go directly to the <strong>Admin Dashboard</strong>. After approval,
                    you’ll receive an admin-issued email & password to log in.
                  </p>
                </div>

                {signupError && (
                  <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                    {signupError}
                  </div>
                )}

                <div>
                  <label className={labelCls}>I am applying as a</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['student', 'teacher', 'parent'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => {
                          setRequestedRole(r);
                          setGradeOrSubject(r === 'teacher' ? 'Mathematics' : 'Grade 12');
                        }}
                        className={`rounded-xl py-2 text-xs font-semibold capitalize border transition-all ${
                          requestedRole === r
                            ? 'bg-indigo-50 border-indigo-500 text-indigo-700'
                            : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Full Name *</label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Riya Verma"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Phone Number *</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+91 98XXX XXXXX"
                      className={inputCls}
                    />
                  </div>
                </div>

                <div>
                  <label className={labelCls}>Contact Email Address *</label>
                  <input
                    type="email"
                    required
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    placeholder="you@example.com"
                    className={inputCls}
                  />
                </div>

                {requestedRole === 'parent' ? (
                  <div>
                    <label className={labelCls}>Child’s Registered Student Email</label>
                    <input
                      type="email"
                      value={linkedStudentEmail}
                      onChange={(e) => setLinkedStudentEmail(e.target.value)}
                      placeholder="e.g. aarav.kumar@vidyacore.edu"
                      className={inputCls}
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>
                        {requestedRole === 'teacher' ? 'Subject Specialization' : 'Grade / Class'}
                      </label>
                      <input
                        type="text"
                        value={gradeOrSubject}
                        onChange={(e) => setGradeOrSubject(e.target.value)}
                        placeholder={requestedRole === 'teacher' ? 'e.g. Physics' : 'e.g. Grade 12'}
                        className={inputCls}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Preferred Batch</label>
                      <select
                        value={preferredBatchCode}
                        onChange={(e) => setPreferredBatchCode(e.target.value)}
                        className={inputCls}
                      >
                        {db.batches.map((b) => (
                          <option key={b.id} value={b.code}>
                            {b.code} ({b.gradeLevel})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                <div>
                  <label className={labelCls}>Message / Notes for Admin</label>
                  <textarea
                    rows={2}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Brief introduction, preferred schedule, or batch notes..."
                    className={inputCls}
                  />
                </div>

                <button type="submit" className={`${btnPrimary} w-full`}>
                  Send Sign-Up Request to Admin <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
