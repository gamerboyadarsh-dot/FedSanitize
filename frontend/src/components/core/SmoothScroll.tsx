import React, { useRef } from "react";
import { useLenisScroll } from "../../hooks/useLenisScroll";

export interface SmoothScrollProps {
  children: React.ReactNode;
  className?: string;
  currentPage?: string;
  isPaused?: boolean;
}

export const SmoothScroll: React.FC<SmoothScrollProps> = ({
  children,
  className = "",
  currentPage = "default",
  isPaused = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  useLenisScroll({ wrapperRef: containerRef, currentPage, isPaused });

  return (
    <div ref={containerRef} className={`overflow-y-auto ${className}`}>
      <div>{children}</div>
    </div>
  );
};
