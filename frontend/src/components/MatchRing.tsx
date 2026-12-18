import React from "react";

interface MatchRingProps {
  score: number;
  size?: number;
  label?: string;
}

export const MatchRing: React.FC<MatchRingProps> = ({ score, size = 56, label }) => {
  const clamped = Math.max(0, Math.min(100, score));
  const stroke = 5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const strokeColor =
    clamped >= 75 ? "#10b981" : clamped >= 50 ? "#f59e0b" : "#ef4444";
  const textColor =
    clamped >= 75
      ? "text-emerald-700"
      : clamped >= 50
        ? "text-amber-700"
        : "text-rose-700";

  return (
    <div className="flex flex-col items-center gap-1 shrink-0">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke="#e2e8f0"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="transparent"
            stroke={strokeColor}
            strokeWidth={stroke}
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            strokeLinecap="round"
            className="transition-all duration-500"
          />
        </svg>
        <span className={`absolute text-xs font-bold ${textColor}`}>
          {clamped}%
        </span>
      </div>
      {label && <span className="text-[11px] font-medium text-slate-500">{label}</span>}
    </div>
  );
};
