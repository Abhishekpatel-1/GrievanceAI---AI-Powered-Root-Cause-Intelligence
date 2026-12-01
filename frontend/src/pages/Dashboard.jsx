import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileText,
  Copy,
  Brain,
  AlertTriangle,
  FileSearch,
  MapPin,
  Lightbulb,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  Legend,
} from 'recharts';
import KPICard from '../components/KPICard';
import { PRIORITY_STYLES, STATUS_STYLES, formatStatusLabel, formatDate } from '../components/ComplaintCard';
import { getDashboard } from '../api';
import { CHART_COLORS, mockDashboard } from '../data/mockData';

export default function Dashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const res = await getDashboard();
      setData(res || mockDashboard);
    } catch {
      setData(mockDashboard);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const dashboard = data || mockDashboard;
  const kpis = dashboard.kpis || mockDashboard.kpis;
  const trends = dashboard.trends || mockDashboard.trends;
  const deptDist = dashboard.department_distribution || mockDashboard.department_distribution;
  const statusDist = dashboard.status_distribution || mockDashboard.status_distribution;
  const priorityDist = dashboard.priority_distribution || mockDashboard.priority_distribution;
  const recentComplaints = (dashboard.recent_complaints || mockDashboard.recent_complaints).slice(0, 5);

  return (
    <div className="p-6 space-y-6 max-w-[1600px] mx-auto">
      {/* Header action strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy">Executive Command Overview</h2>
          <p className="text-sm text-slate-500">
            Real-time grievance intake, repeat pattern detection, and systemic root-cause visibility
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium bg-white border border-gray-200 text-slate-700 hover:bg-slate-50 transition-all duration-200"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-royal' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/analyze')}
            className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold bg-royal text-white hover:bg-blue-700 transition-all duration-200 shadow-sm"
          >
            <FileSearch className="w-4 h-4" />
            <span>Analyze Complaint</span>
          </button>
        </div>
      </div>

      {/* Top Row - 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <KPICard
          icon={FileText}
          color="blue"
          title="Total Complaints"
          value={(kpis.total_complaints ?? 1482).toLocaleString()}
          trend={kpis.total_trend ?? 8.4}
          trendLabel="vs last month"
          loading={loading}
        />
        <KPICard
          icon={Copy}
          color="orange"
          title="Repeated Complaints"
          value={(kpis.repeated_complaints ?? 418).toLocaleString()}
          trend={kpis.repeated_trend ?? -6.2}
          trendLabel="repeat rate declining"
          invertTrendColor
          loading={loading}
        />
        <KPICard
          icon={Brain}
          color="teal"
          title="Root Causes Identified"
          value={kpis.root_causes_identified ?? 9}
          trend={kpis.root_causes_trend ?? 12.5}
          trendLabel="AI + verified clusters"
          loading={loading}
        />
        <KPICard
          icon={AlertTriangle}
          color="red"
          title="High Priority Areas"
          value={kpis.high_priority_areas ?? 12}
          trend={kpis.high_priority_trend ?? -14.3}
          trendLabel="critical hotspots"
          invertTrendColor
          loading={loading}
        />
      </div>

      {/* Second Row - Complaint Trends & Department Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-xl font-bold text-navy">Complaint Trends (6 Months)</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Monthly intake vs resolved and repeat complaint volume
              </p>
            </div>
          </div>

          {loading ? (
            <div className="h-72 rounded-lg skeleton-shimmer" />
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trends} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="totalGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="resolvedGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#14B8A6" stopOpacity={0.26} />
                      <stop offset="95%" stopColor="#14B8A6" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      boxShadow: '0 8px 20px -6px rgba(15, 23, 42, 0.15)',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Area
                    type="monotone"
                    dataKey="total"
                    name="Total Complaints"
                    stroke="#2563EB"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#totalGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="resolved"
                    name="Resolved"
                    stroke="#14B8A6"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#resolvedGrad)"
                  />
                  <Area
                    type="monotone"
                    dataKey="repeated"
                    name="Repeated"
                    stroke="#F59E0B"
                    strokeWidth={2}
                    fillOpacity={0.08}
                    fill="#F59E0B"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-xl font-bold text-navy">Department Distribution</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Complaint share across municipal and state departments
              </p>
            </div>
          </div>

          {loading ? (
            <div className="h-72 rounded-lg skeleton-shimmer" />
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={deptDist}
                    dataKey="count"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={95}
                    paddingAngle={2}
                  >
                    {deptDist.map((entry, idx) => (
                      <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val, name) => [`${val} complaints`, name]}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      boxShadow: '0 8px 20px -6px rgba(15, 23, 42, 0.15)',
                    }}
                  />
                  <Legend
                    layout="vertical"
                    align="right"
                    verticalAlign="middle"
                    wrapperStyle={{ fontSize: '12px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Third Row - Status Distribution & Priority Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="mb-4">
            <h3 className="text-xl font-bold text-navy">Status Distribution</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Breakdown across Open, In Progress, Resolved, and Reopened tickets
            </p>
          </div>

          {loading ? (
            <div className="h-64 rounded-lg skeleton-shimmer" />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusDist} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="label" tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: '#64748B', fontSize: 12 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(val) => [`${val} complaints`, 'Count']}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      boxShadow: '0 8px 20px -6px rgba(15, 23, 42, 0.15)',
                    }}
                  />
                  <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={56}>
                    {statusDist.map((entry, idx) => (
                      <Cell key={entry.label} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="mb-4">
            <h3 className="text-xl font-bold text-navy">Priority Distribution</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              AI-assisted urgency stratification across active and historical grievances
            </p>
          </div>

          {loading ? (
            <div className="h-64 rounded-lg skeleton-shimmer" />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={priorityDist}
                    dataKey="count"
                    nameKey="label"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={90}
                    paddingAngle={4}
                  >
                    {priorityDist.map((entry, idx) => {
                      const priorityColorMap = {
                        Critical: '#EF4444',
                        High: '#F59E0B',
                        Medium: '#2563EB',
                        Low: '#14B8A6',
                      };
                      return (
                        <Cell
                          key={entry.label}
                          fill={priorityColorMap[entry.label] || CHART_COLORS[idx % CHART_COLORS.length]}
                        />
                      );
                    })}
                  </Pie>
                  <Tooltip
                    formatter={(val, name) => [`${val} complaints`, name]}
                    contentStyle={{
                      borderRadius: '10px',
                      border: '1px solid #E2E8F0',
                      boxShadow: '0 8px 20px -6px rgba(15, 23, 42, 0.15)',
                    }}
                  />
                  <Legend
                    layout="vertical"
                    align="right"
                    verticalAlign="middle"
                    wrapperStyle={{ fontSize: '12px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Row - Recent Complaints Table + Quick Action Buttons */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-xl font-bold text-navy">Recent Complaints</h3>
              <p className="text-xs text-slate-500 mt-0.5">5 most recent citizen submissions</p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/complaints')}
              className="inline-flex items-center gap-1 text-sm font-semibold text-royal hover:text-blue-700 transition-colors"
            >
              <span>View All</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-gray-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <th className="py-3 pr-3">ID</th>
                  <th className="py-3 px-3">Title & Location</th>
                  <th className="py-3 px-3">Department</th>
                  <th className="py-3 px-3">Priority</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 pl-3 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {recentComplaints.map((c, idx) => (
                  <tr
                    key={c.id}
                    onClick={() => navigate('/complaints')}
                    className={`cursor-pointer transition-colors hover:bg-blue-50/50 ${
                      idx % 2 === 1 ? 'bg-slate-50/50' : 'bg-white'
                    }`}
                  >
                    <td className="py-3.5 pr-3 font-mono text-xs font-semibold text-slate-600 whitespace-nowrap">
                      {c.id}
                    </td>
                    <td className="py-3.5 px-3">
                      <p className="font-medium text-navy line-clamp-1">{c.title}</p>
                      <p className="text-xs text-slate-500">{c.location || c.district}</p>
                    </td>
                    <td className="py-3.5 px-3 text-xs font-medium text-slate-700 whitespace-nowrap">
                      {c.department}
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
                          PRIORITY_STYLES[c.priority] || PRIORITY_STYLES.medium
                        }`}
                      >
                        {c.priority}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 whitespace-nowrap">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-medium ${
                          STATUS_STYLES[c.status] || STATUS_STYLES.open
                        }`}
                      >
                        {formatStatusLabel(c.status)}
                      </span>
                    </td>
                    <td className="py-3.5 pl-3 text-xs text-slate-500 text-right whitespace-nowrap">
                      {formatDate(c.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Quick Actions Panel */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-xl font-bold text-navy">Quick Actions</h3>
            <p className="text-xs text-slate-500 mt-0.5 mb-5">
              Jump directly to AI workflows and field intelligence modules
            </p>

            <div className="space-y-3">
              <button
                type="button"
                onClick={() => navigate('/analyze')}
                className="w-full flex items-center justify-between p-4 rounded-xl bg-royal text-white hover:bg-blue-700 transition-all duration-200 shadow-sm group"
              >
                <div className="flex items-center gap-3 text-left">
                  <div className="w-9 h-9 rounded-lg bg-white/15 flex items-center justify-center">
                    <FileSearch className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold">Analyze New Complaint</p>
                    <p className="text-xs text-blue-100">Classify, summarize & detect duplicates</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                type="button"
                onClick={() => navigate('/root-causes')}
                className="w-full flex items-center justify-between p-4 rounded-xl bg-slate-50 hover:bg-teal/10 border border-gray-200 hover:border-teal/40 transition-all duration-200 group"
              >
                <div className="flex items-center gap-3 text-left">
                  <div className="w-9 h-9 rounded-lg bg-teal/15 text-teal flex items-center justify-center">
                    <Brain className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-navy">Root Cause Intelligence</p>
                    <p className="text-xs text-slate-500">Inspect AI clusters & verified causes</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-teal group-hover:translate-x-1 transition-all" />
              </button>

              <button
                type="button"
                onClick={() => navigate('/geography')}
                className="w-full flex items-center justify-between p-4 rounded-xl bg-slate-50 hover:bg-blue-50 border border-gray-200 hover:border-blue-200 transition-all duration-200 group"
              >
                <div className="flex items-center gap-3 text-left">
                  <div className="w-9 h-9 rounded-lg bg-blue-100 text-royal flex items-center justify-center">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-navy">Geographical Hotspots</p>
                    <p className="text-xs text-slate-500">Explore UP district severity map</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-royal group-hover:translate-x-1 transition-all" />
              </button>

              <button
                type="button"
                onClick={() => navigate('/recommendations')}
                className="w-full flex items-center justify-between p-4 rounded-xl bg-slate-50 hover:bg-amber-50 border border-gray-200 hover:border-amber-200 transition-all duration-200 group"
              >
                <div className="flex items-center gap-3 text-left">
                  <div className="w-9 h-9 rounded-lg bg-amber-100 text-amber-600 flex items-center justify-center">
                    <Lightbulb className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-navy">Review AI Recommendations</p>
                    <p className="text-xs text-slate-500">Approve or reject preventive plans</p>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-amber-600 group-hover:translate-x-1 transition-all" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
