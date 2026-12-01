import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Brain,
  Send,
  FileSearch,
  AlertTriangle,
  CheckCircle,
  Building2,
  Shield,
  Copy,
  MapPin,
  ArrowRight,
} from 'lucide-react';
import { analyzeComplaint, createComplaint, getDepartments } from '../api';
import { DEPARTMENTS_LIST, DISTRICTS_LIST } from '../data/mockData';
import SimilarityBadge from '../components/SimilarityBadge';
import { PRIORITY_STYLES } from '../components/ComplaintCard';

const SAMPLE_COMPLAINTS = [
  {
    label: 'Water Contamination (EN)',
    title: 'Brownish foul-smelling tap water in Chowk Ward 14',
    description:
      'For 5 days the morning municipal water supply has rusty color and sewage odor near Phoolwali Gali. Several children have reported stomach upset. Urgent pipeline inspection needed.',
    department: 'Auto-Detect',
    location: 'Chowk Ward 14, Lucknow',
    language: 'English',
  },
  {
    label: 'Streetlight Outage (HI)',
    title: 'गोमती नगर सेक्टर 4 में स्ट्रीट लाइट 4 दिनों से बंद है',
    description:
      'मुख्य सड़क और पार्क के पास 15 से अधिक एलईडी स्ट्रीट लाइटें खराब हैं। शाम को अंधेरा रहने से दुर्घटना और सुरक्षा की समस्या बढ़ रही है।',
    department: 'Auto-Detect',
    location: 'Gomti Nagar, Lucknow',
    language: 'Hindi',
  },
];

export default function ComplaintAnalysis() {
  const navigate = useNavigate();
  const [departmentOptions, setDepartmentOptions] = useState(DEPARTMENTS_LIST);
  const [form, setForm] = useState({
    title: '',
    description: '',
    department: 'Auto-Detect',
    location: '',
    language: 'English',
  });

  const [analyzing, setAnalyzing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [analysis, setAnalysis] = useState(null);
  const [submittedComplaint, setSubmittedComplaint] = useState(null);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    let active = true;
    getDepartments().then((depts) => {
      if (active && Array.isArray(depts) && depts.length > 0) {
        setDepartmentOptions(depts.map((d) => d.name).filter(Boolean));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFormError('');
  };

  const applySample = (sample) => {
    setForm({
      title: sample.title,
      description: sample.description,
      department: sample.department,
      location: sample.location,
      language: sample.language,
    });
    setFormError('');
    setSubmittedComplaint(null);
  };

  const handleAnalyze = async () => {
    if (!form.title.trim() || !form.description.trim()) {
      setFormError('Please enter both a complaint title and detailed description to run AI analysis.');
      return;
    }

    setFormError('');
    setAnalyzing(true);
    try {
      const districtMatch =
        DISTRICTS_LIST.find((d) => form.location.toLowerCase().includes(d.toLowerCase())) || 'Lucknow';
      const result = await analyzeComplaint({
        ...form,
        district: districtMatch,
      });
      setAnalysis(result);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim()) {
      setFormError('Title and description are required before submitting.');
      return;
    }

    setFormError('');
    setSubmitting(true);
    try {
      const districtMatch =
        DISTRICTS_LIST.find((d) => form.location.toLowerCase().includes(d.toLowerCase())) || 'Lucknow';
      const safeLocation = form.location.trim() || `${districtMatch} Central Ward`;

      let currentAnalysis = analysis;
      if (!currentAnalysis) {
        currentAnalysis = await analyzeComplaint({
          ...form,
          location: safeLocation,
          district: districtMatch,
        });
        setAnalysis(currentAnalysis);
      }

      const created = await createComplaint({
        ...form,
        location: safeLocation,
        district: districtMatch,
        department:
          form.department === 'Auto-Detect' ? currentAnalysis.department : form.department,
        priority: currentAnalysis.priority,
      });
      setSubmittedComplaint(created);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy">AI Complaint Intake & Analysis</h2>
          <p className="text-sm text-slate-500">
            Classify grievances in English or Hindi, assign priority, and detect duplicate patterns in real time
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Try sample:</span>
          {SAMPLE_COMPLAINTS.map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => applySample(sample)}
              className="rounded-lg px-3 py-1.5 text-xs font-medium bg-white border border-gray-200 text-navy hover:border-royal hover:text-royal transition-all duration-200"
            >
              {sample.label}
            </button>
          ))}
        </div>
      </div>

      {submittedComplaint && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-emerald-900">
                Complaint registered successfully ({submittedComplaint.id})
              </p>
              <p className="text-xs text-emerald-700">
                Routed to {submittedComplaint.department} • Priority:{' '}
                <span className="uppercase font-semibold">{submittedComplaint.priority}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/complaints')}
            className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
          >
            <span>Open in Explorer</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Side - Submission Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-6 bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5"
        >
          <div className="flex items-center justify-between border-b border-gray-100 pb-4">
            <h3 className="text-lg font-bold text-navy">Citizen Complaint Details</h3>
            <span className="rounded-full px-3 py-1 text-xs font-medium bg-blue-50 text-royal">
              Intake Form
            </span>
          </div>

          {formError && (
            <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-navy mb-1.5">
              Complaint Title <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => handleChange('title', e.target.value)}
              placeholder="e.g., Contaminated water supply in Chowk Ward 14"
              className="w-full rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm text-navy placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-royal/30 focus:border-royal transition-all"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-navy mb-1.5">
              Detailed Description <span className="text-red-500">*</span>
            </label>
            <textarea
              rows={5}
              value={form.description}
              onChange={(e) => handleChange('description', e.target.value)}
              placeholder="Describe the grievance, duration, affected households, and landmarks..."
              className="w-full rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm text-navy placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-royal/30 focus:border-royal transition-all resize-y"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-navy mb-1.5">
                Department
              </label>
              <select
                value={form.department}
                onChange={(e) => handleChange('department', e.target.value)}
                className="w-full rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm text-navy bg-white focus:outline-none focus:ring-2 focus:ring-royal/30 focus:border-royal transition-all"
              >
                <option value="Auto-Detect">Auto-Detect via AI</option>
                {departmentOptions.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-navy mb-1.5">
                District / Location
              </label>
              <input
                type="text"
                list="up-districts"
                value={form.location}
                onChange={(e) => handleChange('location', e.target.value)}
                placeholder="e.g., Gomti Nagar, Lucknow"
                className="w-full rounded-lg border border-gray-200 px-3.5 py-2.5 text-sm text-navy placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-royal/30 focus:border-royal transition-all"
              />
              <datalist id="up-districts">
                {DISTRICTS_LIST.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-navy mb-2">
              Complaint Language
            </label>
            <div className="flex items-center gap-4">
              {['English', 'Hindi'].map((lang) => (
                <label
                  key={lang}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium cursor-pointer transition-all duration-200 ${
                    form.language === lang
                      ? 'bg-blue-50 border-royal text-royal'
                      : 'bg-white border-gray-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="language"
                    value={lang}
                    checked={form.language === lang}
                    onChange={(e) => handleChange('language', e.target.value)}
                    className="accent-royal"
                  />
                  <span>{lang === 'Hindi' ? 'Hindi (हिन्दी)' : 'English'}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleAnalyze}
              disabled={analyzing}
              className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold bg-teal text-white hover:bg-teal-600 disabled:opacity-60 transition-all duration-200 shadow-sm"
            >
              <Brain className={`w-4 h-4 ${analyzing ? 'animate-pulse' : ''}`} />
              <span>{analyzing ? 'Analyzing Text...' : 'Analyze with AI'}</span>
            </button>

            <button
              type="submit"
              disabled={submitting || analyzing}
              className="flex-1 min-w-[160px] inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold bg-royal text-white hover:bg-blue-700 disabled:opacity-60 transition-all duration-200 shadow-sm"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Submitting...' : 'Submit Complaint'}</span>
            </button>
          </div>
        </form>

        {/* Right Side - AI Analysis Results */}
        <div className="lg:col-span-6 space-y-5">
          {analyzing ? (
            <div className="bg-white rounded-xl shadow-sm border border-blue-200 p-8 text-center space-y-5 animate-fade-in">
              <div className="mx-auto w-16 h-16 rounded-2xl bg-blue-50 flex items-center justify-center relative">
                <Brain className="w-8 h-8 text-royal animate-pulse" />
                <span className="absolute -inset-1 rounded-2xl border-2 border-royal/30 animate-ping" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-navy">Running GrievanceAI NLP Pipeline</h3>
                <p className="text-sm text-slate-500 mt-1">
                  Extracting TF-IDF features, scoring urgency, and scanning historical complaints for duplicates...
                </p>
              </div>
              <div className="max-w-sm mx-auto space-y-2.5 text-left">
                <div className="h-3 rounded-full skeleton-shimmer" />
                <div className="h-3 w-5/6 rounded-full skeleton-shimmer" />
                <div className="h-3 w-4/6 rounded-full skeleton-shimmer" />
              </div>
            </div>
          ) : analysis ? (
            <div className="space-y-5 animate-fade-in">
              {/* Disclaimer Banner */}
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-center gap-3">
                <Shield className="w-5 h-5 text-amber-600 shrink-0" />
                <p className="text-xs font-medium text-amber-900">
                  <strong>Human Review Required:</strong> AI analysis is suggestive. Human review required before formal escalation or disciplinary action.
                </p>
              </div>

              {/* Classification & Routing Card */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-lg font-bold text-navy">Classification & Routing</h3>
                  <span className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold bg-violet-100 text-violet-700 border border-violet-200">
                    <Brain className="w-3.5 h-3.5" />
                    AI-Generated
                  </span>
                </div>

                {/* Category & Confidence Bar */}
                <div>
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <span className="font-semibold text-slate-700">
                      Category: <span className="text-navy">{analysis.category}</span>
                    </span>
                    <span className="font-bold text-royal">{analysis.confidence}% confidence</span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-royal to-teal transition-all duration-500"
                      style={{ width: `${analysis.confidence}%` }}
                    />
                  </div>
                </div>

                {/* Assigned Department & Priority */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div className="p-4 rounded-xl bg-slate-50 border border-gray-200/80">
                    <p className="text-xs font-medium text-slate-500 mb-1">Assigned Department</p>
                    <div className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-royal" />
                      <span className="text-sm font-bold text-navy">{analysis.department}</span>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 border border-gray-200/80">
                    <p className="text-xs font-medium text-slate-500 mb-1">Suggested Priority</p>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold uppercase ${
                          PRIORITY_STYLES[analysis.priority] || PRIORITY_STYLES.medium
                        }`}
                      >
                        {analysis.priority}
                      </span>
                      <span className="text-xs text-slate-500">Severity score</span>
                    </div>
                  </div>
                </div>

                {/* AI Summary Card */}
                <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-100">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-bold uppercase tracking-wider text-royal">
                      AI Summary
                    </span>
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-white text-violet-700 border border-violet-200">
                      AI-Generated
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">{analysis.summary}</p>
                </div>
              </div>

              {/* Similar Complaints */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Copy className="w-5 h-5 text-amber-600" />
                    <h3 className="text-lg font-bold text-navy">Similar Complaints Found</h3>
                  </div>
                  <span className="rounded-full px-3 py-1 text-xs font-medium bg-violet-100 text-violet-700">
                    AI-Generated Similarity
                  </span>
                </div>

                {analysis.similar_complaints && analysis.similar_complaints.length > 0 ? (
                  <div className="space-y-3">
                    {analysis.similar_complaints.map((sim) => (
                      <div
                        key={sim.id}
                        className="p-4 rounded-xl border border-gray-200 hover:border-blue-200 bg-slate-50/60 transition-all"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <span className="text-xs font-mono text-slate-500">{sim.id}</span>
                            <h4 className="text-sm font-semibold text-navy mt-0.5">{sim.title}</h4>
                          </div>
                          <SimilarityBadge score={sim.similarity} label={sim.match_type} />
                        </div>
                        <p className="text-xs text-slate-600 mt-2">{sim.explanation}</p>
                        <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-teal" />
                            {sim.location || sim.district}
                          </span>
                          <span>Dept: {sim.department}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-6 text-center rounded-xl bg-slate-50 border border-dashed border-gray-200">
                    <p className="text-sm font-medium text-slate-600">
                      No high-similarity duplicates detected in recent records.
                    </p>
                    <p className="text-xs text-slate-400 mt-1">
                      This appears to be a distinct or newly emerging grievance.
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-8 text-center space-y-4">
              <div className="mx-auto w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
                <FileSearch className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-navy">Ready for AI Analysis</h3>
                <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">
                  Fill out the complaint form on the left (or select a sample preset above) and click{' '}
                  <span className="font-semibold text-teal-700">Analyze with AI</span> to view category classification, priority scoring, summary, and duplicate matches.
                </p>
              </div>
              <div className="pt-2 flex items-center justify-center gap-2 text-xs text-slate-400">
                <Shield className="w-4 h-4 text-teal" />
                <span>AI analysis is suggestive. Human review required.</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
