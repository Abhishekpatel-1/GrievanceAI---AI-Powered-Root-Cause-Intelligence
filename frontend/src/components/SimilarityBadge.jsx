import React from 'react';

export default function SimilarityBadge({ score = 0, label }) {
  const normalized = score <= 1 && score > 0 ? Math.round(score * 100) : Math.round(score);
  const clamped = Math.max(0, Math.min(100, normalized));

  let gradientClass = 'from-emerald-500 to-teal-500 text-white';
  let softBg = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  let tierLabel = label || 'Related';

  if (clamped >= 75) {
    gradientClass = 'from-red-500 to-rose-600 text-white';
    softBg = 'bg-red-50 text-red-700 border-red-200';
    tierLabel = label || (clamped >= 85 ? 'Exact Match' : 'High Similarity');
  } else if (clamped >= 50) {
    gradientClass = 'from-amber-400 to-orange-500 text-white';
    softBg = 'bg-amber-50 text-amber-800 border-amber-200';
    tierLabel = label || 'Near Duplicate';
  }

  return (
    <div className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium ${softBg}`}>
      <span
        className={`inline-flex items-center justify-center rounded-full bg-gradient-to-r ${gradientClass} px-2 py-0.5 text-[11px] font-bold shadow-sm`}
      >
        {clamped}%
      </span>
      <span>{tierLabel}</span>
    </div>
  );
}
