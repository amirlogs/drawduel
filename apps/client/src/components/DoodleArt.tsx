export function DoodleMascot({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="40" cy="43" r="22" fill="#ffffff" stroke="#111827" strokeWidth="3.5" />
      <path
        d="M27 24 L33 12 L40 21 L47 12 L53 24"
        stroke="#111827"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="#fde047"
      />
      <circle cx="33" cy="40" r="3" fill="#111827" />
      <circle cx="47" cy="40" r="3" fill="#111827" />
      <path d="M32 50 Q40 57 48 50" stroke="#111827" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function DoodleSparkle({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M16 3 L18.5 13.5 L29 16 L18.5 18.5 L16 29 L13.5 18.5 L3 16 L13.5 13.5 Z"
        fill="#fde047"
        stroke="#111827"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DoodleStickWaiting({ className = 'h-16 w-16' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <circle cx="40" cy="20" r="10" fill="#ffffff" stroke="#111827" strokeWidth="3" />
      <circle cx="37" cy="19" r="1.6" fill="#111827" />
      <circle cx="43" cy="19" r="1.6" fill="#111827" />
      <path d="M36 24 Q40 27 44 24" stroke="#111827" strokeWidth="2.2" strokeLinecap="round" />
      <path d="M40 30 L40 52" stroke="#111827" strokeWidth="3" strokeLinecap="round" />
      <path
        d="M40 38 L22 30 M40 38 L58 30"
        stroke="#111827"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M40 52 L28 68 M40 52 L52 68"
        stroke="#111827"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M16 40 Q21 37 24 41" stroke="#8b5cf6" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M56 41 Q61 38 64 42" stroke="#bef264" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function DoodleTrophy({ className = 'h-12 w-12' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <path
        d="M18 12 H46 V26 C46 35 40 41 32 41 C24 41 18 35 18 26 V12 Z"
        fill="#fde047"
        stroke="#111827"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M18 17 H10 C10 26 13 30 18 30"
        stroke="#111827"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M46 17 H54 C54 26 51 30 46 30"
        stroke="#111827"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M32 41 V52 M22 52 H42" stroke="#111827" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

function DoodleSmileStar() {
  return (
    <svg viewBox="0 0 110 95" fill="none" className="h-24 w-28" aria-hidden="true">
      <path
        d="M22 10 L26 20 L37 21 L28 28 L30 39 L22 33 L13 39 L15 28 L7 21 L18 20 Z"
        fill="#fde047"
        stroke="#111827"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <circle cx="58" cy="52" r="28" fill="#ffffff" stroke="#111827" strokeWidth="3.2" />
      <circle cx="48" cy="46" r="3" fill="#111827" />
      <circle cx="67" cy="45" r="3" fill="#111827" />
      <circle cx="41" cy="54" r="3.5" fill="#fb7185" opacity="0.55" />
      <circle cx="74" cy="53" r="3.5" fill="#fb7185" opacity="0.55" />
      <path d="M46 57 Q58 68 70 56" stroke="#111827" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function DoodleCatPencil() {
  return (
    <svg viewBox="0 0 120 100" fill="none" className="h-24 w-28" aria-hidden="true">
      <path
        d="M32 34 L27 12 L47 26 Q58 23 69 26 L88 12 L84 34 C94 45 92 72 58 72 C24 72 22 45 32 34 Z"
        fill="#ffffff"
        stroke="#111827"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <circle cx="46" cy="44" r="3.5" fill="#111827" />
      <circle cx="69" cy="44" r="3.5" fill="#111827" />
      <polygon points="58,50 53,56 63,56" fill="#111827" />
      <path d="M48 60 Q58 66 68 60" stroke="#111827" strokeWidth="2.6" strokeLinecap="round" />
      <path
        d="M12 48 L30 50 M10 58 L30 56 M86 50 L104 48 M86 56 L106 58"
        stroke="#111827"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <g transform="translate(82,66) rotate(-32)">
        <rect
          x="0"
          y="0"
          width="26"
          height="9"
          rx="2"
          fill="#fde047"
          stroke="#111827"
          strokeWidth="2.5"
        />
        <polygon points="0,0 -8,4.5 0,9" fill="#ffffff" stroke="#111827" strokeWidth="2.2" />
      </g>
    </svg>
  );
}

function DoodleBananaShades() {
  return (
    <svg viewBox="0 0 110 100" fill="none" className="h-24 w-24" aria-hidden="true">
      <path
        d="M36 18 C24 44 28 74 72 82 C85 84 92 76 82 69 C60 63 46 44 45 20 C44 13 38 12 36 18 Z"
        fill="#fde047"
        stroke="#111827"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <rect x="38" y="34" width="15" height="9" rx="2" fill="#111827" />
      <rect x="57" y="34" width="15" height="9" rx="2" fill="#111827" />
      <path d="M53 38 H57 M32 37 L38 38" stroke="#111827" strokeWidth="2.6" />
      <path
        d="M78 14 L81 22 L89 24 L81 26 L78 34 L75 26 L67 24 L75 22 Z"
        fill="#bef264"
        stroke="#111827"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DoodleCrookedHouse() {
  return (
    <svg viewBox="0 0 120 100" fill="none" className="h-24 w-28" aria-hidden="true">
      <path
        d="M22 46 L58 18 L92 48 Z"
        fill="#ffffff"
        stroke="#111827"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path
        d="M29 46 L26 86 L86 84 L84 47"
        fill="#ffffff"
        stroke="#111827"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <rect
        x="44"
        y="61"
        width="16"
        height="24"
        fill="#fb7185"
        stroke="#111827"
        strokeWidth="2.6"
      />
      <rect
        x="65"
        y="57"
        width="12"
        height="12"
        fill="#fde047"
        stroke="#111827"
        strokeWidth="2.4"
      />
      <path
        d="M74 30 V16 H83 V38"
        fill="#ffffff"
        stroke="#111827"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      <path
        d="M92 78 Q104 74 102 62 M98 66 L102 60 L107 65"
        stroke="#111827"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function DoodleChickenPencil() {
  return (
    <svg viewBox="0 0 110 100" fill="none" className="h-24 w-24" aria-hidden="true">
      <path
        d="M26 56 C22 40 33 28 48 32 C54 19 69 21 69 36 C82 42 80 68 57 72 C38 75 30 67 26 56 Z"
        fill="#ffffff"
        stroke="#111827"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <path
        d="M52 21 Q56 12 61 18 Q65 11 67 21"
        stroke="#fb7185"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <polygon
        points="70,31 82,35 70,40"
        fill="#fde047"
        stroke="#111827"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <circle cx="62" cy="30" r="2.5" fill="#111827" />
      <path
        d="M46 72 L44 86 M44 86 L38 89 M44 86 L50 89 M58 71 L60 86 M60 86 L54 89 M60 86 L66 89"
        stroke="#111827"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path d="M76 78 L96 58" stroke="#8b5cf6" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="74" cy="80" r="2.5" fill="#111827" />
    </svg>
  );
}

export function FloatingDoodles() {
  return (
    <div
      className="pointer-events-none fixed inset-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      <div className="animate-doodle-float absolute left-6 top-6 hidden md:block lg:left-12 lg:top-10">
        <DoodleSmileStar />
      </div>
      <div className="animate-doodle-float-delayed absolute right-6 top-6 hidden md:block lg:right-12 lg:top-10">
        <DoodleCatPencil />
      </div>
      <div className="animate-doodle-float-delayed absolute left-6 top-1/2 hidden -translate-y-1/2 lg:left-12 lg:block">
        <DoodleStickWaiting className="h-24 w-24" />
      </div>
      <div className="animate-doodle-float absolute right-6 top-1/2 hidden -translate-y-1/2 lg:right-12 lg:block">
        <DoodleBananaShades />
      </div>
      <div className="animate-doodle-float-delayed absolute bottom-6 left-6 hidden md:block lg:bottom-10 lg:left-12">
        <DoodleCrookedHouse />
      </div>
      <div className="animate-doodle-float absolute bottom-6 right-6 hidden md:block lg:bottom-10 lg:right-12">
        <DoodleChickenPencil />
      </div>
    </div>
  );
}

export interface DoodlePreset {
  id: string;
  label: string;
  svg: string;
}

export const DOODLE_PRESETS: DoodlePreset[] = [
  {
    id: 'banana-shades',
    label: 'Banana in Shades',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300"><rect width="400" height="300" fill="#ffffff"/><path d="M140 60 C110 130 120 220 250 240 C285 245 305 225 280 205 C215 190 175 135 170 65 C168 48 148 45 140 60 Z" fill="#ffffff" stroke="#111827" stroke-width="6" stroke-linejoin="round"/><rect x="148" y="105" width="42" height="22" rx="4" fill="#111827"/><rect x="200" y="105" width="42" height="22" rx="4" fill="#111827"/><path d="M190 112 H200 M136 112 L148 112" stroke="#111827" stroke-width="5"/><path d="M172 152 Q195 172 222 152" fill="none" stroke="#111827" stroke-width="5" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'dancing-stick',
    label: 'Dancing Stick Figure',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300"><rect width="400" height="300" fill="#ffffff"/><circle cx="200" cy="65" r="30" fill="#ffffff" stroke="#111827" stroke-width="6"/><circle cx="190" cy="60" r="4" fill="#111827"/><circle cx="210" cy="60" r="4" fill="#111827"/><path d="M188 75 Q200 86 212 74" fill="none" stroke="#111827" stroke-width="4" stroke-linecap="round"/><path d="M200 95 L195 180 M198 125 L130 95 L115 65 M198 125 L265 100 L285 130 M195 180 L145 245 L125 245 M195 180 L250 235 L270 225" fill="none" stroke="#111827" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><path d="M90 140 Q105 130 115 145 M295 80 L305 65 M310 92 L326 85" stroke="#111827" stroke-width="4" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'silly-cat',
    label: 'Silly Cat',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300"><rect width="400" height="300" fill="#ffffff"/><path d="M135 125 L125 55 L175 95 Q200 88 225 95 L275 55 L265 125 C285 150 280 225 200 225 C120 225 115 150 135 125 Z" fill="#ffffff" stroke="#111827" stroke-width="6" stroke-linejoin="round"/><circle cx="172" cy="145" r="7" fill="#111827"/><circle cx="228" cy="145" r="7" fill="#111827"/><polygon points="200,160 190,172 210,172" fill="#111827"/><path d="M175 185 Q200 202 225 185 M95 155 L145 162 M92 175 L145 175 M255 162 L305 155 M255 175 L308 175" fill="none" stroke="#111827" stroke-width="5" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'crooked-house',
    label: 'Crooked House',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300"><rect width="400" height="300" fill="#ffffff"/><path d="M100 135 L205 55 L305 140 Z" fill="#ffffff" stroke="#111827" stroke-width="6" stroke-linejoin="round"/><path d="M120 135 L115 245 L290 242 L285 138" fill="#ffffff" stroke="#111827" stroke-width="6" stroke-linejoin="round"/><rect x="180" y="180" width="42" height="62" fill="#ffffff" stroke="#111827" stroke-width="5"/><rect x="135" y="160" width="30" height="30" fill="#ffffff" stroke="#111827" stroke-width="5"/><path d="M245 92 L245 55 L268 55 L268 110" fill="#ffffff" stroke="#111827" stroke-width="5"/><circle cx="330" cy="65" r="24" fill="#ffffff" stroke="#111827" stroke-width="5"/></svg>`,
  },
  {
    id: 'funky-chicken',
    label: 'Funky Chicken',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300"><rect width="400" height="300" fill="#ffffff"/><path d="M135 165 C120 120 150 85 190 95 C205 60 245 65 245 105 C280 120 275 195 215 205 C165 212 145 195 135 165 Z" fill="#ffffff" stroke="#111827" stroke-width="6" stroke-linejoin="round"/><path d="M200 66 Q210 42 222 58 Q234 40 240 66" fill="none" stroke="#111827" stroke-width="5" stroke-linecap="round"/><polygon points="246,92 276,100 246,110" fill="#ffffff" stroke="#111827" stroke-width="5" stroke-linejoin="round"/><circle cx="228" cy="88" r="5" fill="#111827"/><path d="M185 205 L180 248 M180 248 L165 255 M180 248 L195 255 M220 203 L225 248 M225 248 L210 255 M225 248 L240 255" stroke="#111827" stroke-width="5" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'goofy-face',
    label: 'Goofy Face',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300"><rect width="400" height="300" fill="#ffffff"/><circle cx="200" cy="150" r="85" fill="#FDE68A" stroke="#111827" stroke-width="6"/><circle cx="170" cy="128" r="18" fill="#ffffff" stroke="#111827" stroke-width="5"/><circle cx="232" cy="125" r="12" fill="#ffffff" stroke="#111827" stroke-width="5"/><circle cx="175" cy="130" r="6" fill="#111827"/><circle cx="229" cy="126" r="5" fill="#111827"/><path d="M155 182 Q200 220 248 178" fill="none" stroke="#111827" stroke-width="6" stroke-linecap="round"/><path d="M210 198 C210 226 234 226 234 192" fill="#FB7185" stroke="#111827" stroke-width="5"/><path d="M175 65 Q195 38 205 64 Q225 40 225 68" fill="none" stroke="#111827" stroke-width="5" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'colorful-rocket',
    label: 'Rocket Ship',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300"><rect width="400" height="300" fill="#ffffff"/><path d="M155 170 L115 215 L155 205 Z" fill="#8B5CF6" stroke="#111827" stroke-width="5" stroke-linejoin="round"/><path d="M245 170 L285 215 L245 205 Z" fill="#8B5CF6" stroke="#111827" stroke-width="5" stroke-linejoin="round"/><path d="M200 38 C240 78 250 140 242 205 L158 205 C150 140 160 78 200 38 Z" fill="#FBBF24" stroke="#111827" stroke-width="6" stroke-linejoin="round"/><path d="M175 72 Q200 62 225 72 L200 38 Z" fill="#FF6B4A" stroke="#111827" stroke-width="5" stroke-linejoin="round"/><circle cx="200" cy="128" r="24" fill="#38BDF8" stroke="#111827" stroke-width="5"/><path d="M178 205 L188 255 L200 232 L212 255 L222 205 Z" fill="#FB923C" stroke="#111827" stroke-width="5" stroke-linejoin="round"/></svg>`,
  },
  {
    id: 'sunny-rainbow',
    label: 'Sunny Rainbow',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300"><rect width="400" height="300" fill="#ffffff"/><circle cx="320" cy="68" r="30" fill="#FACC15" stroke="#111827" stroke-width="5"/><path d="M85 215 A115 115 0 0 1 315 215" fill="none" stroke="#FF6B4A" stroke-width="18" stroke-linecap="round"/><path d="M105 215 A95 95 0 0 1 295 215" fill="none" stroke="#FBBF24" stroke-width="18" stroke-linecap="round"/><path d="M125 215 A75 75 0 0 1 275 215" fill="none" stroke="#84CC16" stroke-width="18" stroke-linecap="round"/><path d="M145 215 A55 55 0 0 1 255 215" fill="none" stroke="#38BDF8" stroke-width="18" stroke-linecap="round"/><path d="M60 222 C60 198 92 195 102 208 C115 192 145 202 145 222 Z" fill="#ffffff" stroke="#111827" stroke-width="5"/><path d="M255 222 C255 198 287 195 297 208 C310 192 340 202 340 222 Z" fill="#ffffff" stroke="#111827" stroke-width="5"/></svg>`,
  },
  {
    id: 'ice-cream-cone',
    label: 'Ice Cream',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300"><rect width="400" height="300" fill="#ffffff"/><polygon points="155,155 245,155 200,268" fill="#F59E0B" stroke="#111827" stroke-width="6" stroke-linejoin="round"/><line x1="172" y1="185" x2="225" y2="185" stroke="#111827" stroke-width="4"/><line x1="182" y1="215" x2="215" y2="215" stroke="#111827" stroke-width="4"/><circle cx="176" cy="135" r="36" fill="#A3E635" stroke="#111827" stroke-width="5"/><circle cx="224" cy="135" r="36" fill="#38BDF8" stroke="#111827" stroke-width="5"/><circle cx="200" cy="95" r="40" fill="#F472B6" stroke="#111827" stroke-width="5"/><circle cx="200" cy="48" r="13" fill="#EF4444" stroke="#111827" stroke-width="4"/><path d="M202 35 Q214 22 222 28" fill="none" stroke="#111827" stroke-width="4" stroke-linecap="round"/></svg>`,
  },
  {
    id: 'disco-alien',
    label: 'Disco Alien',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300"><rect width="400" height="300" fill="#ffffff"/><ellipse cx="200" cy="215" rx="115" ry="34" fill="#8B5CF6" stroke="#111827" stroke-width="6"/><path d="M135 202 C145 140 255 140 265 202 Z" fill="#A3E635" stroke="#111827" stroke-width="6"/><circle cx="175" cy="168" r="10" fill="#ffffff" stroke="#111827" stroke-width="4"/><circle cx="200" cy="158" r="10" fill="#ffffff" stroke="#111827" stroke-width="4"/><circle cx="225" cy="168" r="10" fill="#ffffff" stroke="#111827" stroke-width="4"/><circle cx="175" cy="168" r="4" fill="#111827"/><circle cx="200" cy="158" r="4" fill="#111827"/><circle cx="225" cy="168" r="4" fill="#111827"/><path d="M180 128 L165 92 M220 128 L235 92" stroke="#111827" stroke-width="5" stroke-linecap="round"/><circle cx="165" cy="88" r="8" fill="#FF6B4A" stroke="#111827" stroke-width="4"/><circle cx="235" cy="88" r="8" fill="#FF6B4A" stroke="#111827" stroke-width="4"/><circle cx="145" cy="218" r="8" fill="#FACC15" stroke="#111827" stroke-width="3"/><circle cx="200" cy="222" r="8" fill="#FACC15" stroke="#111827" stroke-width="3"/><circle cx="255" cy="218" r="8" fill="#FACC15" stroke="#111827" stroke-width="3"/></svg>`,
  },
  {
    id: 'taco-party',
    label: 'Happy Taco',
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300"><rect width="400" height="300" fill="#ffffff"/><path d="M90 195 C90 105 310 105 310 195" fill="#84CC16" stroke="#111827" stroke-width="6"/><circle cx="145" cy="135" r="16" fill="#EF4444" stroke="#111827" stroke-width="4"/><circle cx="255" cy="135" r="16" fill="#EF4444" stroke="#111827" stroke-width="4"/><circle cx="200" cy="122" r="16" fill="#FB923C" stroke="#111827" stroke-width="4"/><path d="M80 200 C80 125 320 125 320 200 Z" fill="#FACC15" stroke="#111827" stroke-width="6" stroke-linejoin="round"/><circle cx="170" cy="168" r="6" fill="#111827"/><circle cx="230" cy="168" r="6" fill="#111827"/><path d="M184 180 Q200 194 216 180" fill="none" stroke="#111827" stroke-width="5" stroke-linecap="round"/></svg>`,
  },
];

export async function renderDoodlePresetToPngDataUrl(preset: DoodlePreset): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const svgBlob = new Blob([preset.svg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 400;
      canvas.height = 300;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Canvas context unavailable'));
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 400, 300);
      ctx.drawImage(img, 0, 0, 400, 300);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/png'));
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to render doodle preset'));
    };

    img.src = url;
  });
}
