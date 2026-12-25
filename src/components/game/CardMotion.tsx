"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { duration, ease, spring } from "../../lib/motion";

export function CardMotion({
  layoutId,
  children,
  isHand = false,
  className,
  onClick,
  onHoverStart,
  onHoverEnd,
  onFocus,
  onBlur,
  ariaLabel,
  title,
}: {
  layoutId: string;
  children: ReactNode;
  isHand?: boolean;
  className?: string;
  onClick?: () => void;
  onHoverStart?: () => void;
  onHoverEnd?: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  ariaLabel?: string;
  title?: string;
}) {
  return (
    <motion.div
      layoutId={layoutId}
      layout
      className={className}
      transition={{
        layout: { duration: duration.cardFlight, ease: ease.out },
        default: spring,
      }}
      whileHover={
        isHand
          ? { y: -10, scale: 1.06, transition: { duration: duration.fast } }
          : undefined
      }
      whileTap={isHand ? { scale: 0.97 } : undefined}
      onClick={onClick}
      onMouseEnter={onHoverStart}
      onMouseLeave={onHoverEnd}
      onFocus={onFocus}
      onBlur={onBlur}
      role="button"
      tabIndex={isHand ? 0 : undefined}
      aria-label={ariaLabel}
      title={title}
      style={{ willChange: "transform" }}
    >
      {children}
    </motion.div>
  );
}
