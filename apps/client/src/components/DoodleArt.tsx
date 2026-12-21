export function DoodleMascot({ className = 'h-12 w-12' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="40" cy="42" r="24" fill="#ffffff" stroke="#111827" strokeWidth="3" />
      <path
        d="M26 22 L32 10 L40 19 L49 9 L53 21"
        stroke="#111827"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="#fde047"
      />
      <circle cx="32" cy="39" r="3.5" fill="#111827" />
      <circle cx="48" cy="38" r="4" fill="#111827" />
      <path d="M29 50 Q40 59 52 48" stroke="#111827" strokeWidth="3" strokeLinecap="round" />
      <path d="M13 38 Q9 32 16 28" stroke="#a3e635" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M66 36 Q72 30 65 25" stroke="#fb7185" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function DoodleSparkle({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M16 3 L18.5 13.5 L29 16 L18.5 18.5 L16 29 L13.5 18.5 L3 16 L13.5 13.5 Z"
        fill="#ffffff"
        stroke="#111827"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function DoodleStickWaiting({ className = 'h-16 w-16' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" fill="none" className={className} aria-hidden="true">
      <circle cx="40" cy="20" r="10" fill="#ffffff" stroke="#111827" strokeWidth="2.8" />
      <circle cx="37" cy="19" r="1.5" fill="#111827" />
      <circle cx="43" cy="19" r="1.5" fill="#111827" />
      <path d="M36 24 Q40 27 44 24" stroke="#111827" strokeWidth="2" strokeLinecap="round" />
      <path d="M40 30 L40 52" stroke="#111827" strokeWidth="2.8" strokeLinecap="round" />
      <path
        d="M40 38 L24 31 M40 38 L56 30"
        stroke="#111827"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M40 52 L28 68 M40 52 L52 68"
        stroke="#111827"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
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
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path
        d="M18 17 H10 C10 26 13 30 18 30"
        stroke="#111827"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M46 17 H54 C54 26 51 30 46 30"
        stroke="#111827"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path d="M32 41 V52 M22 52 H42" stroke="#111827" strokeWidth="3" strokeLinecap="round" />
    </svg>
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
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300"><rect width="400" height="300" fill="#ffffff"/><circle cx="200" cy="150" r="85" fill="#ffffff" stroke="#111827" stroke-width="6"/><circle cx="170" cy="128" r="18" fill="#ffffff" stroke="#111827" stroke-width="5"/><circle cx="232" cy="125" r="12" fill="#ffffff" stroke="#111827" stroke-width="5"/><circle cx="175" cy="130" r="6" fill="#111827"/><circle cx="229" cy="126" r="5" fill="#111827"/><path d="M155 182 Q200 220 248 178" fill="none" stroke="#111827" stroke-width="6" stroke-linecap="round"/><path d="M210 198 C210 226 234 226 234 192" fill="#ffffff" stroke="#111827" stroke-width="5"/><path d="M175 65 Q195 38 205 64 Q225 40 225 68" fill="none" stroke="#111827" stroke-width="5" stroke-linecap="round"/></svg>`,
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
