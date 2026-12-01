import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Brain,
  CheckCircle,
  Clock,
  AlertCircle,
  XCircle,
  ChevronDown,
  ChevronUp,
  MapPin,
  FileText,
  Lightbulb,
  RefreshCw,
  Shield,
  Search,
  ArrowRight,
  Building2,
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
import KPICard from '../components/KPICard';
import { getRootCauses, discoverRootCauses, updateRootCauseStatus } from '../api';
import { DEPARTMENTS_LIST } from '../data/mockData';

const STATUS_CONFIG = {
  hypothesis: {
    label: 'AI Hypothesis',
    badge: 'bg-amber-100 text-amber-800 border border-amber-200',
    icon: AlertCircle,
  },
  investigating: {
    label: 'Investigating',
    badge: 'bg-blue-100 text-blue-700 border border-blue-200',
    icon: Clock,
  },
  verified: {
    label: 'Verified Cause',
    badge: 'bg-emerald-100 text-emerald-700 border border-emerald-200',
    icon: CheckCircle,
  },
  dismissed: {
    label: 'Dismissed',
    badge: 'bg-slate-100 text-slate-600 border border-slate-200',
    icon: XCircle,
  },
};

function getConfidenceBorderColor(confidence) {
  if (confidence >= 85) return 'border-l-emerald-500';
  if (confidence >= 70) return 'border-l-royal';
  if (confidence >= 50) return 'border-l-amber-500';
  return 'border-l-slate-400';
}

function getConfidenceBarColor(confidence) {
  if (confidence >= 85) return 'bg-emerald-500';
  if (confidence >= 70) return 'bg-royal';
  if (confidence >= 50) return 'bg-amber-500';
  return 'bg-slate-400';
}

export default function RootCauseIntelligence() {
  const navigate = useNavigate();
  const [clusters, setClusters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [discovering, setDiscovering] = useState(false);
  const [statusFilter, setStatusFilter] = useState('All');
  const [deptFilter, setDeptFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await getRootCauses();
        if (active) {
          const list = res || [];
          setClusters(list);
          if (list.length > 0) setExpandedId(list[0].id);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const handleDiscover = async () => {
    setDiscovering(true);
    try {
      const res = await discoverRootCauses();
      if (Array.isArray(res) && res.length > 0) {
        setClusters(res);
        setExpandedId(res[0].id);
      }
    } finally {
      setDiscovering(false);
    }
  };

  const handleStatusChange = async (id, nextStatus) => {
    const updated = await updateRootCauseStatus(id, nextStatus);
    if (updated) {
      setClusters((prev) => prev.map((c) => (c.id === id ? { ...c, ...updated } : c)));
    }
  };

  const departmentOptions = useMemo(() => {
    const dynamic = Array.from(new Set(clusters.map((c) => c.department).filter(Boolean))).sort();
    return dynamic.length > 0 ? dynamic : DEPARTMENTS_LIST;
  }, [clusters]);

  const counts = useMemo(() => {
    return {
      total: clusters.length,
      verified: clusters.filter((c) => c.status === 'verified').length,
      investigating: clusters.filter((c) => c.status === 'investigating').length,
      hypothesis: clusters.filter((c) => c.status === 'hypothesis').length,
      dismissed: clusters.filter((c) => c.status === 'dismissed').length,
    };
  }, [clusters]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clusters.filter((c) => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (deptFilter !== 'All' && c.department !== deptFilter) return false;
      if (
        q &&
        !c.title?.toLowerCase().includes(q) &&
        !c.description?.toLowerCase().includes(q) &&
        !(c.affected_locations || []).some((loc) => loc.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [clusters, statusFilter, deptFilter, search]);

  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-navy">Root Cause Intelligence Engine</h2>
          <p className="text-sm text-slate-500">
            NLP complaint clustering & K-Means theme extraction distinguishing AI hypotheses from officer-verified systemic causes
          </p>
        </div>

        <button
          type="button"
          onClick={handleDiscover}
          disabled={discovering}
          className="inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold bg-royal text-white hover:bg-blue-700 disabled:opacity-60 transition-all duration-200 shadow-sm"
        >
          <RefreshCw className={`w-4 h-4 ${discovering ? 'animate-spin' : ''}`} />
          <span>{discovering ? 'Clustering Complaints...' : 'Run AI Discovery'}</span>
        </button>
      </div>

      {/* Hypothesis vs Verified Clarity Callout */}
      <div className="bg-gradient-to-r from-navy to-[#1e335c] text-white rounded-xl p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal/20 border border-teal/40 flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5 text-teal" />
          </div>
          <div>
            <h3 className="text-sm font-bold">
              Governance Safeguard: AI Hypotheses vs. Verified Root Causes
            </h3>
            <p className="text-xs text-slate-300 mt-1 max-w-3xl leading-relaxed">
              Every cluster begins as an <strong className="text-amber-300">AI-Generated Hypothesis</strong> derived from TF-IDF & K-Means similarity. Field officers inspect supporting evidence before promoting a cluster to <strong className="text-emerald-300">Verified Cause</strong> or <strong className="text-slate-300">Dismissed</strong>.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs">
          <span className="px-3 py-1 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/30 font-medium">
            Hypothesis = Unverified AI Pattern
          </span>
          <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 font-medium">
            Verified = Field Validated
          </span>
        </div>
      </div>

      {/* Top Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <KPICard
          icon={Brain}
          color="blue"
          title="Total Root Cause Clusters"
          value={counts.total}
          subtitle="Across 6 departments"
          loading={loading}
        />
        <KPICard
          icon={CheckCircle}
          color="green"
          title="Verified Causes"
          value={counts.verified}
          subtitle="Field-confirmed systemic issues"
          loading={loading}
        />
        <KPICard
          icon={Clock}
          color="teal"
          title="Under Investigation"
          value={counts.investigating}
          subtitle="Assigned to field teams"
          loading={loading}
        />
        <KPICard
          icon={AlertCircle}
          color="orange"
          title="AI Hypotheses"
          value={counts.hypothesis}
          subtitle="Awaiting officer verification"
          loading={loading}
        />
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: 'All', label: `All (${counts.total})` },
            { key: 'hypothesis', label: `Hypotheses (${counts.hypothesis})` },
            { key: 'investigating', label: `Investigating (${counts.investigating})` },
            { key: 'verified', label: `Verified (${counts.verified})` },
            { key: 'dismissed', label: `Dismissed (${counts.dismissed})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all duration-200 ${
                statusFilter === tab.key
                  ? 'bg-royal text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 flex-1 justify-end min-w-[260px]">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search root causes or locations..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-gray-200 text-xs text-navy focus:outline-none focus:ring-2 focus:ring-royal/30"
            />
          </div>

          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs text-navy bg-white focus:outline-none focus:ring-2 focus:ring-royal/30"
          >
            <option value="All">All Departments</option>
            {departmentOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Root Cause Cards */}
      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="bg-white rounded-xl border border-gray-100 p-6 space-y-3">
              <div className="h-5 w-1/2 rounded skeleton-shimmer" />
              <div className="h-4 w-3/4 rounded skeleton-shimmer" />
              <div className="h-3 w-full rounded skeleton-shimmer" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-12 text-center space-y-2">
          <Brain className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-lg font-bold text-navy">No root cause clusters found</h3>
          <p className="text-sm text-slate-500">Adjust your status tab, department, or search keyword.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {filtered.map((cluster) => {
            const isExpanded = expandedId === cluster.id;
            const statusCfg = STATUS_CONFIG[cluster.status] || STATUS_CONFIG.hypothesis;
            const StatusIcon = statusCfg.icon;
            const confidence = cluster.confidence ?? 75;

            return (
              <div
                key={cluster.id}
                className={`bg-white rounded-xl shadow-sm border border-gray-100 border-l-4 ${getConfidenceBorderColor(
                  confidence
                )} overflow-hidden transition-all duration-200 hover:shadow-md`}
              >
                <div className="p-6">
                  {/* Top Badges & Status Row */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-2 flex-1 min-w-[260px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                          {cluster.id}
                        </span>

                        {/* Always clearly show AI-Generated Hypothesis badge */}
                        <span className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold bg-violet-100 text-violet-800 border border-violet-200">
                          <Brain className="w-3.5 h-3.5" />
                          {cluster.status === 'verified'
                            ? 'AI-Generated Hypothesis → Verified'
                            : 'AI-Generated Hypothesis'}
                        </span>

                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${statusCfg.badge}`}
                        >
                          <StatusIcon className="w-3.5 h-3.5" />
                          {statusCfg.label}
                        </span>

                        <span className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium bg-slate-100 text-slate-700">
                          <Building2 className="w-3 h-3 text-royal" />
                          {cluster.department}
                        </span>
                      </div>

                      <h3 className="text-lg sm:text-xl font-bold text-navy">{cluster.title}</h3>
                    </div>

                    {/* Confidence Meter */}
                    <div className="w-full sm:w-56 bg-slate-50 rounded-xl p-3 border border-gray-200/80 shrink-0">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="font-semibold text-slate-600">AI Confidence</span>
                        <span className="font-bold text-navy">{confidence}%</span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${getConfidenceBarColor(
                            confidence
                          )}`}
                          style={{ width: `${confidence}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Description */}
                  <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                    {cluster.description}
                  </p>

                  {/* Supporting Complaints & Affected Locations */}
                  <div className="mt-4 pt-4 border-t border-gray-100 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold bg-blue-50 text-royal border border-blue-100">
                        <FileText className="w-3.5 h-3.5" />
                        {cluster.supporting_complaints_count} Supporting Complaints
                      </span>

                      {(cluster.affected_locations || []).map((loc) => (
                        <span
                          key={loc}
                          className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium bg-teal/10 text-teal-700 border border-teal/20"
                        >
                          <MapPin className="w-3 h-3" />
                          {loc}
                        </span>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : cluster.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold bg-slate-100 hover:bg-royal hover:text-white text-navy transition-all duration-200"
                    >
                      <span>{isExpanded ? 'Hide Evidence & Trend' : 'Inspect Evidence & Trend'}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </button>
                  </div>

                  {/* Expanded Section: Evidence, Recommendations, Trend Chart, Officer Verification */}
                  {isExpanded && (
                    <div className="mt-5 pt-5 border-t border-gray-200 space-y-6 animate-fade-in">
                      {/* Officer Verification Controls */}
                      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 rounded-xl p-4 border border-gray-200">
                        <div className="text-xs">
                          <span className="font-bold text-navy block">
                            Officer Validation Status
                          </span>
                          <span className="text-slate-500">
                            {cluster.verified_by
                              ? `Validated by: ${cluster.verified_by}`
                              : 'Pending officer verification based on field inspection & evidence'}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleStatusChange(cluster.id, 'investigating')}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-all ${
                              cluster.status === 'investigating'
                                ? 'bg-royal text-white border-royal'
                                : 'bg-white text-slate-700 border-gray-200 hover:border-royal'
                            }`}
                          >
                            Mark Investigating
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(cluster.id, 'verified')}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-all ${
                              cluster.status === 'verified'
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50'
                            }`}
                          >
                            Verify Root Cause
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(cluster.id, 'dismissed')}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-all ${
                              cluster.status === 'dismissed'
                                ? 'bg-slate-600 text-white border-slate-600'
                                : 'bg-white text-slate-600 border-gray-200 hover:bg-slate-100'
                            }`}
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        {/* Evidence List */}
                        <div className="lg:col-span-7 space-y-3">
                          <h4 className="text-sm font-bold text-navy flex items-center gap-2">
                            <FileText className="w-4 h-4 text-royal" />
                            <span>Supporting Evidence Complaints</span>
                          </h4>
                          <div className="space-y-2.5">
                            {(cluster.evidence || []).map((ev) => (
                              <div
                                key={ev.complaint_id}
                                className="p-3.5 rounded-xl bg-slate-50 border border-gray-200/80 hover:border-blue-200 transition-colors"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono text-xs font-semibold text-slate-500">
                                      {ev.complaint_id}
                                    </span>
                                    <span className="text-xs text-slate-400">• {ev.date}</span>
                                  </div>
                                  <span className="rounded-full px-2.5 py-0.5 text-[11px] font-bold bg-teal/15 text-teal-700">
                                    {ev.relevance_score}% Relevance
                                  </span>
                                </div>
                                <p className="text-sm font-semibold text-navy mt-1">{ev.title}</p>
                                <p className="text-xs text-slate-600 mt-1 italic">"{ev.excerpt}"</p>
                                <p className="text-[11px] text-slate-500 mt-1.5 flex items-center gap-1">
                                  <MapPin className="w-3 h-3 text-teal" />
                                  {ev.location}
                                </p>
                              </div>
                            ))}
                          </div>

                          {/* Related Recommendations */}
                          <div className="pt-2">
                            <div className="flex items-center justify-between mb-2">
                              <h4 className="text-sm font-bold text-navy flex items-center gap-2">
                                <Lightbulb className="w-4 h-4 text-amber-500" />
                                <span>Related AI Recommendations</span>
                              </h4>
                              <button
                                type="button"
                                onClick={() => navigate('/recommendations')}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-royal hover:underline"
                              >
                                <span>Review All</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="space-y-2">
                              {(cluster.related_recommendations || []).map((rec) => (
                                <div
                                  key={rec.id}
                                  onClick={() => navigate('/recommendations')}
                                  className="flex items-center justify-between gap-3 p-3 rounded-lg bg-amber-50/60 border border-amber-200/70 cursor-pointer hover:bg-amber-50 transition-colors"
                                >
                                  <div className="min-w-0">
                                    <span className="text-[11px] font-mono text-slate-500 mr-2">
                                      {rec.id}
                                    </span>
                                    <span className="text-xs font-semibold text-navy">
                                      {rec.title}
                                    </span>
                                  </div>
                                  <span className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize bg-white border border-gray-200 text-slate-700 shrink-0">
                                    {rec.status}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Cluster Trend Chart */}
                        <div className="lg:col-span-5 bg-slate-50 rounded-xl border border-gray-200 p-4 flex flex-col">
                          <div className="mb-3">
                            <h4 className="text-sm font-bold text-navy">
                              6-Month Cluster Volume Trend
                            </h4>
                            <p className="text-xs text-slate-500">
                              Monthly complaint frequency attributed to this root cause
                            </p>
                          </div>
                          <div className="h-56 flex-1 min-h-[200px]">
                            <ResponsiveContainer width="100%" height="100%">
                              <AreaChart
                                data={cluster.trend || []}
                                margin={{ top: 10, right: 10, left: -18, bottom: 0 }}
                              >
                                <defs>
                                  <linearGradient id={`rcGrad-${cluster.id}`} x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.3} />
                                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
                                  </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                                <XAxis
                                  dataKey="month"
                                  tick={{ fill: '#64748B', fontSize: 11 }}
                                  axisLine={false}
                                  tickLine={false}
                                />
                                <YAxis
                                  tick={{ fill: '#64748B', fontSize: 11 }}
                                  axisLine={false}
                                  tickLine={false}
                                />
                                <Tooltip
                                  formatter={(val) => [`${val} complaints`, 'Cluster Volume']}
                                  contentStyle={{
                                    borderRadius: '8px',
                                    border: '1px solid #E2E8F0',
                                    fontSize: '12px',
                                  }}
                                />
                                <Area
                                  type="monotone"
                                  dataKey="count"
                                  stroke="#2563EB"
                                  strokeWidth={2.5}
                                  fill={`url(#rcGrad-${cluster.id})`}
                                />
                              </AreaChart>
                            </ResponsiveContainer>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
