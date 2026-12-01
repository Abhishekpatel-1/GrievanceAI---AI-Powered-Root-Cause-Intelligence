import React, { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle,
  TrendingDown,
  AlertTriangle,
  Info,
  Calendar,
  MapPin,
  Shield,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import KPICard from '../components/KPICard';
import { getInterventions, getInterventionMetrics } from '../api';
import { mockInterventions, mockInterventionMetrics } from '../data/mockData';

const EFFECTIVENESS_BADGE = {
  'High Impact': 'bg-emerald-100 text-emerald-700 border border-emerald-200',
  'Moderate Impact': 'bg-blue-100 text-blue-700 border border-blue-200',
  'Early Stage': 'bg-amber-100 text-amber-800 border border-amber-200',
};

export default function InterventionTracking() {
  const [interventions, setInterventions] = useState([]);
  const [metrics, setMetrics] = useState(mockInterventionMetrics);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [list, met] = await Promise.all([getInterventions(), getInterventionMetrics()]);
        if (!active) return;
        setInterventions(list && list.length > 0 ? list : mockInterventions);
        setMetrics(met || mockInterventionMetrics);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const chartData = interventions.map((item) => ({
    name: item.name.length > 22 ? `${item.name.slice(0, 22)}...` : item.name,
    fullName: item.name,
    before: item.before_complaints,
    after: item.after_complaints,
    reduction: item.reduction_pct,
  }));

  const emergingIssues = metrics?.emerging_issues || mockInterventionMetrics.emerging_issues;

  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-bold text-navy">Intervention Effectiveness & Impact Tracking</h2>
        <p className="text-sm text-slate-500">
          Monitor preventive field actions, before/after complaint trends, and emerging anomaly alerts
        </p>
      </div>

      {/* Required Correlation Disclaimer */}
      <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-center gap-3">
        <Info className="w-5 h-5 text-amber-600 shrink-0" />
        <p className="text-xs sm:text-sm font-medium text-amber-900">
          <strong>Analytical Disclaimer:</strong> Correlation does not imply causation. Reductions may have multiple contributing factors such as seasonal shifts, parallel municipal maintenance, or reporting variations.
        </p>
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <KPICard
          icon={Activity}
          color="blue"
          title="Active Interventions"
          value={metrics.active_interventions ?? 5}
          subtitle="Under field execution"
          loading={loading}
        />
        <KPICard
          icon={CheckCircle}
          color="green"
          title="Completed Interventions"
          value={metrics.completed_interventions ?? 4}
          subtitle="Post-intervention monitoring"
          loading={loading}
        />
        <KPICard
          icon={TrendingDown}
          color="teal"
          title="Avg Complaint Reduction"
          value={`${metrics.avg_reduction_pct ?? 52.5}%`}
          trend={18.4}
          trendLabel="observed post-action"
          loading={loading}
        />
        <KPICard
          icon={AlertTriangle}
          color="red"
          title="Emerging Issues Detected"
          value={metrics.emerging_issues_count ?? emergingIssues.length}
          subtitle="Early-warning velocity spikes"
          loading={loading}
        />
      </div>

      {/* Before / After Comparison Chart */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-xl font-bold text-navy">
              Before vs. After Intervention Complaint Volume
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              30-day pre-intervention complaint baseline compared against 30-day post-intervention window
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium bg-slate-100 text-slate-600">
            <Shield className="w-3.5 h-3.5 text-teal" />
            Observational Comparison
          </span>
        </div>

        {loading ? (
          <div className="h-80 rounded-lg skeleton-shimmer" />
        ) : (
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 20, left: -10, bottom: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: '#64748B', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(value, name) => [`${value} complaints`, name]}
                  labelFormatter={(_, payload) => payload?.[0]?.payload?.fullName || ''}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #E2E8F0',
                    boxShadow: '0 8px 20px -6px rgba(15, 23, 42, 0.15)',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="before"
                  name="Before Intervention"
                  fill="#F59E0B"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                />
                <Bar
                  dataKey="after"
                  name="After Intervention"
                  fill="#14B8A6"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={36}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Effectiveness Matrix + Completion Timeline */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Effectiveness Matrix Table */}
        <div className="xl:col-span-7 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="mb-4">
            <h3 className="text-xl font-bold text-navy">Intervention Effectiveness Matrix</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Measured grievance volume shifts and execution status per intervention
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pr-3">Intervention</th>
                  <th className="py-3 px-2">Department</th>
                  <th className="py-3 px-2 text-right">Before</th>
                  <th className="py-3 px-2 text-right">After</th>
                  <th className="py-3 px-2 text-right">Reduction</th>
                  <th className="py-3 pl-2 text-right">Rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {interventions.map((item, idx) => (
                  <tr
                    key={item.id}
                    className={`hover:bg-blue-50/40 transition-colors ${
                      idx % 2 === 1 ? 'bg-slate-50/60' : 'bg-white'
                    }`}
                  >
                    <td className="py-3.5 pr-3">
                      <p className="font-semibold text-navy">{item.name}</p>
                      <p className="text-[11px] text-slate-500">{item.location}</p>
                    </td>
                    <td className="py-3.5 px-2 text-xs text-slate-700 whitespace-nowrap">
                      {item.department}
                    </td>
                    <td className="py-3.5 px-2 text-right font-semibold text-amber-600">
                      {item.before_complaints}
                    </td>
                    <td className="py-3.5 px-2 text-right font-semibold text-teal-700">
                      {item.after_complaints}
                    </td>
                    <td className="py-3.5 px-2 text-right font-bold text-emerald-600">
                      -{item.reduction_pct}%
                    </td>
                    <td className="py-3.5 pl-2 text-right whitespace-nowrap">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                          EFFECTIVENESS_BADGE[item.effectiveness] || EFFECTIVENESS_BADGE['Early Stage']
                        }`}
                      >
                        {item.effectiveness}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Action Completion Timeline */}
        <div className="xl:col-span-5 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="mb-4">
            <h3 className="text-xl font-bold text-navy">Action Completion Timeline</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Chronological rollout and completion milestones
            </p>
          </div>

          <div className="relative pl-6 space-y-5 before:content-[''] before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
            {interventions.map((item) => {
              const isCompleted = item.status === 'completed';
              return (
                <div key={item.id} className="relative">
                  <span
                    className={`absolute -left-[22px] top-1 w-4 h-4 rounded-full border-2 border-white shadow-sm ${
                      isCompleted ? 'bg-emerald-500' : 'bg-royal'
                    }`}
                  />
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-gray-200/80 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-navy">{item.name}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                          isCompleted
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-blue-100 text-royal'
                        }`}
                      >
                        {item.status.replace('_', ' ')}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{item.notes}</p>
                    <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {item.start_date} → {item.completion_date}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-teal" />
                        {item.location}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Emerging Issues Alert Section */}
      <div className="bg-white rounded-xl shadow-sm border border-red-200 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-red-100 text-red-600 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-navy">Emerging Issues Alert</h3>
              <p className="text-xs text-slate-500">
                Early-warning anomaly detection flagging rapid 14-day grievance velocity surges
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {emergingIssues.map((issue) => (
            <div
              key={issue.id}
              className="p-4 rounded-xl bg-red-50/50 border border-red-200/80 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-red-700">{issue.id}</span>
                <span className="rounded-full px-2.5 py-0.5 text-xs font-bold bg-red-100 text-red-700">
                  +{issue.surge_pct}% Surge
                </span>
              </div>
              <h4 className="text-sm font-bold text-navy leading-snug">{issue.title}</h4>
              <p className="text-xs text-slate-600 leading-relaxed">{issue.summary}</p>
              <div className="pt-2 border-t border-red-200/60 flex items-center justify-between text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-red-500" />
                  {issue.location}
                </span>
                <strong>{issue.complaints_last_14d} tickets / 14d</strong>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
