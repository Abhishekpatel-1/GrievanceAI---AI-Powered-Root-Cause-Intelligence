import React from 'react';
import { TrendingUp, TrendingDown } from 'lucide-react';

const COLOR_MAP = {
  blue: {
    bg: 'bg-blue-50',
    text: 'text-royal',
    ring: 'ring-blue-100',
  },
  orange: {
    bg: 'bg-amber-50',
    text: 'text-amber-600',
    ring: 'ring-amber-100',
  },
  teal: {
    bg: 'bg-teal/10',
    text: 'text-teal',
    ring: 'ring-teal/20',
  },
  red: {
    bg: 'bg-red-50',
    text: 'text-red-600',
    ring: 'ring-red-100',
  },
  green: {
    bg: 'bg-emerald-50',
    text: 'text-emerald-600',
    ring: 'ring-emerald-100',
  },
  purple: {
    bg: 'bg-violet-50',
    text: 'text-violet-600',
    ring: 'ring-violet-100',
  },
};

export default function KPICard({
  icon: Icon,
  color = 'blue',
  title,
  value,
  trend,
  trendLabel = 'vs last month',
  subtitle,
  invertTrendColor = false,
  loading = false,
}) {
  const palette = COLOR_MAP[color] || COLOR_MAP.blue;

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="flex items-start justify-between">
          <div className="space-y-3 flex-1">
            <div className="h-3.5 w-28 rounded skeleton-shimmer" />
            <div className="h-8 w-20 rounded skeleton-shimmer" />
            <div className="h-3 w-32 rounded skeleton-shimmer" />
          </div>
          <div className="w-12 h-12 rounded-full skeleton-shimmer" />
        </div>
      </div>
    );
  }

  const hasTrend = typeof trend === 'number' && !Number.isNaN(trend);
  const isPositive = trend >= 0;
  // For metrics like complaints/high-priority areas, a drop (negative trend) can be good!
  const isGoodTrend = invertTrendColor ? !isPositive : isPositive;

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 transition-all duration-200 hover:shadow-md hover:-translate-y-0.5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-slate-500 truncate">{title}</p>
          <p className="mt-2 text-3xl font-bold tracking-tight text-navy">{value}</p>

          {hasTrend && (
            <div className="mt-2.5 flex items-center gap-1.5 text-xs">
              <span
                className={`inline-flex items-center gap-0.5 font-semibold px-2 py-0.5 rounded-full ${
                  isGoodTrend
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-red-50 text-red-700'
                }`}
              >
                {isPositive ? (
                  <TrendingUp className="w-3.5 h-3.5" />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5" />
                )}
                {isPositive ? `+${trend}%` : `${trend}%`}
              </span>
              <span className="text-slate-400 truncate">{trendLabel}</span>
            </div>
          )}

          {subtitle && !hasTrend && (
            <p className="mt-2.5 text-xs text-slate-500 truncate">{subtitle}</p>
          )}
        </div>

        {Icon && (
          <div
            className={`w-12 h-12 rounded-full ${palette.bg} ${palette.text} ring-4 ${palette.ring} flex items-center justify-center shrink-0`}
          >
            <Icon className="w-6 h-6" />
          </div>
        )}
      </div>
    </div>
  );
}
