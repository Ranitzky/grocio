function GrocioLogo() {
  return (
    <svg
      className="grocio-logo"
      viewBox="0 0 256 256"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="grocioGradient" x1="40" y1="32" x2="216" y2="224" gradientUnits="userSpaceOnUse">
          <stop stopColor="#9fcb8a" />
          <stop offset="1" stopColor="#7FBF6A" />
        </linearGradient>
        <filter
          id="grocioShadow"
          x="24"
          y="28"
          width="208"
          height="200"
          filterUnits="userSpaceOnUse"
          colorInterpolationFilters="sRGB"
        >
          <feDropShadow dx="0" dy="8" stdDeviation="10" floodOpacity="0.16" />
        </filter>
      </defs>
      <rect x="16" y="16" width="224" height="224" rx="56" fill="#F6FBF4" />
      <g filter="url(#grocioShadow)">
        <path
          d="M64 92C64 83.1634 71.1634 76 80 76H176C184.837 76 192 83.1634 192 92V176C192 189.255 181.255 200 168 200H88C74.7452 200 64 189.255 64 176V92Z"
          fill="url(#grocioGradient)"
        />
        <path
          d="M92 92V80C92 60.1177 108.118 44 128 44C147.882 44 164 60.1177 164 80V92"
          stroke="#5A9E4C"
          strokeWidth="12"
          strokeLinecap="round"
        />
      </g>
      <path
        d="M96 142L120 166L160 126"
        stroke="white"
        strokeWidth="16"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default GrocioLogo;
