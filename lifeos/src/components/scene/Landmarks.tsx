import type { ReactNode } from 'react';

/* One small thing on the hill for every section. Each is drawn standing on y = 0,
   centred on x = 0, and about 60 to 90 high. `lit` parts glow in the evening. */

const Window = ({ x, y, w = 7, h = 9 }: { x: number; y: number; w?: number; h?: number }) => <rect className="lit" x={x} y={y} width={w} height={h} rx={1.2} />;

function Shop({ x, h, wall, awning }: { x: number; h: number; wall: string; awning: string }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x={0} y={-h} width={34} height={h} fill={wall} />
      <rect x={-1} y={-h - 4} width={36} height={6} rx={1.5} fill={awning} />
      <Window x={5} y={-h + 8} /><Window x={22} y={-h + 8} />
      <path fill={awning} d="M-1 -30H35L37 -20H-3Z" />
      <path fill="#fff" opacity={0.75} d="M5.5 -30H12L12.5 -20H4.5ZM19 -30H25.5L27.5 -20H19.5Z" />
      <rect x={5} y={-17} width={11} height={12} rx={1} className="lit" />
      <rect x={21} y={-18} width={9} height={18} rx={1} fill={awning} />
    </g>
  );
}

const flag = (color: string) => <path className="banner-flag" fill={color} d="M1 -84C9 -89 15 -79 25 -84V-68C15 -63 9 -73 1 -68Z" />;

export const LANDMARKS: Record<string, ReactNode> = {
  '/day': (
    <g>
      <rect x={-34} y={-32} width={56} height={32} fill="#fff3dc" />
      <path fill="#c8553d" d="M-42 -30L-22 -54H12L30 -30Z" />
      <rect x={8} y={-62} width={8} height={18} fill="#9c3f2c" />
      <Window x={-26} y={-22} w={12} h={11} /><Window x={4} y={-22} w={12} h={11} />
      <rect x={-9} y={-21} width={10} height={21} rx={1} fill="#8a4a2f" />
      <g fill="none" stroke="#fff" strokeLinecap="round" strokeWidth={2.5} opacity={0.7}><path className="banner-smoke" d="M12 -68c-5 -6 5 -9 0 -16" /></g>
    </g>
  ),
  '/tasks': (
    <g>
      <rect x={-1.5} y={-86} width={3} height={86} rx={1.5} fill="#f3f5ff" />
      {flag('#ff8c5a')}
      <circle cx={0} cy={-87} r={3} fill="#ffd25e" />
      <path fill="#fff" opacity={0.85} d="M-46 0V-22H-20V0ZM24 0V-16H46V0Z" />
      <path fill="none" stroke="#2f45d6" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" d="M-39 -11L-35 -7L-27 -16M30 -8L33.5 -4.5L40 -12" />
    </g>
  ),
  '/habits': (
    <g>
      <path fill="#fff6e3" d="M-11 0L-7 -52H7L11 0Z" />
      <path fill="#d9573f" d="M-9 -52Q0 -68 9 -52Z" />
      <rect x={-4} y={-15} width={8} height={15} rx={1} fill="#8a4a2f" />
      <Window x={-3} y={-38} w={6} h={8} />
      <g className="banner-sails"><path fill="#fff" d="M-2 -54L-5 -92H5L2 -54ZM2 -54L40 -51V-61L2 -58ZM-2 -58L-40 -61V-51L-2 -54ZM2 -58L5 -20H-5L-2 -58Z" transform="translate(0 0)" /></g>
      <circle cx={0} cy={-56} r={3.5} fill="#d9573f" />
    </g>
  ),
  '/calendar': (
    <g>
      <path fill="#fff1de" d="M-13 0V-66H13V0Z" />
      <path fill="#7c2650" d="M-17 -66L0 -92L17 -66Z" />
      <circle className="lit" cx={0} cy={-50} r={9} />
      <path fill="none" stroke="#7c2650" strokeWidth={1.8} strokeLinecap="round" d="M0 -50V-56M0 -50L4 -48" />
      <rect x={-5} y={-17} width={10} height={17} rx={5} fill="#7c2650" />
      <path fill="#ffe0c2" d="M-44 0V-26H-13V0ZM13 0V-32H40V0Z" />
      <path fill="#c94767" d="M-48 -26L-28 -40L-9 -26ZM9 -32L27 -46L44 -32Z" />
      <Window x={-32} y={-18} /><Window x={23} y={-22} />
    </g>
  ),
  '/prayers': (
    <g>
      <rect x={-30} y={-28} width={60} height={28} fill="#fdf5e6" />
      <path fill="#2f9db3" d="M-20 -28C-24 -46 -8 -52 0 -64C8 -52 24 -46 20 -28Z" />
      <path fill="#f2c14e" d="M-1 -64H1V-73H-1ZM3 -79a5 5 0 1 1 -4 -5a4 4 0 0 0 4 5Z" />
      <path fill="#fdf5e6" d="M36 0V-62H45V0Z" /><path fill="#2f9db3" d="M34 -62L40.5 -80L47 -62Z" /><rect x={34} y={-50} width={13} height={3} fill="#2f9db3" />
      <path className="lit" d="M-7 0V-12Q0 -23 7 -12V0ZM-23 -8V-15Q-19 -21 -15 -15V-8ZM15 -8V-15Q19 -21 23 -15V-8Z" />
    </g>
  ),
  '/focus': (
    <g>
      <path className="banner-beam" fill="#ffe9a8" d="M0 -74L-150 -104V-50ZM0 -74L150 -104V-50Z" />
      <path fill="#fff" d="M-13 0L-8 -62H8L13 0Z" />
      <path fill="#f06a7e" d="M-11.8 -14L-10.6 -30H10.6L11.8 -14ZM-9.6 -42L-8.5 -56H8.5L9.6 -42Z" />
      <rect x={-11} y={-66} width={22} height={5} rx={1.5} fill="#2e1f70" />
      <rect className="lit" x={-6.5} y={-80} width={13} height={14} />
      <path fill="#2e1f70" d="M-9 -80Q0 -94 9 -80Z" />
      <rect x={-4} y={-10} width={8} height={10} rx={4} fill="#2e1f70" />
    </g>
  ),
  '/projects': (
    <g>
      <path fill="#f4b73e" d="M20 0V-86H26V0ZM-32 -84H50V-79H-32Z" />
      <path fill="none" stroke="#f4b73e" strokeWidth={2} d="M23 -98L-30 -82M23 -98L48 -82M23 -98V-84" />
      <rect x={42} y={-79} width={9} height={11} fill="#c9532f" />
      <g className="banner-hook"><path fill="none" stroke="#2d4a63" strokeWidth={1.5} d="M-20 -79V-54" /><rect x={-28} y={-54} width={16} height={10} rx={1} fill="#ef6c57" /></g>
      <rect x={-46} y={-34} width={50} height={34} fill="#fff" />
      <path fill="#1d6fb0" d="M-46 -34H4V-29H-46Z" />
      <Window x={-39} y={-23} /><Window x={-25} y={-23} /><Window x={-11} y={-23} />
    </g>
  ),
  '/notes': (
    <g>
      <path fill="#7a5230" d="M-4 0C-3 -18 -6 -26 -14 -36L-10 -38C-4 -32 -1 -28 0 -24C2 -32 7 -38 14 -42L17 -38C8 -30 5 -20 6 0Z" />
      <circle cx={-16} cy={-48} r={18} fill="#e2703a" /><circle cx={14} cy={-54} r={21} fill="#f08c3c" /><circle cx={-2} cy={-68} r={17} fill="#f6b04a" />
      <path fill="#fff3dc" d="M28 0V-6H62V0ZM30 -14H60V-10H30Z" /><path stroke="#a9713b" strokeWidth={3} d="M33 0V-22M57 0V-22" />
      <path className="banner-leaf" fill="#c9532f" d="M34 -34q6 -5 8 2q-6 4 -8 -2Z" />
    </g>
  ),
  '/goals': (
    <g>
      <path fill="#4b3399" d="M-78 0L-14 -84L4 -62L20 -74L78 0Z" />
      <path fill="#fff" opacity={0.92} d="M-14 -84L-33 -59L-24 -52L-15 -61L-6 -51L4 -62Z" />
      <path fill="#2e1f70" opacity={0.35} d="M-14 -84L4 -62L20 -74L78 0H12Z" />
      <g transform="translate(-14 -80) scale(.42)"><rect x={-1.5} y={-84} width={4} height={88} fill="#fff" />{flag('#ffc46b')}</g>
      <path fill="none" stroke="#e7d9ff" strokeWidth={2} strokeDasharray="2 5" strokeLinecap="round" d="M-46 0C-20 -10 -50 -22 -26 -32S-26 -52 -15 -66" />
    </g>
  ),
  '/journal': (
    <g>
      <path fill="#f7c25e" d="M-46 0L-14 -46L18 0Z" /><path fill="#e08d3c" d="M-14 -46L18 0H40L4 -40Z" />
      <path fill="#5b2d5e" d="M-22 0L-14 -30L-6 0Z" />
      <g transform="translate(60 0)">
        <path stroke="#5a3524" strokeWidth={4} strokeLinecap="round" d="M-9 -2L9 -6M-9 -6L9 -2" />
        <path className="banner-fire" fill="#ff9d42" d="M0 -30C8 -20 10 -14 6 -7H-6C-10 -14 -4 -18 0 -30Z" />
        <path className="banner-fire" fill="#ffe08a" d="M0 -19C4 -14 5 -11 3 -7H-3C-5 -11 -2 -13 0 -19Z" />
      </g>
    </g>
  ),
  '/review': (
    <g>
      <path fill="none" stroke="#fff" strokeWidth={5} d="M-70 -14Q0 -50 70 -14" />
      <path fill="none" stroke="#fff" strokeWidth={2.5} d="M-70 -30Q0 -66 70 -30M-52 -21V-38M-26 -29V-45M0 -32V-48M26 -29V-45M52 -21V-38" />
      <path fill="#dfe6ff" d="M-78 0V-34H-68V0ZM68 0V-34H78V0Z" />
      <g className="banner-bob"><path fill="#ff8c5a" d="M-18 -2H18L11 8H-11Z" /><path fill="#fff" d="M1 -6V-30L16 -6Z" /><path stroke="#3a2a70" strokeWidth={1.6} d="M-1 -2V-32" /></g>
    </g>
  ),
  '/finance': (
    <g>
      <Shop x={-74} h={44} wall="#fde2c4" awning="#e5486a" />
      <Shop x={-38} h={56} wall="#cfe6fb" awning="#1d8fe1" />
      <Shop x={-2} h={42} wall="#fbe6b3" awning="#f0a000" />
      <Shop x={34} h={52} wall="#fbd9cf" awning="#0e9f6e" />
    </g>
  ),
  '/detox': (
    <g>
      <path fill="#6d4128" d="M-46 0C-44 -26 -46 -40 -52 -58H-46C-40 -42 -40 -22 -40 0ZM40 0C42 -26 44 -40 50 -60H55C48 -40 47 -22 46 0Z" />
      <path fill="#2f9e87" d="M-49 -58C-70 -74 -84 -62 -88 -50C-76 -58 -62 -58 -49 -56C-62 -50 -68 -40 -66 -30C-60 -42 -54 -50 -48 -56C-42 -48 -38 -40 -38 -30C-32 -44 -38 -52 -46 -57C-34 -60 -24 -56 -18 -48C-20 -64 -36 -72 -49 -58Z" />
      <path fill="#38b59b" d="M52 -60C31 -76 17 -64 13 -52C25 -60 39 -60 52 -58C39 -52 33 -42 35 -32C41 -44 47 -52 53 -58C59 -50 63 -42 63 -32C69 -46 63 -54 55 -59C67 -62 77 -58 83 -50C81 -66 65 -74 52 -60Z" />
      <path fill="#ffd27a" d="M-42 -30Q0 12 42 -30Q0 -8 -42 -30Z" />
      <circle cx={-16} cy={-20} r={5.5} fill="#7c2650" />
    </g>
  ),
  '/analytics': (
    <g>
      <rect x={-24} y={-30} width={48} height={30} fill="#f0eaff" />
      <path fill="#fff" d="M-27 -30A27 27 0 0 1 27 -30Z" />
      <path fill="#3a2788" d="M2 -57L14 -53L9 -30H-1Z" />
      <path fill="#ffc46b" d="M3 -48L30 -76L37 -69L10 -42Z" /><path fill="#e2943a" d="M28 -78L39 -67L35 -64L25 -74Z" />
      <Window x={-17} y={-21} /><Window x={10} y={-21} /><rect x={-5} y={-17} width={10} height={17} rx={5} fill="#3a2788" />
    </g>
  ),
  // An address without a page: a signpost that points both ways.
  lost: (
    <g>
      <rect x={-2.5} y={-80} width={5} height={80} rx={1.5} fill="#7a4a3a" />
      <path fill="#fff3dc" d="M-4 -74H30L40 -65L30 -56H-4Z" />
      <path fill="#ffc86f" d="M4 -50H-28L-38 -41L-28 -32H4Z" />
      <g stroke="#7a4a3a" strokeWidth={2.6} strokeLinecap="round" opacity={0.7}><path d="M4 -65H24M-22 -41H-4" /></g>
      <path fill="#fff" opacity={0.85} d="M-14 0C-13 -9 -7 -9 -5 -4C-3 -10 5 -10 7 -4C10 -8 15 -6 15 0Z" />
    </g>
  ),
  '/settings': (
    <g>
      <rect x={-40} y={-30} width={50} height={30} fill="#f3e9da" />
      <path fill="#7a4a3a" d="M-46 -28L-15 -52L16 -28Z" />
      <Window x={-32} y={-21} w={11} h={10} /><rect x={-10} y={-20} width={10} height={20} rx={1} fill="#7a4a3a" />
      <g transform="translate(40 -20)"><g className="banner-wheel"><circle r={18} fill="none" stroke="#e8edff" strokeWidth={3.5} /><path stroke="#e8edff" strokeWidth={2.6} d="M0 -20V20M-20 0H20M-14 -14L14 14M14 -14L-14 14" /></g><circle r={3.5} fill="#e0b872" /></g>
      <path fill="#8fb3e8" opacity={0.7} d="M10 -2H70V2H10Z" />
    </g>
  ),
};
