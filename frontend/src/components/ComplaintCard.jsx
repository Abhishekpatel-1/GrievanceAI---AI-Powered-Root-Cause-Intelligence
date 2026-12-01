import React from 'react';
import { Building2, MapPin, Calendar, Repeat, Brain } from 'lucide-react';

export const PRIORITY_STYLES = {
  critical: 'bg-red-100 text-red-700 border border-red-200',
  high: 'bg-orange-100 text-orange-700 border border-orange-200',
  medium: 'bg-amber-100 text-amber-800 border border-amber-200',
  low: 'bg-emerald-100 text-emerald-700 border border-emerald-200',
};

export const STATUS_STYLES = {
  open: 'bg-blue-100 text-blue-700 border border-blue-200',
  in_progress: 'bg-amber-100 text-amber-800 border border-amber-200',
  resolved: 'bg-emerald-100 text-emerald-700 border border-emerald-200',
  reopened: 'bg-red-100 text-red-700 border border-red-200',
};

export function formatStatusLabel(status = '') {
  const map = {
    open: 'Open',
    in_progress: 'In Progress',
    resolved: 'Resolved',
    reopened: 'Reopened',
  };
  return map[status] || status.replace('_', ' ');
}

export function formatDate(dateStr) {
  if (!dateStr) return 'Recent';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default function ComplaintCard({
  complaint,
  onClick,
  expanded = false,
  showDescription = true,
  children,
}) {
  const priority = (complaint.priority || 'medium').toLowerCase();
  const status = (complaint.status || 'open').toLowerCase();

  return (
    <div
      onClick={onClick}
      className={`bg-white rounded-xl shadow-sm border transition-all duration-200 p-5 ${
        onClick ? 'cursor-pointer hover:shadow-md hover:border-blue-200' : ''
      } ${expanded ? 'border-royal ring-2 ring-blue-100' : 'border-gray-100'}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1 flex-1 min-w-[200px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
              {complaint.id}
            </span>
            {complaint.is_repeated && (
              <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium bg-orange-50 text-orange-700 border border-orange-200">
                <Repeat className="w-3 h-3" />
                Repeated ({complaint.repeat_count || 2}x)
              </span>
            )}
            {complaint.language && complaint.language !== 'English' && (
              <span className="rounded-full px-2.5 py-0.5 text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                {complaint.language}
              </span>
            )}
          </div>

          <h3 className="text-base font-semibold text-navy leading-snug">
            {complaint.title}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span
            className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
              STATUS_STYLES[status] || STATUS_STYLES.open
            }`}
          >
            {formatStatusLabel(status)}
          </span>
          <span
            className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
              PRIORITY_STYLES[priority] || PRIORITY_STYLES.medium
            }`}
          >
            {priority}
          </span>
        </div>
      </div>

      {showDescription && complaint.description && (
        <p className={`mt-2.5 text-sm text-slate-600 ${expanded ? '' : 'line-clamp-2'}`}>
          {complaint.description}
        </p>
      )}

      <div className="mt-4 pt-3 border-t border-gray-100 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
          <Building2 className="w-3.5 h-3.5 text-royal" />
          {complaint.department}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-teal" />
          {complaint.location || complaint.district}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Calendar className="w-3.5 h-3.5 text-slate-400" />
          {formatDate(complaint.created_at)}
        </span>
        {complaint.ai_category && (
          <span className="inline-flex items-center gap-1.5 ml-auto text-royal bg-blue-50 px-2.5 py-0.5 rounded-full font-medium">
            <Brain className="w-3 h-3" />
            {complaint.ai_category}
          </span>
        )}
      </div>

      {children}
    </div>
  );
}
