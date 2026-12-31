import type { WealthItem } from './WealthAllocationCard';

export const IMMO_SYNC_ASSET_PREFIX = 'wi-immo-sync-asset-';
export const IMMO_SYNC_DEBT_PREFIX = 'wi-immo-sync-debt-';
export const IMMO_SYNC_ANY_PREFIX = 'wi-immo-sync-';
export const DEPOT_SYNC_ANY_PREFIX = 'wi-sync-';

export interface OwnedRealEstateProperty {
  id: string;
  name: string;
  /** Aktueller geschätzter Verkehrswert in EUR (>= 0). */
  marketValueEuro: number;
  /** Aktuelle Restschuld / offenes Immobiliendarlehen in EUR (>= 0). */
  remainingDebtEuro: number;
  /** Konservative Wertsteigerungs-Annahme p. a. in % (Modellannahme). */
  appreciationPct: number;
  /** Aktueller Darlehenszinssatz p. a. in %. */
  debtInterestPct: number;
  note?: string;
}

export interface ImmoSyncConflictItem {
  id: string;
  name: string;
  group: WealthItem['group'];
  amount: number;
  kind: 'asset' | 'debt';
}

export interface ImmoSyncResult {
  items: WealthItem[];
  conflicts: ImmoSyncConflictItem[];
  pausedByConflict: boolean;
  syncedAssetTotalEuro: number;
  syncedDebtTotalEuro: number;
  syncedEquityTotalEuro: number;
}

const IMMO_ASSET_NAME_RE =
  /\b(immobilie[n]?|eigenheim|eigentumswohnung|wohnung|einfamilienhaus|zweifamilienhaus|reihenhaus|doppelhaush[äa]lfte|grundst[üu]ck|hausanteil|mietobjekt|kapitalanlage[\s-]?immo|haus\b|etw\b)/i;

const IMMO_DEBT_NAME_RE =
  /\b(hypothek[en]?|baufinanzierung|immokredit|immo[\s-]?kredit|immobiliendarlehen|baukredit|hauskredit|wohnungskredit|immobilien[\s-]?darlehen|annuit[äa]tendarlehen|grundschuld|eigenheim[\s-]?kredit|objekt[\s-]?darlehen)\b/i;

const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v));

export function isImmoSyncedWealthItem(
  item?: Pick<WealthItem, 'id'> | null
): boolean {
  return Boolean(item && item.id.startsWith(IMMO_SYNC_ANY_PREFIX));
}

export function isDepotSyncedWealthItem(
  item?: Pick<WealthItem, 'id'> | null
): boolean {
  return Boolean(item && item.id.startsWith(DEPOT_SYNC_ANY_PREFIX));
}

export function isAnySyncedWealthItem(
  item?: Pick<WealthItem, 'id'> | null
): boolean {
  return isDepotSyncedWealthItem(item) || isImmoSyncedWealthItem(item);
}

export function makeOwnedPropertyId(): string {
  return `prop-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
}

export function sanitizeOwnedProperties(raw: unknown): OwnedRealEstateProperty[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: OwnedRealEstateProperty[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const obj = entry as Record<string, unknown>;
    const rawId =
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim().slice(0, 64)
        : makeOwnedPropertyId();
    if (seen.has(rawId)) continue;
    seen.add(rawId);
    const name =
      typeof obj.name === 'string' && obj.name.trim()
        ? obj.name.trim().slice(0, 80)
        : `Immobilie ${out.length + 1}`;
    const marketValueEuro =
      typeof obj.marketValueEuro === 'number' &&
      Number.isFinite(obj.marketValueEuro)
        ? Math.max(0, Math.round(obj.marketValueEuro))
        : 0;
    const remainingDebtEuro =
      typeof obj.remainingDebtEuro === 'number' &&
      Number.isFinite(obj.remainingDebtEuro)
        ? Math.max(0, Math.round(obj.remainingDebtEuro))
        : 0;
    const appreciationPct =
      typeof obj.appreciationPct === 'number' &&
      Number.isFinite(obj.appreciationPct)
        ? Math.round(clamp(obj.appreciationPct, -20, 25) * 100) / 100
        : 1.5;
    const debtInterestPct =
      typeof obj.debtInterestPct === 'number' &&
      Number.isFinite(obj.debtInterestPct)
        ? Math.round(clamp(obj.debtInterestPct, 0, 25) * 100) / 100
        : 3.5;
    const note =
      typeof obj.note === 'string' && obj.note.trim()
        ? obj.note.trim().slice(0, 160)
        : undefined;
    out.push({
      id: rawId,
      name,
      marketValueEuro,
      remainingDebtEuro,
      appreciationPct,
      debtInterestPct,
      ...(note ? { note } : {}),
    });
  }
  return out;
}

export function isValidOwnedPropertiesBackupField(raw: unknown): boolean {
  if (raw === undefined) return true;
  if (!Array.isArray(raw)) return false;
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      return false;
    }
    const obj = entry as Record<string, unknown>;
    if (
      typeof obj.id !== 'string' ||
      !obj.id.trim() ||
      typeof obj.marketValueEuro !== 'number' ||
      !Number.isFinite(obj.marketValueEuro) ||
      obj.marketValueEuro < 0 ||
      typeof obj.remainingDebtEuro !== 'number' ||
      !Number.isFinite(obj.remainingDebtEuro) ||
      obj.remainingDebtEuro < 0
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Erkennt manuelle Einträge in 01 Fundament, die bei aktiviertem 06->01-Sync
 * doppelt gezählt würden. Notgroschen, Reserve, Altersvorsorge, Konsumkredit,
 * Autokredit, ETFs, Aktien, Krypto & Edelmetalle werden NIEMALS als Konflikt gewertet.
 */
export function detectImmoSyncConflicts(
  items: readonly WealthItem[],
  opts: { hasAssetToSync: boolean; hasDebtToSync: boolean }
): ImmoSyncConflictItem[] {
  const conflicts: ImmoSyncConflictItem[] = [];
  for (const item of items) {
    if (isAnySyncedWealthItem(item)) continue;
    const amount = Math.max(0, item.amount || 0);
    if (amount <= 0) continue;

    if (item.group === 'schuld') {
      if (opts.hasDebtToSync && IMMO_DEBT_NAME_RE.test(item.name || '')) {
        conflicts.push({
          id: item.id,
          name: item.name,
          group: item.group,
          amount,
          kind: 'debt',
        });
      }
      continue;
    }

    if (
      opts.hasAssetToSync &&
      (item.group === 'immobilie' || IMMO_ASSET_NAME_RE.test(item.name || ''))
    ) {
      conflicts.push({
        id: item.id,
        name: item.name,
        group: item.group,
        amount,
        kind: 'asset',
      });
    }
  }
  return conflicts;
}

/**
 * Synchronisiert Bestandsimmobilien aus Tab 06 deterministisch & doppelfrei nach Tab 01.
 * - Beim Abschalten oder Löschen verschwinden ausschließlich `wi-immo-sync-*`-Zeilen.
 * - Manuelle `userExpectedReturnOverride`-Werte bleiben beim Aktualisieren erhalten.
 * - Bei erkanntem manuellem Immobilien-/Hypotheken-Konflikt wird der Sync pausiert
 *   (keine stille Doppelzählung!).
 */
export function applyRealEstateSyncToWealthItems(
  items: readonly WealthItem[],
  properties: readonly OwnedRealEstateProperty[],
  enabled: boolean
): ImmoSyncResult {
  // Bestehende Sync-Zeilen zwischenspeichern, um manuelle Rendite-Overrides zu bewahren
  const prevSyncById = new Map<string, WealthItem>();
  const nonImmoItems: WealthItem[] = [];
  for (const it of items) {
    if (isImmoSyncedWealthItem(it)) {
      prevSyncById.set(it.id, it);
    } else {
      nonImmoItems.push(it);
    }
  }

  const activeProps = properties.filter(
    (p) =>
      Math.max(0, Math.round(p.marketValueEuro || 0)) > 0 ||
      Math.max(0, Math.round(p.remainingDebtEuro || 0)) > 0
  );

  if (!enabled || activeProps.length === 0) {
    return {
      items: nonImmoItems,
      conflicts: [],
      pausedByConflict: false,
      syncedAssetTotalEuro: 0,
      syncedDebtTotalEuro: 0,
      syncedEquityTotalEuro: 0,
    };
  }

  const hasAssetToSync = activeProps.some(
    (p) => Math.max(0, Math.round(p.marketValueEuro || 0)) > 0
  );
  const hasDebtToSync = activeProps.some(
    (p) => Math.max(0, Math.round(p.remainingDebtEuro || 0)) > 0
  );

  const conflicts = detectImmoSyncConflicts(nonImmoItems, {
    hasAssetToSync,
    hasDebtToSync,
  });

  if (conflicts.length > 0) {
    return {
      items: nonImmoItems,
      conflicts,
      pausedByConflict: true,
      syncedAssetTotalEuro: 0,
      syncedDebtTotalEuro: 0,
      syncedEquityTotalEuro: 0,
    };
  }

  const generated: WealthItem[] = [];
  let assetTotal = 0;
  let debtTotal = 0;

  for (const prop of activeProps) {
    const val = Math.max(0, Math.round(prop.marketValueEuro || 0));
    const debt = Math.max(0, Math.round(prop.remainingDebtEuro || 0));
    const cleanName = prop.name.trim() || 'Immobilie';

    if (val > 0) {
      const assetId = `${IMMO_SYNC_ASSET_PREFIX}${prop.id}`;
      const prev = prevSyncById.get(assetId);
      const keepOverride = Boolean(prev?.userExpectedReturnOverride);
      generated.push({
        id: assetId,
        name: cleanName,
        group: 'immobilie',
        amount: val,
        expectedReturn: keepOverride
          ? prev!.expectedReturn
          : Math.round(clamp(prop.appreciationPct ?? 1.5, -20, 25) * 100) / 100,
        color: '#8c6d53',
        note: prop.note
          ? `06 Immobilie · ${prop.note}`
          : 'Live aus 06 Immobilie (Verkehrswert)',
        ...(keepOverride ? { userExpectedReturnOverride: true } : {}),
      });
      assetTotal += val;
    }

    if (debt > 0) {
      const debtId = `${IMMO_SYNC_DEBT_PREFIX}${prop.id}`;
      const prev = prevSyncById.get(debtId);
      const keepOverride = Boolean(prev?.userExpectedReturnOverride);
      generated.push({
        id: debtId,
        name: `Restschuld · ${cleanName}`,
        group: 'schuld',
        amount: debt,
        expectedReturn: keepOverride
          ? prev!.expectedReturn
          : Math.round(clamp(prop.debtInterestPct ?? 3.5, 0, 25) * 100) / 100,
        color: '#c96a61',
        note: 'Live aus 06 Immobilie (Restschuld)',
        ...(keepOverride ? { userExpectedReturnOverride: true } : {}),
      });
      debtTotal += debt;
    }
  }

  return {
    items: [...nonImmoItems, ...generated],
    conflicts: [],
    pausedByConflict: false,
    syncedAssetTotalEuro: assetTotal,
    syncedDebtTotalEuro: debtTotal,
    syncedEquityTotalEuro: assetTotal - debtTotal,
  };
}

export function stripImmoSyncedItems(items: readonly WealthItem[]): WealthItem[] {
  return items.filter((it) => !isImmoSyncedWealthItem(it));
}

export function removeConflictingManualImmoItems(
  items: readonly WealthItem[],
  conflictIds: readonly string[]
): WealthItem[] {
  const drop = new Set(conflictIds);
  return items.filter((it) => !drop.has(it.id));
}
