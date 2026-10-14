import React from "react";

export interface RadialGaugeProps {
  value: number;
  max?: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  label?: string;
  suffix?: string;
  subtext?: string;
  className?: string;
}

export const RadialGauge: React.FC<RadialGaugeProps> = ({
  value,
  max = 100,
  size = 120,
  strokeWidth = 8,
  color = "var(--cyan)",
  trackColor = "var(--bg-elevated)",
  label,
  suffix = "%",
  subtext,
  className = "",
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedValue = Math.min(Math.max(value, 0), max);
  const strokeDashoffset = circumference - (clampedValue / max) * circumference;

  return (
    <div className={`relative flex flex-col items-center justify-center ${className}`}>
      <svg width={size} height={size} className="transform -rotate-90">
        {/* Background Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="transparent"
        />
        {/* Progress Arc */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="transparent"
          className="transition-all duration-700 ease-out"
        />
      </svg>
      {/* Center Value */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <span className="font-mono font-bold text-lg text-[var(--text-primary)]">
          {Math.round(clampedValue)}
          <span className="text-xs text-[var(--text-secondary)] ml-0.5">{suffix}</span>
        </span>
        {label && (
          <span className="eyebrow text-[9px] text-[var(--text-muted)] mt-0.5">
            {label}
          </span>
        )}
      </div>
      {subtext && (
        <span className="text-[11px] text-[var(--text-secondary)] mt-1 font-sans">
          {subtext}
        </span>
      )}
    </div>
  );
};
