import React from "react";
import { SlidingNumber } from "./SlidingNumber";

export interface AnimatedNumberProps {
  value: number;
  decimalPlaces?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  decimalPlaces = 0,
  prefix = "",
  suffix = "",
  className = "",
}) => {
  return (
    <SlidingNumber
      value={value}
      decimalPlaces={decimalPlaces}
      prefix={prefix}
      suffix={suffix}
      className={className}
    />
  );
};
