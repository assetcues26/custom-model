import { useEffect } from 'react';
import {
  motion,
  useMotionValue,
  useMotionTemplate,
  useAnimationFrame,
} from 'framer-motion';

function GridPattern({ offsetX, offsetY, patternId, className }) {
  return (
    <svg className={className} aria-hidden="true">
      <defs>
        <motion.pattern
          id={patternId}
          width="40"
          height="40"
          patternUnits="userSpaceOnUse"
          x={offsetX}
          y={offsetY}
        >
          <path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" strokeWidth="1" />
        </motion.pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
}

export default function GridBackground() {
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const gridOffsetX = useMotionValue(0);
  const gridOffsetY = useMotionValue(0);

  useEffect(() => {
    const handleMove = (e) => {
      mouseX.set(e.clientX);
      mouseY.set(e.clientY);
    };

    window.addEventListener('mousemove', handleMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMove);
  }, [mouseX, mouseY]);

  useAnimationFrame(() => {
    gridOffsetX.set((gridOffsetX.get() + 0.5) % 40);
    gridOffsetY.set((gridOffsetY.get() + 0.5) % 40);
  });

  const maskImage = useMotionTemplate`radial-gradient(320px circle at ${mouseX}px ${mouseY}px, black, transparent)`;

  return (
    <div className="grid-bg" aria-hidden="true">
      <div className="grid-bg__layer grid-bg__layer--dim">
        <GridPattern
          offsetX={gridOffsetX}
          offsetY={gridOffsetY}
          patternId="assetcues-grid-dim"
          className="grid-bg__svg"
        />
      </div>

      <motion.div className="grid-bg__layer grid-bg__layer--active" style={{ maskImage, WebkitMaskImage: maskImage }}>
        <GridPattern
          offsetX={gridOffsetX}
          offsetY={gridOffsetY}
          patternId="assetcues-grid-active"
          className="grid-bg__svg"
        />
      </motion.div>

      <div className="grid-bg__orbs">
        <div className="grid-bg__orb grid-bg__orb--orange" />
        <div className="grid-bg__orb grid-bg__orb--primary" />
        <div className="grid-bg__orb grid-bg__orb--blue" />
      </div>
    </div>
  );
}
