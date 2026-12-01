import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  FileText,
  CheckCircle,
  Clock,
  AlertTriangle,
  Brain,
  Lightbulb,
  Plus,
  Edit3,
  Save,
  X,
  ArrowRight,
  ThumbsUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import KPICard from '../components/KPICard';
import { PRIORITY_STYLES } from '../components/ComplaintCard';
import {
  getDepartments,
  getRootCauses,
  getRecommendations,
  getActions,
  createAction,
  updateAction,
  submitFeedback,
} from '../api';

const ACTION_STATUS_STYLES = {
  planned: 'bg-slate-100 text-slate-700 border border-slate-200',
  in_progress: 'bg-blue-100 text-blue-700 border border-blue-200',
  completed: 'bg-emerald-100 text-emerald-700 border border-emerald-200',
};

export default function DepartmentManagement() {
  const navigate = useNavigate();
  const [departments, setDepartments] = useState([]);
  const [selectedDeptName, setSelectedDeptName] = useState('Water Supply');
  const [rootCauses, setRootCauses] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [actions, setActions] = useState([]);
  const [loading, setLoading] = useState(true);

  // Notes editing state
  const [editingNoteId, setEditingNoteId] = useState(null);
  const [noteDraft, setNoteDraft] = useState('');

  // New Action Modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newActionForm, setNewActionForm] = useState({
    title: '',
    location: '',
    assigned_to: '',
    priority: 'high',
    due_date: '2026-12-20',
    notes: '',
  });
  const [savingAction, setSavingAction] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadAll() {
      setLoading(true);
      try {
        const [depts, rcs, recs, acts] = await Promise.all([
          getDepartments(),
          getRootCauses(),
          getRecommendations(),
          getActions(),
        ]);
        if (!active) return;
        setDepartments(depts || []);
        if (depts && depts.length > 0) {
          setSelectedDeptName((prev) =>
            depts.some((d) => d.name === prev) ? prev : depts[0].name
          );
        }
        setRootCauses(rcs || []);
        setRecommendations(recs || []);
        setActions(acts || []);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadAll();
    return () => {
      active = false;
    };
  }, []);

  const currentDept = useMemo(
    () => departments.find((d) => d.name === selectedDeptName) || departments[0],
    [departments, selectedDeptName]
  );

  const deptRootCauses = useMemo(
    () => rootCauses.filter((rc) => rc.department === selectedDeptName),
    [rootCauses, selectedDeptName]
  );

  const deptPendingRecs = useMemo(
    () =>
      recommendations.filter(
        (rec) => rec.department === selectedDeptName && rec.status === 'pending'
      ),
    [recommendations, selectedDeptName]
  );

  const deptActions = useMemo(
    () => actions.filter((act) => act.department === selectedDeptName),
    [actions, selectedDeptName]
  );

  const handleStatusUpdate = async (actionId, nextStatus) => {
    const updated = await updateAction(actionId, { status: nextStatus });
    if (updated) {
      setActions((prev) => prev.map((a) => (a.id === actionId ? { ...a, ...updated } : a)));
    }
  };

  const startEditNote = (act) => {
    setEditingNoteId(act.id);
    setNoteDraft(act.notes || '');
  };

  const saveNote = async (actionId) => {
    const updated = await updateAction(actionId, { notes: noteDraft });
    if (updated) {
      setActions((prev) => prev.map((a) => (a.id === actionId ? { ...a, ...updated } : a)));
    }
    setEditingNoteId(null);
    setNoteDraft('');
  };

  const handleQuickAcceptRec = async (rec) => {
    const updated = await submitFeedback(rec.id, {
      status: 'accepted',
      accepted: true,
      note: 'Accepted from Department Officer Workbench',
    });
    if (updated) {
      setRecommendations((prev) => prev.map((r) => (r.id === rec.id ? { ...r, ...updated } : r)));
    }
    const createdAct = await createAction({
      recommendation_id: rec.id,
      title: rec.title,
      department: rec.department,
      root_cause_title: rec.root_cause_title,
      location: 'Assigned Ward Zone',
      assigned_to: currentDept?.head_officer || 'Department Nodal Officer',
      status: 'planned',
      priority: rec.priority,
      notes: 'Created directly from accepted AI recommendation.',
    });
    if (createdAct) {
      setActions((prev) => [createdAct, ...prev]);
    }
  };

  const handleCreateAction = async (e) => {
    e.preventDefault();
    if (!newActionForm.title.trim()) return;
    setSavingAction(true);
    try {
      const created = await createAction({
        ...newActionForm,
        department: selectedDeptName,
        status: 'planned',
      });
      if (created) {
        setActions((prev) => [created, ...prev]);
      }
      setShowCreateModal(false);
      setNewActionForm({
        title: '',
        location: '',
        assigned_to: '',
        priority: 'high',
        due_date: '2026-12-20',
        notes: '',
      });
    } finally {
      setSavingAction(false);
    }
  };

  const pendingActionsCount = deptActions.filter((a) => a.status !== 'completed').length;

  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy">Department Officer Workbench</h2>
          <p className="text-sm text-slate-500">
            Track departmental SLAs, inspect root causes, and manage preventive field actions
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold bg-royal text-white hover:bg-blue-700 transition-all shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>New Preventive Action</span>
        </button>
      </div>

      {/* Department Tabs */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-2 flex flex-wrap gap-2">
        {departments.map((dept) => {
          const active = dept.name === selectedDeptName;
          return (
            <button
              key={dept.id || dept.name}
              type="button"
              onClick={() => setSelectedDeptName(dept.name)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200 ${
                active
                  ? 'bg-navy text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-navy'
              }`}
            >
              <Building2 className={`w-4 h-4 ${active ? 'text-teal' : 'text-slate-400'}`} />
              <span>{dept.name}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] ${
                  active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {dept.open_complaints} open
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Department Header Strip */}
      {currentDept && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              Active Department View
            </p>
            <h3 className="text-lg font-bold text-navy">{currentDept.full_name || currentDept.name}</h3>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-600">
            <div>
              <span className="text-slate-400 block">Nodal Head</span>
              <strong className="text-navy text-sm">{currentDept.head_officer}</strong>
            </div>
            <div>
              <span className="text-slate-400 block">SLA Compliance</span>
              <strong className="text-emerald-600 text-sm">{currentDept.sla_compliance}%</strong>
            </div>
          </div>
        </div>
      )}

      {/* Department KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <KPICard
          icon={FileText}
          color="blue"
          title="Total Complaints"
          value={currentDept?.total_complaints ?? 0}
          subtitle={`${currentDept?.open_complaints ?? 0} currently open`}
          loading={loading}
        />
        <KPICard
          icon={CheckCircle}
          color="green"
          title="Resolution Rate"
          value={`${currentDept?.resolution_rate ?? 0}%`}
          subtitle={`${currentDept?.resolved_complaints ?? 0} resolved tickets`}
          loading={loading}
        />
        <KPICard
          icon={Clock}
          color="teal"
          title="Avg Resolution Time"
          value={`${currentDept?.avg_resolution_days ?? 0} days`}
          subtitle="Target SLA: 5.0 days"
          loading={loading}
        />
        <KPICard
          icon={AlertTriangle}
          color="orange"
          title="Pending Actions"
          value={pendingActionsCount}
          subtitle={`${deptPendingRecs.length} AI recs awaiting review`}
          loading={loading}
        />
      </div>

      {/* Middle Row: Department Trend + Root Causes & Pending Recs */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="mb-4">
            <h3 className="text-xl font-bold text-navy">
              {selectedDeptName} — 6-Month Complaint Trend
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Monthly complaints received vs resolved for {selectedDeptName}
            </p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={currentDept?.trend || []}
                margin={{ top: 10, right: 12, left: -12, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="deptTotalGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="deptResGrad" x1="0" y1="0" x2="0" y2="1">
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
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="complaints"
                  name="Incoming"
                  stroke="#2563EB"
                  strokeWidth={2.5}
                  fill="url(#deptTotalGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="resolved"
                  name="Resolved"
                  stroke="#14B8A6"
                  strokeWidth={2.5}
                  fill="url(#deptResGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Root Causes & Pending Recommendations */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-navy flex items-center gap-2">
                <Brain className="w-4 h-4 text-teal" />
                <span>Root Causes Affecting Department</span>
              </h3>
              <button
                type="button"
                onClick={() => navigate('/root-causes')}
                className="text-xs font-semibold text-royal hover:underline"
              >
                View All
              </button>
            </div>
            {deptRootCauses.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">
                No active root causes clustered for this department.
              </p>
            ) : (
              <div className="space-y-2.5">
                {deptRootCauses.map((rc) => (
                  <div
                    key={rc.id}
                    className="p-3 rounded-xl bg-slate-50 border border-gray-200/80 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-mono text-slate-500">{rc.id}</span>
                      <span className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize bg-blue-50 text-royal">
                        {rc.status} • {rc.confidence}%
                      </span>
                    </div>
                    <p className="text-xs font-bold text-navy">{rc.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {rc.supporting_complaints_count} complaints •{' '}
                      {(rc.affected_locations || []).join(', ')}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-navy flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-amber-500" />
                <span>Pending AI Recommendations</span>
              </h3>
              <button
                type="button"
                onClick={() => navigate('/recommendations')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-royal hover:underline"
              >
                <span>Full Queue</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {deptPendingRecs.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">
                All AI recommendations for {selectedDeptName} have been reviewed.
              </p>
            ) : (
              <div className="space-y-2.5">
                {deptPendingRecs.map((rec) => (
                  <div
                    key={rec.id}
                    className="p-3 rounded-xl bg-amber-50/50 border border-amber-200/70 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-bold text-navy">{rec.title}</p>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize shrink-0 ${
                          PRIORITY_STYLES[rec.priority] || PRIORITY_STYLES.medium
                        }`}
                      >
                        {rec.priority}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-slate-500">{rec.estimated_impact}</span>
                      <button
                        type="button"
                        onClick={() => handleQuickAcceptRec(rec)}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors shrink-0"
                      >
                        <ThumbsUp className="w-3 h-3" />
                        <span>Accept & Assign</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Preventive Actions Management Section */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold text-navy">
              Active Preventive Actions — {selectedDeptName}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Update execution status (Planned / In Progress / Completed) and record field inspection notes
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold bg-slate-100 hover:bg-royal hover:text-white text-navy transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Action</span>
          </button>
        </div>

        {deptActions.length === 0 ? (
          <div className="p-8 text-center rounded-xl bg-slate-50 border border-dashed border-gray-200">
            <p className="text-sm font-medium text-slate-600">
              No preventive actions assigned yet for {selectedDeptName}.
            </p>
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="mt-3 rounded-lg px-4 py-2 text-xs font-semibold bg-royal text-white hover:bg-blue-700"
            >
              Create First Action
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {deptActions.map((act) => (
              <div
                key={act.id}
                className="p-4 rounded-xl border border-gray-200 hover:border-blue-200 bg-slate-50/50 transition-all space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1 flex-1 min-w-[240px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-500 bg-white px-2 py-0.5 rounded border border-gray-200">
                        {act.id}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                          PRIORITY_STYLES[act.priority] || PRIORITY_STYLES.medium
                        }`}
                      >
                        {act.priority}
                      </span>
                      <span className="text-xs text-slate-500">
                        Location: <strong className="text-navy">{act.location}</strong>
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-navy">{act.title}</h4>
                    <p className="text-xs text-slate-500">
                      Assigned to: <strong>{act.assigned_to}</strong> • Target Date:{' '}
                      <strong>{act.due_date}</strong>
                    </p>
                  </div>

                  {/* Status Switcher */}
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                        ACTION_STATUS_STYLES[act.status] || ACTION_STATUS_STYLES.planned
                      }`}
                    >
                      {act.status.replace('_', ' ')}
                    </span>
                    <select
                      value={act.status}
                      onChange={(e) => handleStatusUpdate(act.id, e.target.value)}
                      className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-medium text-navy focus:outline-none focus:ring-2 focus:ring-royal/30"
                    >
                      <option value="planned">Planned</option>
                      <option value="in_progress">In Progress</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                </div>

                {/* Notes Display / Inline Editor */}
                {editingNoteId === act.id ? (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Enter progress update or field notes..."
                      className="flex-1 rounded-lg border border-royal/40 bg-white px-3 py-1.5 text-xs text-navy focus:outline-none focus:ring-2 focus:ring-royal/30"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => saveNote(act.id)}
                        className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold bg-royal text-white hover:bg-blue-700"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Save</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingNoteId(null)}
                        className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3 pt-1 border-t border-gray-200/70 text-xs">
                    <p className="text-slate-600">
                      <strong className="text-navy">Notes:</strong>{' '}
                      {act.notes || 'No progress notes recorded yet.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => startEditNote(act)}
                      className="inline-flex items-center gap-1 text-royal font-semibold hover:underline shrink-0"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{act.notes ? 'Edit Note' : 'Add Note'}</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Action Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-100 max-w-lg w-full p-6 space-y-4 animate-fade-in">
            <div className="flex items-center justify-between border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-navy">New Preventive Action</h3>
                <p className="text-xs text-slate-500">Department: {selectedDeptName}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateAction} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-navy mb-1">Action Title</label>
                <input
                  type="text"
                  required
                  value={newActionForm.title}
                  onChange={(e) => setNewActionForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="e.g., Inspect and replace corroded ward valve"
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-navy focus:outline-none focus:ring-2 focus:ring-royal/30"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-navy mb-1">Location / Ward</label>
                  <input
                    type="text"
                    value={newActionForm.location}
                    onChange={(e) => setNewActionForm((f) => ({ ...f, location: e.target.value }))}
                    placeholder="e.g., Chowk Ward 14, Lucknow"
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-navy focus:outline-none focus:ring-2 focus:ring-royal/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-navy mb-1">Assigned Officer</label>
                  <input
                    type="text"
                    value={newActionForm.assigned_to}
                    onChange={(e) =>
                      setNewActionForm((f) => ({ ...f, assigned_to: e.target.value }))
                    }
                    placeholder="e.g., Er. R.K. Singh"
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-navy focus:outline-none focus:ring-2 focus:ring-royal/30"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-navy mb-1">Priority</label>
                  <select
                    value={newActionForm.priority}
                    onChange={(e) => setNewActionForm((f) => ({ ...f, priority: e.target.value }))}
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-navy bg-white"
                  >
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-navy mb-1">Target Due Date</label>
                  <input
                    type="date"
                    value={newActionForm.due_date}
                    onChange={(e) => setNewActionForm((f) => ({ ...f, due_date: e.target.value }))}
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-navy"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-navy mb-1">Initial Field Notes</label>
                <textarea
                  rows={2}
                  value={newActionForm.notes}
                  onChange={(e) => setNewActionForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder="Scope, contractor assignment, or verification checklist..."
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-navy"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAction}
                  className="rounded-lg px-4 py-2 text-sm font-semibold bg-royal text-white hover:bg-blue-700"
                >
                  {savingAction ? 'Creating...' : 'Create Action'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
