import React from "react";

export interface SemiGaugeProps {
  value: number;
  max?: number;
  width?: number;
  height?: number;
  strokeWidth?: number;
  color?: string;
  label?: string;
  suffix?: string;
  className?: string;
}

export const SemiGauge: React.FC<SemiGaugeProps> = ({
  value,
  max = 100,
  width = 160,
  height = 90,
  strokeWidth = 10,
  color = "var(--cyan)",
  label,
  suffix = "%",
  className = "",
}) => {
  const radius = width / 2 - strokeWidth;
  const circumference = Math.PI * radius;
  const clampedValue = Math.min(Math.max(value, 0), max);
  const strokeDashoffset = circumference - (clampedValue / max) * circumference;

  return (
    <div className={`relative flex flex-col items-center ${className}`}>
      <svg width={width} height={height} className="overflow-visible">
        {/* Background Arc */}
        <path
          d={`M ${strokeWidth},${height} A ${radius},${radius} 0 0,1 ${width - strokeWidth},${height}`}
          fill="none"
          stroke="var(--bg-elevated)"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
        />
        {/* Value Arc */}
        <path
          d={`M ${strokeWidth},${height} A ${radius},${radius} 0 0,1 ${width - strokeWidth},${height}`}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="flex flex-col items-center -mt-8 pointer-events-none">
        <span className="font-mono font-bold text-xl text-[var(--text-primary)]">
          {Math.round(clampedValue)}
          <span className="text-xs text-[var(--text-secondary)] ml-0.5">{suffix}</span>
        </span>
        {label && <span className="eyebrow text-[10px] text-[var(--text-muted)]">{label}</span>}
      </div>
    </div>
  );
};
