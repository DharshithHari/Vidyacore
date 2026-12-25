import React, { useEffect } from 'react';
import { X, CheckCircle2, AlertCircle, Info, AlertTriangle } from 'lucide-react';
import { getInitials } from '../lib/utils';
import type { ToastMessage } from '../types';

export const Badge: React.FC<{
  children: React.ReactNode;
  tone?: 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky' | 'violet' | 'slate';
  className?: string;
}> = ({ children, tone = 'slate', className = '' }) => {
  const tones = {
    indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-200/80',
    emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200/80',
    amber: 'bg-amber-50 text-amber-700 ring-amber-200/80',
    rose: 'bg-rose-50 text-rose-700 ring-rose-200/80',
    sky: 'bg-sky-50 text-sky-700 ring-sky-200/80',
    violet: 'bg-violet-50 text-violet-700 ring-violet-200/80',
    slate: 'bg-slate-100 text-slate-700 ring-slate-200/80',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  );
};

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const map: Record<string, { label: string; tone: React.ComponentProps<typeof Badge>['tone'] }> = {
    active: { label: 'Active', tone: 'emerald' },
    inactive: { label: 'Inactive', tone: 'slate' },
    suspended: { label: 'Suspended', tone: 'rose' },
    pending: { label: 'Pending', tone: 'amber' },
    approved: { label: 'Approved', tone: 'emerald' },
    rejected: { label: 'Rejected', tone: 'rose' },
    submitted: { label: 'Submitted', tone: 'sky' },
    graded: { label: 'Graded', tone: 'emerald' },
    late: { label: 'Late', tone: 'amber' },
    overdue: { label: 'Overdue', tone: 'rose' },
    revision_requested: { label: 'Needs Revision', tone: 'rose' },
    scheduled: { label: 'Scheduled', tone: 'sky' },
    resolved: { label: 'Resolved', tone: 'emerald' },
    cancelled: { label: 'Cancelled', tone: 'slate' },
    present: { label: 'Present', tone: 'emerald' },
    absent: { label: 'Absent', tone: 'rose' },
    excused: { label: 'Excused', tone: 'sky' },
    open: { label: 'Open', tone: 'amber' },
    replied: { label: 'Replied', tone: 'emerald' },
    low: { label: 'Low', tone: 'slate' },
    medium: { label: 'Medium', tone: 'sky' },
    high: { label: 'High', tone: 'amber' },
    urgent: { label: 'Urgent', tone: 'rose' },
    important: { label: 'Important', tone: 'amber' },
    normal: { label: 'Normal', tone: 'slate' },
  };
  const cfg = map[status] ?? { label: status.replace(/_/g, ' '), tone: 'slate' };
  return <Badge tone={cfg.tone}>{cfg.label}</Badge>;
};

export const RoleBadge: React.FC<{ role: string }> = ({ role }) => {
  const map: Record<string, React.ComponentProps<typeof Badge>['tone']> = {
    admin: 'indigo',
    teacher: 'sky',
    student: 'emerald',
    parent: 'violet',
  };
  return (
    <Badge tone={map[role] ?? 'slate'} className="capitalize">
      {role}
    </Badge>
  );
};

export const Avatar: React.FC<{
  name: string;
  color?: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ name, color = '#4f46e5', size = 'md' }) => {
  const dims =
    size === 'sm'
      ? 'h-8 w-8 text-xs'
      : size === 'lg'
        ? 'h-12 w-12 text-base'
        : 'h-9 w-9 text-xs';
  return (
    <div
      style={{ backgroundColor: color }}
      className={`${dims} shrink-0 rounded-full font-semibold text-white flex items-center justify-center shadow-xs select-none`}
    >
      {getInitials(name)}
    </div>
  );
};

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div
    className={`rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${className}`}
  >
    {children}
  </div>
);

export const StatCard: React.FC<{
  label: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  accent?: 'indigo' | 'emerald' | 'amber' | 'rose' | 'sky' | 'violet';
  onClick?: () => void;
}> = ({ label, value, subtitle, icon, accent = 'indigo', onClick }) => {
  const accents = {
    indigo: 'bg-indigo-50 text-indigo-600',
    emerald: 'bg-emerald-50 text-emerald-600',
    amber: 'bg-amber-50 text-amber-600',
    rose: 'bg-rose-50 text-rose-600',
    sky: 'bg-sky-50 text-sky-600',
    violet: 'bg-violet-50 text-violet-600',
  };
  return (
    <div
      onClick={onClick}
      className={`rounded-2xl bg-white border border-slate-200/80 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-all ${
        onClick ? 'cursor-pointer hover:border-indigo-300 hover:shadow-sm' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
        </div>
        <div className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 ${accents[accent]}`}>
          {icon}
        </div>
      </div>
    </div>
  );
};

export const SectionHeader: React.FC<{
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}> = ({ title, subtitle, action }) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
    <div>
      <h2 className="text-xl font-bold tracking-tight text-slate-900">{title}</h2>
      {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
    </div>
    {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
  </div>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center py-12 px-6 text-center rounded-2xl border border-dashed border-slate-300/90 bg-slate-50/60">
    <div className="h-12 w-12 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 mb-3 shadow-xs">
      {icon}
    </div>
    <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
    <p className="mt-1 text-xs text-slate-500 max-w-sm">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidth = 'max-w-lg', children }) => {
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div
        className={`relative w-full ${maxWidth} max-h-[90vh] flex flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 animate-fade-in overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-100 shrink-0">
          <div>
            <h3 className="text-lg font-bold text-slate-900">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

export const ToastContainer: React.FC<{
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;
  const styles = {
    success: { icon: <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />, ring: 'border-emerald-200' },
    error: { icon: <AlertCircle className="h-5 w-5 text-rose-500 shrink-0" />, ring: 'border-rose-200' },
    warning: { icon: <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />, ring: 'border-amber-200' },
    info: { icon: <Info className="h-5 w-5 text-sky-500 shrink-0" />, ring: 'border-sky-200' },
  };
  return (
    <div className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4 sm:px-0">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-start gap-3 rounded-xl bg-white p-3.5 shadow-lg border ${styles[t.type].ring} animate-slide-in-right`}
        >
          {styles[t.type].icon}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-slate-900">{t.title}</p>
            {t.description && <p className="text-xs text-slate-500 mt-0.5">{t.description}</p>}
          </div>
          <button
            onClick={() => onDismiss(t.id)}
            className="text-slate-400 hover:text-slate-600 p-0.5"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
};

export const inputCls =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/15 transition-all';

export const labelCls = 'block text-xs font-semibold text-slate-700 mb-1.5';

export const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 active:scale-[0.99] transition-all disabled:opacity-50';

export const btnSecondary =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-all disabled:opacity-50';

export const btnDanger =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 transition-all disabled:opacity-50';
