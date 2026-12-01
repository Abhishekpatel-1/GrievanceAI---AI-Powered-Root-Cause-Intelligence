import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Filter,
  LayoutGrid,
  List,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Brain,
  Shield,
  RotateCcw,
} from 'lucide-react';
import { getComplaints, getComplaint } from '../api';
import { DEPARTMENTS_LIST, DISTRICTS_LIST } from '../data/mockData';
import ComplaintCard from '../components/ComplaintCard';
import SimilarityBadge from '../components/SimilarityBadge';

const PAGE_SIZE = 6;

export default function ComplaintExplorer() {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('All');
  const [status, setStatus] = useState('All');
  const [priority, setPriority] = useState('All');
  const [district, setDistrict] = useState('All');
  const [viewMode, setViewMode] = useState('list');
  const [expandedId, setExpandedId] = useState(null);
  const [expandedDetails, setExpandedDetails] = useState({});
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await getComplaints();
        if (active) setComplaints(res || []);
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
    const dynamic = Array.from(new Set(complaints.map((c) => c.department).filter(Boolean))).sort();
    return dynamic.length > 0 ? dynamic : DEPARTMENTS_LIST;
  }, [complaints]);

  const districtOptions = useMemo(() => {
    const dynamic = Array.from(new Set(complaints.map((c) => c.district).filter(Boolean))).sort();
    return dynamic.length > 0 ? dynamic : DISTRICTS_LIST;
  }, [complaints]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return complaints.filter((c) => {
      if (
        q &&
        !c.title?.toLowerCase().includes(q) &&
        !c.description?.toLowerCase().includes(q) &&
        !String(c.id ?? '').toLowerCase().includes(q) &&
        !c.location?.toLowerCase().includes(q) &&
        !(c.ai_category || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      if (department !== 'All' && c.department !== department) return false;
      if (status !== 'All' && c.status !== status) return false;
      if (priority !== 'All' && c.priority !== priority) return false;
      if (district !== 'All' && c.district !== district) return false;
      return true;
    });
  }, [complaints, search, department, status, priority, district]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleFilterChange = (setter) => (value) => {
    setter(value);
    setPage(1);
  };

  const resetFilters = () => {
    setSearch('');
    setDepartment('All');
    setStatus('All');
    setPriority('All');
    setDistrict('All');
    setPage(1);
  };

  const toggleExpand = async (complaint) => {
    if (expandedId === complaint.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(complaint.id);
    if (!expandedDetails[complaint.id]) {
      const details = await getComplaint(complaint.id);
      setExpandedDetails((prev) => ({ ...prev, [complaint.id]: details }));
    }
  };

  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy">Complaint Explorer</h2>
          <p className="text-sm text-slate-500">
            Search, filter, and inspect citizen grievances with AI categorization and linked similar tickets
          </p>
        </div>

        {/* Grid/List View Toggle */}
        <div className="inline-flex rounded-lg bg-white border border-gray-200 p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
              viewMode === 'list' ? 'bg-royal text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <List className="w-3.5 h-3.5" />
            <span>List</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${
              viewMode === 'grid' ? 'bg-royal text-white' : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>Grid</span>
          </button>
        </div>
      </div>

      {/* Search & Filters Card */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => handleFilterChange(setSearch)(e.target.value)}
            placeholder="Search by complaint ID, title, description, location, or AI category..."
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-gray-200 text-sm text-navy placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-royal/30 focus:border-royal transition-all"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center">
          <select
            value={department}
            onChange={(e) => handleFilterChange(setDepartment)(e.target.value)}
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
            value={status}
            onChange={(e) => handleFilterChange(setStatus)(e.target.value)}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-navy bg-white focus:outline-none focus:ring-2 focus:ring-royal/30"
          >
            <option value="All">All Statuses</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="reopened">Reopened</option>
          </select>

          <select
            value={priority}
            onChange={(e) => handleFilterChange(setPriority)(e.target.value)}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-navy bg-white focus:outline-none focus:ring-2 focus:ring-royal/30"
          >
            <option value="All">All Priorities</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <select
            value={district}
            onChange={(e) => handleFilterChange(setDistrict)(e.target.value)}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm text-navy bg-white focus:outline-none focus:ring-2 focus:ring-royal/30"
          >
            <option value="All">All Districts</option>
            {districtOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium border border-gray-200 text-slate-600 hover:bg-slate-50 hover:text-navy transition-all"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Filters</span>
          </button>
        </div>

        <div className="flex items-center justify-between pt-1 text-xs text-slate-500 border-t border-gray-100">
          <span className="inline-flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-royal" />
            Showing <strong className="text-navy">{filtered.length}</strong> complaint
            {filtered.length === 1 ? '' : 's'}
          </span>
          <span>Click any complaint card to expand full details & similar matches</span>
        </div>
      </div>

      {/* Results List/Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-white rounded-xl border border-gray-100 p-6 space-y-3">
              <div className="h-4 w-24 rounded skeleton-shimmer" />
              <div className="h-5 w-3/4 rounded skeleton-shimmer" />
              <div className="h-12 w-full rounded skeleton-shimmer" />
            </div>
          ))}
        </div>
      ) : paginated.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-12 text-center space-y-3">
          <Search className="w-10 h-10 text-slate-300 mx-auto" />
          <h3 className="text-lg font-bold text-navy">No complaints match your filters</h3>
          <p className="text-sm text-slate-500">
            Try clearing search keywords or switching district and department filters.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-2 rounded-lg px-4 py-2 text-sm font-semibold bg-royal text-white hover:bg-blue-700 transition-colors"
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <div
          className={
            viewMode === 'grid' ? 'grid grid-cols-1 lg:grid-cols-2 gap-5' : 'space-y-4'
          }
        >
          {paginated.map((complaint) => {
            const isExpanded = expandedId === complaint.id;
            const detail = expandedDetails[complaint.id];

            return (
              <ComplaintCard
                key={complaint.id}
                complaint={complaint}
                expanded={isExpanded}
                onClick={() => toggleExpand(complaint)}
              >
                <div className="mt-3 flex items-center justify-end text-xs font-semibold text-royal">
                  <span className="inline-flex items-center gap-1">
                    {isExpanded ? (
                      <>
                        <span>Hide Details</span>
                        <ChevronUp className="w-4 h-4" />
                      </>
                    ) : (
                      <>
                        <span>View Details & Similar Complaints</span>
                        <ChevronDown className="w-4 h-4" />
                      </>
                    )}
                  </span>
                </div>

                {isExpanded && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="mt-4 pt-4 border-t border-gray-200 space-y-4 animate-fade-in"
                  >
                    {/* AI Summary & Metadata */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div className="md:col-span-2 p-3.5 rounded-lg bg-blue-50/70 border border-blue-100">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-royal mb-1">
                          <Brain className="w-3.5 h-3.5" />
                          <span>AI-Generated Summary</span>
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed">
                          {complaint.ai_summary ||
                            `Categorized under ${complaint.ai_category} with ${complaint.ai_confidence || 88}% confidence.`}
                        </p>
                      </div>

                      <div className="p-3.5 rounded-lg bg-slate-50 border border-gray-200 text-xs space-y-1.5">
                        <div className="flex items-center gap-1.5 font-semibold text-navy">
                          <Shield className="w-3.5 h-3.5 text-teal" />
                          <span>Privacy Protected</span>
                        </div>
                        <p className="text-slate-500">
                          Citizen Hash:{' '}
                          <span className="font-mono font-semibold text-slate-700">
                            {complaint.citizen_hash || 'CIT-HASHED'}
                          </span>
                        </p>
                        <p className="text-slate-500">
                          AI Confidence: <strong className="text-navy">{complaint.ai_confidence || 89}%</strong>
                        </p>
                      </div>
                    </div>

                    {/* Similar Complaints */}
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                        Related & Similar Complaints
                      </h4>
                      {detail?.similar_complaints && detail.similar_complaints.length > 0 ? (
                        <div className="space-y-2">
                          {detail.similar_complaints.map((sim) => (
                            <div
                              key={sim.id}
                              className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-lg bg-slate-50 border border-gray-200/80 text-xs"
                            >
                              <div className="min-w-0 flex-1">
                                <span className="font-mono text-slate-500 mr-2">{sim.id}</span>
                                <span className="font-semibold text-navy">{sim.title}</span>
                                <span className="block text-slate-500 mt-0.5">
                                  {sim.location} • {sim.department}
                                </span>
                              </div>
                              <SimilarityBadge score={sim.similarity} />
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400 italic">
                          Loading or no strongly similar historical complaints found.
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </ComplaintCard>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {filtered.length > PAGE_SIZE && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-xl shadow-sm border border-gray-100 px-5 py-3.5">
          <p className="text-xs text-slate-500">
            Page <strong className="text-navy">{safePage}</strong> of{' '}
            <strong className="text-navy">{totalPages}</strong> ({filtered.length} total)
          </p>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage === 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium border border-gray-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Prev</span>
            </button>

            {Array.from({ length: totalPages }).map((_, idx) => {
              const pNum = idx + 1;
              return (
                <button
                  key={pNum}
                  type="button"
                  onClick={() => setPage(pNum)}
                  className={`w-8 h-8 rounded-lg text-xs font-semibold transition-all ${
                    pNum === safePage
                      ? 'bg-royal text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {pNum}
                </button>
              );
            })}

            <button
              type="button"
              disabled={safePage === totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium border border-gray-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
