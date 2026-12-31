import { getLocalTodayIso } from './dateUtils';
import { isValidOwnedPropertiesBackupField } from './realEstateSync';

export const BACKUP_APP_ID = 'yagibasan-finanz-dashboard';
export const BACKUP_FORMAT_VERSION = 2;
export const BACKUP_UNDO_SESSION_KEY = 'yc_backup_undo_v1';

export interface BackupPayload<TState> {
  app: typeof BACKUP_APP_ID;
  version: number;
  exportedAt: string;
  state: TState;
}

export interface BackupPreviewInfo<TState> {
  exportedAt: string | null;
  profileName: string;
  accountsCount: number;
  positionsCount: number;
  snapshotsCount: number;
  wealthSnapshotsCount: number;
  tradeEventsCount: number;
  checklistDone: number;
  checklistTotal: number;
  sanitizedState: TState;
}

export type BackupParseResult<TState> =
  | { ok: true; preview: BackupPreviewInfo<TState> }
  | { ok: false; message: string };

export interface BackupStatusMeta {
  hasBackup: boolean;
  formattedDate: string | null;
  daysSince: number | null;
  isStale30: boolean;
  isOverdue90: boolean;
  label: string;
  hint: string | null;
}

export function formatBackupDateDE(iso: string): string {
  const datePart = iso.slice(0, 10);
  const parts = datePart.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

export function getDaysSinceIso(isoDate: string | null | undefined): number | null {
  if (!isoDate || isoDate.length < 10) return null;
  const parsed = Date.parse(`${isoDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed)) return null;
  const today = Date.parse(`${getLocalTodayIso()}T00:00:00`);
  return Math.max(0, Math.floor((today - parsed) / (1000 * 60 * 60 * 24)));
}

export function getBackupStatusMeta(
  lastBackupDate: string | null | undefined,
  hasUserData: boolean
): BackupStatusMeta {
  if (!lastBackupDate || lastBackupDate.length < 10) {
    return {
      hasBackup: false,
      formattedDate: null,
      daysSince: null,
      isStale30: false,
      isOverdue90: false,
      label: 'Noch kein Backup erstellt!',
      hint: hasUserData
        ? 'Sichere deinen Stand regelmäßig als lokale JSON-Datei.'
        : null,
    };
  }
  const formatted = formatBackupDateDE(lastBackupDate);
  const days = getDaysSinceIso(lastBackupDate);
  const isStale30 = hasUserData && days !== null && days > 30;
  const isOverdue90 = days !== null && days > 90;
  return {
    hasBackup: true,
    formattedDate: formatted,
    daysSince: days,
    isStale30,
    isOverdue90,
    label: `Letztes Backup: ${formatted}`,
    hint: isStale30
      ? `Deine letzte Sicherung liegt ${days} Tage zurück — Zeit für ein frisches Backup.`
      : null,
  };
}

/** Erzeugt die JSON-Backup-Datei (exakt bestehendes Format) und startet den Download. */
export function downloadBackupJson<TState extends { lastBackupDate?: string | null }>(
  state: TState,
  todayIso: string = getLocalTodayIso()
): { filename: string; exportedAt: string; todayIso: string } {
  const exportedAt = new Date().toISOString();
  const nextState: TState = {
    ...state,
    lastBackupDate: todayIso,
  };
  const payload: BackupPayload<TState> = {
    app: BACKUP_APP_ID,
    version: BACKUP_FORMAT_VERSION,
    exportedAt,
    state: nextState,
  };
  const filename = `yagibasan-finanz-dashboard-${todayIso}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { filename, exportedAt, todayIso };
}

function hasInvalidNumericStrings(raw: unknown, depth = 0): boolean {
  if (depth > 8 || raw === null || raw === undefined) return false;
  if (typeof raw === 'number') return !Number.isFinite(raw);
  if (Array.isArray(raw)) {
    for (let i = 0; i < raw.length; i += 1) {
      if (hasInvalidNumericStrings(raw[i], depth + 1)) return true;
    }
    return false;
  }
  if (typeof raw === 'object') {
    const vals = Object.values(raw as Record<string, unknown>);
    for (let i = 0; i < vals.length; i += 1) {
      if (hasInvalidNumericStrings(vals[i], depth + 1)) return true;
    }
  }
  return false;
}

/** Strenge Validierung + Vorschau-Extraktion, bevor bestehende Daten überschrieben werden. */
export function parseAndPreviewBackup<TState>(
  rawJson: string,
  sanitizeFn: (raw: unknown) => TState,
  checklistTotal = 16
): BackupParseResult<TState> {
  if (!rawJson || !rawJson.trim()) {
    return { ok: false, message: 'Die ausgewählte Datei ist leer.' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      ok: false,
      message: 'Datei konnte nicht gelesen werden (ungültiges JSON-Format).',
    };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      message: 'Ungültige JSON-Datei: kein gültiges Backup-Objekt gefunden.',
    };
  }
  if (hasInvalidNumericStrings(parsed)) {
    return {
      ok: false,
      message: 'Ungültige Zahlenwerte im Backup erkannt. Keine Daten verändert.',
    };
  }

  const wrapper = parsed as {
    app?: unknown;
    version?: unknown;
    exportedAt?: unknown;
    state?: unknown;
  };
  const isWrapped =
    wrapper.app === BACKUP_APP_ID &&
    wrapper.state &&
    typeof wrapper.state === 'object' &&
    !Array.isArray(wrapper.state);
  const candidate = isWrapped ? wrapper.state : parsed;
  const candObj = candidate as Record<string, unknown>;

  const hasValidFields =
    typeof candObj.monthlyNet === 'number' ||
    typeof candObj.monthlySavings === 'number' ||
    Array.isArray(candObj.wealthItems) ||
    Boolean(candObj.portfolioState && typeof candObj.portfolioState === 'object');
  if (!hasValidFields) {
    return {
      ok: false,
      message:
        'Diese Datei entspricht nicht dem Yagibasan-Finanz-Dashboard-Format. Keine Daten verändert.',
    };
  }

  if (
    candObj.portfolioState !== undefined &&
    (typeof candObj.portfolioState !== 'object' ||
      candObj.portfolioState === null ||
      Array.isArray(candObj.portfolioState))
  ) {
    return {
      ok: false,
      message: 'Beschädigte Depot-Struktur in der Backup-Datei. Keine Daten verändert.',
    };
  }

  if (
    candObj.vpEtfOverrides !== undefined &&
    (typeof candObj.vpEtfOverrides !== 'object' ||
      candObj.vpEtfOverrides === null ||
      Array.isArray(candObj.vpEtfOverrides))
  ) {
    return {
      ok: false,
      message:
        'Beschädigte ETF-Vorabpauschale-Werte in der Backup-Datei. Keine Daten verändert.',
    };
  }

  if (
    candObj.vpAccountFsaByYear !== undefined &&
    (typeof candObj.vpAccountFsaByYear !== 'object' ||
      candObj.vpAccountFsaByYear === null ||
      Array.isArray(candObj.vpAccountFsaByYear))
  ) {
    return {
      ok: false,
      message:
        'Beschädigte Bank-Freistellungsaufträge in der Backup-Datei. Keine Daten verändert.',
    };
  }

  if (!isValidOwnedPropertiesBackupField(candObj.ownedProperties)) {
    return {
      ok: false,
      message:
        'Beschädigte Bestandsimmobilien in der Backup-Datei. Keine Daten verändert.',
    };
  }

  if (
    candObj.immoSyncEnabled !== undefined &&
    typeof candObj.immoSyncEnabled !== 'boolean'
  ) {
    return {
      ok: false,
      message:
        'Ungültiges Immobilien-Sync-Flag in der Backup-Datei. Keine Daten verändert.',
    };
  }

  if (
    candObj.section23InputMode !== undefined &&
    candObj.section23InputMode !== 'manual' &&
    candObj.section23InputMode !== 'depot'
  ) {
    return {
      ok: false,
      message:
        'Ungültiger §-23-Modus in der Backup-Datei. Keine Daten verändert.',
    };
  }

  if (
    candObj.section23TaxYear !== undefined &&
    (typeof candObj.section23TaxYear !== 'number' ||
      !Number.isInteger(candObj.section23TaxYear) ||
      candObj.section23TaxYear < 2010 ||
      candObj.section23TaxYear > 2100)
  ) {
    return {
      ok: false,
      message:
        'Ungültiges §-23-Steuerjahr in der Backup-Datei. Keine Daten verändert.',
    };
  }

  // Optionale Prüfung des Transaktions-Ledgers: fehlendes Feld = gültiges Alt-Backup (wird migriert!),
  // vorhandenes aber beschädigtes Feld = sauber ablehnen.
  if (candObj.portfolioState && typeof candObj.portfolioState === 'object') {
    const rawPort = candObj.portfolioState as Record<string, unknown>;
    if (rawPort.transactions !== undefined) {
      if (!Array.isArray(rawPort.transactions)) {
        return {
          ok: false,
          message:
            'Beschädigte Transaktions-Historie in der Backup-Datei. Keine Daten verändert.',
        };
      }
      const allowedTxTypes = new Set([
        'buy',
        'savings_plan',
        'sell',
        'dividend',
        'split',
        'transfer_in',
        'transfer_out',
      ]);
      const isoRe = /^\d{4}-\d{2}-\d{2}$/;
      for (let i = 0; i < rawPort.transactions.length; i += 1) {
        const tx = rawPort.transactions[i];
        if (!tx || typeof tx !== 'object' || Array.isArray(tx)) {
          return {
            ok: false,
            message:
              'Ungültiger Buchungseintrag in der Backup-Datei. Keine Daten verändert.',
          };
        }
        const txObj = tx as Record<string, unknown>;
        if (
          typeof txObj.id !== 'string' ||
          !txObj.id.trim() ||
          typeof txObj.positionId !== 'string' ||
          !txObj.positionId.trim() ||
          typeof txObj.type !== 'string' ||
          !allowedTxTypes.has(txObj.type) ||
          typeof txObj.date !== 'string' ||
          !isoRe.test(txObj.date) ||
          typeof txObj.quantity !== 'number' ||
          !Number.isFinite(txObj.quantity) ||
          txObj.quantity < 0
        ) {
          return {
            ok: false,
            message:
              'Fehlerhafte Buchungsfelder in der Backup-Datei erkannt. Keine Daten verändert.',
          };
        }
      }
    }
    if (
      rawPort.savingsPlans !== undefined &&
      !Array.isArray(rawPort.savingsPlans)
    ) {
      return {
        ok: false,
        message:
          'Beschädigte Sparplan-Vorlagen in der Backup-Datei. Keine Daten verändert.',
      };
    }
  }

  let sanitizedState: TState;
  try {
    sanitizedState = sanitizeFn(candidate);
  } catch {
    return {
      ok: false,
      message: 'Backup konnte nicht sicher verarbeitet werden. Keine Daten verändert.',
    };
  }

  const st = sanitizedState as Record<string, unknown>;
  const port =
    st.portfolioState && typeof st.portfolioState === 'object'
      ? (st.portfolioState as Record<string, unknown>)
      : {};
  const accounts = Array.isArray(port.accounts) ? port.accounts : [];
  const positions = Array.isArray(port.positions) ? port.positions : [];
  const portfolioSnaps = Array.isArray(port.portfolioSnapshots)
    ? port.portfolioSnapshots
    : [];
  const wealthSnaps = Array.isArray(st.snapshots) ? st.snapshots : [];
  const transactions = Array.isArray(port.transactions) ? port.transactions : [];
  const tradeEvents = Array.isArray(port.tradeEvents) ? port.tradeEvents : [];

  const checklistObj =
    st.moduleChecked &&
    typeof st.moduleChecked === 'object' &&
    !Array.isArray(st.moduleChecked)
      ? (st.moduleChecked as Record<string, unknown>)
      : st.checklist16 &&
          typeof st.checklist16 === 'object' &&
          !Array.isArray(st.checklist16)
        ? (st.checklist16 as Record<string, unknown>)
        : st.modulesChecklist &&
            typeof st.modulesChecklist === 'object' &&
            !Array.isArray(st.modulesChecklist)
          ? (st.modulesChecklist as Record<string, unknown>)
          : null;
  let checklistDone = 0;
  if (checklistObj) {
    checklistDone = Object.values(checklistObj).filter((v) => v === true).length;
  }

  const exportedAt =
    isWrapped && typeof wrapper.exportedAt === 'string' && !Number.isNaN(Date.parse(wrapper.exportedAt))
      ? wrapper.exportedAt
      : typeof st.updatedAt === 'string'
        ? st.updatedAt
        : null;

  const profileName =
    typeof st.name === 'string' && st.name.trim()
      ? st.name.trim()
      : typeof st.userName === 'string' && st.userName.trim()
        ? st.userName.trim()
        : '';

  return {
    ok: true,
    preview: {
      exportedAt,
      profileName,
      accountsCount: accounts.length,
      positionsCount: positions.length,
      snapshotsCount: portfolioSnaps.length,
      wealthSnapshotsCount: wealthSnaps.length,
      tradeEventsCount:
        transactions.length > 0 ? transactions.length : tradeEvents.length,
      checklistDone,
      checklistTotal,
      sanitizedState,
    },
  };
}

export function saveBackupUndoState<TState>(state: TState): void {
  try {
    window.sessionStorage.setItem(BACKUP_UNDO_SESSION_KEY, JSON.stringify(state));
  } catch {
    // sessionStorage quota fallback
  }
}

export function readAndClearBackupUndoState<TState>(
  sanitizeFn: (raw: unknown) => TState
): TState | null {
  try {
    const raw = window.sessionStorage.getItem(BACKUP_UNDO_SESSION_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(BACKUP_UNDO_SESSION_KEY);
    return sanitizeFn(JSON.parse(raw));
  } catch {
    return null;
  }
}
