import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Info,
  Landmark,
  Scale,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { DashboardTabId } from './dashboardConfig';
import {
  SURFACE_CONTROL,
  SURFACE_DATA,
  SURFACE_STAGE,
  STATUS_CAUTION,
  STATUS_HINT,
  STATUS_POSITIVE,
} from './dashboardTheme';
import { InfoTooltip } from './InfoTooltip';
import { ZoneHeader } from './ZoneHeading';
import { CompactWarningBanner } from './CompactWarningBanner';
import { calcExactErbSt } from './InheritanceTaxCard';
import type { ErbTaxClass } from './InheritanceTaxCard';

export type ErbFamilyStatus =
  | 'marriedZugewinn'
  | 'marriedGuetertrennung'
  | 'single';

export type ErbChildrenCount = 0 | 1 | 2 | 3 | 4;
export type ErbParentsCount = 1 | 2;
export type ErbEstateSource = 'fundament' | 'stage1' | 'custom';

export interface SuccessionHeirShare {
  id: string;
  label: string;
  legalBasis: string;
  sharePct: number;
  pflichtteilPct: number;
  euroAmount: number;
  pflichtteilEuro: number;
  allowance: number;
  allowanceLabel: string;
  taxClass: ErbTaxClass;
  estimatedErbSt: number;
  color: string;
  isWarningZero?: boolean;
  note?: string;
}

const formatIntDE = (value: number): string =>
  new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(
    Math.round(Math.max(0, value))
  );

const formatEuro = (value: number): string =>
  new Intl.NumberFormat('de-DE', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(Math.round(value));

const formatPct = (value: number): string => {
  const rounded = Math.round(value * 100) / 100;
  const isInt = Math.abs(rounded - Math.round(rounded)) < 0.005;
  const hasOneDec = Math.abs(rounded * 10 - Math.round(rounded * 10)) < 0.05;
  return `${new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: isInt ? 0 : hasOneDec ? 1 : 2,
    maximumFractionDigits: isInt ? 0 : hasOneDec ? 1 : 2,
  }).format(rounded)}\u00a0%`;
};

const CHILD_COLORS = ['#e0937a', '#d8a47f', '#c47a63', '#a89b8d'] as const;

export interface SuccessionTreeCardProps {
  familyStatus: ErbFamilyStatus;
  childrenCount: ErbChildrenCount;
  hasParents: boolean;
  parentsCount: ErbParentsCount;
  hasSiblings: boolean;
  estateSource: ErbEstateSource;
  customEstateEuro: number;
  fundamentNetWorth: number;
  stage1EndNominal: number;
  onPatch: (patch: {
    erbFamilyStatus?: ErbFamilyStatus;
    erbChildrenCount?: ErbChildrenCount;
    erbHasParents?: boolean;
    erbParentsCount?: ErbParentsCount;
    erbHasSiblings?: boolean;
    erbEstateSource?: ErbEstateSource;
    erbCustomEstateEuro?: number;
  }) => void;
  onNavigateTab?: (tab: DashboardTabId) => void;
  onJumpToRegeln?: () => void;
}

const formatCompactEuro = (value: number): string => {
  if (value >= 1_000_000 && value % 100_000 === 0) {
    return `${(value / 1_000_000).toLocaleString('de-DE', {
      maximumFractionDigits: 1,
    })}\u00a0Mio.\u00a0€`;
  }
  if (value >= 1000 && value % 1000 === 0) {
    return `${Math.round(value / 1000)}k\u00a0€`;
  }
  return formatEuro(value);
};

export const SuccessionTreeCard: React.FC<SuccessionTreeCardProps> = ({
  familyStatus,
  childrenCount,
  hasParents,
  parentsCount,
  hasSiblings,
  estateSource,
  customEstateEuro,
  fundamentNetWorth,
  stage1EndNominal,
  onPatch,
  onNavigateTab,
  onJumpToRegeln,
}) => {
  const [openHeirId, setOpenHeirId] = useState<string | null>(null);
  const [openPflichtteilMobile, setOpenPflichtteilMobile] = useState<boolean>(false);
  const activeEstateEuro =
    estateSource === 'fundament'
      ? Math.max(0, Math.round(fundamentNetWorth))
      : estateSource === 'stage1'
        ? Math.max(0, Math.round(stage1EndNominal))
        : Math.max(0, Math.round(customEstateEuro));

  // --- Exakte gesetzliche Erbfolge nach §§ 1924–1936, § 1371 & § 2303 BGB ---
  const succession = useMemo(() => {
    interface RawHeir {
      id: string;
      label: string;
      legalBasis: string;
      sharePct: number;
      pflichtteilPct: number;
      allowance: number;
      allowanceLabel?: string;
      parentsHeadCount?: 1 | 2;
      taxClass: ErbTaxClass;
      color: string;
      isWarningZero?: boolean;
      note?: string;
    }

    const rawHeirs: RawHeir[] = [];
    let headlineNote = '';
    let cautionBanner: string | null = null;
    let showStateFallbackCard = false;

    const parentsLabel =
      parentsCount === 2
        ? 'Beide Eltern (je ½ Anteil)'
        : 'Überlebender Elternteil';
    const parentsAllowanceLabel =
      parentsCount === 2 ? '2 × 100.000 € (200.000 €)' : '100.000 €';

    if (familyStatus === 'marriedZugewinn') {
      if (childrenCount > 0) {
        const spousePct = 50;
        const perChildPct = 50 / childrenCount;
        rawHeirs.push({
          id: 'heir-spouse',
          label: 'Ehepartner / Lebensp.',
          legalBasis: '§ 1931 Abs. 1 (¼) + § 1371 Abs. 1 BGB (¼ Zugewinn)',
          sharePct: spousePct,
          pflichtteilPct: 25,
          allowance: 500_000,
          taxClass: 'I',
          color: '#efe7dd',
          note: 'Zuzüglich ggf. § 17 Versorgungsfreibetrag & Familienheim-Befreiung.',
        });
        for (let i = 0; i < childrenCount; i += 1) {
          rawHeirs.push({
            id: `heir-child-${i + 1}`,
            label: `Kind ${i + 1}`,
            legalBasis: '1. Ordnung (§ 1924 BGB)',
            sharePct: perChildPct,
            pflichtteilPct: perChildPct / 2,
            allowance: 400_000,
            taxClass: 'I',
            color: CHILD_COLORS[i % CHILD_COLORS.length],
          });
        }
        headlineNote =
          'Ohne Testament entsteht automatisch eine Erbengemeinschaft aus Ehepartner (50 %) und Kindern (zusammen 50 %) – Entscheidungen z. B. über Immobilien müssen einstimmig getroffen werden.';
      } else if (hasParents) {
        rawHeirs.push({
          id: 'heir-spouse',
          label: 'Ehepartner / Lebensp.',
          legalBasis: '§ 1931 Abs. 1 (½) + § 1371 Abs. 1 BGB (¼ Zugewinn)',
          sharePct: 75,
          pflichtteilPct: 37.5,
          allowance: 500_000,
          taxClass: 'I',
          color: '#efe7dd',
        });
        rawHeirs.push({
          id: 'heir-parents',
          label:
            parentsCount === 2
              ? 'Eltern des Erblassers (beide)'
              : 'Elternteil des Erblassers',
          legalBasis: '2. Ordnung (§ 1925 BGB)',
          sharePct: 25,
          pflichtteilPct: 12.5,
          allowance: parentsCount === 2 ? 200_000 : 100_000,
          allowanceLabel: parentsAllowanceLabel,
          parentsHeadCount: parentsCount,
          taxClass: 'I',
          color: '#d8a47f',
          note:
            parentsCount === 2
              ? 'Beide Eltern erben je 12,5 % (mit je 100.000 € Freibetrag in Kl. I) und sind pflichtteilsberechtigt (§ 2303 Abs. 2 BGB).'
              : '1 lebender Elternteil (100.000 € Freibetrag in Kl. I; leben Geschwister, treten diese nach § 1925 Abs. 3 BGB in die Hälfte des vorverstorbenen Elternteils ein).',
        });
        headlineNote =
          'Wichtig für kinderlose Ehepaare: Ohne Testament erbt der Ehepartner nicht zu 100 %, sondern bildet zu 25 % eine Erbengemeinschaft mit den Eltern (Schwiegereltern)! Deshalb nutzen viele Paare ein Testament.';
      } else if (hasSiblings) {
        rawHeirs.push({
          id: 'heir-spouse',
          label: 'Ehepartner / Lebensp.',
          legalBasis: '§ 1931 Abs. 1 (½) + § 1371 Abs. 1 BGB (¼ Zugewinn)',
          sharePct: 75,
          pflichtteilPct: 37.5,
          allowance: 500_000,
          taxClass: 'I',
          color: '#efe7dd',
        });
        rawHeirs.push({
          id: 'heir-siblings',
          label: 'Geschwister / Nichten / Neffen',
          legalBasis: '2. Ordnung (§ 1925 Abs. 3 BGB)',
          sharePct: 25,
          pflichtteilPct: 0,
          allowance: 20_000,
          taxClass: 'II',
          color: '#d8a47f',
          note: 'Kein Pflichtteilsanspruch (§ 2303 BGB) – per Testament komplett ausschließbar!',
        });
        headlineNote =
          'Selbst wenn die Eltern verstorben sind, erben Geschwister bzw. Nichten/Neffen ohne Testament 25 %. Da Geschwister keinen Pflichtteil haben, kann ein einfaches Testament den Ehepartner zu 100 % absichern.';
      } else {
        rawHeirs.push({
          id: 'heir-spouse',
          label: 'Ehepartner / Lebensp.',
          legalBasis: 'Alleinerbe (§ 1931 Abs. 2 BGB)',
          sharePct: 100,
          pflichtteilPct: 50,
          allowance: 500_000,
          taxClass: 'I',
          color: '#efe7dd',
        });
        headlineNote =
          'Sind weder Abkömmlinge (1. Ordnung) noch Eltern/Geschwister (2. Ordnung) vorhanden, erbt der Ehepartner gesetzlich allein (sofern keine Großeltern leben).';
      }
    } else if (familyStatus === 'marriedGuetertrennung') {
      if (childrenCount > 0) {
        const spousePct =
          childrenCount === 1
            ? 50
            : childrenCount === 2
              ? 100 / 3
              : 25;
        const perChildPct = (100 - spousePct) / childrenCount;

        rawHeirs.push({
          id: 'heir-spouse',
          label: 'Ehepartner (Gütertrennung)',
          legalBasis:
            childrenCount <= 2
              ? '§ 1931 Abs. 4 BGB (Kopfteil)'
              : '§ 1931 Abs. 1 BGB (¼)',
          sharePct: spousePct,
          pflichtteilPct: spousePct / 2,
          allowance: 500_000,
          taxClass: 'I',
          color: '#efe7dd',
        });
        for (let i = 0; i < childrenCount; i += 1) {
          rawHeirs.push({
            id: `heir-child-${i + 1}`,
            label: `Kind ${i + 1}`,
            legalBasis: '1. Ordnung (§ 1924 BGB)',
            sharePct: perChildPct,
            pflichtteilPct: perChildPct / 2,
            allowance: 400_000,
            taxClass: 'I',
            color: CHILD_COLORS[i % CHILD_COLORS.length],
          });
        }
        headlineNote =
          'Bei Gütertrennung entfällt das pauschale Zugewinn-Viertel (§ 1371 BGB): Mit 1 Kind erbt der Ehepartner 50 %, mit 2 Kindern je ein Drittel (33,33 %) und ab 3 Kindern 25 %.';
      } else if (hasParents) {
        rawHeirs.push({
          id: 'heir-spouse',
          label: 'Ehepartner (Gütertrennung)',
          legalBasis: '§ 1931 Abs. 1 BGB (½ ohne Zugewinn-Viertel)',
          sharePct: 50,
          pflichtteilPct: 25,
          allowance: 500_000,
          taxClass: 'I',
          color: '#efe7dd',
        });
        rawHeirs.push({
          id: 'heir-parents',
          label:
            parentsCount === 2
              ? 'Eltern des Erblassers (beide)'
              : 'Elternteil des Erblassers',
          legalBasis: '2. Ordnung (§ 1925 BGB)',
          sharePct: 50,
          pflichtteilPct: 25,
          allowance: parentsCount === 2 ? 200_000 : 100_000,
          allowanceLabel: parentsAllowanceLabel,
          parentsHeadCount: parentsCount,
          taxClass: 'I',
          color: '#d8a47f',
          note:
            parentsCount === 2
              ? 'Beide Eltern teilen sich die 50 % (je 25 % mit je 100.000 € Freibetrag in Kl. I).'
              : '1 lebender Elternteil (100.000 € Freibetrag in Kl. I; etwaige Geschwister treten nach § 1925 Abs. 3 BGB in die andere Hälfte ein).',
        });
        headlineNote =
          'Achtung bei Gütertrennung ohne Kinder: Ohne Testament geht die volle Hälfte (50 %) des Nachlasses an die Eltern des Verstorbenen!';
      } else if (hasSiblings) {
        rawHeirs.push({
          id: 'heir-spouse',
          label: 'Ehepartner (Gütertrennung)',
          legalBasis: '§ 1931 Abs. 1 BGB (½)',
          sharePct: 50,
          pflichtteilPct: 25,
          allowance: 500_000,
          taxClass: 'I',
          color: '#efe7dd',
        });
        rawHeirs.push({
          id: 'heir-siblings',
          label: 'Geschwister / Nichten / Neffen',
          legalBasis: '2. Ordnung (§ 1925 Abs. 3 BGB)',
          sharePct: 50,
          pflichtteilPct: 0,
          allowance: 20_000,
          taxClass: 'II',
          color: '#d8a47f',
          note: 'Kein Pflichtteil – per Testament vollständig zugunsten des Ehepartners ausschließbar.',
        });
        headlineNote =
          'Bei Gütertrennung ohne Kinder würden Geschwister gesetzlich 50 % erben (mit nur 20.000 € Freibetrag in Steuerklasse II!).';
      } else {
        rawHeirs.push({
          id: 'heir-spouse',
          label: 'Ehepartner (Gütertrennung)',
          legalBasis: 'Alleinerbe (§ 1931 Abs. 2 BGB)',
          sharePct: 100,
          pflichtteilPct: 50,
          allowance: 500_000,
          taxClass: 'I',
          color: '#efe7dd',
        });
        headlineNote =
          'Ohne Verwandte der 1. und 2. Ordnung (und ohne Großeltern) erbt der Ehepartner gesetzlich 100 %.';
      }
    } else {
      // Unverheiratet / Alleinstehend
      cautionBanner =
        'Wichtige Warnung für unverheiratete Paare: Ein unverheirateter Lebenspartner erhält ohne Testament gesetzlich exakt 0 % (und hat 0 € Pflichtteil)! Selbst mit Testament gilt Steuerklasse III (nur 20.000 € Freibetrag, 30 / 50 % ErbSt).';

      rawHeirs.push({
        id: 'heir-partner-zero',
        label: 'Unverheirateter Partner',
        legalBasis: 'Kein gesetzliches Erbrecht im BGB',
        sharePct: 0,
        pflichtteilPct: 0,
        allowance: 20_000,
        taxClass: 'III',
        color: '#c96a61',
        isWarningZero: true,
        note: 'Geht ohne Testament komplett leer aus (0 % Erbquote, 0 % Pflichtteil).',
      });

      if (childrenCount > 0) {
        const perChildPct = 100 / childrenCount;
        for (let i = 0; i < childrenCount; i += 1) {
          rawHeirs.push({
            id: `heir-child-${i + 1}`,
            label: `Kind ${i + 1}`,
            legalBasis: '1. Ordnung (§ 1924 BGB)',
            sharePct: perChildPct,
            pflichtteilPct: perChildPct / 2,
            allowance: 400_000,
            taxClass: 'I',
            color: CHILD_COLORS[i % CHILD_COLORS.length],
          });
        }
        headlineNote =
          'Deine Kinder erben zu gleichen Teilen zusammen 100 % (Erben 1. Ordnung schalten Eltern und Geschwister vollständig aus). Ein unverheirateter Partner erhält 0 %.';
      } else if (hasParents) {
        rawHeirs.push({
          id: 'heir-parents',
          label: parentsLabel,
          legalBasis: '2. Ordnung (§ 1925 BGB)',
          sharePct: 100,
          pflichtteilPct: 50,
          allowance: parentsCount === 2 ? 200_000 : 100_000,
          allowanceLabel: parentsAllowanceLabel,
          parentsHeadCount: parentsCount,
          taxClass: 'I',
          color: '#e0937a',
          note:
            parentsCount === 2
              ? 'Beide Eltern erben zu gleichen Teilen je 50 % (mit je 100.000 € eigenem Freibetrag und getrennter Progression in Steuerklasse I).'
              : '1 lebender Elternteil (100.000 € Freibetrag in Kl. I; falls Geschwister leben, treten diese nach § 1925 Abs. 3 BGB in die Hälfte des vorverstorbenen Elternteils ein).',
        });
        headlineNote =
          'Ohne eigene Kinder und ohne Trauschein geht dein gesamtes Vermögen (100 %) gesetzlich an deine Eltern – ein unverheirateter Partner erhält 0 %.';
      } else if (hasSiblings) {
        rawHeirs.push({
          id: 'heir-siblings',
          label: 'Geschwister / Nichten / Neffen',
          legalBasis: '2. Ordnung (§ 1925 Abs. 3 BGB)',
          sharePct: 100,
          pflichtteilPct: 0,
          allowance: 20_000,
          taxClass: 'II',
          color: '#d8a47f',
          note: 'Kein Pflichtteil (§ 2303 BGB) – freies Testieren ohne Pflichtteilslast möglich!',
        });
        headlineNote =
          'Ohne Kinder und nach Vorversterben der Eltern erben Geschwister bzw. Nichten/Neffen 100 % (Steuerklasse II, nur 20.000 € Freibetrag pro Kopf).';
      } else {
        // Klare Trennung: Großeltern (3. Ordnung · Kl. I · 100.000 €) vs. ohne Verwandte: Bundesland (§ 1936 BGB · 0 € ErbSt)
        showStateFallbackCard = true;
        rawHeirs.push({
          id: 'heir-grandparents',
          label: 'Großeltern (3. Ordnung)',
          legalBasis: '§ 1926 BGB (falls Großeltern leben)',
          sharePct: 100,
          pflichtteilPct: 0,
          allowance: 100_000,
          allowanceLabel: '100.000 € (im Erbfall)',
          taxClass: 'I',
          color: '#a89b8d',
          note: 'Großeltern erben im Todesfall in Steuerklasse I (100.000 € Freibetrag); Tanten/Onkel/Cousins hingegen in Kl. II (20.000 €).',
        });
        headlineNote =
          'Leben Großeltern (3. Ordnung, § 1926 BGB), erben diese in Steuerklasse I (100.000 € Freibetrag). Gibt es keinerlei Verwandte mehr, fällt der Nachlass steuerfrei an das Bundesland (§ 1936 BGB).';
      }
    }

    // Konsistente Euro-Rundung ohne 1-€-Widersprüche
    const positiveIndices = rawHeirs
      .map((h, i) => (h.sharePct > 0 ? i : -1))
      .filter((i) => i >= 0);
    let allocated = 0;

    const heirs: SuccessionHeirShare[] = rawHeirs.map((h, idx) => {
      let euroAmount = 0;
      if (h.sharePct > 0) {
        const isLastPositive =
          idx === positiveIndices[positiveIndices.length - 1];
        euroAmount = isLastPositive
          ? Math.max(0, activeEstateEuro - allocated)
          : Math.round((activeEstateEuro * h.sharePct) / 100);
        allocated += euroAmount;
      }
      const pflichtteilEuro = Math.round(
        (activeEstateEuro * h.pflichtteilPct) / 100
      );

      let estimatedErbSt = 0;
      if (h.sharePct > 0) {
        if (h.parentsHeadCount === 2) {
          // Korrekte Aufteilung auf beide Elternteile: 2 × Steuer(Anteil / 2, 100.000 €, Kl. I)
          estimatedErbSt =
            2 * calcExactErbSt(euroAmount / 2, 100_000, 'I').finalTax;
        } else {
          estimatedErbSt = calcExactErbSt(
            euroAmount,
            h.allowance,
            h.taxClass
          ).finalTax;
        }
      }

      return {
        ...h,
        allowanceLabel: h.allowanceLabel ?? formatEuro(h.allowance),
        euroAmount,
        pflichtteilEuro,
        estimatedErbSt,
      };
    });

    const totalEstimatedErbSt = heirs.reduce(
      (sum, h) => sum + h.estimatedErbSt,
      0
    );

    return {
      heirs,
      headlineNote,
      cautionBanner,
      totalEstimatedErbSt,
      showStateFallbackCard,
    };
  }, [
    familyStatus,
    childrenCount,
    hasParents,
    parentsCount,
    hasSiblings,
    activeEstateEuro,
  ]);

  const familyOptions: readonly {
    id: ErbFamilyStatus;
    label: string;
    mobileLabel: string;
    mobileRef: string;
    sub: string;
  }[] = [
    {
      id: 'marriedZugewinn',
      label: 'Verheiratet (Zugewinn · Standard)',
      mobileLabel: 'Verheiratet (Zugewinn)',
      mobileRef: '§\u00a01371 BGB',
      sub: 'Ohne Ehevertrag (§ 1371 BGB)',
    },
    {
      id: 'marriedGuetertrennung',
      label: 'Verheiratet (Gütertrennung)',
      mobileLabel: 'Verheiratet (Gütertrennung)',
      mobileRef: '§\u00a01931 Abs.\u00a04',
      sub: 'Mit Ehevertrag (§ 1931 Abs. 4)',
    },
    {
      id: 'single',
      label: 'Unverheiratet / Alleinstehend',
      mobileLabel: 'Unverheiratet / Alleinstehend',
      mobileRef: 'ohne Ehe',
      sub: 'Auch langjährige Paare ohne Ehe',
    },
  ];

  const navCards: readonly {
    tab: DashboardTabId;
    num: string;
    title: string;
    subtitle: string;
    highlight?: boolean;
  }[] = [
    {
      tab: 'fundament',
      num: '01',
      title: 'Fundament',
      subtitle: 'Vermögens-Aufstellung & Liquidität',
    },
    {
      tab: 'immobilie',
      num: '05',
      title: 'Immobilie',
      subtitle: 'Eigenheim, 10-J.-Frist & Vermietung',
    },
    {
      tab: 'steuern',
      num: '10',
      title: 'Steuern & FIFO',
      subtitle: 'Übertrag, Fußstapfentheorie & FIFO',
    },
    {
      tab: 'regeln',
      num: '12',
      title: 'Regeln & Audit',
      subtitle: 'Manifest, 16 Module & PDF-Plan',
      highlight: true,
    },
  ];

  const siblingsDisabled = childrenCount > 0 || hasParents;

  return (
    <div className="space-y-5 lg:space-y-6">
      <div className={`wb-card ${SURFACE_STAGE} p-4 sm:p-5 lg:p-6 space-y-5 lg:space-y-6`}>
        {/* Kartenkopf */}
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-3.5 lg:pb-4">
          <div className="space-y-1 min-w-0">
            <p className="hidden lg:block wb-print-block wb-print-accent text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
              03B · §§ 1924 ff. BGB · Inkl. Pflichtteil (§ 2303 BGB) &amp; ErbSt-Check
            </p>
            <h3 className="hidden lg:block wb-print-block wb-print-ink font-serif-elegant text-xl sm:text-2xl font-semibold text-[#efe7dd]">
              Gesetzliche Erbfolge ohne Testament
            </h3>
            <p className="wb-print-muted text-xs leading-relaxed text-[#efe7dd]/65 max-w-2xl">
              Sieh auf einen Blick, wer nach deutschem Recht automatisch wie viel erbt, wenn <strong>kein</strong> gültiges Testament vorliegt.
            </p>
          </div>
          <Scale className="hidden lg:block h-5 w-5 text-[#e0937a]/80 shrink-0" />
        </div>

        {/* 3 einfache Auswahl-Steuerungen (SURFACE_CONTROL) */}
        <div className={`wb-no-print ${SURFACE_CONTROL} p-3.5 sm:p-4 lg:p-5 space-y-4 text-xs`}>
          {/* 1. Familienstand & Güterstand */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-[#efe7dd]/80">
                1. Familienstand &amp; Güterstand
              </span>
              <InfoTooltip
                title="Familienstand & Güterstand"
                text={'Wer in Deutschland ohne notariellen Ehevertrag heiratet, lebt automatisch in der Zugewinngemeinschaft (+¼ pauschaler Erbteil für den Ehepartner nach § 1371 Abs.\u00a01 BGB).'}
              />
            </div>

            {/* Mobil (< lg): kompakte divide-y Radio-Auswahl (0 Umbrüche auf 360px) */}
            <div
              role="radiogroup"
              aria-label="Familienstand und Güterstand"
              className="lg:hidden rounded-xl border border-white/[0.09] bg-[#151413] divide-y divide-white/[0.07] overflow-hidden"
            >
              {familyOptions.map((opt) => {
                const active = familyStatus === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => onPatch({ erbFamilyStatus: opt.id })}
                    className={`flex min-h-[44px] w-full items-center gap-2 px-2.5 py-2 text-left transition cursor-pointer ${
                      active ? 'bg-[#e0937a]/[0.12]' : ''
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border transition ${
                        active
                          ? 'border-[#e0937a]'
                          : 'border-white/25 bg-[#0b0b0b]'
                      }`}
                    >
                      {active && (
                        <span className="h-1.5 w-1.5 rounded-full bg-[#e0937a]" />
                      )}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5 min-[390px]:flex-row min-[390px]:items-center min-[390px]:justify-between min-[390px]:gap-2">
                      <span
                        className={`text-[11.5px] sm:text-[12px] font-semibold leading-tight whitespace-nowrap ${
                          active ? 'text-[#efe7dd]' : 'text-[#efe7dd]/75'
                        }`}
                      >
                        {opt.mobileLabel}
                      </span>
                      <span className="shrink-0 text-[9.5px] sm:text-[10.5px] font-medium text-[#efe7dd]/50 leading-tight whitespace-nowrap tabular-nums">
                        {opt.mobileRef}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Desktop (lg+): Original 3-Spalten-Karten */}
            <div className="hidden lg:grid grid-cols-3 gap-2">
              {familyOptions.map((opt) => {
                const active = familyStatus === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onPatch({ erbFamilyStatus: opt.id })}
                    className={`min-h-[54px] rounded-xl border px-3.5 py-2.5 text-left transition cursor-pointer ${
                      active
                        ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                        : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/70 hover:border-[#e0937a]/45'
                    }`}
                  >
                    <span className="block text-xs font-semibold leading-snug">
                      {opt.label}
                    </span>
                    <span className="block text-[10.5px] text-[#efe7dd]/55 mt-0.5">
                      {opt.sub}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Eigene Kinder + Eltern + Geschwister */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 lg:gap-4 pt-3 border-t border-white/10 items-start">
            <div className="lg:col-span-5 space-y-2">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-[#efe7dd]/80">
                  2. Eigene Kinder
                  <span className="hidden lg:inline"> (Abkömmlinge):</span>
                </span>
                <InfoTooltip
                  title="Eigene Kinder (1. Ordnung, § 1924 BGB)"
                  text="Leibliche und adoptierte Kinder des Erblassers (Stiefkinder zählen gesetzlich nur bei Adoption; im ErbStG haben Stiefkinder zwar den 400k-Freibetrag, erben ohne Testament aber nicht!)."
                />
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {([0, 1, 2, 3, 4] as const).map((cnt) => {
                  const active = childrenCount === cnt;
                  return (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => onPatch({ erbChildrenCount: cnt })}
                      className={`min-h-[40px] lg:min-h-[44px] rounded-xl border text-xs font-bold tabular-nums transition cursor-pointer ${
                        active
                          ? 'border-[#e0937a] bg-[#e0937a]/20 text-[#efe7dd]'
                          : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/70 hover:border-[#e0937a]/45'
                      }`}
                    >
                      {cnt}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mobil (< lg): Eltern schlank + inaktives Geschwister-Feld komplett ausblenden! */}
            <div className="lg:hidden space-y-2.5">
              {childrenCount > 0 ? (
                <p className="text-[11px] text-[#efe7dd]/55 flex items-center gap-1.5">
                  <Info className="h-3.5 w-3.5 shrink-0 text-[#e0937a]/75" />
                  <span>Kinder (1. Ordnung) erben vor Eltern &amp; Geschwistern.</span>
                </p>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <span className="block font-semibold text-[#efe7dd]/80">
                      Eltern leben noch?
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onPatch({ erbHasParents: true })}
                        className={`min-h-[40px] rounded-xl border text-xs font-semibold transition cursor-pointer ${
                          hasParents
                            ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                            : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                        }`}
                      >
                        Ja
                      </button>
                      <button
                        type="button"
                        onClick={() => onPatch({ erbHasParents: false })}
                        className={`min-h-[40px] rounded-xl border text-xs font-semibold transition cursor-pointer ${
                          !hasParents
                            ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                            : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                        }`}
                      >
                        Nein
                      </button>
                    </div>
                  </div>

                  {hasParents ? (
                    <div className="space-y-1.5">
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => onPatch({ erbParentsCount: 2 })}
                          className={`min-h-[44px] rounded-xl border px-2 text-[11px] font-semibold tabular-nums whitespace-nowrap transition cursor-pointer ${
                            parentsCount === 2
                              ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                              : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                          }`}
                        >
                          Beide (2×100k{'\u00a0'}€)
                        </button>
                        <button
                          type="button"
                          onClick={() => onPatch({ erbParentsCount: 1 })}
                          className={`min-h-[44px] rounded-xl border px-2 text-[11px] font-semibold tabular-nums whitespace-nowrap transition cursor-pointer ${
                            parentsCount === 1
                              ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                              : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                          }`}
                        >
                          1 Elternteil (100k{'\u00a0'}€)
                        </button>
                      </div>
                      <p className="text-[11px] text-[#efe7dd]/50">
                        Eltern erben vor Geschwistern.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <span className="block font-semibold text-[#efe7dd]/80">
                        Geschwister / Nichten?
                      </span>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => onPatch({ erbHasSiblings: true })}
                          className={`min-h-[40px] rounded-xl border text-xs font-semibold transition cursor-pointer ${
                            hasSiblings
                              ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                              : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                          }`}
                        >
                          Ja
                        </button>
                        <button
                          type="button"
                          onClick={() => onPatch({ erbHasSiblings: false })}
                          className={`min-h-[40px] rounded-xl border text-xs font-semibold transition cursor-pointer ${
                            !hasSiblings
                              ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                              : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                          }`}
                        >
                          Nein
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Desktop (lg+): Original Eltern & Geschwister Block */}
            <div
              className={`hidden lg:block lg:col-span-7 space-y-3 transition ${
                childrenCount > 0 ? 'opacity-45 pointer-events-none' : ''
              }`}
            >
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <span className="block font-semibold text-[#efe7dd]/80">
                    Eltern leben noch?{' '}
                    {childrenCount > 0 && (
                      <span className="text-[10px] font-normal text-[#efe7dd]/55">
                        (inaktiv bei Kindern)
                      </span>
                    )}
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={childrenCount > 0}
                      title={
                        childrenCount > 0
                          ? 'Inaktiv bei eigenen Kindern (1. Ordnung schließt Eltern der 2. Ordnung gesetzlich nach § 1930 BGB aus)'
                          : undefined
                      }
                      onClick={() => onPatch({ erbHasParents: true })}
                      className={`min-h-[44px] rounded-xl border text-xs font-semibold transition ${
                        childrenCount > 0 ? 'cursor-not-allowed' : 'cursor-pointer'
                      } ${
                        hasParents
                          ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                          : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                      }`}
                    >
                      Ja
                    </button>
                    <button
                      type="button"
                      disabled={childrenCount > 0}
                      title={
                        childrenCount > 0
                          ? 'Inaktiv bei eigenen Kindern (1. Ordnung schließt Eltern der 2. Ordnung gesetzlich nach § 1930 BGB aus)'
                          : undefined
                      }
                      onClick={() => onPatch({ erbHasParents: false })}
                      className={`min-h-[44px] rounded-xl border text-xs font-semibold transition ${
                        childrenCount > 0 ? 'cursor-not-allowed' : 'cursor-pointer'
                      } ${
                        !hasParents
                          ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                          : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                      }`}
                    >
                      Nein
                    </button>
                  </div>
                </div>

                <div
                  className={`space-y-2 transition ${
                    siblingsDisabled ? 'opacity-45' : ''
                  }`}
                >
                  <span className="block font-semibold text-[#efe7dd]/80">
                    Geschwister / Nichten?{' '}
                    {childrenCount > 0 ? (
                      <span className="text-[10px] font-normal text-[#efe7dd]/55">
                        (inaktiv bei Kindern)
                      </span>
                    ) : (
                      hasParents && (
                        <span className="text-[10px] font-normal text-[#efe7dd]/55">
                          (inaktiv bei Eltern)
                        </span>
                      )
                    )}
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      disabled={siblingsDisabled}
                      title={
                        childrenCount > 0
                          ? 'Inaktiv bei eigenen Kindern (1. Ordnung schließt 2. Ordnung aus)'
                          : hasParents
                            ? 'Inaktiv, solange beide Elternteile leben (§ 1925 Abs. 2 BGB)'
                            : undefined
                      }
                      onClick={() => onPatch({ erbHasSiblings: true })}
                      className={`min-h-[44px] rounded-xl border text-xs font-semibold transition ${
                        siblingsDisabled
                          ? 'cursor-not-allowed'
                          : 'cursor-pointer'
                      } ${
                        hasSiblings
                          ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                          : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                      }`}
                    >
                      Ja
                    </button>
                    <button
                      type="button"
                      disabled={siblingsDisabled}
                      title={
                        childrenCount > 0
                          ? 'Inaktiv bei eigenen Kindern (1. Ordnung schließt 2. Ordnung aus)'
                          : hasParents
                            ? 'Inaktiv, solange beide Elternteile leben (§ 1925 Abs. 2 BGB)'
                            : undefined
                      }
                      onClick={() => onPatch({ erbHasSiblings: false })}
                      className={`min-h-[44px] rounded-xl border text-xs font-semibold transition ${
                        siblingsDisabled
                          ? 'cursor-not-allowed'
                          : 'cursor-pointer'
                      } ${
                        !hasSiblings
                          ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                          : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                      }`}
                    >
                      Nein
                    </button>
                  </div>
                </div>
              </div>

              {/* Umschalter Beide Eltern (2 × 100k €) | 1 Elternteil (100k €) bei 0 Kindern & Eltern leben = Ja */}
              {childrenCount === 0 && hasParents && (
                <div className="flex flex-row items-center justify-between gap-2 rounded-xl border border-[#e0937a]/25 bg-[#12100f] px-3 py-2">
                  <span className="text-[11px] font-medium text-[#efe7dd]/75">
                    Freibetrags-Aufteilung der Eltern (§ 16 ErbStG · Kl.{'\u00a0'}I):
                  </span>
                  <div
                    role="group"
                    aria-label="Anzahl lebender Elternteile für Freibetragsberechnung"
                    className="grid grid-cols-2 gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => onPatch({ erbParentsCount: 2 })}
                      className={`min-h-[44px] rounded-lg border px-2.5 text-[11.5px] font-semibold tabular-nums whitespace-nowrap transition cursor-pointer ${
                        parentsCount === 2
                          ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                          : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                      }`}
                    >
                      Beide (2{'\u00a0'}×{'\u00a0'}100k{'\u00a0'}€)
                    </button>
                    <button
                      type="button"
                      onClick={() => onPatch({ erbParentsCount: 1 })}
                      className={`min-h-[44px] rounded-lg border px-2.5 text-[11.5px] font-semibold tabular-nums whitespace-nowrap transition cursor-pointer ${
                        parentsCount === 1
                          ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                          : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/65 hover:border-[#e0937a]/45'
                      }`}
                    >
                      1 Elternteil (100k{'\u00a0'}€)
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 3. Zu verteilendes Vermögen */}
          <div className="pt-3 border-t border-white/10 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-semibold text-[#efe7dd]/80 whitespace-nowrap">
                  <span className="lg:hidden">3. Nachlass-Vermögen</span>
                  <span className="hidden lg:inline">3. Zu verteilendes Nachlass-Vermögen:</span>
                </span>
                <InfoTooltip
                  title="Nachlass-Vermögen"
                  text="Wähle live dein aktuelles Nettovermögen aus dem Fundament, das aufgebaute Vermögen nach Stufe 1 aus dem 3-Generationen-Hebel oder einen freien Betrag (z. B. inkl. Immobilie)."
                />
              </div>
              <strong className="yc-privacy-masked text-xs lg:text-sm text-[#e0937a] tabular-nums whitespace-nowrap">
                {formatEuro(activeEstateEuro)}
              </strong>
            </div>

            {/* Mobil (< lg): grid-cols-3 Kompakt-Chips + Input darunter */}
            <div className="lg:hidden space-y-2">
              <div className="grid grid-cols-3 gap-1.5 tabular-nums">
                <button
                  type="button"
                  onClick={() => onPatch({ erbEstateSource: 'fundament' })}
                  className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border px-1.5 py-1.5 leading-tight whitespace-nowrap transition cursor-pointer ${
                    estateSource === 'fundament'
                      ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                      : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/70 hover:border-[#e0937a]/45'
                  }`}
                >
                  <span className="text-[11px] font-semibold">Fundament</span>
                  <span className="yc-privacy-masked mt-0.5 text-[10.5px] font-bold text-[#e0937a]">
                    {formatEuro(fundamentNetWorth)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onPatch({ erbEstateSource: 'stage1' })}
                  className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border px-1.5 py-1.5 leading-tight whitespace-nowrap transition cursor-pointer ${
                    estateSource === 'stage1'
                      ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                      : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/70 hover:border-[#e0937a]/45'
                  }`}
                >
                  <span className="text-[11px] font-semibold">Gen.{'\u00a0'}1</span>
                  <span className="yc-privacy-masked mt-0.5 text-[10.5px] font-bold text-[#e0937a]">
                    {formatEuro(stage1EndNominal)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onPatch({ erbEstateSource: 'custom' })}
                  className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border px-1.5 py-1.5 leading-tight whitespace-nowrap transition cursor-pointer ${
                    estateSource === 'custom'
                      ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                      : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/70 hover:border-[#e0937a]/45'
                  }`}
                >
                  <span className="text-[11px] font-semibold">Eigenes</span>
                  <span className="mt-0.5 text-[10.5px] text-[#efe7dd]/65">frei</span>
                </button>
              </div>

              <div className="relative">
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Freier Nachlass-Betrag in Euro"
                  value={formatIntDE(
                    estateSource === 'custom' ? customEstateEuro : activeEstateEuro
                  )}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/[^\d]/g, '');
                    const next =
                      digits === '' ? 0 : Math.min(50_000_000, Number(digits));
                    if (Number.isFinite(next)) {
                      onPatch({
                        erbEstateSource: 'custom',
                        erbCustomEstateEuro: next,
                      });
                    }
                  }}
                  className="wb-unit-input min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3 pr-8 text-sm font-semibold text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[11px] font-semibold text-[#efe7dd]/60"
                >
                  €
                </span>
              </div>
            </div>

            {/* Desktop (lg+): Original Layout */}
            <div className="hidden lg:grid grid-cols-12 gap-2.5 items-center">
              <div className="col-span-8 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => onPatch({ erbEstateSource: 'fundament' })}
                  className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-xs font-semibold tabular-nums transition cursor-pointer ${
                    estateSource === 'fundament'
                      ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                      : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/70 hover:border-[#e0937a]/45'
                  }`}
                >
                  <span className="block text-[10.5px] text-[#efe7dd]/60">
                    Aus Fundament
                  </span>
                  <span className="yc-privacy-masked font-bold text-[#e0937a] whitespace-nowrap">
                    {formatEuro(fundamentNetWorth)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onPatch({ erbEstateSource: 'stage1' })}
                  className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-xs font-semibold tabular-nums transition cursor-pointer ${
                    estateSource === 'stage1'
                      ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                      : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/70 hover:border-[#e0937a]/45'
                  }`}
                >
                  <span className="block text-[10.5px] text-[#efe7dd]/60">
                    3-Gen.-Hebel (Stufe 1)
                  </span>
                  <span className="yc-privacy-masked font-bold text-[#e0937a] whitespace-nowrap">
                    {formatEuro(stage1EndNominal)}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onPatch({ erbEstateSource: 'custom' })}
                  className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-xs font-semibold transition cursor-pointer ${
                    estateSource === 'custom'
                      ? 'border-[#e0937a] bg-[#e0937a]/[0.18] text-[#efe7dd]'
                      : 'border-white/10 bg-[#0b0b0b] text-[#efe7dd]/70 hover:border-[#e0937a]/45'
                  }`}
                >
                  <span className="block text-[10.5px] text-[#efe7dd]/60">
                    Individuell
                  </span>
                  <span className="font-bold text-[#efe7dd] whitespace-nowrap">
                    Freier Betrag
                  </span>
                </button>
              </div>

              <div className="col-span-4 relative">
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Freier Nachlass-Betrag in Euro"
                  value={formatIntDE(
                    estateSource === 'custom' ? customEstateEuro : activeEstateEuro
                  )}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/[^\d]/g, '');
                    const next =
                      digits === '' ? 0 : Math.min(50_000_000, Number(digits));
                    if (Number.isFinite(next)) {
                      onPatch({
                        erbEstateSource: 'custom',
                        erbCustomEstateEuro: next,
                      });
                    }
                  }}
                  className="wb-unit-input min-h-[44px] w-full rounded-xl border border-white/15 bg-[#0b0b0b] pl-3 pr-8 text-sm font-semibold text-[#efe7dd] tabular-nums outline-none focus:border-[#e0937a]"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-[11px] font-semibold text-[#efe7dd]/60"
                >
                  €
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Warn-Banner für Unverheiratete Paare (Partner 0 %) */}
        {succession.cautionBanner && (
          <CompactWarningBanner
            tone="caution"
            summary={'Ohne Testament: Partner erbt 0\u00a0%'}
          >
            {succession.cautionBanner}
          </CompactWarningBanner>
        )}

        {/* Visueller Erbquoten-Balken */}
        <div className="space-y-2 tabular-nums">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-1 text-xs">
            <span className="font-semibold text-[#efe7dd]">
              Gesetzliche Aufteilung von{' '}
              <span className="whitespace-nowrap">{formatEuro(activeEstateEuro)}</span>
            </span>
            <span
              className={`text-[11px] font-semibold whitespace-nowrap ${
                succession.totalEstimatedErbSt > 0
                  ? STATUS_HINT.text
                  : STATUS_POSITIVE.text
              }`}
            >
              {succession.totalEstimatedErbSt > 0
                ? `Geschätzte ErbSt: ${formatEuro(succession.totalEstimatedErbSt)}`
                : 'Innerhalb der Freibeträge · 0\u00a0€\u00a0ErbSt'}
            </span>
          </div>

          <div className="flex h-3.5 lg:h-4 w-full overflow-hidden rounded-full bg-white/[0.07] gap-0.5 p-0.5 border border-white/10">
            {succession.heirs
              .filter((h) => h.sharePct > 0)
              .map((h) => (
                <div
                  key={h.id}
                  title={`${h.label}: ${formatPct(h.sharePct)} (${formatEuro(
                    h.euroAmount
                  )})`}
                  className="h-full first:rounded-l-full last:rounded-r-full transition-all duration-300"
                  style={{
                    width: `${h.sharePct}%`,
                    backgroundColor: h.color,
                  }}
                />
              ))}
          </div>

          <p className="hidden lg:block text-xs leading-relaxed text-[#efe7dd]/75">
            {succession.headlineNote}
          </p>
        </div>

        {/* Mobil (< lg): 1 ruhiger divide-y Erben-Block (jede Zeile auf Tap aufklappbar) */}
        <div className="lg:hidden print:hidden rounded-xl border border-white/[0.09] bg-[#151413] divide-y divide-white/[0.07] overflow-hidden tabular-nums">
          {succession.heirs.map((h) => {
            const isOpen = openHeirId === h.id;
            const mobileName =
              h.label === 'Beide Eltern (je ½ Anteil)'
                ? 'Beide Eltern (je ½)'
                : h.label;
            return (
              <div key={h.id} className={h.isWarningZero ? 'bg-[#c96a61]/[0.05]' : ''}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() =>
                    setOpenHeirId((prev) => (prev === h.id ? null : h.id))
                  }
                  className="flex min-h-[56px] w-full flex-col justify-center gap-1 px-3 py-2.5 text-left transition cursor-pointer"
                >
                  <span className="flex items-center justify-between gap-2 w-full">
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: h.color }}
                      />
                      <span
                        className={`text-[12.5px] font-semibold truncate ${
                          h.isWarningZero ? STATUS_CAUTION.text : 'text-[#efe7dd]'
                        }`}
                      >
                        {mobileName}
                      </span>
                    </span>
                    <span
                      className={`shrink-0 text-[12.5px] font-bold whitespace-nowrap ${
                        h.isWarningZero ? STATUS_CAUTION.text : 'text-[#efe7dd]'
                      }`}
                    >
                      {formatPct(h.sharePct)} · {formatEuro(h.euroAmount)}
                    </span>
                  </span>

                  <span className="flex items-center justify-between gap-2 w-full pl-4 text-[10.5px]">
                    <span className="min-w-0 text-[#efe7dd]/60 whitespace-nowrap overflow-hidden text-ellipsis">
                      {h.isWarningZero
                        ? 'Kein Erbe · 0\u00a0€\u00a0Pflichtteil'
                        : `Pflichtteil ${
                            h.pflichtteilPct > 0
                              ? formatCompactEuro(h.pflichtteilEuro)
                              : '0\u00a0€'
                          } · ${formatEuro(h.estimatedErbSt)}\u00a0ErbSt`}
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-0.5 font-medium text-[#e0937a] whitespace-nowrap">
                      <span>Details</span>
                      <ChevronDown
                        className={`h-3 w-3 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </span>
                  </span>
                </button>

                {isOpen && (
                  <div className="border-t border-white/[0.06] bg-[#12100f] px-3.5 py-2.5 space-y-1.5 text-[11px] leading-relaxed text-[#efe7dd]/75">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#efe7dd]/55">Ordnung / Rechtsgrundlage</span>
                      <span className="text-right font-medium text-[#efe7dd]/85">
                        {h.legalBasis}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#efe7dd]/55">
                        Freibetrag (Kl.{'\u00a0'}{h.taxClass})
                      </span>
                      <span className="font-medium text-[#efe7dd]/85 whitespace-nowrap">
                        {h.allowanceLabel}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#efe7dd]/55">Pflichtteil (§{'\u00a0'}2303)</span>
                      <span className="font-semibold text-[#efe7dd] whitespace-nowrap">
                        {h.pflichtteilPct > 0
                          ? `${formatPct(h.pflichtteilPct)} (${formatEuro(
                              h.pflichtteilEuro
                            )})`
                          : '0\u00a0% (0\u00a0€)'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#efe7dd]/55">Geschätzte ErbSt</span>
                      <strong
                        className={`whitespace-nowrap ${
                          h.estimatedErbSt > 0
                            ? STATUS_HINT.text
                            : STATUS_POSITIVE.text
                        }`}
                      >
                        {h.estimatedErbSt > 0
                          ? `${formatEuro(h.estimatedErbSt)}\u00a0ErbSt`
                          : '0\u00a0€ (steuerfrei)'}
                      </strong>
                    </div>
                    {h.note && (
                      <p className="pt-1 border-t border-white/[0.06] text-[10.5px] text-[#efe7dd]/65">
                        {h.note}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}

          {succession.showStateFallbackCard && (
            <div>
              <button
                type="button"
                aria-expanded={openHeirId === 'heir-state-fallback'}
                onClick={() =>
                  setOpenHeirId((prev) =>
                    prev === 'heir-state-fallback' ? null : 'heir-state-fallback'
                  )
                }
                className="flex min-h-[56px] w-full flex-col justify-center gap-1 px-3 py-2.5 text-left transition cursor-pointer"
              >
                <span className="flex items-center justify-between gap-2 w-full">
                  <span className="flex items-center gap-2 min-w-0">
                    <Landmark className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                    <span className="text-[12.5px] font-semibold text-[#efe7dd] truncate">
                      Bundesland (§{'\u00a0'}1936)
                    </span>
                  </span>
                  <span className="shrink-0 text-[12.5px] font-bold text-[#efe7dd] whitespace-nowrap">
                    {formatEuro(activeEstateEuro)}
                  </span>
                </span>
                <span className="flex items-center justify-between gap-2 w-full pl-5 text-[10.5px]">
                  <span className="text-[#efe7dd]/60 whitespace-nowrap">
                    Alternativ ohne Verwandte · 0{'\u00a0'}€{'\u00a0'}ErbSt
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-0.5 font-medium text-[#e0937a] whitespace-nowrap">
                    <span>Details</span>
                    <ChevronDown
                      className={`h-3 w-3 transition-transform ${
                        openHeirId === 'heir-state-fallback' ? 'rotate-180' : ''
                      }`}
                    />
                  </span>
                </span>
              </button>
              {openHeirId === 'heir-state-fallback' && (
                <div className="border-t border-white/[0.06] bg-[#12100f] px-3.5 py-2.5 text-[11px] leading-relaxed text-[#efe7dd]/70">
                  Gesetzliches Erbrecht des Staates (nur falls keinerlei Verwandte leben). Mit einem Testament bestimmst du stattdessen frei Freunde, Lebenspartner oder Stiftungen.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Desktop (lg+) & Print: Original Personenkarten */}
        <div className="hidden lg:grid wb-print-grid grid-cols-3 gap-3.5 tabular-nums">
          {succession.heirs.map((h) => {
            if (h.isWarningZero) {
              return (
                <div
                  key={h.id}
                  className={`rounded-2xl border p-4 flex flex-col ${STATUS_CAUTION.box}`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2 min-h-[2.25rem]">
                      <span className="text-xs font-bold uppercase tracking-wider text-[#c96a61]">
                        {h.label}
                      </span>
                      <span
                        className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${STATUS_CAUTION.pill}`}
                      >
                        Kein Erbe!
                      </span>
                    </div>
                    <p className="font-serif-elegant text-2xl font-bold text-[#c96a61] whitespace-nowrap">
                      0{'\u00a0'}% · 0{'\u00a0'}€
                    </p>
                    <p className="min-h-[2.4rem] text-[10.5px] leading-snug text-[#efe7dd]/70">
                      {h.legalBasis}
                    </p>
                  </div>
                  <div className="pt-2.5 border-t border-[#c96a61]/25 text-[11px] text-[#efe7dd]/80 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span>Pflichtteil (§ 2303 BGB):</span>
                      <strong className="whitespace-nowrap">0{'\u00a0'}% (0{'\u00a0'}€)</strong>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#efe7dd]/70">Freibetrag (Kl.{'\u00a0'}III):</span>
                      <span className="whitespace-nowrap">{formatEuro(h.allowance)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#efe7dd]/70">Geschätzte ErbSt:</span>
                      <strong className="whitespace-nowrap">0{'\u00a0'}€ (kein Erbe)</strong>
                    </div>
                    {h.note && (
                      <p className="pt-1 text-[10px] leading-snug text-[#efe7dd]/65">
                        {h.note}
                      </p>
                    )}
                  </div>
                </div>
              );
            }

            return (
              <div
                key={h.id}
                className={`wb-print-bg-soft ${SURFACE_DATA} p-4 flex flex-col`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2 min-h-[2.25rem]">
                    <span className="flex items-center gap-2 text-xs font-bold text-[#efe7dd]">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: h.color }}
                      />
                      <span>{h.label}</span>
                    </span>
                    <span className="shrink-0 rounded-full border border-[#e0937a]/35 bg-[#e0937a]/[0.12] px-2 py-0.5 text-[10.5px] font-bold text-[#e0937a] whitespace-nowrap">
                      {formatPct(h.sharePct)}
                    </span>
                  </div>

                  <p className="font-serif-elegant text-2xl font-bold text-[#efe7dd] wb-print-ink whitespace-nowrap">
                    {formatEuro(h.euroAmount)}
                  </p>
                  <p className="min-h-[2.4rem] text-[10.5px] leading-snug text-[#efe7dd]/55">
                    {h.legalBasis}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-white/[0.08] space-y-1 text-[11px]">
                  <div className="flex items-center justify-between gap-2 text-[#efe7dd]/75">
                    <span>Pflichtteil (§ 2303 BGB):</span>
                    <strong className="whitespace-nowrap">
                      {h.pflichtteilPct > 0
                        ? `${formatPct(h.pflichtteilPct)} (${formatEuro(
                            h.pflichtteilEuro
                          )})`
                        : '0\u00a0% (kein Anspruch)'}
                    </strong>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#efe7dd]/65">
                      Freibetrag (Kl.{'\u00a0'}{h.taxClass}):
                    </span>
                    <span className="text-[#efe7dd]/80 whitespace-nowrap">
                      {h.allowanceLabel}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#efe7dd]/65">Geschätzte ErbSt:</span>
                    <strong
                      className={`whitespace-nowrap ${
                        h.estimatedErbSt > 0
                          ? STATUS_HINT.text
                          : STATUS_POSITIVE.text
                      }`}
                    >
                      {h.estimatedErbSt > 0
                        ? `${formatEuro(h.estimatedErbSt)} ErbSt`
                        : '0\u00a0€ (steuerfrei)'}
                    </strong>
                  </div>
                </div>

                {h.note && (
                  <p className="mt-auto pt-2 text-[10px] leading-snug text-[#efe7dd]/50">
                    {h.note}
                  </p>
                )}
              </div>
            );
          })}

          {/* Getrennte Karte für „Ohne Verwandte: Bundesland (§ 1936 BGB · 0 € ErbSt)“ */}
          {succession.showStateFallbackCard && (
            <div
              className={`wb-print-bg-soft ${SURFACE_DATA} border-[#e0937a]/25 p-4 flex flex-col`}
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2 min-h-[2.25rem]">
                  <span className="flex items-center gap-1.5 text-xs font-bold text-[#efe7dd]">
                    <Landmark className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
                    <span>Ohne Verwandte: Bundesland</span>
                  </span>
                  <span className="shrink-0 rounded-full border border-white/15 bg-[#1e1b19] px-2 py-0.5 text-[10px] font-bold text-[#efe7dd]/75 whitespace-nowrap">
                    Alternativ · §{'\u00a0'}1936 BGB
                  </span>
                </div>

                <p className="font-serif-elegant text-2xl font-bold text-[#efe7dd] wb-print-ink whitespace-nowrap">
                  {formatEuro(activeEstateEuro)}
                </p>
                <p className="min-h-[2.4rem] text-[10.5px] leading-snug text-[#efe7dd]/55">
                  Gesetzliches Erbrecht des Staates (nur falls keinerlei Verwandte leben)
                </p>
              </div>

              <div className="pt-2.5 border-t border-white/[0.08] space-y-1 text-[11px]">
                <div className="flex items-center justify-between gap-2 text-[#efe7dd]/75">
                  <span>Pflichtteil:</span>
                  <strong className="whitespace-nowrap">0{'\u00a0'}% (frei per Testament)</strong>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#efe7dd]/65">Freibetrag:</span>
                  <span className="text-[#efe7dd]/80">nicht anwendbar</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#efe7dd]/65">Erbschaftsteuer:</span>
                  <strong className={`${STATUS_POSITIVE.text} whitespace-nowrap`}>
                    0{'\u00a0'}€ ErbSt
                  </strong>
                </div>
              </div>
              <p className="mt-auto pt-2 text-[10px] leading-snug text-[#efe7dd]/50">
                Mit einem Testament bestimmst du stattdessen frei Freunde, Lebenspartner oder gemeinnützige Stiftungen.
              </p>
            </div>
          )}
        </div>

        {/* Pflichtteil-Erklärungsbox (§ 2303 BGB) — Mobil einklappbar, Desktop offen */}
        <div className="lg:hidden print:hidden rounded-xl border border-white/[0.09] bg-[#151413] overflow-hidden">
          <button
            type="button"
            aria-expanded={openPflichtteilMobile}
            onClick={() => setOpenPflichtteilMobile((prev) => !prev)}
            className="flex min-h-[44px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-semibold text-[#efe7dd]/85 cursor-pointer"
          >
            <span className="flex items-center gap-2 min-w-0">
              <Users className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
              <span className="truncate">Pflichtteil verstehen (§{'\u00a0'}2303 BGB)</span>
            </span>
            <ChevronDown
              className={`h-4 w-4 shrink-0 text-[#e0937a] transition-transform ${
                openPflichtteilMobile ? 'rotate-180' : ''
              }`}
            />
          </button>
          {openPflichtteilMobile && (
            <div className="border-t border-white/[0.07] bg-[#12100f] px-3.5 py-3 text-[11.5px] leading-relaxed text-[#efe7dd]/80">
              Enterbst du nahe Angehörige per Testament (z. B. im ersten Erbgang beim „Berliner Testament“ zugunsten des Ehepartners), steht <strong>Abkömmlingen, Ehepartnern und – falls kinderlos – Eltern</strong> ein reiner Geldanspruch in Höhe der <strong>Hälfte des gesetzlichen Erbteils</strong> zu.{' '}
              <strong>Geschwister, Nichten, Neffen und unverheiratete Partner haben niemals einen Pflichtteilsanspruch!</strong>
            </div>
          )}
        </div>

        <div
          className={`hidden lg:flex wb-print-flex wb-print-bg-soft ${SURFACE_DATA} border-[#e0937a]/25 p-4 items-start gap-3 text-xs leading-relaxed`}
        >
          <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#e0937a] wb-print-accent" />
          <div className="space-y-1 text-[#efe7dd]/85 wb-print-ink">
            <p>
              <strong>Pflichtteil verstehen (§ 2303 BGB):</strong> Enterbst du nahe Angehörige per Testament (z. B. im ersten Erbgang beim „Berliner Testament“ zugunsten des Ehepartners), steht <strong>Abkömmlingen, Ehepartnern und – falls kinderlos – Eltern</strong> ein reiner Geldanspruch in Höhe der <strong>Hälfte des gesetzlichen Erbteils</strong> zu.{' '}
              <strong>Geschwister, Nichten, Neffen und unverheiratete Partner haben niemals einen Pflichtteilsanspruch!</strong>
            </p>
          </div>
        </div>

        {/* 1 einziger ruhiger 2-Zeilen-Disclaimer ganz unten für ganz Zone 03 */}
        <p className="wb-print-muted flex items-start gap-2 pt-1 text-[11px] leading-relaxed text-[#efe7dd]/55">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#e0937a]/75" />
          <span>
            Unverbindliche Modellrechnung zur Finanzbildung (Stand 12/2026) · ersetzt keine Steuer-, Rechts- oder Notariatsberatung.
          </span>
        </p>
      </div>

      {/* Schlichter Abschluss-Block: Manifest-CTA & (nur Desktop) Band „Vertiefend weiterrechnen“ */}
      <div className={`wb-no-print ${SURFACE_DATA} p-4 sm:p-5 lg:p-6 space-y-5`}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3.5 lg:gap-4 lg:border-b lg:border-white/10 lg:pb-4">
          <div className="space-y-1">
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-[#e0937a]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>Nächster Schritt im Plan</span>
            </p>
            <h4 className="font-serif-elegant text-lg sm:text-xl font-semibold text-[#efe7dd]">
              Persönliche Grundsätze &amp; Gesamt-Plan abrunden
            </h4>
            <p className="text-xs text-[#efe7dd]/65">
              Schließe deine Grundregeln im Investment-Manifest ab
              <span className="hidden lg:inline">
                {' '}oder springe gezielt in angrenzende Fachbereiche
              </span>
              .
            </p>
          </div>

          {(onJumpToRegeln || onNavigateTab) && (
            <button
              type="button"
              onClick={() => {
                if (onJumpToRegeln) onJumpToRegeln();
                else if (onNavigateTab) onNavigateTab('regeln');
              }}
              className="inline-flex min-h-[48px] w-full sm:w-auto shrink-0 items-center justify-center gap-2 rounded-xl bg-[#e0937a] px-5 py-2.5 text-[13px] lg:text-sm font-bold text-[#090808] hover:bg-[#efe7dd] transition cursor-pointer whitespace-nowrap"
            >
              <span className="lg:hidden">Manifest &amp; PDF-Plan</span>
              <span className="hidden lg:inline">
                Manifest-Bestätigung &amp; PDF-Plan abschließen
              </span>
              <ArrowRight className="h-4 w-4 shrink-0" />
            </button>
          )}
        </div>

        {/* VERTIEFEND WEITERRECHNEN: auf < lg komplett ausgeblendet */}
        <div className="hidden lg:block space-y-2.5">
          <ZoneHeader
            title="Vertiefend weiterrechnen"
            className="pt-0"
            right={
              <span className="text-[10.5px] text-[#efe7dd]/45 flex items-center gap-1">
                <Info className="h-3 w-3" />
                Ohne Doppelung sauber getrennt
              </span>
            }
          />

          <div className="grid grid-cols-4 gap-3">
            {navCards.map((card) => (
              <button
                key={card.tab}
                type="button"
                onClick={() => {
                  if (card.tab === 'regeln' && onJumpToRegeln) {
                    onJumpToRegeln();
                  } else if (onNavigateTab) {
                    onNavigateTab(card.tab);
                  }
                }}
                className={`flex min-h-[54px] items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs transition cursor-pointer ${
                  card.highlight
                    ? 'border-[#e0937a]/40 bg-[#151210] text-[#efe7dd] hover:border-[#e0937a]'
                    : 'border-white/10 bg-[#0d0d0d] text-[#efe7dd]/85 hover:border-[#e0937a]/45 hover:text-[#efe7dd]'
                }`}
              >
                <div className="min-w-0">
                  <span
                    className={`block font-semibold ${
                      card.highlight ? 'text-[#e0937a]' : 'text-[#efe7dd]'
                    }`}
                  >
                    {card.num} · {card.title}
                  </span>
                  <span className="block text-[10.5px] text-[#efe7dd]/55 mt-0.5">
                    {card.subtitle}
                  </span>
                </div>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#e0937a]" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SuccessionTreeCard;
