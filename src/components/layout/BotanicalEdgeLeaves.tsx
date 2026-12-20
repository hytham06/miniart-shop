import React from 'react';

interface FallingLeafSpec {
  id: string;
  left: string;
  size: number;
  color: string;
  opacity: number;
  duration: string;
  delay: string;
  variant: 'a' | 'b';
  shape: 0 | 1 | 2;
  mobile?: boolean;
}

const FALLING_LEAVES: FallingLeafSpec[] = [
  // Left edge (1% - 12%)
  { id: 'l1', left: '2%', size: 22, color: '#8D9473', opacity: 0.34, duration: '13s', delay: '-2s', variant: 'a', shape: 0, mobile: true },
  { id: 'l2', left: '6%', size: 18, color: '#686E4E', opacity: 0.28, duration: '16s', delay: '-9s', variant: 'b', shape: 1 },
  { id: 'l3', left: '10%', size: 24, color: '#D9A7B0', opacity: 0.36, duration: '14.5s', delay: '-5s', variant: 'a', shape: 2 },
  { id: 'l4', left: '4%', size: 16, color: '#8D9473', opacity: 0.25, duration: '18s', delay: '-13s', variant: 'b', shape: 0 },
  { id: 'l5', left: '11.5%', size: 20, color: '#686E4E', opacity: 0.3, duration: '12s', delay: '-7s', variant: 'a', shape: 1, mobile: true },
  { id: 'l6', left: '7.5%', size: 19, color: '#D9A7B0', opacity: 0.26, duration: '19s', delay: '-15s', variant: 'b', shape: 2 },

  // Right edge (87% - 97%)
  { id: 'r1', left: '95%', size: 22, color: '#686E4E', opacity: 0.32, duration: '14s', delay: '-3s', variant: 'b', shape: 0, mobile: true },
  { id: 'r2', left: '91%', size: 19, color: '#8D9473', opacity: 0.36, duration: '17s', delay: '-11s', variant: 'a', shape: 1 },
  { id: 'r3', left: '87.5%', size: 23, color: '#D9A7B0', opacity: 0.34, duration: '13.5s', delay: '-6s', variant: 'b', shape: 2 },
  { id: 'r4', left: '93.5%', size: 16, color: '#8D9473', opacity: 0.24, duration: '19.5s', delay: '-16s', variant: 'a', shape: 0 },
  { id: 'r5', left: '89%', size: 20, color: '#686E4E', opacity: 0.3, duration: '11.5s', delay: '-8s', variant: 'b', shape: 1, mobile: true },
  { id: 'r6', left: '96.5%', size: 18, color: '#D9A7B0', opacity: 0.28, duration: '15.5s', delay: '-12s', variant: 'a', shape: 2 },
];

function LeafSvg({ shape, color, size }: { shape: 0 | 1 | 2; color: string; size: number }) {
  if (shape === 0) {
    // Minimalist olive leaf
    return (
      <svg width={size} height={size * 1.4} viewBox="0 0 24 34" fill="none">
        <path
          d="M12 2 C19 8, 21 19, 12 31 C3 19, 5 8, 12 2 Z"
          fill={color}
          fillOpacity="0.85"
        />
        <path
          d="M12 5 L12 32"
          stroke={color}
          strokeWidth="1.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (shape === 1) {
    // Slender curved botanical leaf
    return (
      <svg width={size} height={size * 1.35} viewBox="0 0 24 32" fill="none">
        <path
          d="M15 2 C21 9, 19 21, 9 30 C4 20, 7 9, 15 2 Z"
          fill={color}
          fillOpacity="0.8"
        />
        <path
          d="M14 6 C13 14, 11 22, 9 30"
          stroke={color}
          strokeWidth="1.1"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  // Soft rounded petal leaf
  return (
    <svg width={size} height={size * 1.2} viewBox="0 0 24 28" fill="none">
      <path
        d="M12 2 C20 6, 22 17, 12 26 C2 17, 4 6, 12 2 Z"
        fill={color}
        fillOpacity="0.78"
      />
      <path
        d="M12 6 L12 25"
        stroke={color}
        strokeWidth="1"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * Lightweight, GPU-friendly continuous falling botanical leaves along
 * the left (0%-14%) and right (86%-100%) edges of the viewport.
 */
export function BotanicalEdgeLeaves() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 overflow-hidden"
    >
      {FALLING_LEAVES.map((leaf) => (
        <span
          key={leaf.id}
          style={{
            left: leaf.left,
            top: 0,
            opacity: leaf.opacity,
            animationDuration: leaf.duration,
            animationDelay: leaf.delay,
          }}
          className={`absolute ${
            leaf.variant === 'a' ? 'leaf-fall-a' : 'leaf-fall-b'
          } ${leaf.mobile ? 'block' : 'hidden sm:block'}`}
        >
          <LeafSvg shape={leaf.shape} color={leaf.color} size={leaf.size} />
        </span>
      ))}
    </div>
  );
}
