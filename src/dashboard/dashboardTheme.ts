// Zentrale Quiet-Luxury-Design-Tokens für das Yagibasan Capital Finanz-Dashboard

// --- 5 dezente Hintergrundebenen (Surface Elevation) ---
export const SURFACE_CONTROL =
  'bg-[#181615] bg-gradient-to-b from-white/[0.025] to-transparent border border-white/[0.11] rounded-2xl';

export const SURFACE_STAGE =
  'bg-[#121010] bg-[radial-gradient(ellipse_at_top,rgba(224,147,122,0.085),transparent_62%)] border border-[#e0937a]/25 rounded-2xl shadow-[0_0_40px_-20px_rgba(224,147,122,0.28)]';

export const SURFACE_DATA =
  'bg-[#161514] border border-white/[0.09] rounded-2xl';

export const SURFACE_TOOL =
  'bg-[#1e1917] bg-[radial-gradient(ellipse_at_top_right,rgba(224,147,122,0.11),transparent_58%)] border border-[#e0937a]/30 border-t-2 border-t-[#e0937a]/65 rounded-2xl shadow-[0_12px_36px_-18px_rgba(224,147,122,0.26)]';

export const SURFACE_LEDGER =
  'bg-[#131314] border border-white/[0.09] rounded-2xl';

export const SURFACE_RULE =
  'bg-[#151413] border border-white/[0.08] rounded-xl';

// --- 3 harmonische Status-Farben ---
// Hinweis / Beachten (Champagner-Bronze #d8a47f – ersetzt Gelb/Amber)
export const STATUS_HINT = {
  text: 'text-[#d8a47f]',
  bg: 'bg-[#d8a47f]/[0.07]',
  border: 'border-[#d8a47f]/25',
  dot: 'bg-[#d8a47f]',
  pill: 'border-[#d8a47f]/30 bg-[#d8a47f]/[0.09] text-[#d8a47f]',
  box: 'border-[#d8a47f]/25 bg-[#d8a47f]/[0.07] text-[#d8a47f]',
} as const;

// Risiko / Kritisch / Minus-Budget / hohe Zinswarnung (Terrakotta-Rosé #c96a61)
export const STATUS_CAUTION = {
  text: 'text-[#c96a61]',
  bg: 'bg-[#c96a61]/[0.08]',
  border: 'border-[#c96a61]/30',
  dot: 'bg-[#c96a61]',
  pill: 'border-[#c96a61]/35 bg-[#c96a61]/[0.10] text-[#c96a61]',
  box: 'border-[#c96a61]/30 bg-[#c96a61]/[0.08] text-[#c96a61]',
} as const;

// Stark / Erledigt / Aktiv (Salbei-Smaragd #7ab093)
export const STATUS_POSITIVE = {
  text: 'text-[#7ab093]',
  bg: 'bg-[#7ab093]/[0.09]',
  border: 'border-[#7ab093]/30',
  dot: 'bg-[#7ab093]',
  pill: 'border-[#7ab093]/35 bg-[#7ab093]/[0.10] text-[#7ab093]',
  box: 'border-[#7ab093]/30 bg-[#7ab093]/[0.09] text-[#7ab093]',
} as const;
