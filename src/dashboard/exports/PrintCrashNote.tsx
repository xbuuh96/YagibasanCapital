import React from 'react';
import { createPortal } from 'react-dom';
import type { StressCommitments } from '../StresstestTab';
import {
  BRAND_COLORS,
  FONT_SERIF_STACK,
} from './brandAssets';
import {
  fmtPrintDate,
  fmtPrintEuro,
  fmtPrintEuroPerMonth,
  fmtPrintPct,
} from './exportHelpers';
import {
  SINGLE_DOC_HAIRLINE,
  SINGLE_DOC_RULE_LIGHT,
  SingleDocHeader,
  SingleDocPageBody,
  SingleDocSignatureRow,
} from './SingleDocChrome';

export interface PrintCrashNoteProps {
  ownerName: string;
  dateIso?: string;
  marketDropPct: number;
  effectiveDepotDropPct: number;
  startCapitalEuro: number;
  troughCapitalEuro: number;
  notgroschenEuro: number;
  reserveEuro: number;
  monthlySavingsEuro: number;
  commitments: StressCommitments;
  stressNote: string;
  coolDownHours?: number;
}

export const PrintCrashNote: React.FC<PrintCrashNoteProps> = ({
  ownerName,
  dateIso,
  marketDropPct,
  effectiveDepotDropPct,
  startCapitalEuro,
  troughCapitalEuro,
  notgroschenEuro,
  reserveEuro,
  monthlySavingsEuro,
  commitments,
  stressNote,
  coolDownHours = 72,
}) => {
  if (typeof document === 'undefined') return null;

  const cleanOwner = ownerName.trim() || 'Persönlicher Krisenplan';
  const dateDE = fmtPrintDate(dateIso);
  const cleanNote = stressNote.trim();
  const safeCoolDown = Math.max(0, Math.round(coolDownHours));

  const crashGuardrails: readonly {
    id: keyof StressCommitments;
    num: string;
    label: string;
    sub: string;
  }[] = [
    {
      id: 'keepSavings',
      num: '01',
      label: 'Sparplan unverändert weiterlaufen lassen',
      sub: 'In Rückgängen kauft jede Monatsrate automatisch mehr Anteile zum günstigeren Kurs.',
    },
    {
      id: 'monthlyCheck',
      num: '02',
      label: 'Maximal 1× pro Monat ins Depot schauen',
      sub: 'Kein tägliches Kurse-Prüfen und kein Handeln aus Schlagzeilen.',
    },
    {
      id: 'protectEmergency',
      num: '03',
      label: 'Notgroschen bleibt unangetastet',
      sub: 'Alltag und Einkommens-Sicherheit bleiben strikt vom Kapitalmarkt getrennt.',
    },
    {
      id: 'wait72h',
      num: '04',
      label: `${safeCoolDown}\u00a0Stunden Bedenkzeit vor jedem Verkauf`,
      sub: 'Mindestpause zwischen Impuls und Order-Ausführung.',
    },
  ];

  const selectedCount = crashGuardrails.filter((g) => Boolean(commitments[g.id])).length;
  const countColor =
    selectedCount === crashGuardrails.length
      ? BRAND_COLORS.sage
      : selectedCount > 0
        ? BRAND_COLORS.copperOnLight
        : BRAND_COLORS.inkSecondary;

  const bookLossEuro = Math.max(0, Math.round(startCapitalEuro - troughCapitalEuro));
  const signedBookLossLabel =
    bookLossEuro > 0 ? `\u2212${fmtPrintEuro(bookLossEuro)}` : fmtPrintEuro(0);

  return createPortal(
    <div
      id="yc-print-crash-root"
      aria-label="Druckbarer 1-Seiten-Crash-Notfallzettel"
      className="yc-print-portal yc-paper-doc"
    >
      <div className="yc-print-page yc-print-page--flush-top">
        <SingleDocHeader
          topRightLabel={`VERHALTENSREGEL · KRISENPLAN · ${dateDE}`}
          title="Crash-Notfallzettel"
          subtitle="Persönliche Orientierung für unruhige Marktphasen"
          titleRightSlot={
            <>
              <div
                className="yc-num"
                style={{
                  fontSize: '21pt',
                  fontWeight: 600,
                  lineHeight: 1,
                  color: BRAND_COLORS.copperOnDark,
                  whiteSpace: 'nowrap',
                }}
              >
                {'\u2212'}
                {fmtPrintPct(marketDropPct, 0, 0)}
              </div>
              <p
                className="yc-num"
                style={{
                  margin: '1.1mm 0 0 0',
                  fontSize: '6.3pt',
                  fontWeight: 500,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: BRAND_COLORS.champagneOnDark,
                  whiteSpace: 'nowrap',
                }}
              >
                Markt-Szenario · Depot ca. {'\u2212'}
                {fmtPrintPct(effectiveDepotDropPct, 1, 1)} · {signedBookLossLabel}
              </p>
            </>
          }
        />

        <SingleDocPageBody
          page={1}
          total={1}
          outerPadding="5.5mm 14mm 9mm 14mm"
          innerPadding="5.5mm 7.5mm 5mm 7.5mm"
          watermarkHeightMm={148}
          watermarkOpacity={0.032}
          watermarkRightMm={-14}
          watermarkTopMm={42}
        >
          {/* 4-Spalten-Kennzahlen-Streifen (feine 0.6pt Haarlinien) */}
          <section
            style={{
              display: 'grid',
              gridTemplateColumns: '1.05fr 0.72fr 0.85fr 1.38fr',
              borderTop: SINGLE_DOC_HAIRLINE,
              borderBottom: SINGLE_DOC_HAIRLINE,
              marginBottom: '6mm',
            }}
          >
            {[
              {
                label: 'Inhaber',
                value: cleanOwner,
                color: BRAND_COLORS.inkPrimary,
              },
              {
                label: 'Datum',
                value: dateDE,
                color: BRAND_COLORS.inkPrimary,
              },
              {
                label: 'Notgroschen',
                value: fmtPrintEuro(notgroschenEuro),
                color: BRAND_COLORS.sage,
              },
              {
                label: 'Sparrate & Reserve',
                value:
                  reserveEuro > 0
                    ? `${fmtPrintEuroPerMonth(monthlySavingsEuro)} · Reserve ${fmtPrintEuro(
                        reserveEuro
                      )}`
                    : fmtPrintEuroPerMonth(monthlySavingsEuro),
                color: BRAND_COLORS.inkPrimary,
              },
            ].map((col, idx) => (
              <div
                key={col.label}
                style={{
                  padding: '3mm 3mm',
                  paddingLeft: idx === 0 ? 0 : '3.2mm',
                  paddingRight: idx === 3 ? 0 : '3.2mm',
                  borderLeft:
                    idx === 0 ? 'none' : `0.5pt solid ${SINGLE_DOC_RULE_LIGHT}`,
                  minWidth: 0,
                }}
              >
                <span
                  style={{
                    display: 'block',
                    fontSize: '5.8pt',
                    fontWeight: 600,
                    letterSpacing: '0.15em',
                    textTransform: 'uppercase',
                    color: BRAND_COLORS.inkSecondary,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {col.label}
                </span>
                <strong
                  className="yc-num"
                  style={{
                    display: 'block',
                    marginTop: '1.1mm',
                    fontSize: '8.9pt',
                    fontWeight: 600,
                    color: col.color,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {col.value}
                </strong>
              </div>
            ))}
          </section>

          {/* I. Vier Selbstverpflichtungen im Rückgang */}
          <section style={{ marginBottom: '6mm' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                borderBottom: SINGLE_DOC_HAIRLINE,
                paddingBottom: '1.5mm',
              }}
            >
              <span
                style={{
                  fontSize: '6.5pt',
                  fontWeight: 600,
                  letterSpacing: '0.18em',
                  textTransform: 'uppercase',
                  color: BRAND_COLORS.copperOnLight,
                }}
              >
                I. Vier Selbstverpflichtungen im Rückgang
              </span>
              <span
                className="yc-num"
                style={{
                  fontSize: '7pt',
                  fontWeight: 600,
                  color: countColor,
                }}
              >
                {selectedCount} / 4 bestätigt
              </span>
            </div>

            {crashGuardrails.map((item) => {
              const checked = Boolean(commitments[item.id]);
              return (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '3.6mm',
                    padding: '3.1mm 0',
                    borderBottom: `0.45pt solid ${SINGLE_DOC_RULE_LIGHT}`,
                  }}
                >
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: '12.5px',
                      height: '12.5px',
                      borderRadius: '0px',
                      border: checked
                        ? `1pt solid ${BRAND_COLORS.sage}`
                        : `0.85pt solid ${BRAND_COLORS.inkSecondary}`,
                      backgroundColor: checked ? BRAND_COLORS.sageBg : 'transparent',
                      color: BRAND_COLORS.sage,
                      fontSize: '9px',
                      fontWeight: 700,
                      lineHeight: 1,
                      marginTop: '0.5mm',
                      flexShrink: 0,
                    }}
                  >
                    {checked ? '✓' : ''}
                  </span>

                  <div style={{ flex: 1, display: 'flex', alignItems: 'baseline', gap: '2.6mm' }}>
                    <span
                      className="yc-num"
                      style={{
                        color: BRAND_COLORS.copperOnLight,
                        fontSize: '7.5pt',
                        fontWeight: 600,
                        width: '5.5mm',
                        flexShrink: 0,
                      }}
                    >
                      {item.num}
                    </span>
                    <div style={{ flex: 1 }}>
                      <p
                        style={{
                          margin: 0,
                          fontSize: '9.3pt',
                          fontWeight: 600,
                          color: BRAND_COLORS.inkPrimary,
                          lineHeight: 1.24,
                        }}
                      >
                        {item.label}
                      </p>
                      <p
                        style={{
                          margin: '0.9mm 0 0 0',
                          fontSize: '7.8pt',
                          color: BRAND_COLORS.inkSecondary,
                          lineHeight: 1.38,
                        }}
                      >
                        {item.sub}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </section>

          {/* II. Persönliche Notiz für ruhige Tage */}
          <section style={{ marginBottom: '6mm' }}>
            <p
              style={{
                margin: '0 0 2.4mm 0',
                fontSize: '6.5pt',
                fontWeight: 600,
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
                color: BRAND_COLORS.copperOnLight,
                borderBottom: SINGLE_DOC_HAIRLINE,
                paddingBottom: '1.5mm',
              }}
            >
              II. Persönliche Notiz für ruhige Tage
            </p>

            {cleanNote ? (
              <blockquote
                style={{
                  margin: '2.6mm 0 0 0',
                  borderLeft: `1.6pt solid ${BRAND_COLORS.copperOnLight}`,
                  padding: '2.4mm 0 2.4mm 4.6mm',
                  minHeight: '34mm',
                  whiteSpace: 'pre-wrap',
                  fontFamily: FONT_SERIF_STACK,
                  fontSize: '10.4pt',
                  fontStyle: 'italic',
                  lineHeight: 1.66,
                  color: BRAND_COLORS.inkPrimary,
                }}
              >
                {cleanNote}
              </blockquote>
            ) : (
              <div>
                <p
                  style={{
                    margin: '0 0 1.2mm 0',
                    fontSize: '7.3pt',
                    fontStyle: 'italic',
                    color: BRAND_COLORS.inkSecondary,
                  }}
                >
                  Handschriftliche Orientierung für den nächsten stärkeren Kursrückgang:
                </p>
                {Array.from({ length: 6 }, (_, idx) => (
                  <div
                    key={idx}
                    style={{
                      height: '6.8mm',
                      borderBottom: `0.45pt solid ${SINGLE_DOC_RULE_LIGHT}`,
                      boxSizing: 'border-box',
                    }}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Schlanke 3-Spalten-Grundsatzleiste (feine Haarlinien, kein Hintergrundkasten!) */}
          <section
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              borderTop: SINGLE_DOC_HAIRLINE,
              borderBottom: SINGLE_DOC_HAIRLINE,
              marginBottom: '4mm',
            }}
          >
            <div style={{ padding: '3.6mm 4mm 3.6mm 0' }}>
              <p
                style={{
                  margin: '0 0 1.2mm 0',
                  fontSize: '8.2pt',
                  fontWeight: 600,
                  color: BRAND_COLORS.inkPrimary,
                }}
              >
                <span
                  className="yc-num"
                  style={{ color: BRAND_COLORS.copperOnLight, marginRight: '1.8mm' }}
                >
                  01
                </span>
                Buchverlust ≠ Geldverlust
              </p>
              <p
                style={{
                  margin: 0,
                  fontSize: '7.3pt',
                  lineHeight: 1.42,
                  color: BRAND_COLORS.inkSecondary,
                }}
              >
                Ein Rückgang wird erst realer Verlust, wenn Anteile vorzeitig im Tief verkauft werden.
              </p>
            </div>

            <div
              style={{
                padding: '3.6mm 4mm',
                borderLeft: `0.5pt solid ${SINGLE_DOC_RULE_LIGHT}`,
              }}
            >
              <p
                style={{
                  margin: '0 0 1.2mm 0',
                  fontSize: '8.2pt',
                  fontWeight: 600,
                  color: BRAND_COLORS.inkPrimary,
                }}
              >
                <span
                  className="yc-num"
                  style={{ color: BRAND_COLORS.copperOnLight, marginRight: '1.8mm' }}
                >
                  02
                </span>
                Liquidität schützt vor Zwang
              </p>
              <p
                style={{
                  margin: 0,
                  fontSize: '7.3pt',
                  lineHeight: 1.42,
                  color: BRAND_COLORS.inkSecondary,
                }}
              >
                Mein Notgroschen (
                <span className="yc-num" style={{ color: BRAND_COLORS.sage, fontWeight: 600 }}>
                  {fmtPrintEuro(notgroschenEuro)}
                </span>
                ) gibt dem Depot Zeit zur Erholung.
              </p>
            </div>

            <div
              style={{
                padding: '3.6mm 0 3.6mm 4mm',
                borderLeft: `0.5pt solid ${SINGLE_DOC_RULE_LIGHT}`,
              }}
            >
              <p
                style={{
                  margin: '0 0 1.2mm 0',
                  fontSize: '8.2pt',
                  fontWeight: 600,
                  color: BRAND_COLORS.inkPrimary,
                }}
              >
                <span
                  className="yc-num"
                  style={{ color: BRAND_COLORS.copperOnLight, marginRight: '1.8mm' }}
                >
                  03
                </span>
                Nachkauf nur nach Plan
              </p>
              <p
                style={{
                  margin: 0,
                  fontSize: '7.3pt',
                  lineHeight: 1.42,
                  color: BRAND_COLORS.inkSecondary,
                }}
              >
                Zusätzliche Käufe erfolgen ruhig in Tranchen aus der getrennten Reserve.
              </p>
            </div>
          </section>

          {/* Unterschriftszeile mit großzügiger Schreibhöhe (+3 mm) */}
          <div style={{ marginTop: 'auto', paddingTop: '3mm' }}>
            <SingleDocSignatureRow
              writeHeightMm={22}
              gapMm={16}
              fields={[
                { label: 'Ort, Datum', sublabel: `Stand: ${dateDE}` },
                { label: `Unterschrift (${cleanOwner})` },
              ]}
            />
          </div>
        </SingleDocPageBody>
      </div>
    </div>,
    document.body
  );
};
