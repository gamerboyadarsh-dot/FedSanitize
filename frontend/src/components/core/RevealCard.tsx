import React from "react";
import { motion, type HTMLMotionProps } from "framer-motion";
import { usePerformance } from "../../context/PerformanceContext";

export interface RevealCardProps extends HTMLMotionProps<"div"> {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  staggerIndex?: number;
}

export const RevealCard: React.FC<RevealCardProps> = ({
  children,
  delay = 0,
  staggerIndex,
  className = "",
  style,
  ...props
}) => {
  const { tier, reducedMotion } = usePerformance();

  const totalDelay = (delay || 0) + (staggerIndex !== undefined ? staggerIndex * 0.06 : 0);

  if (reducedMotion || tier === "low") {
    return (
      <div className={className} style={style} {...(props as any)}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.98, filter: "blur(4px)" }}
      whileInView={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "-30px" }}
      transition={{
        duration: 0.45,
        delay: totalDelay,
        ease: [0.22, 1, 0.36, 1],
      }}
      className={className}
      style={style}
      {...props}
    >
      {children}
    </motion.div>
  );
};
