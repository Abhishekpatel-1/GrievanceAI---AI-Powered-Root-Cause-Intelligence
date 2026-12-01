import React, { useEffect, useMemo, useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { MapPin, Filter, AlertTriangle, Layers } from 'lucide-react';
import { getHotspots } from '../api';
import { DEPARTMENTS_LIST } from '../data/mockData';

// Fix default Leaflet marker icon paths in Vite bundles
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

const SEVERITY_COLORS = {
  critical: { hex: '#EF4444', badge: 'bg-red-100 text-red-700 border-red-200', label: 'Critical' },
  high: { hex: '#F97316', badge: 'bg-orange-100 text-orange-700 border-orange-200', label: 'High' },
  medium: { hex: '#F59E0B', badge: 'bg-amber-100 text-amber-800 border-amber-200', label: 'Medium' },
  low: { hex: '#10B981', badge: 'bg-emerald-100 text-emerald-700 border-emerald-200', label: 'Low' },
};

function MapFocusController({ selectedSpot }) {
  const map = useMap();
  useEffect(() => {
    if (selectedSpot && selectedSpot.lat && selectedSpot.lng) {
      map.flyTo([selectedSpot.lat, selectedSpot.lng], 9, { duration: 0.7 });
    }
  }, [selectedSpot, map]);
  return null;
}

export default function GeographicalAnalytics() {
  const [hotspots, setHotspots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [severityFilter, setSeverityFilter] = useState('All');
  const [deptFilter, setDeptFilter] = useState('All');
  const [selectedSpot, setSelectedSpot] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await getHotspots();
        if (active) setHotspots(res || []);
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
    const dynamic = Array.from(
      new Set(hotspots.flatMap((h) => h.departments || []).filter(Boolean))
    ).sort();
    return dynamic.length > 0 ? dynamic : DEPARTMENTS_LIST;
  }, [hotspots]);

  const filteredHotspots = useMemo(() => {
    return hotspots.filter((spot) => {
      if (severityFilter !== 'All' && spot.severity !== severityFilter) return false;
      if (
        deptFilter !== 'All' &&
        !(spot.departments || []).some((d) => d === deptFilter)
      ) {
        return false;
      }
      return true;
    });
  }, [hotspots, severityFilter, deptFilter]);

  const sortedByCount = useMemo(
    () => [...filteredHotspots].sort((a, b) => b.complaint_count - a.complaint_count),
    [filteredHotspots]
  );

  const getMarkerRadius = (count) => {
    return Math.max(10, Math.min(30, Math.round(count / 2) + 8));
  };

  return (
    <div className="p-6 max-w-[1600px] mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-navy">Geographical Hotspot Analytics</h2>
          <p className="text-sm text-slate-500">
            Interactive spatial density map across Uttar Pradesh districts showing severity and repeat-complaint clusters
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2 bg-white rounded-lg border border-gray-200 px-3 py-1.5 shadow-sm">
            <Filter className="w-3.5 h-3.5 text-royal" />
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="text-xs font-medium text-navy bg-transparent focus:outline-none"
            >
              <option value="All">All Severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>

          <div className="inline-flex items-center gap-2 bg-white rounded-lg border border-gray-200 px-3 py-1.5 shadow-sm">
            <Layers className="w-3.5 h-3.5 text-teal" />
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="text-xs font-medium text-navy bg-transparent focus:outline-none"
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
      </div>

      {/* Main Split: Interactive Leaflet Map + Side Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Map Container */}
        <div className="xl:col-span-8 bg-white rounded-xl shadow-sm border border-gray-100 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-royal" />
              <span className="text-sm font-bold text-navy">
                Uttar Pradesh Grievance Density Map
              </span>
            </div>
            <span className="text-xs text-slate-500">
              Showing <strong className="text-navy">{filteredHotspots.length}</strong> hotspot zone
              {filteredHotspots.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="h-[520px] w-full rounded-xl overflow-hidden border border-gray-200 relative">
            {loading ? (
              <div className="w-full h-full skeleton-shimmer" />
            ) : (
              <MapContainer
                center={[26.85, 80.95]}
                zoom={7}
                scrollWheelZoom={true}
                className="w-full h-full"
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                <MapFocusController selectedSpot={selectedSpot} />

                {filteredHotspots.map((spot) => {
                  const sev = SEVERITY_COLORS[spot.severity] || SEVERITY_COLORS.medium;
                  const latitude = Number(spot.lat);
                  const longitude = Number(spot.lng);
                  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
                  return (
                    <CircleMarker
                      key={spot.id}
                      center={[latitude, longitude]}
                      radius={getMarkerRadius(spot.complaint_count)}
                      pathOptions={{
                        color: sev.hex,
                        fillColor: sev.hex,
                        fillOpacity: 0.55,
                        weight: 2.5,
                      }}
                    >
                      <Popup>
                        <div className="min-w-[210px] space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="font-bold text-navy text-sm leading-tight">
                                {spot.name}
                              </h4>
                              <p className="text-xs text-slate-500">{spot.district} District</p>
                            </div>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase border ${sev.badge}`}
                            >
                              {spot.severity}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-gray-100 text-xs">
                            <div>
                              <span className="text-slate-400 block">Complaints</span>
                              <strong className="text-navy text-sm">{spot.complaint_count}</strong>
                            </div>
                            <div>
                              <span className="text-slate-400 block">Repeat Rate</span>
                              <strong className="text-orange-600 text-sm">{spot.repeat_rate}%</strong>
                            </div>
                          </div>

                          <div className="pt-1 border-t border-gray-100">
                            <span className="text-[11px] font-semibold text-slate-500 block mb-1">
                              Top Categories:
                            </span>
                            <div className="flex flex-wrap gap-1">
                              {(spot.top_categories || []).map((cat) => (
                                <span
                                  key={cat}
                                  className="px-2 py-0.5 rounded bg-blue-50 text-royal text-[10px] font-medium"
                                >
                                  {cat}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      </Popup>
                    </CircleMarker>
                  );
                })}
              </MapContainer>
            )}
          </div>

          {/* Map Legend */}
          <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-50 rounded-xl px-4 py-3 border border-gray-200/80 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span className="font-bold text-navy">Severity Legend:</span>
              {Object.entries(SEVERITY_COLORS).map(([key, cfg]) => (
                <span key={key} className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                  <span
                    className="w-3 h-3 rounded-full inline-block"
                    style={{ backgroundColor: cfg.hex }}
                  />
                  {cfg.label}
                </span>
              ))}
            </div>
            <div className="flex items-center gap-2 text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full border-2 border-slate-400 inline-block" />
                Low Vol
              </span>
              <span>→</span>
              <span className="inline-flex items-center gap-1">
                <span className="w-5 h-5 rounded-full border-2 border-slate-500 inline-block" />
                High Vol (Circle size = complaint count)
              </span>
            </div>
          </div>
        </div>

        {/* Side Panel: Hotspot List + District Table */}
        <div className="xl:col-span-4 space-y-6">
          {/* Hotspot Priority List */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-navy flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-red-500" />
                <span>Active Hotspots</span>
              </h3>
              <span className="text-xs text-slate-400">Click to focus map</span>
            </div>

            <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
              {sortedByCount.map((spot) => {
                const sev = SEVERITY_COLORS[spot.severity] || SEVERITY_COLORS.medium;
                const isSelected = selectedSpot?.id === spot.id;
                return (
                  <button
                    key={spot.id}
                    type="button"
                    onClick={() => setSelectedSpot(spot)}
                    className={`w-full text-left p-3 rounded-xl border transition-all duration-200 ${
                      isSelected
                        ? 'bg-blue-50/70 border-royal shadow-sm'
                        : 'bg-slate-50/60 border-gray-200/80 hover:border-blue-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-navy">{spot.name}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {(spot.top_categories || []).slice(0, 2).join(' • ')}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize border shrink-0 ${sev.badge}`}
                      >
                        {spot.severity}
                      </span>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs text-slate-600">
                      <span>
                        <strong className="text-navy">{spot.complaint_count}</strong> complaints
                      </span>
                      <span>Repeat rate: {spot.repeat_rate}%</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* District-Wise Complaint Table */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
            <h3 className="text-base font-bold text-navy mb-3">District-Wise Breakdown</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-gray-200 text-[11px] font-semibold uppercase text-slate-500">
                    <th className="py-2 pr-2">District</th>
                    <th className="py-2 px-2 text-right">Count</th>
                    <th className="py-2 px-2 text-right">Avg Days</th>
                    <th className="py-2 pl-2 text-right">Severity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {sortedByCount.map((spot, idx) => {
                    const sev = SEVERITY_COLORS[spot.severity] || SEVERITY_COLORS.medium;
                    return (
                      <tr
                        key={spot.id}
                        onClick={() => setSelectedSpot(spot)}
                        className={`cursor-pointer hover:bg-blue-50/50 transition-colors ${
                          idx % 2 === 1 ? 'bg-slate-50/60' : 'bg-white'
                        }`}
                      >
                        <td className="py-2.5 pr-2 font-semibold text-navy">{spot.district}</td>
                        <td className="py-2.5 px-2 text-right font-bold text-slate-700">
                          {spot.complaint_count}
                        </td>
                        <td className="py-2.5 px-2 text-right text-slate-500">
                          {spot.avg_resolution_days}d
                        </td>
                        <td className="py-2.5 pl-2 text-right">
                          <span
                            className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize border ${sev.badge}`}
                          >
                            {spot.severity}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
