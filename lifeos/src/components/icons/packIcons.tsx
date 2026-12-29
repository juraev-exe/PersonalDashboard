import React from 'react';

type PackIconName =
  | 'activity'
  | 'alert-triangle'
  | 'archive'
  | 'angle-left'
  | 'angle-right'
  | 'arrow-right'
  | 'arrow-up-down'
  | 'award'
  | 'bar-chart'
  | 'bell'
  | 'book-open'
  | 'bookmark'
  | 'calendar'
  | 'calendar-days'
  | 'check'
  | 'check-square'
  | 'circle-check'
  | 'clock'
  | 'code'
  | 'download'
  | 'edit'
  | 'external-link'
  | 'file-excel'
  | 'file-lines'
  | 'filter'
  | 'flame'
  | 'folder-kanban'
  | 'gamepad'
  | 'git-branch'
  | 'glass-water'
  | 'globe'
  | 'graduation-cap'
  | 'help-circle'
  | 'history'
  | 'info'
  | 'kanban'
  | 'layers'
  | 'layout-dashboard'
  | 'list'
  | 'lock'
  | 'mail'
  | 'maximize'
  | 'message-square'
  | 'minimize'
  | 'moon'
  | 'pause'
  | 'pen-tool'
  | 'pin'
  | 'play'
  | 'plug'
  | 'plus'
  | 'refresh'
  | 'repeat'
  | 'save'
  | 'search'
  | 'settings'
  | 'shield'
  | 'shield-alert'
  | 'skip-forward'
  | 'square'
  | 'star'
  | 'status-good'
  | 'status-low'
  | 'status-neutral'
  | 'sticky-note'
  | 'sun'
  | 'tag'
  | 'target'
  | 'terminal'
  | 'timer'
  | 'trash'
  | 'trending-up'
  | 'trophy'
  | 'upload'
  | 'user'
  | 'volume'
  | 'volume-x'
  | 'mic'
  | 'mic-off'
  | 'dollar-sign'
  | 'smartphone'
  | 'trending-down'
  | 'log-out'
  | 'chevron-down'
  | 'zap'
  | 'dumbbell'
  | 'bed'
  | 'brain'
  | 'utensils'
  | 'apple-whole'
  | 'carrot'
  | 'bicycle'
  | 'guitar'
  | 'leaf'
  | 'pen'
  | 'cloud'
  | 'cloud-rain'
  | 'cloud-snow'
  | 'cloud-lightning'
  | 'music'
  | 'droplet';

export type LucideProps = Omit<React.HTMLAttributes<HTMLSpanElement>, 'color'> & {
  size?: number | string;
  color?: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
};

const iconPath = (name: PackIconName) => `/icons/app/${name}.svg`;

function PackIcon({
  name,
  size = 24,
  color,
  className,
  style,
  title,
  fill: _fill,
  stroke: _stroke,
  strokeWidth: _strokeWidth,
  ...rest
}: LucideProps & { name: PackIconName }) {
  const iconSize = typeof size === 'number' ? `${size}px` : size;

  return (
    <span
      {...rest}
      aria-hidden={title ? undefined : true}
      className={className}
      role={title ? 'img' : undefined}
      title={title}
      style={{
        display: 'inline-block',
        width: iconSize,
        height: iconSize,
        flexShrink: 0,
        backgroundColor: color ?? 'currentColor',
        maskImage: `url("${iconPath(name)}")`,
        WebkitMaskImage: `url("${iconPath(name)}")`,
        maskRepeat: 'no-repeat',
        WebkitMaskRepeat: 'no-repeat',
        maskPosition: 'center',
        WebkitMaskPosition: 'center',
        maskSize: 'contain',
        WebkitMaskSize: 'contain',
        ...style,
      }}
    />
  );
}

const createIcon = (name: PackIconName) => function Icon(props: LucideProps) {
  return <PackIcon name={name} {...props} />;
};

export const Activity = createIcon('activity');
export const AlertTriangle = createIcon('alert-triangle');
export const Archive = createIcon('archive');
export const ArrowRight = createIcon('arrow-right');
export const ArrowUpDown = createIcon('arrow-up-down');
export const Award = createIcon('award');
export const BarChart3 = createIcon('bar-chart');
export const Bell = createIcon('bell');
export const BookOpen = createIcon('book-open');
export const BookText = createIcon('file-lines');
export const Bookmark = createIcon('bookmark');
export const Calendar = createIcon('calendar');
export const CalendarDays = createIcon('calendar-days');
export const Check = createIcon('check');
export const CheckCircle = createIcon('circle-check');
export const CheckSquare = createIcon('check-square');
export const ChevronLeft = createIcon('angle-left');
export const ChevronRight = createIcon('angle-right');
export const Clock = createIcon('clock');
export const Code = createIcon('code');
export const Code2 = createIcon('code');
export const Download = createIcon('download');
export const Edit3 = createIcon('edit');
export const ExternalLink = createIcon('external-link');
export const FileSpreadsheet = createIcon('file-excel');
export const FileText = createIcon('file-lines');
export const Filter = createIcon('filter');
export const Flame = createIcon('flame');
export const FolderKanban = createIcon('folder-kanban');
export const Gamepad2 = createIcon('gamepad');
export const GitBranch = createIcon('git-branch');
export const GlassWater = createIcon('glass-water');
export const Globe = createIcon('globe');
export const GraduationCap = createIcon('graduation-cap');
export const HelpCircle = createIcon('help-circle');
export const History = createIcon('history');
export const Info = createIcon('info');
export const Kanban = createIcon('kanban');
export const Layers = createIcon('layers');
export const LayoutDashboard = createIcon('layout-dashboard');
export const List = createIcon('list');
export const Lock = createIcon('lock');
export const Mail = createIcon('mail');
export const Maximize2 = createIcon('maximize');
export const Meh = createIcon('status-neutral');
export const MessageSquare = createIcon('message-square');
export const Mic = createIcon('mic');
export const MicOff = createIcon('mic-off');
export const Minimize2 = createIcon('minimize');
export const Moon = createIcon('moon');
export const Pause = createIcon('pause');
export const PenTool = createIcon('pen-tool');
export const Pin = createIcon('pin');
export const Play = createIcon('play');
export const Plug = createIcon('plug');
export const Plus = createIcon('plus');
export const RefreshCw = createIcon('refresh');
export const Repeat = createIcon('repeat');
export const Save = createIcon('save');
export const Search = createIcon('search');
export const Settings = createIcon('settings');
export const Shield = createIcon('shield');
export const ShieldAlert = createIcon('shield-alert');
export const SkipForward = createIcon('skip-forward');
export const Smile = createIcon('status-good');
export const Frown = createIcon('status-low');
export const Square = createIcon('square');
export const Star = createIcon('star');
export const StickyNote = createIcon('sticky-note');
export const Sun = (props: LucideProps) => (
  <svg aria-hidden="true" width={props.size || 24} height={props.size || 24} viewBox="0 0 24 24" fill="none" stroke={props.color || "currentColor"} strokeWidth={props.strokeWidth || 2} strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, ...(props.style as any) }} className={props.className}>
    <circle cx="12" cy="12" r="4"></circle>
    <path d="M12 2v2"></path>
    <path d="M12 20v2"></path>
    <path d="m4.93 4.93 1.41 1.41"></path>
    <path d="m17.66 17.66 1.41 1.41"></path>
    <path d="M2 12h2"></path>
    <path d="M20 12h2"></path>
    <path d="m6.34 17.66-1.41 1.41"></path>
    <path d="m19.07 4.93-1.41 1.41"></path>
  </svg>
);
export const Tag = createIcon('tag');
export const Target = createIcon('target');
export const Terminal = createIcon('terminal');
export const Timer = createIcon('timer');
export const Trash2 = createIcon('trash');
export const TrendingUp = createIcon('trending-up');
export const TrendingDown = createIcon('trending-down');
export const DollarSign = createIcon('dollar-sign');
export const Smartphone = createIcon('smartphone');
export const LogOut = createIcon('log-out');
export const ChevronDown = createIcon('chevron-down');
export const Trophy = createIcon('trophy');
export const Upload = createIcon('upload');
export const User = createIcon('user');
export const Volume2 = createIcon('volume');
export const VolumeX = createIcon('volume-x');
export const Zap = createIcon('zap');
export const Dumbbell = createIcon('dumbbell');
export const Bed = createIcon('bed');
export const Brain = createIcon('brain');
export const Utensils = createIcon('utensils');
export const AppleWhole = createIcon('apple-whole');
export const Carrot = createIcon('carrot');
export const Bicycle = createIcon('bicycle');
export const Guitar = createIcon('guitar');
export const Leaf = createIcon('leaf');
export const Pen = createIcon('pen');
export const Droplet = createIcon('droplet');
export const Cloud = createIcon('cloud');
export const CloudRain = createIcon('cloud-rain');
export const CloudSnow = createIcon('cloud-snow');
export const CloudLightning = createIcon('cloud-lightning');
export const Music = createIcon('music');
export const CheckCircle2 = CheckCircle;
export const AlertCircle = AlertTriangle;
export const X = (props: LucideProps) => (
  <svg aria-hidden="true" width={props.size || 24} height={props.size || 24} viewBox="0 0 24 24" fill="none" stroke={props.color || "currentColor"} strokeWidth={props.strokeWidth || 2} strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, ...(props.style as any) }} className={props.className}>
    <line x1="18" y1="6" x2="6" y2="18"></line>
    <line x1="6" y1="6" x2="18" y2="18"></line>
  </svg>
);

export const Database = (props: LucideProps) => (
  <svg aria-hidden="true" width={props.size || 24} height={props.size || 24} viewBox="0 0 24 24" fill="none" stroke={props.color || "currentColor"} strokeWidth={props.strokeWidth || 2} strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, ...(props.style as any) }} className={props.className}>
    <ellipse cx="12" cy="5" rx="9" ry="3"></ellipse>
    <path d="M3 5V19A9 3 0 0 0 21 19V5"></path>
    <path d="M3 12A9 3 0 0 0 21 12"></path>
  </svg>
);

export const Copy = (props: LucideProps) => (
  <svg aria-hidden="true" width={props.size || 24} height={props.size || 24} viewBox="0 0 24 24" fill="none" stroke={props.color || "currentColor"} strokeWidth={props.strokeWidth || 2} strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, ...(props.style as any) }} className={props.className}>
    <rect width="14" height="14" x="8" y="8" rx="2" ry="2"></rect>
    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2-.9 2 2"></path>
  </svg>
);

export const Wand2 = (props: LucideProps) => (
  <svg aria-hidden="true" width={props.size || 24} height={props.size || 24} viewBox="0 0 24 24" fill="none" stroke={props.color || "currentColor"} strokeWidth={props.strokeWidth || 2} strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, ...(props.style as any) }} className={props.className}>
    <path d="m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72Z"></path>
    <path d="m14 7 3 3"></path>
    <path d="M5 6v4"></path>
    <path d="M19 14v4"></path>
    <path d="M10 2v2"></path>
    <path d="M7 8H3"></path>
    <path d="M21 16h-4"></path>
    <path d="M11 3H9"></path>
  </svg>
);

export const FileDown = (props: LucideProps) => (
  <svg aria-hidden="true" width={props.size || 24} height={props.size || 24} viewBox="0 0 24 24" fill="none" stroke={props.color || "currentColor"} strokeWidth={props.strokeWidth || 2} strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, ...(props.style as any) }} className={props.className}>
    <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"></path>
    <path d="M14 2v4a2 2 0 0 0 2 2h4"></path>
    <path d="M12 18v-6"></path>
    <path d="m9 15 3 3 3-3"></path>
  </svg>
);

export const Paintbrush = (props: LucideProps) => (
  <svg aria-hidden="true" width={props.size || 24} height={props.size || 24} viewBox="0 0 24 24" fill="none" stroke={props.color || "currentColor"} strokeWidth={props.strokeWidth || 2} strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, ...(props.style as any) }} className={props.className}>
    <path d="m14 12-8.5 8.5a2.12 2.12 0 1 1-3-3L11 9"></path>
    <path d="M18.8 3.2a4.5 4.5 0 0 1 2 2c.4.8.2 1.8-.5 2.5l-2.3 2.3-4-4 2.3-2.3c.7-.7 1.7-.9 2.5-.5Z"></path>
  </svg>
);

export const InfinityIcon = (props: LucideProps) => (
  <svg aria-hidden="true" width={props.size || 24} height={props.size || 24} viewBox="0 0 24 24" fill="none" stroke={props.color || "currentColor"} strokeWidth={props.strokeWidth || 2} strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, ...(props.style as any) }} className={props.className}>
    <path d="M12 12c-2-2.67-4-4-6-4a4 4 0 1 0 0 8c2 0 4-1.33 6-4Zm0 0c2 2.67 4 4 6 4a4 4 0 0 0 0-8c-2 0-4 1.33-6 4Z"></path>
  </svg>
);
export const Infinity = InfinityIcon;


export const Footprints = (props: LucideProps) => (
  <svg aria-hidden="true" width={props.size || 24} height={props.size || 24} viewBox="0 0 24 24" fill="none" stroke={props.color || "currentColor"} strokeWidth={props.strokeWidth || 2} strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, ...(props.style as any) }} className={props.className}>
    <path d="M4 16v-2.4C4 11.5 3 10.5 3 8c0-2.7 1.5-6 4.5-6C9.4 2 10 3.8 10 5.5c0 3.1-2 5.7-2 8.7V16a2 2 0 0 1-4 0Z"></path>
    <path d="M20 20v-2.4c0-2.1 1-3.1 1-5.6 0-2.7-1.5-6-4.5-6C14.6 6 14 7.8 14 9.5c0 3.1 2 5.7 2 8.7V20a2 2 0 0 0 4 0Z"></path>
    <path d="M16 17h4"></path>
    <path d="M4 13h4"></path>
  </svg>
);

export const ArrowUp = (props: LucideProps) => (
  <svg aria-hidden="true" width={props.size || 24} height={props.size || 24} viewBox="0 0 24 24" fill="none" stroke={props.color || "currentColor"} strokeWidth={props.strokeWidth || 2} strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, ...(props.style as any) }} className={props.className}>
    <path d="M12 19V5"></path>
    <path d="m5 12 7-7 7 7"></path>
  </svg>
);
