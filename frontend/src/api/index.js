import axios from 'axios';
import {
  mockUsers,
  mockComplaints,
  mockDashboard,
  mockRootCauses,
  mockHotspots,
  mockRecommendations,
  mockDepartments,
  mockActions,
  mockInterventions,
  mockInterventionMetrics,
} from '../data/mockData';

const api = axios.create({
  baseURL: (import.meta.env.VITE_API_URL || 'http://localhost:8000/api').replace(/\/$/, ''),
  timeout: 4000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Attach JWT token from localStorage to all outgoing requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Mutable in-memory stores for responsive demo mode when backend is offline
let complaintsStore = [...mockComplaints];
let rootCausesStore = [...mockRootCauses];
let recommendationsStore = [...mockRecommendations];
let actionsStore = [...mockActions];

const CREDENTIALS_MAP = {
  admin: 'admin123',
  officer: 'officer123',
  analyst: 'analyst123',
};

const KEYWORD_RULES = [
  {
    keywords: ['water', 'pipe', 'pipeline', 'contamination', 'rusty', 'dirty', 'pressure', 'leak', 'valve', 'chlorine', 'पानी', 'पाइप', 'जल'],
    department: 'Water Supply',
    category: 'Water Pipeline & Supply Quality',
    basePriority: 'high',
    criticalTerms: ['contamination', 'sewage', 'foul', 'rusty', 'burst', '10 days'],
  },
  {
    keywords: ['transformer', 'power', 'electricity', 'voltage', 'light', 'streetlight', 'feeder', 'outage', 'blackout', 'बिजली', 'लाइट', 'स्ट्रीट लाइट', 'अंधेरा'],
    department: 'Electricity',
    category: 'Grid Load & Streetlight Infrastructure',
    basePriority: 'high',
    criticalTerms: ['transformer', 'surge', 'damaged', 'burning', 'hospital', '4-5 times'],
  },
  {
    keywords: ['road', 'pothole', 'footpath', 'manhole', 'asphalt', 'patch', 'bridge', 'caved', 'सड़क', 'गड्ढा'],
    department: 'Roads & Infrastructure',
    category: 'Road Surface & Pedestrian Safety',
    basePriority: 'high',
    criticalTerms: ['caved', 'collapsed', 'open manhole', 'ambulance', 'emergency'],
  },
  {
    keywords: ['garbage', 'waste', 'drain', 'sewer', 'culvert', 'sanitation', 'dhalao', 'compactor', 'waterlogging', 'कचरा', 'नाली', 'सफाई'],
    department: 'Sanitation',
    category: 'Solid Waste & Drainage Management',
    basePriority: 'high',
    criticalTerms: ['backflow', 'sewage', 'hospital', 'health hazard', 'flooding'],
  },
  {
    keywords: ['hospital', 'opd', 'medicine', 'phc', 'chc', 'dengue', 'doctor', 'patient', 'fogging', 'अस्पताल', 'दवा'],
    department: 'Public Health',
    category: 'Healthcare Access & Vector Control',
    basePriority: 'high',
    criticalTerms: ['dengue', 'stockout', 'emergency', '3-hour', 'elderly'],
  },
  {
    keywords: ['bus', 'rickshaw', 'e-rickshaw', 'metro', 'traffic', 'route', 'school zone', 'यातायात', 'बस'],
    department: 'Public Transport',
    category: 'Public Transit & Traffic Mobility',
    basePriority: 'medium',
    criticalTerms: ['gridlock', 'accident', 'school'],
  },
];

function tokenize(text = '') {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
}

function computeTextSimilarity(textA, textB, locA = '', locB = '') {
  const tokensA = new Set(tokenize(textA));
  const tokensB = new Set(tokenize(textB));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;

  let intersection = 0;
  tokensA.forEach((t) => {
    if (tokensB.has(t)) intersection += 1;
  });

  const union = new Set([...tokensA, ...tokensB]).size;
  let score = union > 0 ? (intersection / union) * 100 : 0;

  // Boost when locations overlap
  const cleanLocA = locA.toLowerCase().trim();
  const cleanLocB = locB.toLowerCase().trim();
  if (cleanLocA && cleanLocB && (cleanLocB.includes(cleanLocA) || cleanLocA.includes(cleanLocB))) {
    score = Math.min(97, score + 18);
  }

  // Scale realistically into 25-96 band when there is meaningful overlap
  if (intersection >= 2) {
    score = Math.min(96, Math.max(42, Math.round(score * 1.45 + 22)));
  } else {
    score = Math.round(score);
  }
  return score;
}

function runFallbackAnalysis(data) {
  const fullText = `${data.title || ''} ${data.description || ''}`.toLowerCase();
  let matchedRule = KEYWORD_RULES[0];
  let bestHits = -1;

  KEYWORD_RULES.forEach((rule) => {
    const hits = rule.keywords.reduce((acc, kw) => (fullText.includes(kw) ? acc + 1 : acc), 0);
    if (hits > bestHits) {
      bestHits = hits;
      matchedRule = rule;
    }
  });

  const department =
    data.department && data.department !== 'Auto-Detect' ? data.department : matchedRule.department;

  const hasCritical = matchedRule.criticalTerms.some((term) => fullText.includes(term));
  let priority = matchedRule.basePriority;
  if (hasCritical || fullText.includes('urgent') || fullText.includes('severe') || fullText.includes('days')) {
    priority = hasCritical ? 'critical' : 'high';
  } else if (bestHits <= 0) {
    priority = 'medium';
  }

  const confidence = bestHits > 0 ? Math.min(96, 78 + bestHits * 4) : 74;
  const locationText = data.location || data.district || 'Target Municipal Ward';

  const summary =
    data.title?.trim()
      ? `AI detected ${matchedRule.category.toLowerCase()} issue in ${locationText} (${department}). Suggested priority: ${priority.toUpperCase()} based on urgency and recurring pattern signals.`
      : 'Complaint text analyzed for departmental routing and similarity clustering.';

  const similarComplaints = complaintsStore
    .map((c) => {
      const sim = computeTextSimilarity(
        `${data.title || ''} ${data.description || ''}`,
        `${c.title} ${c.description}`,
        data.location || '',
        `${c.location} ${c.district}`
      );
      const matchType =
        sim >= 85 ? 'Exact Duplicate' : sim >= 60 ? 'Near Duplicate' : 'Recurring Pattern';
      return {
        ...c,
        similarity: sim,
        match_type: matchType,
        explanation:
          sim >= 75
            ? `High semantic & keyword overlap in ${c.department} (${c.district})`
            : `Related ${c.ai_category} pattern in ${c.district}`,
      };
    })
    .filter((c) => c.similarity >= 38)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 4);

  return {
    category: matchedRule.category,
    confidence,
    department,
    department_confidence: Math.min(97, confidence + 2),
    priority,
    summary,
    language_detected: data.language || (/[\u0900-\u097F]/.test(fullText) ? 'Hindi' : 'English'),
    similar_complaints: similarComplaints,
    is_ai_generated: true,
  };
}

function normalizeUser(rawUser = {}, fallbackUsername = 'admin') {
  const displayName = rawUser.name || rawUser.full_name || rawUser.username || fallbackUsername;
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return {
    ...rawUser,
    name: displayName,
    department:
      typeof rawUser.department === 'string'
        ? rawUser.department
        : rawUser.department?.name || 'State Grievance Cell',
    avatar: rawUser.avatar || initials || 'AD',
  };
}

function normalizeComplaint(c = {}) {
  const rawConf = c.ai_confidence ?? 0.85;
  const confidencePct = rawConf <= 1 ? Math.round(rawConf * 100) : Math.round(rawConf);
  const similarList = Array.isArray(c.similar_complaints)
    ? c.similar_complaints
    : Array.isArray(c.similar_matches)
    ? c.similar_matches.map((m) => ({
        id: m.matched_complaint_id,
        title: m.matched_complaint_title,
        location: m.matched_complaint_location,
        district: m.matched_complaint_district,
        status: m.matched_complaint_status,
        department: c.department_name || c.department || 'Department',
        similarity:
          m.similarity_score <= 1 ? Math.round(m.similarity_score * 100) : Math.round(m.similarity_score),
        match_type: m.match_type,
        explanation: m.explanation,
      }))
    : [];

  return {
    ...c,
    id: String(c.id),
    department: c.department || c.department_name || 'General',
    ai_confidence: confidencePct,
    is_repeated: Boolean(c.is_repeated || c.is_duplicate || c.is_recurring || (c.reopened_count || 0) > 0),
    repeat_count: c.repeat_count ?? ((c.reopened_count || 0) > 0 ? c.reopened_count + 1 : 2),
    citizen_hash: c.citizen_hash || c.complainant_name_hash || 'ANON-HASH',
    created_at: c.created_at || c.submission_date,
    similar_complaints: similarList,
  };
}

function normalizeRootCause(rc = {}) {
  const rawConf = rc.confidence ?? rc.confidence_score ?? 0.8;
  const confidencePct = rawConf <= 1 ? Math.round(rawConf * 100) : Math.round(rawConf);
  const evidenceSource = Array.isArray(rc.evidence)
    ? rc.evidence
    : Array.isArray(rc.evidences)
    ? rc.evidences
    : [];

  return {
    ...rc,
    id: rc.id,
    department: rc.department || rc.department_name || 'General',
    confidence: confidencePct,
    supporting_complaints_count: rc.supporting_complaints_count ?? rc.complaint_count ?? evidenceSource.length,
    affected_locations: Array.isArray(rc.affected_locations) ? rc.affected_locations : [],
    evidence: evidenceSource.map((ev) => ({
      complaint_id: String(ev.complaint_id),
      title: ev.title || ev.complaint_title || `Complaint #${ev.complaint_id}`,
      location: ev.location || ev.complaint_location || 'District Ward',
      date: ev.date || (ev.created_at ? String(ev.created_at).split('T')[0] : 'Recent'),
      relevance_score:
        (ev.relevance_score ?? 0.85) <= 1
          ? Math.round((ev.relevance_score ?? 0.85) * 100)
          : Math.round(ev.relevance_score),
      excerpt: ev.excerpt || ev.evidence_text || '',
    })),
    related_recommendations: Array.isArray(rc.related_recommendations) ? rc.related_recommendations : [],
    trend: Array.isArray(rc.trend) && rc.trend.length > 0 ? rc.trend : [],
  };
}

function normalizeRecommendation(rec = {}) {
  return {
    ...rec,
    department: rec.department || rec.department_name || 'General',
    feedback_note: rec.feedback_note ?? rec.officer_feedback ?? '',
    created_at: rec.created_at ? String(rec.created_at).split('T')[0] : '',
  };
}

function normalizeAction(act = {}) {
  return {
    ...act,
    department: act.department || act.department_name || 'General',
    assigned_to: act.assigned_to || act.assigned_officer || 'Assigned Nodal Officer',
    root_cause_title: act.root_cause_title || act.recommendation_title || 'Department Preventive Measure',
    due_date: act.due_date || (act.completion_date ? String(act.completion_date).split('T')[0] : 'TBD'),
    created_at: act.created_at ? String(act.created_at).split('T')[0] : '',
  };
}

// 1. Auth
export async function login(username, password) {
  try {
    const response = await api.post('/auth/login', { username, password });
    const payload = response.data || {};
    return {
      token: payload.token || payload.access_token || 'jwt-session-token',
      user: normalizeUser(payload.user || mockUsers[username] || { username }, username),
    };
  } catch (err) {
    // Only bypass if backend connection failed / unavailable (not explicit 401 from live backend)
    if (err?.response?.status === 401) {
      throw new Error(err.response?.data?.detail || 'Invalid username or password');
    }
    const cleanUser = (username || '').trim().toLowerCase();
    if (CREDENTIALS_MAP[cleanUser] && CREDENTIALS_MAP[cleanUser] === password) {
      return {
        token: `demo-jwt-${cleanUser}-${Date.now()}`,
        user: mockUsers[cleanUser],
      };
    }
    throw new Error('Invalid credentials. Try admin / admin123');
  }
}

// 2. Complaints
export async function getComplaints(params = {}) {
  try {
    const response = await api.get('/complaints', { params: { page_size: 200, ...params } });
    const data = response.data;
    const rawList = Array.isArray(data)
      ? data
      : Array.isArray(data?.items)
      ? data.items
      : Array.isArray(data?.complaints)
      ? data.complaints
      : null;
    if (!rawList) return complaintsStore;
    return rawList.map(normalizeComplaint);
  } catch {
    let filtered = [...complaintsStore];
    if (params.search) {
      const q = params.search.toLowerCase();
      filtered = filtered.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q) ||
          String(c.id).toLowerCase().includes(q) ||
          c.location.toLowerCase().includes(q) ||
          (c.ai_category || '').toLowerCase().includes(q)
      );
    }
    if (params.department && params.department !== 'All') {
      filtered = filtered.filter((c) => c.department === params.department);
    }
    if (params.status && params.status !== 'All') {
      filtered = filtered.filter((c) => c.status === params.status);
    }
    if (params.priority && params.priority !== 'All') {
      filtered = filtered.filter((c) => c.priority === params.priority);
    }
    if (params.district && params.district !== 'All') {
      filtered = filtered.filter((c) => c.district === params.district);
    }
    return filtered;
  }
}

export async function getComplaint(id) {
  try {
    const response = await api.get(`/complaints/${id}`);
    return normalizeComplaint(response.data);
  } catch {
    const found = complaintsStore.find((c) => String(c.id) === String(id)) || complaintsStore[0];
    const similar = complaintsStore
      .filter((c) => c.id !== found.id)
      .map((c) => ({
        ...c,
        similarity:
          c.root_cause_id === found.root_cause_id
            ? Math.max(72, computeTextSimilarity(found.title, c.title, found.district, c.district))
            : computeTextSimilarity(found.title, c.title, found.district, c.district),
      }))
      .filter((c) => c.similarity >= 40 || c.department === found.department)
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, 3);
    return { ...found, similar_complaints: similar };
  }
}

export async function createComplaint(data) {
  try {
    const response = await api.post('/complaints', data);
    return normalizeComplaint(response.data);
  } catch {
    const analysis = runFallbackAnalysis(data);
    const newComplaint = {
      id: `GRV-2026-${1043 + complaintsStore.length}`,
      title: data.title,
      description: data.description,
      department:
        data.department && data.department !== 'Auto-Detect' ? data.department : analysis.department,
      district: data.district || 'Lucknow',
      location: data.location || `${data.district || 'Lucknow'} Urban Zone`,
      status: 'open',
      priority: data.priority || analysis.priority,
      ai_category: analysis.category,
      ai_confidence: analysis.confidence,
      ai_summary: analysis.summary,
      language: data.language || 'English',
      is_repeated: analysis.similar_complaints.some((s) => s.similarity >= 65),
      repeat_count: analysis.similar_complaints.length > 0 ? analysis.similar_complaints.length + 1 : 1,
      citizen_hash: `CIT-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
      root_cause_id: 'RC-001',
      created_at: new Date().toISOString(),
    };
    complaintsStore = [newComplaint, ...complaintsStore];
    return newComplaint;
  }
}

// 3. AI Analysis & Duplicate Detection
export async function analyzeComplaint(data) {
  try {
    const response = await api.post('/ai/analyze', data);
    const raw = response.data || {};
    const conf = raw.confidence <= 1 ? Math.round(raw.confidence * 100) : Math.round(raw.confidence ?? 85);
    return {
      ...raw,
      confidence: conf,
      similar_complaints: Array.isArray(raw.similar_complaints) ? raw.similar_complaints : [],
      is_ai_generated: true,
    };
  } catch {
    // Simulate realistic brief AI processing delay in fallback mode
    await new Promise((res) => setTimeout(res, 650));
    return runFallbackAnalysis(data);
  }
}

export async function detectDuplicates(data) {
  try {
    const response = await api.post('/ai/detect-duplicates', data);
    return response.data;
  } catch {
    const analysis = runFallbackAnalysis(data);
    return {
      duplicates: analysis.similar_complaints,
      total_checked: complaintsStore.length,
    };
  }
}

// 4. Analytics
export async function getDashboard() {
  try {
    const response = await api.get('/analytics/dashboard');
    const raw = response.data || {};
    const hotspots = Array.isArray(raw.high_priority_areas) ? raw.high_priority_areas : [];
    const statusDistribution =
      raw.status_distribution && !Array.isArray(raw.status_distribution)
        ? [
            { label: 'Open', count: raw.status_distribution.open ?? 0 },
            { label: 'In Progress', count: raw.status_distribution.in_progress ?? 0 },
            { label: 'Resolved', count: raw.status_distribution.resolved ?? 0 },
            { label: 'Reopened', count: raw.status_distribution.reopened ?? 0 },
          ]
        : Array.isArray(raw.status_distribution)
        ? raw.status_distribution
        : mockDashboard.status_distribution;
    const priorityDistribution =
      raw.priority_distribution && !Array.isArray(raw.priority_distribution)
        ? [
            { label: 'Critical', count: raw.priority_distribution.critical ?? 0 },
            { label: 'High', count: raw.priority_distribution.high ?? 0 },
            { label: 'Medium', count: raw.priority_distribution.medium ?? 0 },
            { label: 'Low', count: raw.priority_distribution.low ?? 0 },
          ]
        : Array.isArray(raw.priority_distribution)
        ? raw.priority_distribution
        : mockDashboard.priority_distribution;
    const departmentDistribution = Array.isArray(raw.department_distribution)
      ? raw.department_distribution.map((entry) => ({
          name: entry.name || entry.department,
          count: entry.count ?? 0,
        }))
      : mockDashboard.department_distribution;
    const monthlyTrends = Array.isArray(raw.monthly_trends)
      ? raw.monthly_trends.map((entry) => ({
          month: entry.label || entry.month,
          total: entry.total ?? 0,
          resolved: entry.resolved ?? 0,
          repeated: entry.repeated ?? entry.recurring ?? 0,
        }))
      : Array.isArray(raw.trends)
      ? raw.trends
      : mockDashboard.trends;
    const kpis = raw.kpis || {
      total_complaints: raw.total_complaints ?? mockDashboard.kpis.total_complaints,
      total_trend: raw.total_trend ?? mockDashboard.kpis.total_trend,
      repeated_complaints: raw.repeated_complaints ?? mockDashboard.kpis.repeated_complaints,
      repeated_trend: raw.repeated_trend ?? mockDashboard.kpis.repeated_trend,
      root_causes_identified:
        raw.root_causes_identified ?? raw.root_causes_count ?? mockDashboard.kpis.root_causes_identified,
      root_causes_trend: raw.root_causes_trend ?? mockDashboard.kpis.root_causes_trend,
      high_priority_areas:
        raw.high_priority_areas_count ?? hotspots.length ?? mockDashboard.kpis.high_priority_areas,
      high_priority_trend: raw.high_priority_trend ?? mockDashboard.kpis.high_priority_trend,
    };
    const recentComplaints = Array.isArray(raw.recent_complaints) && raw.recent_complaints.length
      ? raw.recent_complaints.map(normalizeComplaint)
      : complaintsStore.slice(0, 5);

    return {
      kpis,
      trends: monthlyTrends,
      department_distribution: departmentDistribution,
      status_distribution: statusDistribution,
      priority_distribution: priorityDistribution,
      recent_complaints: recentComplaints,
    };
  } catch {
    return {
      ...mockDashboard,
      recent_complaints: complaintsStore.slice(0, 5),
    };
  }
}

export async function getTrends() {
  try {
    const response = await api.get('/analytics/trends');
    return Array.isArray(response.data) ? response.data : response.data?.trends || mockDashboard.trends;
  } catch {
    return mockDashboard.trends;
  }
}

export async function getHotspots() {
  try {
    const response = await api.get('/analytics/hotspots');
    const hotspots = Array.isArray(response.data) ? response.data : response.data?.hotspots;
    if (!Array.isArray(hotspots)) return mockHotspots;
    return hotspots.map((spot, index) => ({
      id: spot.id || `HS-${index + 1}-${spot.location || spot.district}`,
      name: spot.location || spot.name || spot.district,
      district: spot.district,
      lat: spot.lat ?? spot.latitude,
      lng: spot.lng ?? spot.longitude,
      complaint_count: spot.complaint_count ?? 0,
      severity: spot.severity || 'medium',
      top_categories: spot.top_categories || Object.keys(spot.categories || {}).slice(0, 3),
      departments: spot.departments || [],
      repeat_rate:
        spot.repeat_rate ??
        (spot.complaint_count ? Math.round(((spot.recurring_count || 0) / spot.complaint_count) * 100) : 0),
      avg_resolution_days: spot.avg_resolution_days ?? 0,
    }));
  } catch {
    return mockHotspots;
  }
}

// 5. Root Causes
export async function getRootCauses() {
  try {
    const response = await api.get('/ai/root-causes');
    const list = Array.isArray(response.data)
      ? response.data
      : response.data?.items || response.data?.root_causes;
    if (!Array.isArray(list)) return rootCausesStore;
    return list.map(normalizeRootCause);
  } catch {
    return rootCausesStore;
  }
}

export async function discoverRootCauses() {
  try {
    const response = await api.post('/ai/discover-root-causes', {}, { timeout: 15000 });
    const list = Array.isArray(response.data)
      ? response.data
      : response.data?.clusters || response.data?.items || response.data?.root_causes;
    if (!Array.isArray(list)) return rootCausesStore;
    return list.map(normalizeRootCause);
  } catch {
    await new Promise((res) => setTimeout(res, 800));
    return rootCausesStore;
  }
}

export async function updateRootCauseStatus(id, status) {
  try {
    const response = await api.put(`/ai/root-causes/${id}`, { status });
    return normalizeRootCause(response.data);
  } catch {
    rootCausesStore = rootCausesStore.map((rc) =>
      rc.id === id
        ? {
            ...rc,
            status,
            verified_by:
              status === 'verified' ? 'Officer Review Panel (Demo Session)' : rc.verified_by,
          }
        : rc
    );
    return rootCausesStore.find((rc) => rc.id === id);
  }
}

// 6. Recommendations
export async function getRecommendations() {
  try {
    const response = await api.get('/recommendations');
    const list = Array.isArray(response.data)
      ? response.data
      : response.data?.items || response.data?.recommendations;
    if (!Array.isArray(list)) return recommendationsStore;
    return list.map(normalizeRecommendation);
  } catch {
    return recommendationsStore;
  }
}

export async function submitFeedback(id, data) {
  try {
    const payload = {
      status: data.status,
      officer_feedback: data.officer_feedback ?? data.note ?? data.feedback_note ?? '',
      assigned_to: data.assigned_to,
    };
    const response = await api.post(`/recommendations/${id}/feedback`, payload);
    return normalizeRecommendation(response.data);
  } catch {
    recommendationsStore = recommendationsStore.map((rec) =>
      rec.id === id
        ? {
            ...rec,
            status: data.status || (data.accepted ? 'accepted' : 'rejected'),
            feedback_note: data.note || data.reason || data.feedback_note || '',
          }
        : rec
    );
    return recommendationsStore.find((rec) => rec.id === id);
  }
}

// 7. Interventions
export async function getInterventions() {
  try {
    const response = await api.get('/interventions');
    const interventions = Array.isArray(response.data)
      ? response.data
      : response.data?.interventions;
    if (!Array.isArray(interventions)) return mockInterventions;
    return interventions.map((item) => {
      const complaintMetric =
        (item.metrics || []).find((metric) =>
          /complaint|outage|waterlogging|reopen|leak|pothole/i.test(metric.metric_type)
        ) || (item.metrics || [])[0];
      const before = complaintMetric?.before_value ?? 0;
      const after = complaintMetric?.after_value ?? 0;
      const reduction =
        complaintMetric?.improvement_percentage ??
        (before > 0 ? Math.round(((before - after) / before) * 1000) / 10 : 0);
      return {
        id: item.id,
        name: item.title || item.name,
        department: item.department_name || item.department || 'General',
        location: item.location || item.root_cause_title || 'District Zone',
        root_cause: item.root_cause_title || item.root_cause || '',
        status: item.status || 'planned',
        start_date: item.start_date ? String(item.start_date).split('T')[0] : '',
        completion_date: item.completion_date ? String(item.completion_date).split('T')[0] : '',
        before_complaints: before,
        after_complaints: after,
        reduction_pct: Math.round(reduction * 10) / 10,
        effectiveness:
          reduction >= 50 ? 'High Impact' : reduction >= 25 ? 'Moderate Impact' : 'Early Stage',
        notes: item.notes || item.description || '',
      };
    });
  } catch {
    return mockInterventions;
  }
}

export async function getInterventionMetrics() {
  try {
    const response = await api.get('/interventions/metrics');
    const raw = response.data || {};
    const items = Array.isArray(raw.items) ? raw.items : [];
    const reductions = items
      .map((item) => item.improvement_percentage)
      .filter((value) => typeof value === 'number');
    return {
      active_interventions: raw.active_interventions ?? mockInterventionMetrics.active_interventions,
      completed_interventions:
        raw.completed_interventions ?? mockInterventionMetrics.completed_interventions,
      avg_reduction_pct:
        raw.avg_reduction_pct ??
        (reductions.length
          ? Math.round((reductions.reduce((sum, value) => sum + value, 0) / reductions.length) * 10) / 10
          : mockInterventionMetrics.avg_reduction_pct),
      emerging_issues_count:
        raw.emerging_issues_count ??
        (Array.isArray(raw.emerging_issues)
          ? raw.emerging_issues.length
          : mockInterventionMetrics.emerging_issues_count),
      emerging_issues: Array.isArray(raw.emerging_issues)
        ? raw.emerging_issues
        : mockInterventionMetrics.emerging_issues,
    };
  } catch {
    return mockInterventionMetrics;
  }
}

// 8. Departments & Actions
export async function getDepartments() {
  try {
    const response = await api.get('/analytics/departments');
    return Array.isArray(response.data)
      ? response.data
      : response.data?.departments || mockDepartments;
  } catch {
    return mockDepartments;
  }
}

export async function createAction(data) {
  try {
    const response = await api.post('/actions', data);
    return normalizeAction(response.data);
  } catch {
    const newAction = {
      id: `ACT-${201 + actionsStore.length}`,
      title: data.title,
      department: data.department,
      root_cause_title: data.root_cause_title || 'Department Preventive Measure',
      location: data.location || 'District Ward Zone',
      assigned_to: data.assigned_to || 'Assigned Nodal Officer',
      status: data.status || 'planned',
      priority: data.priority || 'high',
      due_date: data.due_date || '2026-12-25',
      created_at: new Date().toISOString().split('T')[0],
      notes: data.notes || '',
    };
    actionsStore = [newAction, ...actionsStore];
    return newAction;
  }
}

export async function getActions(params = {}) {
  try {
    const response = await api.get('/actions', { params });
    const list = Array.isArray(response.data)
      ? response.data
      : response.data?.items || response.data?.actions;
    if (!Array.isArray(list)) return actionsStore;
    return list.map(normalizeAction);
  } catch {
    if (params.department && params.department !== 'All') {
      return actionsStore.filter((a) => a.department === params.department);
    }
    return actionsStore;
  }
}

export async function updateAction(id, data) {
  try {
    const response = await api.put(`/actions/${id}`, data);
    return normalizeAction(response.data);
  } catch {
    actionsStore = actionsStore.map((act) =>
      act.id === id
        ? {
            ...act,
            ...data,
          }
        : act
    );
    return actionsStore.find((act) => act.id === id);
  }
}

export default api;
