import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  ChevronDown,
  FileText,
  Heart,
  Info,
  Printer,
  ShieldAlert,
  Loader2,
} from 'lucide-react';
import {
  SURFACE_DATA,
  SURFACE_LEDGER,
  STATUS_CAUTION,
  STATUS_HINT,
  STATUS_POSITIVE,
} from './dashboardTheme';
import { InfoTooltip } from './InfoTooltip';
import { CompactWarningBanner } from './CompactWarningBanner';
import { getLocalTodayIso } from './dateUtils';
import { buildExportFileBaseName } from './exports/exportHelpers';
import { exportPortalToPdf, formatPdfExportErrorToast } from './exports/pdfGenerator';
import type { PdfProgress } from './exports/pdfGenerator';
import { ICS_MIME, exportBlobCrossPlatform } from '../utils/mobileExport';
import { PrintEmergencyFolder } from './exports/PrintEmergencyFolder';

export type EmergencyFolderStatus = 'open' | 'wip' | 'done';

export interface EmergencyFolderEntry {
  id: string;
  label: string;
  done: boolean;
  note: string;
  status?: EmergencyFolderStatus;
  location?: string;
  contact?: string;
  lastChecked?: string;
}

export interface EmergencyAreaMeta {
  id: string;
  num: string;
  label: string;
  subtitle: string;
  locationPlaceholder: string;
  contactPlaceholder: string;
}

export const EMERGENCY_AREA_META: readonly EmergencyAreaMeta[] = [
  {
    id: 'ef-bank',
    num: '01',
    label: 'Girokonten & Tagesgeld (Notgroschen)',
    subtitle: 'Kontoführende Banken, Gemeinschaftskonten & Notgroschen-Tagesgeld',
    locationPlaceholder: 'z. B. Ordner „Banken“, Fach 1',
    contactPlaceholder: 'z. B. Partnerin / Hausbank',
  },
  {
    id: 'ef-broker',
    num: '02',
    label: 'Wertpapier-Depots & Broker',
    subtitle: 'ETF-Sparpläne, Einzelaktien-Depots, Verrechnungskonten & Freistellungsaufträge',
    locationPlaceholder: 'z. B. Ordner „Investments“, Depot-Liste',
    contactPlaceholder: 'z. B. Direktbank / Ehepartner',
  },
  {
    id: 'ef-crypto',
    num: '03',
    label: 'Krypto / Hardware-Wallet',
    subtitle: 'Nur Aufbewahrungsort der Anleitung & Exchange – niemals Seed oder PIN eintragen!',
    locationPlaceholder: 'z. B. Bankschließfach (kein Seed hier!)',
    contactPlaceholder: 'z. B. Vertrauensperson (Vollmacht)',
  },
  {
    id: 'ef-ins',
    num: '04',
    label: 'Wichtige Versicherungen & Verträge',
    subtitle: 'Risiko-LV, Berufsunfähigkeit (BU), Privathaftpflicht, Kranken- & Renten-Policen',
    locationPlaceholder: 'z. B. Versicherungsordner, Regal rechts',
    contactPlaceholder: 'z. B. Makler / Gesellschaften',
  },
  {
    id: 'ef-poa',
    num: '05',
    label: 'Vorsorgevollmacht & Patientenverfügung',
    subtitle: 'Inkl. Betreuungsverfügung – sichert Handlungsfähigkeit bei Unfall oder Krankheit',
    locationPlaceholder: 'z. B. Original im Notfall-Ordner',
    contactPlaceholder: 'z. B. Bevollmächtigte & Hausarzt',
  },
  {
    id: 'ef-will',
    num: '06',
    label: 'Testament / Nachlass-Regelung',
    subtitle: 'Handschriftlich (mit Ort, Datum, Unterschrift) oder notariell – inkl. Zentrales Testamentsregister',
    locationPlaceholder: 'z. B. Amtsgericht / Notariat',
    contactPlaceholder: 'z. B. Notariat / Nachlassgericht',
  },
  {
    id: 'ef-contact',
    num: '07',
    label: 'Vertrauensperson / Notfall-Kontakt',
    subtitle: 'Wer soll im Ernstfall zuerst informiert werden und kennt den Standort dieses Ordners?',
    locationPlaceholder: 'z. B. Zweitschlüssel & Ordner bekannt',
    contactPlaceholder: 'z. B. Name, Beziehung, Telefon',
  },
  {
    id: 'ef-digital',
    num: '08',
    label: 'Digitaler Nachlass',
    subtitle: 'Passwort-Manager-Notfallzugang, Apple-/Google-Nachlasskontakt, Haupt-E-Mail & Abos',
    locationPlaceholder: 'z. B. Notfall-Kit im Tresor',
    contactPlaceholder: 'z. B. Digitaler Nachlasskontakt',
  },
  {
    id: 'ef-property',
    num: '09',
    label: 'Immobilie, Mietvertrag, Schließfach & Kfz',
    subtitle: 'Grundbuchauszug, Miet-/Kreditverträge, Ersatzschlüssel, Fahrzeugbrief (Zulassungsbesch. II) & Schließfach',
    locationPlaceholder: 'z. B. Ordner „Wohnen & Kfz“',
    contactPlaceholder: 'z. B. Hausverwaltung / Bank',
  },
  {
    id: 'ef-tax',
    num: '10',
    label: 'Steuer, Daueraufträge & Vollmacht über den Tod hinaus',
    subtitle: 'Steuer-ID, Steuerberatung, laufende Fixkosten-Daueraufträge & transmortale Bankvollmacht',
    locationPlaceholder: 'z. B. Steuer-Ordner + Bankvollmacht',
    contactPlaceholder: 'z. B. Steuerkanzlei / Vollmacht',
  },
];

export const DEFAULT_EMERGENCY_FOLDER: EmergencyFolderEntry[] =
  EMERGENCY_AREA_META.map((m) => ({
    id: m.id,
    label: m.label,
    done: false,
    note: '',
    status: 'open',
    location: '',
    contact: '',
    lastChecked: '',
  }));

/** Abwärtskompatible Migration: behält alle bestehenden 7 Einträge (done & note) 1:1 bei und ergänzt auf 10 Bereiche */
export const migrateEmergencyFolder = (
  rawFolder: unknown,
  fallbackAlt?: unknown
): EmergencyFolderEntry[] => {
  const source = Array.isArray(rawFolder)
    ? rawFolder
    : Array.isArray(fallbackAlt)
      ? fallbackAlt
      : null;

  if (!source) {
    return DEFAULT_EMERGENCY_FOLDER.map((item) => ({ ...item }));
  }

  return DEFAULT_EMERGENCY_FOLDER.map((def) => {
    const found = source.find(
      (it): it is Partial<EmergencyFolderEntry> =>
        Boolean(it) && typeof it === 'object' && (it as { id?: unknown }).id === def.id
    );
    if (!found) return { ...def };

    const migratedLocation =
      typeof found.location === 'string' && found.location.length > 0
        ? found.location
        : typeof found.note === 'string'
          ? found.note
          : '';

    const migratedStatus: EmergencyFolderStatus =
      found.status === 'open' || found.status === 'wip' || found.status === 'done'
        ? found.status
        : found.done === true
          ? 'done'
          : 'open';

    const migratedDone = migratedStatus === 'done';

    return {
      id: def.id,
      label: def.label,
      done: migratedDone,
      note: migratedLocation,
      status: migratedStatus,
      location: migratedLocation,
      contact: typeof found.contact === 'string' ? found.contact : '',
      lastChecked:
        typeof found.lastChecked === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(found.lastChecked)
          ? found.lastChecked
          : '',
    };
  });
};

/** Prüft lokal per Regex auf versehentlich eingetippte Passwörter, PINs oder Seed-Phrasen */
export const detectSensitiveSecret = (
  rawText: string,
  options?: { checkSeedWordList?: boolean }
): boolean => {
  if (!rawText || rawText.trim().length < 4) return false;
  const text = rawText.trim();
  const checkSeedWordList = options?.checkSeedWordList ?? true;

  // 1. Explizite Schlüsselwörter gefolgt von Doppelpunkt oder Gleichheitszeichen (z. B. "seed: eins zwei", "pin: 1234", "passwort: abc")
  if (
    /\b(passwort|password|kennwort|passphrase|pin|puk|seed|seed[-\s]?phrase|mnemonic|recovery[-\s]?phrase|private[-\s]?key|geheimzahl)\s*[:=]\s*\S+/i.test(
      text
    )
  ) {
    return true;
  }

  // 2. PIN / PUK direkt mit 4–8 Ziffern (z. B. "PIN 4829")
  if (/\b(pin|puk|geheimzahl)\s+\d{4,8}\b/i.test(text)) {
    return true;
  }

  // 3. >= 12 einzelne englische/kleingeschriebene Wörter am Stück (typische 12/24-Wort BIP-39 Seed-Phrase)
  //    Im Freitext des Familienbriefs deaktiviert, damit normaler kleingeschriebener Fließtext keinen Fehlalarm auslöst.
  if (
    checkSeedWordList &&
    /(?:^|\s)[a-z]{3,10}(?:\s+[a-z]{3,10}){11,}(?:$|\s)/.test(text)
  ) {
    return true;
  }

  // 4. 64-stelliger Hex-Private-Key
  if (/\b(0x)?[a-fA-F0-9]{64}\b/.test(text)) {
    return true;
  }

  return false;
};

const formatEuro = (value: number): string =>
  new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(Math.round(value));

const formatDateDE = (iso: string): string => {
  if (!iso) return '—';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
};

export interface EmergencyFolderCardProps {
  entries: EmergencyFolderEntry[];
  onChangeEntries: (next: EmergencyFolderEntry[]) => void;
  ownerName: string;
  onChangeOwnerName: (next: string) => void;
  emergencyDate: string;
  onChangeEmergencyDate: (next: string) => void;
  familyLetterWhy: string;
  familyLetterWishes: string;
  familyLetterTrustedHelp: string;
  printIncludeLetter: boolean;
  onPatchLetter: (patch: {
    legacyFamilyLetterWhy?: string;
    legacyFamilyLetterWishes?: string;
    legacyFamilyLetterTrustedHelp?: string;
    legacyPrintIncludeLetter?: boolean;
  }) => void;
  fundamentName: string;
  fundamentLiquidEuro: number;
  fundamentSecuritiesEuro: number;
  fundamentCryptoEuro: number;
  fundamentDebtsEuro: number;
}

const STATUS_OPTIONS: readonly {
  id: EmergencyFolderStatus;
  label: string;
}[] = [
  { id: 'open', label: 'Offen' },
  { id: 'wip', label: 'In Arbeit' },
  { id: 'done', label: 'Erledigt' },
];

const autoGrowTextarea = (el: HTMLTextAreaElement) => {
  el.style.height = 'auto';
  el.style.height = `${Math.max(84, el.scrollHeight)}px`;
};

export const EmergencyFolderCard: React.FC<EmergencyFolderCardProps> = ({
  entries,
  onChangeEntries,
  ownerName,
  onChangeOwnerName,
  emergencyDate,
  onChangeEmergencyDate,
  familyLetterWhy,
  familyLetterWishes,
  familyLetterTrustedHelp,
  printIncludeLetter,
  onPatchLetter,
  fundamentName,
  fundamentLiquidEuro,
  fundamentSecuritiesEuro,
  fundamentCryptoEuro,
  fundamentDebtsEuro,
}) => {
  const [openAreaId, setOpenAreaId] = useState<string | null>(() =>
    typeof window !== 'undefined' && window.innerWidth >= 1024 ? 'ef-bank' : null
  );
  const [isLetterOpen, setIsLetterOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [isSpouseHintOpenMobile, setIsSpouseHintOpenMobile] = useState<boolean>(false);
  const [icsFeedback, setIcsFeedback] = useState<boolean>(false);
  const [pdfProgress, setPdfProgress] = useState<PdfProgress | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setIsLetterOpen(true);
      } else {
        setOpenAreaId(null);
        setIsLetterOpen(false);
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const normalizedEntries = useMemo(
    () => migrateEmergencyFolder(entries),
    [entries]
  );

  const doneCount = normalizedEntries.filter((e) => e.done).length;
  const wipCount = normalizedEntries.filter((e) => e.status === 'wip').length;
  const totalCount = normalizedEntries.length;
  const progressPct =
    totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const todayIso = getLocalTodayIso();
  const effectiveOwner = ownerName.trim() || fundamentName.trim();
  const effectiveDate = emergencyDate || todayIso;

  // Prüfe live alle Notiz-/Ort-/Kontaktfelder + Familienbrief auf sensible Muster
  const flaggedIds = useMemo(() => {
    const ids = new Set<string>();
    for (const item of normalizedEntries) {
      if (
        detectSensitiveSecret(item.location ?? '') ||
        detectSensitiveSecret(item.contact ?? '') ||
        detectSensitiveSecret(item.note ?? '')
      ) {
        ids.add(item.id);
      }
    }
    return ids;
  }, [normalizedEntries]);

  const isLetterFlagged = useMemo(
    () =>
      detectSensitiveSecret(familyLetterWhy, { checkSeedWordList: false }) ||
      detectSensitiveSecret(familyLetterWishes, { checkSeedWordList: false }) ||
      detectSensitiveSecret(familyLetterTrustedHelp, { checkSeedWordList: false }),
    [familyLetterWhy, familyLetterWishes, familyLetterTrustedHelp]
  );

  const hasSensitiveWarning = flaggedIds.size > 0 || isLetterFlagged;

  const updateEntry = (
    id: string,
    patch: Partial<
      Pick<EmergencyFolderEntry, 'status' | 'location' | 'contact' | 'lastChecked'>
    >
  ) => {
    const next = normalizedEntries.map((item) => {
      if (item.id !== id) return item;
      const nextStatus: EmergencyFolderStatus =
        patch.status ?? item.status ?? (item.done ? 'done' : 'open');
      const nextLocation =
        patch.location !== undefined
          ? patch.location
          : item.location ?? item.note ?? '';
      const nextContact =
        patch.contact !== undefined ? patch.contact : item.contact ?? '';
      let nextLastChecked =
        patch.lastChecked !== undefined
          ? patch.lastChecked
          : item.lastChecked ?? '';

      if (nextStatus === 'done' && !nextLastChecked) {
        nextLastChecked = todayIso;
      }

      return {
        ...item,
        status: nextStatus,
        done: nextStatus === 'done',
        location: nextLocation,
        note: nextLocation,
        contact: nextContact,
        lastChecked: nextLastChecked,
      };
    });
    onChangeEntries(next);
  };

  const getMobileAreaContext = (id: string): string => {
    switch (id) {
      case 'ef-bank':
        return `Banken & Notgroschen · ${formatEuro(fundamentLiquidEuro)} liquide`;
      case 'ef-broker':
        return `Depots & Sparpläne · ${formatEuro(fundamentSecuritiesEuro)} ETF/Aktien`;
      case 'ef-crypto':
        return `Wallets & Seed-Standort · ${formatEuro(fundamentCryptoEuro)} Krypto`;
      case 'ef-ins':
        return 'Risiko-LV, BU, Haftpflicht & Co.';
      case 'ef-poa':
        return 'Vorsorgevollmacht & Patientenverfügung';
      case 'ef-will':
        return 'Testament & Nachlass-Regelung';
      case 'ef-contact':
        return 'Vertrauensperson & Notfall-Kontakt';
      case 'ef-digital':
        return 'Passwort-Manager & Konten';
      case 'ef-property':
        return fundamentDebtsEuro > 0
          ? `Grundbuch, Mietvertrag & Kfz · ${formatEuro(fundamentDebtsEuro)} Kredite`
          : 'Grundbuch, Mietvertrag, Schließfach & Kfz';
      case 'ef-tax':
        return 'Steuer-ID, Daueraufträge & Vollmachten';
      default:
        return '';
    }
  };

  const getFundamentBadge = (id: string): string | null => {
    if (id === 'ef-bank') {
      return `Im Fundament: ${formatEuro(fundamentLiquidEuro)} liquide`;
    }
    if (id === 'ef-broker') {
      return `Im Fundament: ${formatEuro(fundamentSecuritiesEuro)} ETF/Aktien`;
    }
    if (id === 'ef-crypto') {
      return `Im Fundament: ${formatEuro(fundamentCryptoEuro)} Krypto`;
    }
    if (id === 'ef-property' && fundamentDebtsEuro > 0) {
      return `Im Fundament: ${formatEuro(fundamentDebtsEuro)} Kredite`;
    }
    return null;
  };

  // --- Echter A4-Notfall-Ordner-PDF-Export (Desktop, iOS & Android) ---
  const handlePrintEmergencyFolder = async () => {
    if (pdfProgress !== null) return;
    setPdfError(null);
    setPdfProgress({ current: 1, total: 1 });
    try {
      await exportPortalToPdf({
        mode: 'emergency',
        baseName: buildExportFileBaseName('Notfall-Ordner', effectiveOwner, effectiveDate),
        titleLabel: 'Notfall-Ordner & Begleitbrief',
        onProgress: (p) => setPdfProgress(p),
      });
    } catch (err) {
      console.error('[PDF-Export] Notfall-Ordner fehlgeschlagen:', err);
      setPdfError(formatPdfExportErrorToast(err));
    } finally {
      setPdfProgress(null);
    }
  };

  // --- Lokaler .ics-Kalenderexport (1x/Jahr am 1. November) ---
  const handleExportAnnualIcs = () => {
    if (typeof document === 'undefined') return;
    const now = new Date();
    const curYear = now.getFullYear();
    const novFirstThisYear = new Date(curYear, 10, 1);
    const startYear = now > novFirstThisYear ? curYear + 1 : curYear;
    const dtStamp = now.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

    const icsLines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Yagibasan Capital//Notfall-Ordner Jahrescheck//DE',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:yc-legacy-folder-check-${startYear}@yagibasan-capital.local`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;VALUE=DATE:${startYear}1101`,
      `DTEND;VALUE=DATE:${startYear}1102`,
      'RRULE:FREQ=YEARLY;BYMONTH=11;BYMONTHDAY=1',
      'SUMMARY:Notfall-Ordner & Vollmachten prüfen (Yagibasan Capital)',
      'DESCRIPTION:Jährlicher 15-Minuten-Check der 10 Bereiche im Notfall-Ordner: Sind Konten\\, Depots\\, Krypto-Aufbewahrungsort\\, Versicherungen\\, Vorsorgevollmacht\\, Testament und Vertrauensperson noch aktuell? (Niemals Passwörter oder Seeds eintragen!)',
      'END:VEVENT',
      'END:VCALENDAR',
    ];

    const blob = new Blob([icsLines.join('\r\n')], {
      type: ICS_MIME,
    });
    void exportBlobCrossPlatform({
      blob,
      filename: 'yagibasan-notfall-ordner-pruefung.ics',
      mimeType: ICS_MIME,
      kind: 'ics',
      titleLabel: 'Jährliche Prüfung (.ics)',
      elapsedMs: 0,
    });

    setIcsFeedback(true);
    window.setTimeout(() => setIcsFeedback(false), 3000);
  };

  const trustedPersonEntry = normalizedEntries.find((e) => e.id === 'ef-contact');
  const trustedPersonDisplay =
    trustedPersonEntry?.contact?.trim() ||
    trustedPersonEntry?.location?.trim() ||
    '';

  const filledLetterFieldsCount = [
    familyLetterWhy.trim(),
    familyLetterWishes.trim(),
    familyLetterTrustedHelp.trim(),
  ].filter(Boolean).length;

  return (
    <>
      <div
        id="notfall-ordner-card"
        className={`wb-card wb-print-cert scroll-mt-24 ${SURFACE_LEDGER} border-[#e0937a]/[0.28] p-4 sm:p-5 lg:p-6 space-y-4 lg:space-y-5`}
      >
        {/* Prominenter Aktions-Header */}
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3.5 lg:gap-4 border-b border-white/10 pb-4">
          <div className="space-y-1 min-w-0">
            <p className="wb-print-accent text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
              <span className="lg:hidden">A4-Deckblatt · 100&nbsp;% lokal</span>
              <span className="hidden lg:inline">A4-Deckblatt für den Ernstfall · 100&nbsp;% lokal im Browser</span>
            </p>
            <h3 className="wb-print-ink font-serif-elegant text-xl sm:text-2xl font-semibold text-[#efe7dd]">
              „Falls mir morgen etwas passiert“-Ordner
            </h3>
            <p className="wb-print-muted text-xs text-[#efe7dd]/65 max-w-2xl">
              Dokumentiere für deine Familie ruhig, <strong>wo</strong> Unterlagen liegen und{' '}
              <strong>wer</strong> zuständig ist – druckbar zum Abheften und Unterschreiben.
            </p>
          </div>

          <div className="wb-no-print grid grid-cols-2 lg:flex lg:flex-wrap items-center gap-2 shrink-0 w-full lg:w-auto">
            <button
              type="button"
              onClick={handlePrintEmergencyFolder}
              disabled={pdfProgress !== null}
              aria-label="Notfall-Ordner drucken / PDF"
              title="Notfall-Ordner als PDF speichern"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#e0937a]/55 bg-[#e0937a]/[0.16] px-3 lg:px-3.5 py-2 text-xs font-semibold text-[#efe7dd] hover:bg-[#e0937a] hover:text-[#141414] transition cursor-pointer whitespace-nowrap disabled:opacity-65 disabled:cursor-wait"
            >
              {pdfProgress !== null ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                  <span>
                    {pdfProgress.total > 1
                      ? `PDF (${pdfProgress.current}/${pdfProgress.total}) …`
                      : 'PDF wird erstellt …'}
                  </span>
                </>
              ) : (
                <>
                  <Printer className="h-3.5 w-3.5 shrink-0" />
                  <span className="lg:hidden">PDF drucken</span>
                  <span className="hidden lg:inline">Notfall-Ordner drucken / PDF</span>
                </>
              )}
            </button>
            {pdfError && (
              <p className="col-span-2 text-[11px] text-[#e07a70]">{pdfError}</p>
            )}

            <button
              type="button"
              onClick={handleExportAnnualIcs}
              aria-label="Jährliche Prüfung (.ics)"
              title="Jährliche Prüfung (.ics)"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#0d0d0d] px-3 lg:px-3.5 py-2 text-xs font-medium text-[#efe7dd]/85 hover:border-[#e0937a]/45 hover:text-[#efe7dd] transition cursor-pointer whitespace-nowrap"
            >
              <Calendar className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
              <span className="lg:hidden">
                {icsFeedback ? 'Gespeichert ✓' : 'Termin (.ics)'}
              </span>
              <span className="hidden lg:inline">
                {icsFeedback ? 'Termin gespeichert ✓' : 'Jährliche Prüfung (.ics)'}
              </span>
            </button>
          </div>
        </div>

        {/* Eigentümer- & Datumszeile + Fortschrittsbalken {done} / 10 Bereiche erledigt */}
        <div className="wb-no-print rounded-2xl border border-white/[0.11] bg-[#181615] bg-gradient-to-b from-white/[0.025] to-transparent p-3.5 lg:p-4 space-y-3 lg:space-y-3.5">
          <div className="grid grid-cols-1 min-[375px]:grid-cols-2 lg:grid-cols-12 gap-2.5 lg:gap-3 items-end">
            <div className="lg:col-span-5 min-w-0">
              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="ef-owner-name"
                  className="text-[11px] font-medium text-[#efe7dd]/75"
                >
                  <span className="lg:hidden">Inhaber / Name</span>
                  <span className="hidden lg:inline">Inhaber / Name auf dem Deckblatt</span>
                </label>
                <InfoTooltip
                  title="Name auf dem A4-Deckblatt"
                  text="Wird oben und in der Unterschriftszeile des gedruckten Notfall-Ordners eingetragen (Standard: dein Name aus dem Fundament)."
                />
              </div>
              <input
                id="ef-owner-name"
                type="text"
                placeholder={fundamentName ? `z. B. ${fundamentName}` : 'Vor- und Nachname'}
                value={ownerName}
                onChange={(e) => onChangeOwnerName(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-3 text-sm text-[#efe7dd] placeholder:text-[#efe7dd]/35 outline-none focus:border-[#e0937a]"
              />
            </div>

            <div className="lg:col-span-3 min-w-0">
              <label
                htmlFor="ef-doc-date"
                className="block text-[11px] font-medium text-[#efe7dd]/75"
              >
                Stand / Datum
              </label>
              <input
                id="ef-doc-date"
                type="date"
                value={effectiveDate}
                onChange={(e) => onChangeEmergencyDate(e.target.value)}
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] px-2.5 lg:px-3 text-xs sm:text-sm text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
              />
            </div>

            <div className="min-[375px]:col-span-2 lg:col-span-4 lg:rounded-xl lg:border lg:border-white/10 lg:bg-[#0b0b0b] pt-1 lg:px-3.5 lg:py-2.5 space-y-1.5 tabular-nums">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[#efe7dd]">
                  {doneCount} / {totalCount} Bereiche erledigt
                </span>
                <span
                  className={`font-bold ${
                    progressPct === 100 ? STATUS_POSITIVE.text : 'text-[#e0937a]'
                  }`}
                >
                  {progressPct}&nbsp;%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#c07a63] via-[#e0937a] to-[#7ab093] transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              {wipCount > 0 && (
                <p className={`text-[10.5px] ${STATUS_HINT.text}`}>
                  Zusätzlich {wipCount} {wipCount === 1 ? 'Bereich' : 'Bereiche'} in Arbeit
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Strenger Sicherheitshinweis */}
        <CompactWarningBanner
          tone="hint"
          summary="Goldene Sicherheitsregel: niemals Passwörter / Seeds eintragen"
        >
          Trage hier{' '}
          <strong>niemals Passwörter, PINs, TANs oder Krypto-Seed-Phrasen</strong> ein! Notiere ausschließlich,{' '}
          <strong>wo</strong> die physischen Unterlagen liegen und <strong>wer</strong> im Ernstfall unterstützen soll.
        </CompactWarningBanner>

        {/* LIVE Seed-/Passwort-Wächter (Terrakotta-Warnbanner bei verdächtiger Eingabe) */}
        {hasSensitiveWarning && (
          <CompactWarningBanner
            tone="caution"
            summary="Verdächtige Eingabe: keine Passwörter, PINs oder Seeds"
          >
            Bitte niemals echte Passwörter, PINs oder Seed-Phrasen hier eintragen — nur den Aufbewahrungsort!
          </CompactWarningBanner>
        )}

        {/* 10 deutsche Praxis-Bereiche (Mobil: 1 ruhiger divide-y-Block, alle zu; Desktop: Karten) */}
        <div className="rounded-2xl border border-white/[0.09] bg-[#151413] divide-y divide-white/[0.07] lg:border-0 lg:bg-transparent lg:rounded-none lg:divide-y-0 lg:space-y-2.5">
          {EMERGENCY_AREA_META.map((meta) => {
            const entry =
              normalizedEntries.find((e) => e.id === meta.id) ?? {
                id: meta.id,
                label: meta.label,
                done: false,
                note: '',
                status: 'open' as const,
                location: '',
                contact: '',
                lastChecked: '',
              };
            const status: EmergencyFolderStatus =
              entry.status ?? (entry.done ? 'done' : 'open');
            const isExpanded = openAreaId === meta.id;
            const fundamentBadge = getFundamentBadge(meta.id);
            const mobileContext = getMobileAreaContext(meta.id);
            const isFlagged = flaggedIds.has(meta.id);

            const statusBadgeCls =
              status === 'done'
                ? STATUS_POSITIVE.pill
                : status === 'wip'
                  ? STATUS_HINT.pill
                  : 'border-white/[0.12] bg-white/[0.04] text-[#efe7dd]/60';

            const statusLabel =
              status === 'done'
                ? 'Erledigt'
                : status === 'wip'
                  ? 'In Arbeit'
                  : 'Offen';

            const summaryPreview = [
              entry.location?.trim(),
              entry.contact?.trim() ? `Kontakt: ${entry.contact.trim()}` : '',
            ]
              .filter(Boolean)
              .join(' · ');

            const rowTintMobile = isFlagged
              ? 'bg-[#c96a61]/[0.06]'
              : status === 'done'
                ? 'bg-[#7ab093]/[0.04]'
                : status === 'wip'
                  ? 'bg-[#d8a47f]/[0.04]'
                  : '';

            const desktopCardCls = isFlagged
              ? 'lg:border-[#c96a61]/55 lg:bg-[#1a1212]'
              : status === 'done'
                ? 'lg:border-[#7ab093]/35 lg:bg-[#121614]'
                : status === 'wip'
                  ? 'lg:border-[#d8a47f]/30 lg:bg-[#161412]'
                  : 'lg:border-white/10 lg:bg-[#0d0d0d]';

            return (
              <div
                key={meta.id}
                className={`wb-print-bg-soft transition first:rounded-t-2xl last:rounded-b-2xl lg:rounded-xl lg:border ${rowTintMobile} ${desktopCardCls}`}
              >
                {/* Mobile Kopfzeile (< lg): volle Breite, kein 4-Spalten-Quetschen, kein ... */}
                <div className="flex lg:hidden items-start gap-2.5 px-3 py-2">
                  <button
                    type="button"
                    aria-label={`${meta.label} als ${status === 'done' ? 'offen' : 'erledigt'} markieren`}
                    onClick={() =>
                      updateEntry(meta.id, {
                        status: status === 'done' ? 'open' : 'done',
                      })
                    }
                    className="-my-1 -ml-2 flex min-h-[44px] min-w-[40px] shrink-0 items-start justify-center pt-3 rounded-lg hover:bg-white/[0.04] transition cursor-pointer"
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded border transition ${
                        status === 'done'
                          ? 'border-[#7ab093] bg-[#7ab093] text-[#111111]'
                          : status === 'wip'
                            ? 'border-[#d8a47f] bg-[#d8a47f]/20 text-[#d8a47f]'
                            : 'border-[#e0937a]/45 bg-[#141414]'
                      }`}
                    >
                      {status === 'done' && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      {status === 'wip' && (
                        <span className="h-2 w-2 rounded-full bg-[#d8a47f]" />
                      )}
                    </span>
                  </button>

                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setOpenAreaId((prev) => (prev === meta.id ? null : meta.id))
                    }
                    className="flex-1 min-w-0 py-1 text-left cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="flex-1 min-w-0 text-[13.5px] font-medium leading-snug text-[#efe7dd] wb-print-ink">
                        {`${meta.num} · ${meta.label}`}
                      </span>
                      <span className="shrink-0 flex items-center gap-1.5 pt-0.5">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10.5px] font-semibold whitespace-nowrap ${statusBadgeCls}`}
                        >
                          {statusLabel}
                        </span>
                        <ChevronDown
                          className={`wb-no-print h-4 w-4 text-[#efe7dd]/50 transition-transform ${
                            isExpanded ? 'rotate-180 text-[#e0937a]' : ''
                          }`}
                        />
                      </span>
                    </div>
                    {!isExpanded && (
                      <p
                        className={`mt-0.5 text-[11.5px] leading-snug text-[#efe7dd]/55 tabular-nums ${
                          !summaryPreview && /€/.test(mobileContext) ? 'yc-privacy-masked' : ''
                        }`}
                      >
                        {summaryPreview || mobileContext}
                      </p>
                    )}
                  </button>
                </div>

                {/* Desktop Kopfzeile (lg+) */}
                <div className="hidden lg:flex items-center gap-1.5 px-3.5 py-2">
                  <button
                    type="button"
                    aria-label={`${meta.label} als ${status === 'done' ? 'offen' : 'erledigt'} markieren`}
                    onClick={() =>
                      updateEntry(meta.id, {
                        status: status === 'done' ? 'open' : 'done',
                      })
                    }
                    className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg hover:bg-white/[0.04] transition cursor-pointer"
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded border transition ${
                        status === 'done'
                          ? 'border-[#7ab093] bg-[#7ab093] text-[#111111]'
                          : status === 'wip'
                            ? 'border-[#d8a47f] bg-[#d8a47f]/20 text-[#d8a47f]'
                            : 'border-[#e0937a]/45 bg-[#141414]'
                      }`}
                    >
                      {status === 'done' && <Check className="h-3.5 w-3.5 stroke-[3]" />}
                      {status === 'wip' && (
                        <span className="h-2 w-2 rounded-full bg-[#d8a47f]" />
                      )}
                    </span>
                  </button>

                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setOpenAreaId((prev) => (prev === meta.id ? null : meta.id))
                    }
                    className="flex min-h-[44px] flex-1 items-center justify-between gap-2 text-left cursor-pointer min-w-0 py-1"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-sm font-semibold text-[#efe7dd] wb-print-ink">
                          <span className="mr-1.5 text-[10px] font-bold text-[#e0937a]/80 tabular-nums">
                            {meta.num} ·
                          </span>
                          {meta.label}
                        </span>
                        {fundamentBadge && (
                          <span className="yc-privacy-masked rounded-full border border-[#e0937a]/30 bg-[#e0937a]/10 px-2 py-0.5 text-[10px] font-semibold text-[#e0937a] tabular-nums">
                            {fundamentBadge}
                          </span>
                        )}
                      </div>
                      {!isExpanded &&
                        (summaryPreview ? (
                          <p className="text-[11px] text-[#efe7dd]/60 line-clamp-1">
                            {summaryPreview}
                          </p>
                        ) : (
                          <p className="text-[11px] text-[#efe7dd]/50 line-clamp-1">
                            {meta.subtitle}
                          </p>
                        ))}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold whitespace-nowrap ${statusBadgeCls}`}
                      >
                        {status === 'done' ? 'Erledigt ✓' : statusLabel}
                      </span>
                      <ChevronDown
                        className={`wb-no-print h-4 w-4 text-[#efe7dd]/55 transition-transform ${
                          isExpanded ? 'rotate-180 text-[#e0937a]' : ''
                        }`}
                      />
                    </div>
                  </button>
                </div>

                {/* Aufgeklappter Detail-Bereich */}
                {isExpanded && (
                  <div className="border-t border-white/[0.08] px-3.5 sm:px-4 py-3.5 space-y-3.5">
                    <p className="text-[11.5px] lg:text-[11px] leading-relaxed text-[#efe7dd]/65">
                      {meta.subtitle}
                    </p>

                    {/* Status-Pill: Offen | In Arbeit | Erledigt (strikt einzeilig!) */}
                    <div className="wb-no-print flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-[#efe7dd]/70">
                        Status (nur „Erledigt“ zählt in {doneCount}/{totalCount}):
                      </span>
                      <div
                        role="group"
                        aria-label={`Status für ${meta.label}`}
                        className="grid grid-cols-3 gap-1.5 w-full sm:w-auto"
                      >
                        {STATUS_OPTIONS.map((opt) => {
                          const active = status === opt.id;
                          const activeCls =
                            opt.id === 'done'
                              ? 'border-[#7ab093] bg-[#7ab093]/[0.18] text-[#7ab093]'
                              : opt.id === 'wip'
                                ? 'border-[#d8a47f] bg-[#d8a47f]/[0.18] text-[#d8a47f]'
                                : 'border-[#e0937a]/55 bg-[#e0937a]/15 text-[#efe7dd]';
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => updateEntry(meta.id, { status: opt.id })}
                              className={`inline-flex min-h-[40px] lg:min-h-[44px] items-center justify-center gap-1 whitespace-nowrap rounded-xl border px-2 lg:px-3 text-xs font-semibold transition cursor-pointer ${
                                active
                                  ? activeCls
                                  : 'border-white/10 bg-[#141414] text-[#efe7dd]/65 hover:border-[#e0937a]/40 hover:text-[#efe7dd]'
                              }`}
                            >
                              <span>{opt.label}</span>
                              {opt.id === 'done' && (
                                <Check className="h-3.5 w-3.5 shrink-0" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {isFlagged && (
                      <CompactWarningBanner
                        tone="caution"
                        summary="Keine Passwörter, PINs oder Seed-Phrasen eintragen"
                        className="wb-no-print"
                      >
                        Sicherheitshinweis: Bitte niemals echte Passwörter, PINs oder Seed-Phrasen hier eintragen — nur den Aufbewahrungsort!
                      </CompactWarningBanner>
                    )}

                    {/* Strukturierte 3 Felder: Aufbewahrungsort, Ansprechpartner, Stand */}
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
                      <div className="md:col-span-6 min-w-0">
                        <label
                          htmlFor={`${meta.id}-location`}
                          className="block text-[11px] font-medium text-[#efe7dd]/75"
                        >
                          Aufbewahrungsort / Hinweis (kein Passwort/Seed!)
                        </label>
                        <input
                          id={`${meta.id}-location`}
                          type="text"
                          placeholder={meta.locationPlaceholder}
                          value={entry.location ?? entry.note ?? ''}
                          onChange={(e) =>
                            updateEntry(meta.id, { location: e.target.value })
                          }
                          className={`mt-1 min-h-[44px] w-full rounded-xl border bg-[#141414] px-3 text-xs text-[#efe7dd] placeholder:text-[#efe7dd]/35 outline-none transition ${
                            isFlagged
                              ? 'border-[#c96a61] focus:border-[#c96a61]'
                              : 'border-white/[0.12] focus:border-[#e0937a]'
                          }`}
                        />
                      </div>

                      <div className="md:col-span-4 min-w-0">
                        <label
                          htmlFor={`${meta.id}-contact`}
                          className="block text-[11px] font-medium text-[#efe7dd]/75"
                        >
                          Ansprechpartner / Zuständige Person
                        </label>
                        <input
                          id={`${meta.id}-contact`}
                          type="text"
                          placeholder={meta.contactPlaceholder}
                          value={entry.contact ?? ''}
                          onChange={(e) =>
                            updateEntry(meta.id, { contact: e.target.value })
                          }
                          className="mt-1 min-h-[44px] w-full rounded-xl border border-white/[0.12] bg-[#141414] px-3 text-xs text-[#efe7dd] placeholder:text-[#efe7dd]/35 outline-none focus:border-[#e0937a]"
                        />
                      </div>

                      <div className="md:col-span-2 min-w-0">
                        <label
                          htmlFor={`${meta.id}-checked`}
                          className="block text-[11px] font-medium text-[#efe7dd]/75"
                        >
                          Letzte Prüfung
                        </label>
                        <input
                          id={`${meta.id}-checked`}
                          type="date"
                          value={entry.lastChecked ?? ''}
                          onChange={(e) =>
                            updateEntry(meta.id, { lastChecked: e.target.value })
                          }
                          className="mt-1 min-h-[44px] w-full rounded-xl border border-white/[0.12] bg-[#141414] px-2.5 text-xs text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* „Brief an meine Familie“ (Mobil: identischer 2-Zeilen-App-Header wie Junior-Depot, startet zu) */}
        <div className="rounded-2xl border border-[#e0937a]/[0.28] bg-[#141110] overflow-hidden">
          <button
            type="button"
            aria-expanded={isLetterOpen}
            onClick={() => setIsLetterOpen((prev) => !prev)}
            className="wb-no-print flex min-h-[56px] lg:min-h-[48px] w-full items-center justify-between gap-3 px-3.5 lg:px-4 py-3 text-left hover:bg-white/[0.02] transition cursor-pointer"
          >
            {/* Mobile 2-Zeilen-App-Header */}
            <span className="flex lg:hidden items-center gap-3 min-w-0 flex-1">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#e0937a]/20 bg-[#e0937a]/10 text-[#e0937a]">
                <Heart className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[14.5px] font-semibold leading-tight text-[#efe7dd]">
                  Brief an meine Familie
                </span>
                <span className="mt-0.5 block text-[11.5px] leading-snug text-[#efe7dd]/60 tabular-nums">
                  Werte-Begleitblatt ·{' '}
                  {printIncludeLetter
                    ? `Seite 2 aktiv · ${filledLetterFieldsCount}/3`
                    : 'nicht im Druck'}
                </span>
              </span>
            </span>

            {/* Desktop-Header */}
            <span className="hidden lg:flex flex-wrap items-center gap-2 min-w-0">
              <Heart className="h-4 w-4 shrink-0 text-[#e0937a]" />
              <span className="text-sm font-semibold text-[#efe7dd]">
                Brief an meine Familie (Werte-Begleitblatt)
              </span>
              <span
                className={`rounded-full border px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                  printIncludeLetter
                    ? filledLetterFieldsCount >= 1
                      ? STATUS_POSITIVE.pill
                      : STATUS_HINT.pill
                    : 'border-white/[0.12] bg-white/[0.04] text-[#efe7dd]/60'
                }`}
              >
                {printIncludeLetter
                  ? `A4-Seite 2 aktiv (${filledLetterFieldsCount}/3 ausgefüllt)`
                  : 'Nicht im Druck'}
              </span>
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
                isLetterOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {isLetterOpen && (
            <div className="border-t border-white/[0.08] p-3.5 lg:p-4 space-y-3.5 lg:space-y-4 text-xs">
              <div className="wb-no-print flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 lg:gap-3">
                <p className="text-[#efe7dd]/70 leading-relaxed max-w-2xl">
                  Drei ruhige Leitfragen für deine Liebsten im Ernstfall – gibt Orientierung und schützt vor übereilten Entscheidungen (ersetzt kein Testament).
                </p>

                <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                  <span className="text-xs font-medium text-[#efe7dd]/85">
                    <span className="lg:hidden">Als Seite 2 mitdrucken</span>
                    <span className="hidden lg:inline">Als Seite 2 mit dem Notfall-Ordner drucken</span>
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={printIncludeLetter}
                    aria-label="Brief an meine Familie als Seite 2 mit dem Notfall-Ordner drucken"
                    onClick={() =>
                      onPatchLetter({
                        legacyPrintIncludeLetter: !printIncludeLetter,
                      })
                    }
                    className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center cursor-pointer"
                  >
                    <span
                      className={`relative inline-flex h-6 w-11 items-center rounded-full border transition ${
                        printIncludeLetter
                          ? 'border-[#e0937a] bg-[#e0937a]/25'
                          : 'border-white/[0.12] bg-[#181818]'
                      }`}
                    >
                      <span
                        className={`h-4 w-4 rounded-full transition-transform ${
                          printIncludeLetter
                            ? 'translate-x-5 bg-[#e0937a]'
                            : 'translate-x-1 bg-neutral-400'
                        }`}
                      />
                    </span>
                  </button>
                </div>
              </div>

              {isLetterFlagged && (
                <CompactWarningBanner
                  tone="caution"
                  summary="Keine Passwörter, PINs oder Seed-Phrasen im Familienbrief"
                  className="wb-no-print"
                >
                  Sicherheitshinweis: Bitte auch im Familienbrief niemals echte Passwörter, PINs oder Seed-Phrasen notieren!
                </CompactWarningBanner>
              )}

              <div className="space-y-3">
                <div>
                  <div className="flex items-center gap-1.5 mb-1">
                    <label
                      htmlFor="legacy-letter-why"
                      className="text-[11.5px] font-semibold text-[#efe7dd]/85"
                    >
                      1. Warum habe ich dieses Vermögen aufgebaut?
                    </label>
                    <InfoTooltip
                      title="Beispiel-Idee"
                      text="Damit ihr in schweren Zeiten finanzielle Ruhe, Zeit füreinander und echte Wahlfreiheit ohne Geldsorgen habt."
                    />
                  </div>
                  <textarea
                    id="legacy-letter-why"
                    rows={3}
                    placeholder="z. B. Finanzielle Ruhe & echte Wahlfreiheit für euch."
                    value={familyLetterWhy}
                    onChange={(e) => {
                      autoGrowTextarea(e.currentTarget);
                      onPatchLetter({ legacyFamilyLetterWhy: e.target.value });
                    }}
                    className={`min-h-[84px] w-full resize-none ${familyLetterWhy ? 'overflow-y-auto' : 'overflow-y-hidden'} rounded-xl border border-white/[0.12] bg-[#0b0b0b] p-3 text-xs leading-relaxed text-[#efe7dd] placeholder:text-[#efe7dd]/35 outline-none focus:border-[#e0937a]`}
                  />
                </div>

                <div>
                  <div className="flex items-center gap-1.5 mb-1">
                    <label
                      htmlFor="legacy-letter-wishes"
                      className="text-[11.5px] font-semibold text-[#efe7dd]/85"
                    >
                      2. Meine 3 wichtigsten Wünsche für euren Umgang mit dem Geld
                    </label>
                    <InfoTooltip
                      title="Beispiel-Ideen"
                      text="1) In den ersten 6 Monaten keine großen Finanzentscheidungen treffen. 2) Das breit gestreute ETF-Depot ruhig weiterarbeiten lassen. 3) Erträge für Bildung, Gesundheit und gemeinsame Zeit nutzen."
                    />
                  </div>
                  <textarea
                    id="legacy-letter-wishes"
                    rows={3}
                    placeholder="z. B. 6 Monate nichts überstürzen, ETFs weiterlaufen lassen."
                    value={familyLetterWishes}
                    onChange={(e) => {
                      autoGrowTextarea(e.currentTarget);
                      onPatchLetter({ legacyFamilyLetterWishes: e.target.value });
                    }}
                    className={`min-h-[84px] w-full resize-none ${familyLetterWishes ? 'overflow-y-auto' : 'overflow-y-hidden'} rounded-xl border border-white/[0.12] bg-[#0b0b0b] p-3 text-xs leading-relaxed text-[#efe7dd] placeholder:text-[#efe7dd]/35 outline-none focus:border-[#e0937a]`}
                  />
                </div>

                <div>
                  <div className="flex items-center gap-1.5 mb-1">
                    <label
                      htmlFor="legacy-letter-help"
                      className="text-[11.5px] font-semibold text-[#efe7dd]/85"
                    >
                      3. Wer hilft euch seriös weiter (ohne Provisions-Verkauf)?
                    </label>
                    <InfoTooltip
                      title="Beispiel-Idee"
                      text="Vertrauensperson XY, Steuerkanzlei Mustermann oder unabhängige Honorarberatung – bitte keine teuren Bank- oder Versicherungsprodukte auf Provisionsbasis unterschreiben."
                    />
                  </div>
                  <textarea
                    id="legacy-letter-help"
                    rows={3}
                    placeholder="z. B. Vertrauensperson, Steuerkanzlei oder Honorarberatung."
                    value={familyLetterTrustedHelp}
                    onChange={(e) => {
                      autoGrowTextarea(e.currentTarget);
                      onPatchLetter({
                        legacyFamilyLetterTrustedHelp: e.target.value,
                      });
                    }}
                    className={`min-h-[84px] w-full resize-none ${familyLetterTrustedHelp ? 'overflow-y-auto' : 'overflow-y-hidden'} rounded-xl border border-white/[0.12] bg-[#0b0b0b] p-3 text-xs leading-relaxed text-[#efe7dd] placeholder:text-[#efe7dd]/35 outline-none focus:border-[#e0937a]`}
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Wichtiger Deutschland-Hinweis für Paare & Familien: Mobil klappbar, Desktop immer offen */}
        <div className="lg:hidden">
          <button
            type="button"
            aria-expanded={isSpouseHintOpenMobile}
            onClick={() => setIsSpouseHintOpenMobile((prev) => !prev)}
            className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border border-[#e0937a]/20 bg-[#151413] px-3.5 py-2.5 text-left text-[12px] font-medium text-[#efe7dd]/80 hover:border-[#e0937a]/35 transition cursor-pointer"
          >
            <span className="flex items-center gap-2 min-w-0">
              <Info className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
              <span>Ehepartner-Hinweis: Vollmacht (§ 1358 BGB)</span>
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
                isSpouseHintOpenMobile ? 'rotate-180' : ''
              }`}
            />
          </button>
          {isSpouseHintOpenMobile && (
            <div className="mt-1.5 rounded-xl border border-[#e0937a]/20 bg-[#151413]/80 p-3.5 text-xs leading-relaxed text-[#efe7dd]/85">
              <strong>Hinweis für Paare &amp; Familien:</strong> In Deutschland darf selbst der Ehepartner ohne{' '}
              <strong>Vorsorgevollmacht</strong> nicht pauschal über Bankkonten oder Verträge entscheiden (die gesetzliche Ehegatten-Notvertretung nach § 1358 BGB gilt seit 2023 nur eng begrenzt für akute Gesundheitsfragen, max. 6 Monate). Für sofortige Handlungsfähigkeit bei Banken empfiehlt sich zusätzlich eine{' '}
              <strong>transmortale Kontovollmacht</strong> (Vollmacht über den Tod hinaus).
            </div>
          )}
        </div>

        <div
          className={`hidden lg:flex wb-print-bg-soft ${SURFACE_DATA} border-[#e0937a]/25 p-4 items-start gap-3 text-xs leading-relaxed`}
        >
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#e0937a] wb-print-accent" />
          <p className="text-[#efe7dd]/85 wb-print-ink">
            <strong>Hinweis für Paare &amp; Familien:</strong> In Deutschland darf selbst der Ehepartner ohne{' '}
            <strong>Vorsorgevollmacht</strong> nicht pauschal über Bankkonten oder Verträge entscheiden (die gesetzliche Ehegatten-Notvertretung nach § 1358 BGB gilt seit 2023 nur eng begrenzt für akute Gesundheitsfragen, max. 6 Monate). Für sofortige Handlungsfähigkeit bei Banken empfiehlt sich zusätzlich eine{' '}
            <strong>transmortale Kontovollmacht</strong> (Vollmacht über den Tod hinaus).
          </p>
        </div>
      </div>

      {/* Isoliertes A4-Portal für den 2-Seiten-Notfall-Ordner (Quiet Luxury, scharfes Vektor-Logo) */}
      <PrintEmergencyFolder
        entries={normalizedEntries}
        ownerName={effectiveOwner}
        effectiveDateIso={effectiveDate}
        trustedPersonDisplay={trustedPersonDisplay}
        folderPhysicalLocation={trustedPersonEntry?.location?.trim() || ''}
        familyLetterWhy={familyLetterWhy}
        familyLetterWishes={familyLetterWishes}
        familyLetterTrustedHelp={familyLetterTrustedHelp}
        includeLetterPage={printIncludeLetter}
      />
    </>
  );
};

export default EmergencyFolderCard;
