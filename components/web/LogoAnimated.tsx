"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";

const WORD = "TaQtiQ";
const RADIUS = 26;

const round = (n: number) => Math.round(n * 100) / 100;

export function LogoAnimated() {
  const [mounted, setMounted] = useState(false);
  const [hasEntered, setHasEntered] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isRecoiling, setIsRecoiling] = useState(false);
  const recoilTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setMounted(true);
    return () => {
      if (recoilTimeoutRef.current) {
        clearTimeout(recoilTimeoutRef.current);
      }
    };
  }, []);

  const triggerRecoil = () => {
    setIsRecoiling(true);
    if (recoilTimeoutRef.current) {
      clearTimeout(recoilTimeoutRef.current);
    }
    recoilTimeoutRef.current = setTimeout(() => {
      setIsRecoiling(false);
    }, 140);
  };

  const letters = WORD.split("");
  const total = letters.length;

  return (
    <h1
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onPointerDown={triggerRecoil}
      aria-label={WORD}
      className="font-poppins text-2xl md:text-xl font-bold tracking-tight text-foreground inline-flex items-center cursor-pointer select-none"
    >
      {letters.map((char, index) => {
        const startAngle = (index / total) * Math.PI * 2;
        const midAngle = startAngle + Math.PI * 0.65;

        const startX = round(Math.cos(startAngle) * RADIUS);
        const startY = round(Math.sin(startAngle) * RADIUS);

        const midX = round(Math.cos(midAngle) * (RADIUS * 0.75));
        const midY = round(Math.sin(midAngle) * (RADIUS * 0.75));

        const settledState = {
          x: 0,
          y: 0,
          scale: 1,
          opacity: 1,
          rotate: 0,
        };

        const hoverState = {
          x: 0,
          y: -2,
          scale: 1.04,
          opacity: 1,
          rotate: index % 2 === 0 ? 3 : -3,
        };

        const recoilState = {
          x: -2,
          y: 2,
          scale: 0.92,
          opacity: 1,
          rotate: index % 2 === 0 ? -4 : 4,
        };

        const swirlKeyframes = {
          x: [startX, midX, 0],
          y: [startY, midY, 0],
          scale: [0.65, 1.15, 1],
          opacity: [0, 1, 1],
          rotate: [-45, 12, 0],
        };

        const animateTarget = !mounted
          ? settledState
          : !hasEntered
            ? swirlKeyframes
            : isRecoiling
              ? recoilState
              : isHovered
                ? hoverState
                : settledState;

        return (
          <motion.span
            key={index}
            initial={false}
            animate={animateTarget}
            onAnimationComplete={() => {
              if (mounted && !hasEntered && index === total - 1) {
                setHasEntered(true);
              }
            }}
            transition={
              !hasEntered
                ? {
                    duration: 0.95,
                    delay: index * 0.06,
                    times: [0, 0.55, 1],
                    ease: [0.22, 1, 0.36, 1],
                  }
                : isRecoiling
                  ? {
                      type: "spring",
                      stiffness: 650,
                      damping: 20,
                      delay: index * 0.015,
                    }
                  : {
                      type: "spring",
                      stiffness: 380,
                      damping: 22,
                      delay: index * 0.025,
                    }
            }
            className="inline-block"
          >
            {char}
          </motion.span>
        );
      })}
    </h1>
  );
}