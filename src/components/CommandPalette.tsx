import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CornerDownLeft,
  Database,
  Download,
  Eye,
  EyeOff,
  Plus,
  RefreshCw,
  Search,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import { ENABLED_GROUPS, ENABLED_MODULES } from '../dashboard/dashboardConfig';
import type { DashboardTabId } from '../dashboard/dashboardConfig';
import {
  ALL_CATALOG_ASSETS,
  searchCatalog,
} from '../dashboard/portfolio/catalog';
import type { CatalogAsset, PortfolioAccount, PortfolioPosition } from '../dashboard/portfolio/types';

export interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  isPrivate: boolean;
  positions: PortfolioPosition[];
  accounts: PortfolioAccount[];
  onSelectTab: (tabId: DashboardTabId) => void;
  onAddPosition: (catalogAsset?: CatalogAsset) => void;
  onRefreshQuotes: () => void;
  onTogglePrivacy: () => void;
  onExportBackup: () => void;
  onOpenBackupImport: () => void;
  onOpenInstallApp: () => void;
  onOpenPosition: (positionId: string) => void;
}

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  meta?: string;
  badge?: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

const GROUP_SHORT_LABELS: Record<string, string> = {
  status: 'Aufbau',
  planung: 'Planung',
  freiheit: 'Werte',
};

const ASSET_KIND_LABELS: Record<string, string> = {
  etf: 'ETF',
  stock_us: 'US-Aktie',
  stock_eu: 'EU-Aktie',
  crypto: 'Krypto',
  metal: 'Edelmetall',
  bond: 'Anleihe',
};

function getDisplayNumber(label: string): string {
  const m = label.match(/^(\d{2})/);
  return m ? m[1] : '';
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  isPrivate,
  positions,
  accounts,
  onSelectTab,
  onAddPosition,
  onRefreshQuotes,
  onTogglePrivacy,
  onExportBackup,
  onOpenBackupImport,
  onOpenInstallApp,
  onOpenPosition,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const accountById = useMemo(
    () => new Map(accounts.map((a) => [a.id, a.name])),
    [accounts]
  );

  const catalogById = useMemo(
    () => new Map(ALL_CATALOG_ASSETS.map((a) => [a.id, a])),
    []
  );

  const isMac = useMemo(() => {
    if (typeof navigator === 'undefined') return false;
    return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setActiveIndex(0);
      return;
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);
    return () => {
      window.clearTimeout(focusTimer);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const out: PaletteItem[] = [];

    // 1. Bereiche (01–13)
    const areaGroup = 'Bereiche (01–13)';
    for (const mod of ENABLED_MODULES) {
      const grp = ENABLED_GROUPS.find((g) => g.id === mod.groupId);
      const grpShort = grp ? GROUP_SHORT_LABELS[grp.id] ?? '' : '';
      const num = getDisplayNumber(mod.desktopLabel);
      const cleanLabel = mod.desktopLabel.replace(/^\d{2}\s*[·•-]?\s*/, '');
      const hay = `${mod.desktopLabel} ${cleanLabel} ${grpShort} ${mod.id}`.toLowerCase();
      if (q && !hay.includes(q)) continue;
      out.push({
        id: `tab-${mod.id}`,
        group: areaGroup,
        label: num ? `${num} · ${cleanLabel}` : mod.desktopLabel,
        meta: grpShort,
        icon: mod.icon,
        onSelect: () => {
          onSelectTab(mod.id);
          onClose();
        },
      });
    }

    // 2. Schnellaktionen
    const actionGroup = 'Schnellaktionen';
    const actions: PaletteItem[] = [
      {
        id: 'act-add-pos',
        group: actionGroup,
        label: 'Neue Position anlegen',
        meta: '02 Depot',
        icon: Plus,
        onSelect: () => {
          onClose();
          onAddPosition();
        },
      },
      {
        id: 'act-refresh',
        group: actionGroup,
        label: 'Kurse aktualisieren',
        meta: 'Live-Abruf',
        icon: RefreshCw,
        onSelect: () => {
          onClose();
          onRefreshQuotes();
        },
      },
      {
        id: 'act-privacy',
        group: actionGroup,
        label: isPrivate ? 'Beträge wieder anzeigen' : 'Privatsphäre-Modus umschalten',
        meta: isPrivate ? 'Aktiv' : 'Blur',
        icon: isPrivate ? Eye : EyeOff,
        onSelect: () => {
          onClose();
          onTogglePrivacy();
        },
      },
      {
        id: 'act-backup-export',
        group: actionGroup,
        label: 'Daten-Backup exportieren',
        meta: '.json',
        icon: Download,
        onSelect: () => {
          onClose();
          onExportBackup();
        },
      },
      {
        id: 'act-backup-import',
        group: actionGroup,
        label: 'Daten-Backup importieren',
        meta: 'Vorschau',
        icon: Upload,
        onSelect: () => {
          onClose();
          onOpenBackupImport();
        },
      },
      {
        id: 'act-install-app',
        group: actionGroup,
        label: 'Als App nutzen',
        meta: 'iOS / Android / Desktop',
        icon: Smartphone,
        onSelect: () => {
          onClose();
          onOpenInstallApp();
        },
      },
    ];
    for (const act of actions) {
      if (q && !`${act.label} ${act.meta ?? ''}`.toLowerCase().includes(q)) continue;
      out.push(act);
    }

    // 3. Meine Positionen (nur wenn ≥ 1 Position vorhanden)
    if (positions.length > 0) {
      const posGroup = 'Meine Positionen';
      for (const pos of positions) {
        const asset = pos.catalogId ? catalogById.get(pos.catalogId) : undefined;
        const ticker = (pos.customTicker || asset?.ticker || '').toUpperCase();
        const name = pos.customName || asset?.shortName || asset?.name || 'Position';
        const accName = accountById.get(pos.accountId) || 'Hauptdepot';
        const isin = pos.customIsin || asset?.isin || '';
        const hay = `${ticker} ${name} ${isin} ${accName}`.toLowerCase();
        if (q && !hay.includes(q)) continue;
        out.push({
          id: `pos-${pos.id}`,
          group: posGroup,
          label: ticker ? `${ticker} · ${name}` : name,
          meta: accName,
          badge: isin || undefined,
          icon: Database,
          onSelect: () => {
            onClose();
            onOpenPosition(pos.id);
          },
        });
      }
    }

    // 4. Wertpapier-Katalog (nur bei aktiver Suche, oder kompakte Top-Vorschläge)
    if (q.length >= 2) {
      const catGroup = `Wertpapier-Katalog (${ALL_CATALOG_ASSETS.length} Titel)`;
      const hits = searchCatalog(query, { limit: 10 });
      for (const asset of hits) {
        out.push({
          id: `cat-${asset.id}`,
          group: catGroup,
          label: asset.shortName || asset.name,
          badge: asset.ticker,
          meta: [ASSET_KIND_LABELS[asset.kind] || asset.kind, asset.isin]
            .filter(Boolean)
            .join(' · '),
          icon: Plus,
          onSelect: () => {
            onClose();
            onAddPosition(asset);
          },
        });
      }
    }

    return out;
  }, [
    query,
    isPrivate,
    positions,
    accountById,
    catalogById,
    onSelectTab,
    onAddPosition,
    onRefreshQuotes,
    onTogglePrivacy,
    onExportBackup,
    onOpenBackupImport,
    onOpenInstallApp,
    onOpenPosition,
    onClose,
  ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(
      `[data-palette-idx="${activeIndex}"]`
    );
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (items.length === 0 ? 0 : (prev + 1) % items.length));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) =>
          items.length === 0 ? 0 : (prev - 1 + items.length) % items.length
        );
        return;
      }
      if (e.key === 'Enter' && items.length > 0) {
        const current = items[activeIndex];
        if (current) {
          e.preventDefault();
          current.onSelect();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, items, activeIndex, onClose]);

  if (!isOpen) return null;

  // Gruppierte Darstellung mit durchlaufendem Flat-Index für Tastatursteuerung
  const groupedSections: { group: string; entries: { item: PaletteItem; flatIdx: number }[] }[] = [];
  items.forEach((item, flatIdx) => {
    const last = groupedSections[groupedSections.length - 1];
    if (last && last.group === item.group) {
      last.entries.push({ item, flatIdx });
    } else {
      groupedSections.push({ group: item.group, entries: [{ item, flatIdx }] });
    }
  });

  return (
    <div
      className="wb-no-print print:hidden fixed inset-0 z-[85] flex items-start justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Schnellsuche"
      data-command-palette="true"
    >
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-black/72 backdrop-blur-md"
      />
      <div
        style={{
          backgroundImage:
            'radial-gradient(ellipse 65% 45% at 0% 0%, rgba(224,147,122,0.10), transparent 60%)',
        }}
        className="relative z-10 mt-2 mx-2 w-full sm:mt-[12vh] sm:mx-4 sm:max-w-[600px] max-h-[calc(100dvh-24px)] sm:max-h-[72vh] flex flex-col overflow-hidden rounded-2xl border border-[#e0937a]/20 bg-[#14100f]/95 backdrop-blur-md shadow-[0_24px_64px_rgba(0,0,0,0.82)] yc-tab-enter"
      >
        {/* Suchfeld */}
        <div className="flex items-center gap-2.5 border-b border-white/[0.08] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[#e0937a]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Suchen (Bereiche, Titel, ISIN)…"
            data-command-input="true"
            className="min-w-0 flex-1 bg-transparent text-[16px] sm:text-sm text-[#f4ede3] placeholder-[#8a817c] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Suche leeren"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#8a817c] hover:bg-white/[0.06] hover:text-[#f4ede3] transition cursor-pointer border-0 bg-transparent"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Schnellsuche schließen"
            className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.10] bg-[#181311] px-2 text-[11px] font-medium text-[#b8aea5] hover:border-[#e0937a]/45 hover:text-[#f4ede3] transition cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
          >
            <span className="hidden sm:inline">Esc</span>
            <X className="h-4 w-4 sm:hidden" />
          </button>
        </div>

        {/* Ergebnisliste */}
        <div
          ref={listRef}
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 pb-3 space-y-2.5"
        >
          {groupedSections.length === 0 ? (
            <div className="py-10 text-center space-y-2.5">
              <p className="text-xs text-[#b8aea5]">
                Keine passenden Treffer für „{query.trim()}“.
              </p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="inline-flex min-h-[34px] items-center justify-center rounded-lg border border-[#e0937a]/30 bg-[#e0937a]/[0.08] px-3 text-xs font-medium text-[#e0937a] hover:bg-[#e0937a]/20 transition cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60"
              >
                Suche leeren
              </button>
            </div>
          ) : (
            groupedSections.map((sec) => (
              <div key={sec.group} className="space-y-0.5">
                <p className="px-2.5 pt-1 pb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#8a817c]">
                  {sec.group}
                </p>
                {sec.entries.map(({ item, flatIdx }) => {
                  const Icon = item.icon;
                  const isActive = flatIdx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-palette-idx={flatIdx}
                      onMouseEnter={() => setActiveIndex(flatIdx)}
                      onClick={item.onSelect}
                      className={`relative flex w-full items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs transition cursor-pointer border-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#e0937a]/60 ${
                        isActive
                          ? 'bg-[#e0937a]/10 text-[#f4ede3]'
                          : 'bg-transparent text-[#b8aea5] hover:bg-white/[0.04] hover:text-[#f4ede3]'
                      }`}
                    >
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-full bg-[#e0937a]"
                        />
                      )}
                      <span className="flex min-w-0 items-center gap-2.5">
                        <Icon
                          className={`h-3.5 w-3.5 shrink-0 ${
                            isActive ? 'text-[#e0937a]' : 'text-[#8a817c]'
                          }`}
                        />
                        {item.badge && (
                          <span className="shrink-0 rounded border border-white/[0.10] bg-[#181311] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#e0937a]">
                            {item.badge}
                          </span>
                        )}
                        <span className="truncate font-medium text-[#f4ede3]">
                          {item.label}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        {item.meta && (
                          <span className="max-w-[160px] truncate text-[10.5px] text-[#8a817c] tabular-nums">
                            {item.meta}
                          </span>
                        )}
                        {isActive && (
                          <CornerDownLeft className="hidden sm:block h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Desktop Footer */}
        <div className="hidden sm:flex items-center justify-between border-t border-white/[0.08] bg-[#0e0c0b]/70 px-4 py-2 text-[10.5px] text-[#8a817c]">
          <span>↑↓ Navigieren · ↵ Öffnen · Esc Schließen</span>
          <span>{isMac ? '⌘K' : 'Strg+K'}</span>
        </div>
      </div>
    </div>
  );
};
