import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Lightbulb,
  Shield,
  ThumbsUp,
  ThumbsDown,
  CheckCircle,
  Clock,
  XCircle,
  Brain,
  Building2,
  ArrowRight,
  Search,
  X,
} from 'lucide-react';
import KPICard from '../components/KPICard';
import { PRIORITY_STYLES } from '../components/ComplaintCard';
import { getRecommendations, submitFeedback } from '../api';
import { DEPARTMENTS_LIST } from '../data/mockData';

const REC_STATUS_STYLES = {
  pending: 'bg-amber-100 text-amber-800 border border-amber-200',
  accepted: 'bg-blue-100 text-blue-700 border border-blue-200',
  implemented: 'bg-emerald-100 text-emerald-700 border border-emerald-200',
  rejected: 'bg-red-100 text-red-700 border border-red-200',
};

export default function AIRecommendations() {
  const navigate = useNavigate();
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deptFilter, setDeptFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');

  // Feedback modal state
  const [modalRec, setModalRec] = useState(null);
  const [modalAction, setModalAction] = useState('rejected');
  const [feedbackNote, setFeedbackNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await getRecommendations();
        if (active) setRecommendations(res || []);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const departmentOptions = useMemo(() => {
    const dynamic = Array.from(new Set(recommendations.map((r) => r.department).filter(Boolean))).sort();
    return dynamic.length > 0 ? dynamic : DEPARTMENTS_LIST;
  }, [recommendations]);

  const stats = useMemo(() => {
    return {
      total: recommendations.length,
      pending: recommendations.filter((r) => r.status === 'pending').length,
      accepted: recommendations.filter((r) => r.status === 'accepted').length,
      implemented: recommendations.filter((r) => r.status === 'implemented').length,
    };
  }, [recommendations]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return recommendations.filter((r) => {
      if (deptFilter !== 'All' && r.department !== deptFilter) return false;
      if (priorityFilter !== 'All' && r.priority !== priorityFilter) return false;
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (
        q &&
        !r.title?.toLowerCase().includes(q) &&
        !r.description?.toLowerCase().includes(q) &&
        !r.root_cause_title?.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [recommendations, deptFilter, priorityFilter, statusFilter, search]);

  const openFeedbackModal = (rec, actionStatus) => {
    setModalRec(rec);
    setModalAction(actionStatus);
    setFeedbackNote(rec.feedback_note || '');
  };

  const handleConfirmFeedback = async (e) => {
    e.preventDefault();
    if (!modalRec) return;

    setSubmitting(true);
    try {
      const updated = await submitFeedback(modalRec.id, {
        status: modalAction,
        accepted: modalAction === 'accepted' || modalAction === 'implemented',
        note: feedbackNote.trim(),
      });
      setRecommendations((prev) =>
        prev.map((r) => (r.id === modalRec.id ? { ...r, ...updated } : r))
      );
      setModalRec(null);
      setFeedbackNote('');
    } finally {
      setSubmitting(false);
    }
  };

  const quickMarkImplemented = async (rec) => {
    const updated = await submitFeedback(rec.id, {
      status: 'implemented',
      accepted: true,
      note: rec.feedback_note || 'Marked as implemented by department officer.',
    });
    setRecommendations((prev) => prev.map((r) => (r.id === rec.id ? { ...r, ...updated } : r)));
  };

  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-6">
      <div>
        <h2 className="text-xl font-bold text-navy">AI Preventive Recommendations</h2>
        <p className="text-sm text-slate-500">
          Evidence-backed corrective and preventive measures proposed per root cause — subject to mandatory officer review
        </p>
      </div>

      {/* Human Review Safeguard Banner */}
      <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Shield className="w-5 h-5 text-amber-600 shrink-0" />
          <p className="text-xs sm:text-sm text-amber-900">
            <strong>Human-in-the-Loop Policy:</strong> All recommendations are AI-generated decision aids. Department officers must evaluate budget, feasibility, and field conditions before accepting or rejecting.
          </p>
        </div>
        <span className="rounded-full px-3 py-1 text-xs font-semibold bg-white border border-amber-300 text-amber-800">
          AI Recommendation - Requires Human Review
        </span>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <KPICard
          icon={Lightbulb}
          color="blue"
          title="Total Recommendations"
          value={stats.total}
          subtitle="Across active root causes"
          loading={loading}
        />
        <KPICard
          icon={Clock}
          color="orange"
          title="Pending Officer Review"
          value={stats.pending}
          subtitle="Awaiting Accept / Reject"
          loading={loading}
        />
        <KPICard
          icon={ThumbsUp}
          color="teal"
          title="Accepted Plans"
          value={stats.accepted}
          subtitle="Approved for execution"
          loading={loading}
        />
        <KPICard
          icon={CheckCircle}
          color="green"
          title="Implemented"
          value={stats.implemented}
          subtitle="Active on the ground"
          loading={loading}
        />
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search recommendations..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-200 text-sm text-navy focus:outline-none focus:ring-2 focus:ring-royal/30"
          />
        </div>

        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-navy bg-white focus:outline-none focus:ring-2 focus:ring-royal/30"
        >
          <option value="All">All Departments</option>
          {departmentOptions.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>

        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-navy bg-white focus:outline-none focus:ring-2 focus:ring-royal/30"
        >
          <option value="All">All Priorities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-navy bg-white focus:outline-none focus:ring-2 focus:ring-royal/30"
        >
          <option value="All">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="accepted">Accepted</option>
          <option value="implemented">Implemented</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {/* Recommendations List */}
      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="bg-white rounded-xl border border-gray-100 p-6 space-y-3">
              <div className="h-5 w-1/2 rounded skeleton-shimmer" />
              <div className="h-12 w-full rounded skeleton-shimmer" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-12 text-center space-y-2">
          <Lightbulb className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-lg font-bold text-navy">No recommendations match your filters</h3>
          <p className="text-sm text-slate-500">Try resetting status or department filters.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {filtered.map((rec) => (
            <div
              key={rec.id}
              className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4 transition-all duration-200 hover:shadow-md"
            >
              {/* Top Row */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-2 flex-1 min-w-[260px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                      {rec.id}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                      <Shield className="w-3 h-3" />
                      AI Recommendation - Requires Human Review
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium bg-slate-100 text-slate-700">
                      <Building2 className="w-3 h-3 text-royal" />
                      {rec.department}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-navy">{rec.title}</h3>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                      PRIORITY_STYLES[rec.priority] || PRIORITY_STYLES.medium
                    }`}
                  >
                    {rec.priority} priority
                  </span>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                      REC_STATUS_STYLES[rec.status] || REC_STATUS_STYLES.pending
                    }`}
                  >
                    {rec.status}
                  </span>
                </div>
              </div>

              {/* Description */}
              <p className="text-sm text-slate-700 leading-relaxed">{rec.description}</p>

              {/* Reasoning & Evidence Sections */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-100">
                  <p className="text-xs font-bold uppercase tracking-wider text-royal mb-1">
                    AI Reasoning
                  </p>
                  <p className="text-xs text-slate-700 leading-relaxed">{rec.reasoning}</p>
                </div>

                <div className="p-4 rounded-xl bg-teal/5 border border-teal/20">
                  <p className="text-xs font-bold uppercase tracking-wider text-teal-700 mb-1">
                    Supporting Evidence & Impact
                  </p>
                  <p className="text-xs text-slate-700 leading-relaxed">{rec.evidence}</p>
                  {rec.estimated_impact && (
                    <p className="text-xs font-semibold text-teal-700 mt-1.5">
                      Projected Impact: {rec.estimated_impact}
                    </p>
                  )}
                </div>
              </div>

              {/* Officer Feedback Note if exists */}
              {rec.feedback_note && (
                <div className="px-4 py-2.5 rounded-lg bg-slate-50 border border-gray-200 text-xs text-slate-700">
                  <strong className="text-navy">Officer Feedback:</strong> {rec.feedback_note}
                </div>
              )}

              {/* Bottom Bar: Root Cause Link & Action Buttons */}
              <div className="pt-3 border-t border-gray-100 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/root-causes')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-royal hover:text-blue-700 transition-colors"
                >
                  <Brain className="w-4 h-4" />
                  <span>
                    Root Cause ({rec.root_cause_id}): {rec.root_cause_title}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>

                <div className="flex flex-wrap items-center gap-2">
                  {rec.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() => openFeedbackModal(rec, 'accepted')}
                        className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-all shadow-sm"
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <span>Accept</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openFeedbackModal(rec, 'rejected')}
                        className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold bg-white border border-red-200 text-red-600 hover:bg-red-50 transition-all"
                      >
                        <ThumbsDown className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </>
                  )}

                  {rec.status === 'accepted' && (
                    <button
                      type="button"
                      onClick={() => quickMarkImplemented(rec)}
                      className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold bg-royal text-white hover:bg-blue-700 transition-all"
                    >
                      <CheckCircle className="w-3.5 h-3.5" />
                      <span>Mark Implemented</span>
                    </button>
                  )}

                  {rec.status !== 'pending' && (
                    <button
                      type="button"
                      onClick={() => openFeedbackModal(rec, rec.status)}
                      className="rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 transition-colors"
                    >
                      Edit Note
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Feedback Modal */}
      {modalRec && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 max-w-lg w-full p-6 space-y-4 animate-fade-in">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {modalAction === 'rejected' ? (
                  <div className="w-9 h-9 rounded-full bg-red-100 text-red-600 flex items-center justify-center">
                    <XCircle className="w-5 h-5" />
                  </div>
                ) : (
                  <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                    <CheckCircle className="w-5 h-5" />
                  </div>
                )}
                <div>
                  <h3 className="text-base font-bold text-navy capitalize">
                    {modalAction === 'rejected'
                      ? 'Reject Recommendation'
                      : modalAction === 'accepted'
                      ? 'Accept Recommendation'
                      : 'Update Officer Feedback'}
                  </h3>
                  <p className="text-xs text-slate-500">{modalRec.id} • {modalRec.department}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalRec(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm font-medium text-navy bg-slate-50 p-3 rounded-lg border border-gray-200">
              {modalRec.title}
            </p>

            <form onSubmit={handleConfirmFeedback} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  {modalAction === 'rejected'
                    ? 'Reason for Rejection (Required for AI Calibration)'
                    : 'Officer Implementation Notes / Conditions'}
                </label>
                <textarea
                  rows={3}
                  required={modalAction === 'rejected'}
                  value={feedbackNote}
                  onChange={(e) => setFeedbackNote(e.target.value)}
                  placeholder={
                    modalAction === 'rejected'
                      ? 'Explain technical, budget, or jurisdictional reasons...'
                      : 'Optional notes for assigned department team...'
                  }
                  className="w-full rounded-lg border border-gray-200 p-3 text-sm text-navy focus:outline-none focus:ring-2 focus:ring-royal/30"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setModalRec(null)}
                  className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={`rounded-lg px-4 py-2 text-sm font-semibold text-white transition-all ${
                    modalAction === 'rejected'
                      ? 'bg-red-600 hover:bg-red-700'
                      : 'bg-royal hover:bg-blue-700'
                  }`}
                >
                  {submitting ? 'Saving...' : 'Confirm Decision'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
