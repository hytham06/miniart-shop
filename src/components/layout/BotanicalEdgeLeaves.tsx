import React from 'react';

/**
 * Delicate minimalist SVG botanical leaf sprigs along the left and right edges.
 * Uses GPU-only CSS transform animations, pointer-events-none, low opacity,
 * and hides automatically on narrow mobile screens (< 640px) for clarity & speed.
 */
export function BotanicalEdgeLeaves() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 hidden overflow-hidden sm:block"
    >
      {/* Top-Left Botanical Sprig */}
      <svg
        viewBox="0 0 120 260"
        fill="none"
        className="animate-leaf-left absolute -left-3 top-24 h-56 w-28 text-[#8D9473] opacity-[0.2] dark:text-[#8D9473] dark:opacity-[0.14] lg:h-64 lg:w-32"
      >
        <path
          d="M8 250 C22 185, 36 120, 62 24"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M28 190 C54 176, 76 164, 88 142 C64 146, 44 160, 28 190 Z"
          fill="currentColor"
          fillOpacity="0.45"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <path
          d="M36 146 C14 134, 6 112, 8 92 C24 104, 34 122, 36 146 Z"
          fill="currentColor"
          fillOpacity="0.35"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <path
          d="M46 108 C72 96, 94 82, 104 60 C80 66, 60 80, 46 108 Z"
          fill="#686E4E"
          fillOpacity="0.4"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <path
          d="M54 64 C38 50, 34 30, 40 12 C52 24, 58 44, 54 64 Z"
          fill="#D9A7B0"
          fillOpacity="0.55"
          stroke="currentColor"
          strokeWidth="1.1"
        />
      </svg>

      {/* Bottom-Left Soft Leaf */}
      <svg
        viewBox="0 0 100 180"
        fill="none"
        style={{ animationDelay: '-4.5s' }}
        className="animate-leaf-left absolute -left-2 bottom-20 h-40 w-24 text-[#686E4E] opacity-[0.16] dark:opacity-[0.12]"
      >
        <path
          d="M6 170 C20 124, 38 78, 66 18"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M26 128 C52 118, 72 106, 82 86 C60 90, 40 104, 26 128 Z"
          fill="currentColor"
          fillOpacity="0.4"
          stroke="currentColor"
          strokeWidth="1.1"
        />
        <path
          d="M42 82 C24 68, 18 50, 22 32 C36 44, 44 62, 42 82 Z"
          fill="#8D9473"
          fillOpacity="0.45"
          stroke="currentColor"
          strokeWidth="1.1"
        />
      </svg>

      {/* Top-Right Botanical Sprig */}
      <svg
        viewBox="0 0 120 260"
        fill="none"
        className="animate-leaf-right absolute -right-3 top-32 h-56 w-28 text-[#686E4E] opacity-[0.2] dark:text-[#8D9473] dark:opacity-[0.14] lg:h-64 lg:w-32"
      >
        <path
          d="M112 250 C98 185, 84 120, 58 24"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <path
          d="M92 190 C66 176, 44 164, 32 142 C56 146, 76 160, 92 190 Z"
          fill="currentColor"
          fillOpacity="0.42"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <path
          d="M84 146 C106 134, 114 112, 112 92 C96 104, 86 122, 84 146 Z"
          fill="currentColor"
          fillOpacity="0.32"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <path
          d="M74 108 C48 96, 26 82, 16 60 C40 66, 60 80, 74 108 Z"
          fill="#8D9473"
          fillOpacity="0.45"
          stroke="currentColor"
          strokeWidth="1.2"
        />
        <path
          d="M66 64 C82 50, 86 30, 80 12 C68 24, 62 44, 66 64 Z"
          fill="#D9A7B0"
          fillOpacity="0.55"
          stroke="currentColor"
          strokeWidth="1.1"
        />
      </svg>

      {/* Bottom-Right Soft Leaf */}
      <svg
        viewBox="0 0 100 180"
        fill="none"
        style={{ animationDelay: '-6s' }}
        className="animate-leaf-right absolute -right-2 bottom-24 h-40 w-24 text-[#8D9473] opacity-[0.16] dark:opacity-[0.12]"
      >
        <path
          d="M94 170 C80 124, 62 78, 34 18"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M74 128 C48 118, 28 106, 18 86 C40 90, 60 104, 74 128 Z"
          fill="currentColor"
          fillOpacity="0.4"
          stroke="currentColor"
          strokeWidth="1.1"
        />
        <path
          d="M58 82 C76 68, 82 50, 78 32 C64 44, 56 62, 58 82 Z"
          fill="#686E4E"
          fillOpacity="0.4"
          stroke="currentColor"
          strokeWidth="1.1"
        />
      </svg>
    </div>
  );
}
