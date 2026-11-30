export function NagekeoSidebarArt() {
  return (
    <div className="relative w-full h-24 xl:h-28 2xl:h-32 overflow-hidden select-none">
      <svg
        viewBox="0 0 280 150"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="w-full h-full object-cover"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0f2954" />
            <stop offset="45%" stopColor="#2563eb" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#93c5fd" stopOpacity="0.85" />
          </linearGradient>
          <linearGradient id="seaGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0284c7" />
            <stop offset="55%" stopColor="#0ea5e9" />
            <stop offset="100%" stopColor="#0369a1" />
          </linearGradient>
          <linearGradient id="topFade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0d254c" stopOpacity="1" />
            <stop offset="38%" stopColor="#0d254c" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#0d254c" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="bottomScrim" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#071836" stopOpacity="0" />
            <stop offset="100%" stopColor="#071836" stopOpacity="0.88" />
          </linearGradient>
        </defs>

        {/* Sky */}
        <rect width="280" height="150" fill="url(#skyGrad)" />

        {/* Distant Volcano / Mount Ebulobo Silhouette */}
        <path
          d="M0 95 L55 72 L105 42 C112 37 118 37 125 42 L175 76 L230 64 L280 82 L280 110 L0 110 Z"
          fill="#1e3a6d"
        />
        <path
          d="M115 40 L125 42 L152 68 L112 65 Z"
          fill="#3b5998"
          opacity="0.45"
        />

        {/* Coastal Bay */}
        <path d="M0 92 H280 V150 H0 Z" fill="url(#seaGrad)" />
        <ellipse cx="145" cy="108" rx="75" ry="6" fill="#7dd3fc" opacity="0.28" />

        {/* Lush Foreland Hills */}
        <path
          d="M0 95 C45 88 85 104 128 118 C155 127 178 136 210 150 H0 Z"
          fill="#15803d"
        />
        <path
          d="M0 105 C35 102 78 116 112 134 C132 144 150 150 165 150 H0 Z"
          fill="#166534"
        />
        <path
          d="M190 120 C220 110 250 114 280 108 V150 H155 C170 135 180 124 190 120 Z"
          fill="#1e40af"
          opacity="0.5"
        />
        <path
          d="M210 116 C238 110 262 112 280 107 V138 H195 Z"
          fill="#14532d"
        />

        {/* Top Navy Merge Gradient */}
        <rect width="280" height="72" fill="url(#topFade)" />
        {/* Bottom Scrim for Text Contrast */}
        <rect y="95" width="280" height="55" fill="url(#bottomScrim)" />
      </svg>

      <div className="absolute inset-x-0 bottom-2 px-2.5 text-center">
        <div className="italic text-white/95 font-bold tracking-wide text-xs xl:text-[13px] leading-tight drop-shadow">
          Nagekeo Maju,
        </div>
        <div className="italic text-amber-200 font-semibold tracking-wide text-[10px] xl:text-[10.5px] leading-tight drop-shadow mt-0.5">
          Mandiri dan Berdaya Saing berlandaskan Iman dan Budaya
        </div>
      </div>
    </div>
  );
}
