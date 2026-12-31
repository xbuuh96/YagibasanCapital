import type React from 'react';
import {
  Layers,
  Briefcase,
  BookOpen,
  ScanLine,
  Compass,
  Home,
  TrendingUp,
  Activity,
  Sliders,
  Sunset,
  Receipt,
  Landmark,
  ClipboardCheck,
} from 'lucide-react';

export type DashboardGroupId = 'status' | 'planung' | 'freiheit';

export type AllPlannedTabId =
  | 'fundament'
  | 'depot'
  | 'einstieg'
  | 'kosten'
  | 'lebensplan'
  | 'immobilie'
  | 'projektion'
  | 'stresstest'
  | 'stellschrauben'
  | 'entnahme'
  | 'steuern'
  | 'vermaechtnis'
  | 'regeln';

export type DashboardTabId =
  | 'fundament'
  | 'depot'
  | 'einstieg'
  | 'kosten'
  | 'lebensplan'
  | 'immobilie'
  | 'projektion'
  | 'stresstest'
  | 'stellschrauben'
  | 'entnahme'
  | 'steuern'
  | 'vermaechtnis'
  | 'regeln';

export type PreviewAccess = 'open' | 'partial' | 'locked';

export interface DashboardGroupConfig {
  id: DashboardGroupId;
  label: string;
}

export interface DashboardModuleConfig {
  id: AllPlannedTabId;
  groupId: DashboardGroupId;
  desktopLabel: string;
  mobileLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  enabled: boolean;
  previewAccess: PreviewAccess;
  /** Optionaler kurzer Hinweis (Tooltip) für teilweise offene Bereiche im Vorschau-Modus. */
  previewHint?: string;
}

/** Zentrale Feature-Freigaben für den Vorschau-Modus (1 Quelle der Wahrheit). */
export const PREVIEW_FEATURES = {
  pdfExportOpen: true,
  projektionOpenZones: ['projektion-zone-1', 'projektion-zone-2'] as const,
  steuernOpenZones: ['steuern-zone-02'] as const,
} as const;

export const DASHBOARD_GROUPS: readonly DashboardGroupConfig[] = [
  { id: 'status', label: 'I · STATUS & AUFBAU' },
  { id: 'planung', label: 'II · PLANUNG & RISIKO' },
  { id: 'freiheit', label: 'III · FREIHEIT, STEUER & WERTE' },
];

export const DASHBOARD_MODULES: readonly DashboardModuleConfig[] = [
  // I · STATUS & AUFBAU
  {
    id: 'fundament',
    groupId: 'status',
    desktopLabel: 'Fundament',
    mobileLabel: 'Fundament',
    icon: Layers,
    enabled: true,
    previewAccess: 'open',
  },
  {
    id: 'depot',
    groupId: 'status',
    desktopLabel: 'Depot',
    mobileLabel: 'Depot',
    icon: Briefcase,
    enabled: true,
    previewAccess: 'open',
  },
  {
    id: 'einstieg',
    groupId: 'status',
    desktopLabel: 'Einstieg',
    mobileLabel: 'Einstieg',
    icon: BookOpen,
    enabled: true,
    previewAccess: 'open',
  },
  {
    id: 'kosten',
    groupId: 'status',
    desktopLabel: 'Kosten-Röntgen',
    mobileLabel: 'Kosten',
    icon: ScanLine,
    enabled: true,
    previewAccess: 'open',
  },
  {
    id: 'lebensplan',
    groupId: 'status',
    desktopLabel: 'Lebensplan',
    mobileLabel: 'Lebensplan',
    icon: Compass,
    enabled: true,
    previewAccess: 'locked',
  },

  // II · PLANUNG & RISIKO
  {
    id: 'immobilie',
    groupId: 'planung',
    desktopLabel: 'Immobilie',
    mobileLabel: 'Immobilie',
    icon: Home,
    enabled: true,
    previewAccess: 'open',
  },
  {
    id: 'projektion',
    groupId: 'planung',
    desktopLabel: 'Projektion',
    mobileLabel: 'Projektion',
    icon: TrendingUp,
    enabled: true,
    previewAccess: 'partial',
    previewHint: 'Szenarien & Ziel-Rechner offen',
  },
  {
    id: 'stresstest',
    groupId: 'planung',
    desktopLabel: 'Stresstest',
    mobileLabel: 'Stresstest',
    icon: Activity,
    enabled: true,
    previewAccess: 'locked',
  },
  {
    id: 'stellschrauben',
    groupId: 'planung',
    desktopLabel: 'Stellschrauben',
    mobileLabel: 'Vergleich',
    icon: Sliders,
    enabled: true,
    previewAccess: 'locked',
  },

  // III · FREIHEIT, STEUER & WERTE
  {
    id: 'entnahme',
    groupId: 'freiheit',
    desktopLabel: 'Entnahme & Rente',
    mobileLabel: 'Entnahme',
    icon: Sunset,
    enabled: true,
    previewAccess: 'locked',
  },
  {
    id: 'steuern',
    groupId: 'freiheit',
    desktopLabel: 'Steuern & FIFO',
    mobileLabel: 'Steuern',
    icon: Receipt,
    enabled: true,
    previewAccess: 'partial',
    previewHint: 'Vorabpauschale offen',
  },
  {
    id: 'vermaechtnis',
    groupId: 'freiheit',
    desktopLabel: 'Vermächtnis',
    mobileLabel: 'Vermächtnis',
    icon: Landmark,
    enabled: true,
    previewAccess: 'locked',
  },
  {
    id: 'regeln',
    groupId: 'freiheit',
    desktopLabel: 'Regeln & Audit',
    mobileLabel: 'Regeln',
    icon: ClipboardCheck,
    enabled: true,
    previewAccess: 'locked',
  },
];

export const ENABLED_MODULES = DASHBOARD_MODULES.filter(
  (m): m is DashboardModuleConfig & { id: DashboardTabId } => m.enabled
);

export const ENABLED_GROUPS = DASHBOARD_GROUPS.map((group) => ({
  ...group,
  modules: ENABLED_MODULES.filter((m) => m.groupId === group.id),
})).filter((g) => g.modules.length > 0);

export const getDashboardModule = (
  tabId: DashboardTabId
): DashboardModuleConfig | undefined =>
  DASHBOARD_MODULES.find((m) => m.id === tabId);

export const isModuleOpenInPreview = (tabId: DashboardTabId): boolean =>
  getDashboardModule(tabId)?.previewAccess === 'open';

export const isModuleLockedInPreview = (tabId: DashboardTabId): boolean =>
  getDashboardModule(tabId)?.previewAccess === 'locked';

export const getDefaultPreviewZoneForTab = (
  tabId: DashboardTabId
): string | undefined =>
  tabId === 'steuern' ? PREVIEW_FEATURES.steuernOpenZones[0] : undefined;
