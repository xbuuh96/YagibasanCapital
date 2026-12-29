import React from 'react';
import { createPortal } from 'react-dom';
import type { DecisionLogEntry } from '../AuditChecklistsAndLog';
import type {
  IpsGuardrailsState,
  IpsPillarItem,
  IpsSummaryData,
} from '../IpsSummaryCard';
import {
  BRAND_COLORS,
  FONT_SANS_STACK,
  FONT_SERIF_STACK,
} from './brandAssets';
import {
  fmtPrintDate,
  fmtPrintEuro,
  fmtPrintEuroPerMonth,
  fmtPrintPct,
  sanitizeMaxCryptoPct,
} from './exportHelpers';
import {
  SINGLE_DOC_HAIRLINE,
  SINGLE_DOC_RULE_LIGHT,
  SingleDocHeader,
  SingleDocPageBody,
  SingleDocSignatureRow,
} from './SingleDocChrome';

export interface PrintIpsDocumentProps {
  isUnlocked: boolean;
  pillars: readonly IpsPillarItem[];
  overallScore: number;
  summary: IpsSummaryData;
  guardrails: IpsGuardrailsState;
  recentDecisions: readonly DecisionLogEntry[];
}

function resolvePillarColor(score: number): string {
  if (score <= 0) return '#8a7f74'; // Neutrales Taupe bei 0 % („Offen“)
  if (score >= 80) return BRAND_COLORS.sage;
  if (score >= 50) return '#c4785d'; // Satin-Kupfer
  return BRAND_COLORS.terracotta;
}

function resolvePillarStatusLabel(score: number): string {
  if (score <= 0) return 'Offen';
  if (score >= 80) return 'Stark';
  if (score >= 50) return 'In Aufbau';
  return 'Ausbauen';
}

/**
 * Großzügiges, gestochen scharfes 6-Säulen-Hexagon (+35 % größer als im Mini-Format),
 * mit sattem Padding und unbeschnittenen 8–8.5pt-Beschriftungen.
 */
const IpsPillarHexagonLarge: React.FC<{
  pillars: readonly IpsPillarItem[];
  overallScore: number;
}> = ({ pillars, overallScore }) => {
  const w = 340;
  const h = 270;
  const cx = 170;
  const cy = 128;
  const maxR = 82;
  const levels = [0.25, 0.5, 0.75, 1];

  const getPt = (idx: number, radius: number) => {
    const rad = ((-90 + idx * 60) * Math.PI) / 180;
    return {
      x: cx + radius * Math.cos(rad),
      y: cy + radius * Math.sin(rad),
    };
  };

  const poly = (radii: number[]) =>
    radii
      .map((r, i) => {
        const pt = getPt(i, r);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');

  const scoreRadii = pillars.map((p) => {
    const clamped = Math.max(0, Math.min(100, p.score));
    return clamped <= 0 ? 5 : Math.max(5, (clamped / 100) * maxR);
  });

  return (
    <div style={{ textAlign: 'center' }}>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        style={{ width: '100%', height: 'auto', display: 'block', fontFamily: FONT_SANS_STACK }}
        aria-label="6-Säulen-Hexagon"
      >
        <polygon
          points={poly(pillars.map(() => maxR))}
          fill="#faf7f2"
          stroke="#d6ccbe"
          strokeWidth="1"
        />
        {levels.slice(0, 3).map((lvl) => (
          <polygon
            key={lvl}
            points={poly(pillars.map(() => maxR * lvl))}
            fill="none"
            stroke="#e5ddd1"
            strokeWidth="0.7"
            strokeDasharray={lvl === 0.5 ? undefined : '2.2 2.5'}
          />
        ))}
        <polygon
          points={poly(pillars.map(() => maxR * 0.8))}
          fill="none"
          stroke={BRAND_COLORS.sage}
          strokeWidth="1.05"
          strokeDasharray="3.8 2.6"
          opacity="0.75"
        />
        {pillars.map((p, i) => {
          const outer = getPt(i, maxR);
          return (
            <line
              key={p.id}
              x1={cx}
              y1={cy}
              x2={outer.x.toFixed(1)}
              y2={outer.y.toFixed(1)}
              stroke="#e0d7ca"
              strokeWidth="0.75"
            />
          );
        })}
        <polygon
          points={poly(scoreRadii)}
          fill="rgba(184, 107, 82, 0.22)"
          stroke={BRAND_COLORS.copperOnLight}
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        {[0.5, 1].map((lvl) => (
          <text
            key={lvl}
            x={cx + 4}
            y={cy - maxR * lvl + 2.5}
            fill="#8c8075"
            fontSize="6.6"
            fontWeight="600"
            style={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {Math.round(lvl * 100)}
          </text>
        ))}
        {pillars.map((p, i) => {
          const dPt = getPt(i, scoreRadii[i]);
          const isTop = i === 0;
          const isBottom = i === 3;
          const isRight = i === 1 || i === 2;
          const anchor: 'middle' | 'start' | 'end' =
            isTop || isBottom ? 'middle' : isRight ? 'start' : 'end';
          const lDist = isTop ? 105 : isBottom ? 105 : 98;
          const lPt = getPt(i, lDist);
          const titleY = isTop ? lPt.y - 6 : isBottom ? lPt.y + 3 : lPt.y - 2;
          const pctY = titleY + 11;
          const col = resolvePillarColor(Math.round(p.score));

          return (
            <g key={p.id}>
              <circle cx={dPt.x} cy={dPt.y} r="3.8" fill={col} stroke="#faf7f2" strokeWidth="1.2" />
              <text
                x={lPt.x}
                y={titleY}
                textAnchor={anchor}
                fill={BRAND_COLORS.inkPrimary}
                fontSize="8.8"
                fontWeight="600"
              >
                {p.shortLabel}
              </text>
              <text
                x={lPt.x}
                y={pctY}
                textAnchor={anchor}
                fill={col}
                fontSize="8.3"
                fontWeight="700"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {fmtPrintPct(Math.round(p.score), 0, 0)}
              </text>
            </g>
          );
        })}
      </svg>
      <p
        className="yc-num"
        style={{
          margin: '0.6mm 0 0 0',
          fontSize: '7.2pt',
          fontWeight: 600,
          color: resolvePillarColor(overallScore),
        }}
      >
        Gesamt: {fmtPrintPct(overallScore, 0, 0)}
      </p>
    </div>
  );
};

export const PrintIpsDocument: React.FC<PrintIpsDocumentProps> = ({
  isUnlocked,
  pillars,
  overallScore,
  summary,
  guardrails,
  recentDecisions,
}) => {
  if (!isUnlocked || typeof document === 'undefined') return null;

  const displayOwner = summary.ownerName.trim() || 'Persönlicher Anlageplan';
  const horizonYears = Math.max(1, summary.targetAge - summary.age);
  const fullCrashRule = summary.stressNote.trim();
  const maxCryptoPct = sanitizeMaxCryptoPct(guardrails.ipsMaxCryptoPct);
  const maxStockPct =
    typeof guardrails.ipsMaxStockPct === 'number' &&
    Number.isFinite(guardrails.ipsMaxStockPct)
      ? guardrails.ipsMaxStockPct
      : 0;
  const bandPct =
    typeof guardrails.ipsRebalanceBandPct === 'number' &&
    Number.isFinite(guardrails.ipsRebalanceBandPct)
      ? guardrails.ipsRebalanceBandPct
      : 5;

  const hasDebts = (summary.debtsEuro ?? 0) > 0;
  const wealthLabel = hasDebts ? 'Nettovermögen' : 'Gesamtvermögen';
  const wealthValueEuro = hasDebts
    ? summary.netWorthEuro
    : (summary.grossAssetsEuro ?? summary.netWorthEuro);

  const cryptoOverBy = Math.round((summary.cryptoPct - maxCryptoPct) * 10) / 10;
  const stockOverBy = Math.round((summary.stocksPct - maxStockPct) * 10) / 10;

  const cadenceLabel =
    guardrails.ipsRebalanceCadence === 'halfyear'
      ? `ab ±${bandPct}\u00a0% Abweichung · halbjährlich`
      : `ab ±${bandPct}\u00a0% Abweichung · jährlich`;

  const brokerNoteClean = guardrails.ipsBrokerNote.trim().replace(/\.+$/, '');
  const coolDownHours = Math.max(0, Math.round(guardrails.ipsCoolDownHours));
  const topDecisions = recentDecisions.slice(0, 2);

  return createPortal(
    <div
      id="yc-print-ips-root"
      aria-label="Druckbare 1-Seiten-Anlage-Mandats-Urkunde"
      className="yc-print-portal yc-paper-doc"
    >
      <div className="yc-print-page yc-print-page--flush-top">
        <SingleDocHeader
          topRightLabel={`INVESTMENT POLICY STATEMENT · ${summary.effectiveManifestDate}`}
          title="Anlage-Mandat & Leitgedanken"
          subtitle="Persönliche Selbstverpflichtung für langfristige Entscheidungen"
          titleRightSlot={
            <span
              style={{
                display: 'inline-block',
                fontSize: '7.2pt',
                fontWeight: 600,
                letterSpacing: '0.16em',
                textTransform: 'uppercase',
                color: summary.manifestSigned
                  ? '#8ec7a8'
                  : BRAND_COLORS.copperOnDark,
                border: `0.6pt solid ${
                  summary.manifestSigned
                    ? 'rgba(122,176,147,0.5)'
                    : 'rgba(224,147,122,0.5)'
                }`,
                padding: '1.2mm 3mm',
              }}
            >
              {summary.manifestSigned ? 'Bestätigt' : 'Entwurf'}
            </span>
          }
        />

        <SingleDocPageBody
          page={1}
          total={1}
          outerPadding="5mm 14mm 8.5mm 14mm"
          innerPadding="4.8mm 7.2mm 4.6mm 7.2mm"
          watermarkHeightMm={148}
          watermarkOpacity={0.03}
          watermarkRightMm={-14}
          watermarkTopMm={42}
        >
          {/* 4-Spalten-Status-Streifen (feine 0.6pt Haarlinien) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1.05fr 1.15fr 1.05fr 0.65fr',
              borderTop: SINGLE_DOC_HAIRLINE,
              borderBottom: SINGLE_DOC_HAIRLINE,
              padding: '2mm 0',
              marginBottom: '3.6mm',
              fontSize: '7.4pt',
              color: BRAND_COLORS.inkPrimary,
              whiteSpace: 'nowrap',
            }}
          >
            <span>
              <span style={{ color: BRAND_COLORS.inkSecondary, marginRight: '1.2mm' }}>
                Mandat:
              </span>
              <strong style={{ fontWeight: 600 }}>{displayOwner}</strong>
            </span>
            <span
              className="yc-num"
              style={{
                borderLeft: `0.5pt solid ${SINGLE_DOC_RULE_LIGHT}`,
                paddingLeft: '3mm',
              }}
            >
              <span style={{ color: BRAND_COLORS.inkSecondary, marginRight: '1.2mm' }}>
                Horizont:
              </span>
              <strong style={{ fontWeight: 600 }}>
                {summary.age} → {summary.targetAge} ({horizonYears}&nbsp;J.)
              </strong>
            </span>
            <span
              className="yc-num"
              style={{
                borderLeft: `0.5pt solid ${SINGLE_DOC_RULE_LIGHT}`,
                paddingLeft: '3mm',
              }}
            >
              <span style={{ color: BRAND_COLORS.inkSecondary, marginRight: '1.2mm' }}>
                Yagibasan-Score:
              </span>
              <strong
                style={{
                  fontWeight: 600,
                  color: resolvePillarColor(overallScore),
                }}
              >
                {fmtPrintPct(overallScore, 0, 0)}
              </strong>
            </span>
            <span
              style={{
                borderLeft: `0.5pt solid ${SINGLE_DOC_RULE_LIGHT}`,
                paddingLeft: '3mm',
                textAlign: 'right',
                fontWeight: 600,
                color: summary.manifestSigned
                  ? BRAND_COLORS.sage
                  : BRAND_COLORS.copperOnLight,
              }}
            >
              {summary.manifestSigned ? 'Bestätigt' : 'Entwurf'}
            </span>
          </div>

          {/* Säulen-Visualisierung: großes 6-Säulen-Hexagon links + 6-Zeilen-Übersicht rechts */}
          <section style={{ marginBottom: '3.8mm' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                borderBottom: SINGLE_DOC_HAIRLINE,
                paddingBottom: '1.1mm',
                marginBottom: '1.8mm',
              }}
            >
              <span
                style={{
                  fontSize: '6.3pt',
                  fontWeight: 600,
                  letterSpacing: '0.18em',
                  textTransform: 'uppercase',
                  color: BRAND_COLORS.copperOnLight,
                }}
              >
                YAGIBASAN-SCORE · 6 SÄULEN
              </span>
              <span
                className="yc-num"
                style={{
                  fontSize: '6.6pt',
                  color: BRAND_COLORS.inkSecondary,
                }}
              >
                Ziel: ≥&nbsp;80&nbsp;%
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '79mm 1fr',
                gap: '5.5mm',
                alignItems: 'center',
              }}
            >
              <IpsPillarHexagonLarge pillars={pillars} overallScore={overallScore} />

              <div>
                {pillars.map((p) => {
                  const clamped = Math.min(100, Math.max(0, Math.round(p.score)));
                  const barColor = resolvePillarColor(clamped);
                  const statusLabel = resolvePillarStatusLabel(clamped);
                  return (
                    <div
                      key={p.id}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '5.8mm 24mm 1fr 10.5mm 16mm',
                        alignItems: 'center',
                        gap: '2.2mm',
                        padding: '1.9mm 0',
                        borderBottom: `0.45pt solid ${SINGLE_DOC_RULE_LIGHT}`,
                      }}
                    >
                      <span
                        className="yc-num"
                        style={{
                          fontSize: '6.5pt',
                          fontWeight: 600,
                          color: BRAND_COLORS.copperOnLight,
                        }}
                      >
                        {p.num}
                      </span>
                      <span
                        style={{
                          fontSize: '7.4pt',
                          fontWeight: 600,
                          color: BRAND_COLORS.inkPrimary,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {p.shortLabel}
                      </span>
                      <div
                        style={{
                          height: '2.1mm',
                          backgroundColor: '#e8dfd3',
                          position: 'relative',
                        }}
                      >
                        {clamped > 0 && (
                          <div
                            style={{
                              height: '100%',
                              width: `${clamped}%`,
                              backgroundColor: barColor,
                            }}
                          />
                        )}
                      </div>
                      <span
                        className="yc-num"
                        style={{
                          fontSize: '7.5pt',
                          fontWeight: 600,
                          color: barColor,
                          textAlign: 'right',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {clamped}&nbsp;%
                      </span>
                      <span
                        style={{
                          fontSize: '6.4pt',
                          fontWeight: 500,
                          color: clamped <= 0 ? '#8a7f74' : BRAND_COLORS.inkSecondary,
                          textAlign: 'right',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {statusLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* I. Verbindliches Regelwerk (§ 1 bis § 5) */}
          <section style={{ marginBottom: '3.6mm' }}>
            <div
              style={{
                fontSize: '6.3pt',
                fontWeight: 600,
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
                color: BRAND_COLORS.copperOnLight,
                paddingBottom: '1.1mm',
                borderBottom: SINGLE_DOC_HAIRLINE,
                marginBottom: '2.2mm',
              }}
            >
              I. Verbindliches Regelwerk
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                columnGap: '7mm',
                rowGap: '2.4mm',
              }}
            >
              {/* § 1 */}
              <div
                style={{
                  borderBottom: `0.45pt solid ${SINGLE_DOC_RULE_LIGHT}`,
                  paddingBottom: '2mm',
                }}
              >
                <p
                  style={{
                    fontSize: '7.2pt',
                    fontWeight: 600,
                    letterSpacing: '0.04em',
                    color: BRAND_COLORS.inkPrimary,
                    margin: '0 0 0.9mm 0',
                  }}
                >
                  <span style={{ color: BRAND_COLORS.copperOnLight, marginRight: '1.5mm' }}>
                    §&nbsp;1
                  </span>
                  Vermögensstatus &amp; Zielhorizont
                </p>
                <p
                  style={{
                    fontSize: '7.55pt',
                    lineHeight: 1.42,
                    color: BRAND_COLORS.inkSecondary,
                    margin: 0,
                  }}
                >
                  Ausgangsbasis {wealthLabel}{' '}
                  <strong className="yc-num" style={{ color: BRAND_COLORS.inkPrimary }}>
                    {fmtPrintEuro(wealthValueEuro)}
                  </strong>
                  , Zielkapital{' '}
                  <strong className="yc-num" style={{ color: BRAND_COLORS.inkPrimary }}>
                    {fmtPrintEuro(summary.targetCapitalEuro)}
                  </strong>{' '}
                  bis Alter{' '}
                  <strong className="yc-num" style={{ color: BRAND_COLORS.inkPrimary }}>
                    {summary.targetAge}
                  </strong>{' '}
                  (Anlagehorizont{' '}
                  <span className="yc-num">{horizonYears}&nbsp;Jahre</span>).
                </p>
              </div>

              {/* § 2 */}
              <div
                style={{
                  borderBottom: `0.45pt solid ${SINGLE_DOC_RULE_LIGHT}`,
                  paddingBottom: '2mm',
                }}
              >
                <p
                  style={{
                    fontSize: '7.2pt',
                    fontWeight: 600,
                    letterSpacing: '0.04em',
                    color: BRAND_COLORS.inkPrimary,
                    margin: '0 0 0.9mm 0',
                  }}
                >
                  <span style={{ color: BRAND_COLORS.copperOnLight, marginRight: '1.5mm' }}>
                    §&nbsp;2
                  </span>
                  Sparsystem &amp; Sicherheitsnetz
                </p>
                <p
                  style={{
                    fontSize: '7.55pt',
                    lineHeight: 1.42,
                    color: BRAND_COLORS.inkSecondary,
                    margin: 0,
                  }}
                >
                  Laufende Sparrate{' '}
                  <strong className="yc-num" style={{ color: BRAND_COLORS.inkPrimary }}>
                    {fmtPrintEuroPerMonth(summary.monthlySavingsEuro)}
                  </strong>{' '}
                  (<span className="yc-num">{fmtPrintPct(summary.savingsRatePct, 1, 1)}</span>{' '}
                  Sparquote). Notgroschen-Ziel:{' '}
                  <strong className="yc-num" style={{ color: BRAND_COLORS.sage }}>
                    {fmtPrintEuro(summary.emergencyTargetEuro)}
                  </strong>{' '}
                  (<span className="yc-num">{summary.emergencyTargetMonths}&nbsp;Mt.</span>{' '}
                  Fixkosten).
                </p>
              </div>

              {/* § 3 mit Klammer-Fix & aktiver Limit-Prüfung */}
              <div
                style={{
                  borderBottom: `0.45pt solid ${SINGLE_DOC_RULE_LIGHT}`,
                  paddingBottom: '2mm',
                }}
              >
                <p
                  style={{
                    fontSize: '7.2pt',
                    fontWeight: 600,
                    letterSpacing: '0.04em',
                    color: BRAND_COLORS.inkPrimary,
                    margin: '0 0 0.9mm 0',
                  }}
                >
                  <span style={{ color: BRAND_COLORS.copperOnLight, marginRight: '1.5mm' }}>
                    §&nbsp;3
                  </span>
                  Ziel-Allokation &amp; Risiko-Grundsätze
                </p>
                <p
                  style={{
                    fontSize: '7.45pt',
                    lineHeight: 1.42,
                    color: BRAND_COLORS.inkSecondary,
                    margin: 0,
                  }}
                >
                  <strong style={{ color: BRAND_COLORS.inkPrimary, fontWeight: 600 }}>
                    Liquidität
                  </strong>{' '}
                  {fmtPrintPct(summary.liquidPct, 0, 0)} (Notgroschen{' '}
                  {fmtPrintPct(summary.notgroschenPct, 0, 0)} · Reserve{' '}
                  {fmtPrintPct(summary.reservePct, 0, 0)}) ·{' '}
                  <strong style={{ color: BRAND_COLORS.inkPrimary, fontWeight: 600 }}>ETFs</strong>{' '}
                  {fmtPrintPct(summary.etfsPct, 0, 0)}
                  {(summary.stocksPct > 0 || maxStockPct > 0) && (
                    <>
                      {' · '}
                      <strong
                        style={{
                          color:
                            stockOverBy > 0 ? BRAND_COLORS.terracotta : BRAND_COLORS.inkPrimary,
                          fontWeight: 600,
                        }}
                      >
                        Einzelaktien {fmtPrintPct(summary.stocksPct, 0, 0)}
                        {stockOverBy > 0
                          ? ` > max.\u00a0${fmtPrintPct(maxStockPct, 0, 0)}`
                          : ` (max.\u00a0${fmtPrintPct(maxStockPct, 0, 0)})`}
                      </strong>
                      {stockOverBy > 0 && (
                        <span style={{ color: BRAND_COLORS.terracotta, fontWeight: 500 }}>
                          {' '}
                          (aktuell +{fmtPrintPct(stockOverBy, 1, 0).replace('\u00a0%', '\u00a0%-Pkt.')}{' '}
                          über Limit)
                        </span>
                      )}
                    </>
                  )}
                  {' · '}
                  <strong
                    style={{
                      color:
                        cryptoOverBy > 0 ? BRAND_COLORS.terracotta : BRAND_COLORS.inkPrimary,
                      fontWeight: 600,
                    }}
                  >
                    Krypto {fmtPrintPct(summary.cryptoPct, 0, 0)}
                    {cryptoOverBy > 0
                      ? ` > max.\u00a0${fmtPrintPct(maxCryptoPct, 0, 0)}`
                      : ` (max.\u00a0${fmtPrintPct(maxCryptoPct, 0, 0)})`}
                  </strong>
                  {cryptoOverBy > 0 && (
                    <span style={{ color: BRAND_COLORS.terracotta, fontWeight: 500 }}>
                      {' '}
                      (aktuell +{fmtPrintPct(cryptoOverBy, 1, 0).replace('\u00a0%', '\u00a0%-Pkt.')}{' '}
                      über Limit)
                    </span>
                  )}
                  . Rebalancing:{' '}
                  <strong style={{ color: BRAND_COLORS.inkPrimary, fontWeight: 600 }}>
                    {cadenceLabel}
                  </strong>
                  . Bedenkzeit:{' '}
                  <strong className="yc-num" style={{ color: BRAND_COLORS.inkPrimary }}>
                    {coolDownHours}&nbsp;Std.
                  </strong>
                  {brokerNoteClean ? ` · Ausführung: ${brokerNoteClean}.` : ''}
                </p>
              </div>

              {/* § 4 */}
              <div
                style={{
                  borderBottom: `0.45pt solid ${SINGLE_DOC_RULE_LIGHT}`,
                  paddingBottom: '2mm',
                }}
              >
                <p
                  style={{
                    fontSize: '7.2pt',
                    fontWeight: 600,
                    letterSpacing: '0.04em',
                    color: BRAND_COLORS.inkPrimary,
                    margin: '0 0 0.9mm 0',
                  }}
                >
                  <span style={{ color: BRAND_COLORS.copperOnLight, marginRight: '1.5mm' }}>
                    §&nbsp;4
                  </span>
                  Entnahme, Steuern &amp; Vorsorge
                </p>
                <p
                  style={{
                    fontSize: '7.45pt',
                    lineHeight: 1.42,
                    color: BRAND_COLORS.inkSecondary,
                    margin: 0,
                  }}
                >
                  Entnahmequote{' '}
                  <strong className="yc-num" style={{ color: BRAND_COLORS.inkPrimary }}>
                    {fmtPrintPct(summary.retireSwrPct, 1, 1)}
                  </strong>{' '}
                  · Ausstieg Alter{' '}
                  <strong className="yc-num" style={{ color: BRAND_COLORS.inkPrimary }}>
                    {summary.retireExitAge}
                  </strong>{' '}
                  · Rente ab{' '}
                  <strong className="yc-num" style={{ color: BRAND_COLORS.inkPrimary }}>
                    {summary.retirePensionAge}
                  </strong>
                  . FIFO:{' '}
                  <strong style={{ color: BRAND_COLORS.inkPrimary, fontWeight: 600 }}>
                    {summary.fifoStrategyLabel}
                  </strong>{' '}
                  · Freibetrag{' '}
                  <span className="yc-num">
                    {fmtPrintEuro(summary.fsaTotalEuro)} / {fmtPrintEuro(summary.fsaLimitEuro)}
                  </span>{' '}
                  · Notfall-Ordner{' '}
                  <span className="yc-num">
                    {summary.efDoneCount}/{summary.efTotalCount}
                  </span>
                  .
                </p>
              </div>

              {/* § 5 Vollbreite — ruhige Kupfer-Linie links, „im Bereich Stresstest“ */}
              <div
                style={{
                  gridColumn: '1 / -1',
                  borderLeft: `1.6pt solid ${BRAND_COLORS.copperOnLight}`,
                  paddingLeft: '3.4mm',
                  paddingTop: '0.6mm',
                  paddingBottom: '0.6mm',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    justifyContent: 'space-between',
                    gap: '4mm',
                    marginBottom: '0.7mm',
                  }}
                >
                  <p
                    style={{
                      fontSize: '7.2pt',
                      fontWeight: 600,
                      letterSpacing: '0.04em',
                      color: BRAND_COLORS.inkPrimary,
                      margin: 0,
                    }}
                  >
                    <span style={{ color: BRAND_COLORS.copperOnLight, marginRight: '1.5mm' }}>
                      §&nbsp;5
                    </span>
                    Persönliche Crash-Spielregel (Stresstest{' '}
                    <span className="yc-num">
                      {'\u2212'}
                      {fmtPrintPct(summary.stressDropPct, 0, 0)}
                    </span>
                    )
                  </p>
                  <span
                    style={{
                      fontSize: '5.8pt',
                      fontWeight: 600,
                      letterSpacing: '0.12em',
                      textTransform: 'uppercase',
                      color: BRAND_COLORS.inkSecondary,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    Krisen-Grundsatz
                  </span>
                </div>
                {fullCrashRule ? (
                  <p
                    style={{
                      fontSize: '7.6pt',
                      lineHeight: 1.42,
                      color: BRAND_COLORS.inkPrimary,
                      margin: 0,
                      whiteSpace: 'pre-line',
                    }}
                  >
                    {fullCrashRule}
                  </p>
                ) : (
                  <p
                    style={{
                      fontSize: '7.45pt',
                      lineHeight: 1.42,
                      fontStyle: 'italic',
                      color: BRAND_COLORS.inkSecondary,
                      margin: 0,
                    }}
                  >
                    Noch nicht individuell formuliert — im Bereich Stresstest ergänzen oder
                    bei Unterzeichnung handschriftlich festlegen.
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* II. Die sechs Grundsätze meines Investment-Manifests */}
          <section style={{ marginBottom: topDecisions.length > 0 ? '2.5mm' : '2mm' }}>
            <div
              style={{
                fontSize: '6.3pt',
                fontWeight: 600,
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
                color: BRAND_COLORS.copperOnLight,
                paddingBottom: '1.1mm',
                borderBottom: SINGLE_DOC_HAIRLINE,
              }}
            >
              II. Die sechs Grundsätze meines Investment-Manifests
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                borderBottom: SINGLE_DOC_HAIRLINE,
              }}
            >
              {summary.manifestPrinciples.map((p, idx) => {
                const isFirstRow = idx < 3;
                const isFirstCol = idx % 3 === 0;
                return (
                  <div
                    key={p.num}
                    style={{
                      padding: '2.5mm 2.8mm',
                      paddingLeft: isFirstCol ? 0 : '3mm',
                      paddingRight: idx % 3 === 2 ? 0 : '2.8mm',
                      borderLeft: isFirstCol
                        ? 'none'
                        : `0.45pt solid ${SINGLE_DOC_RULE_LIGHT}`,
                      borderBottom: isFirstRow
                        ? `0.45pt solid ${SINGLE_DOC_RULE_LIGHT}`
                        : 'none',
                      boxSizing: 'border-box',
                    }}
                  >
                    <p
                      className="yc-print-serif"
                      style={{
                        fontFamily: FONT_SERIF_STACK,
                        fontSize: '8.7pt',
                        fontWeight: 600,
                        color: BRAND_COLORS.inkPrimary,
                        margin: '0 0 0.8mm 0',
                        lineHeight: 1.2,
                      }}
                    >
                      <span
                        className="yc-num"
                        style={{
                          color: BRAND_COLORS.copperOnLight,
                          fontFamily: FONT_SANS_STACK,
                          fontSize: '6.6pt',
                          fontWeight: 600,
                          letterSpacing: '0.08em',
                          marginRight: '1.6mm',
                        }}
                      >
                        {p.num}
                      </span>
                      {p.title}
                    </p>
                    <p
                      style={{
                        fontSize: '7.05pt',
                        lineHeight: 1.38,
                        color: BRAND_COLORS.inkSecondary,
                        margin: 0,
                      }}
                    >
                      {p.text}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Optional: III. Dokumentierte Leit-Entscheidungen */}
          {topDecisions.length > 0 && (
            <section style={{ marginBottom: '2mm' }}>
              <div
                style={{
                  fontSize: '6.1pt',
                  fontWeight: 600,
                  letterSpacing: '0.16em',
                  textTransform: 'uppercase',
                  color: BRAND_COLORS.copperOnLight,
                  marginBottom: '1mm',
                }}
              >
                III. Dokumentierte Leit-Entscheidungen
              </div>
              {topDecisions.map((dec, idx) => (
                <p
                  key={dec.id}
                  style={{
                    fontSize: '7.1pt',
                    lineHeight: 1.34,
                    color: BRAND_COLORS.inkSecondary,
                    margin: idx > 0 ? '0.6mm 0 0 0' : 0,
                    paddingBottom: '0.6mm',
                    borderBottom: `0.4pt solid ${SINGLE_DOC_RULE_LIGHT}`,
                  }}
                >
                  <strong
                    className="yc-num"
                    style={{ color: BRAND_COLORS.copperOnLight, fontWeight: 600 }}
                  >
                    {fmtPrintDate(dec.date)}
                  </strong>{' '}
                  ·{' '}
                  <strong style={{ fontWeight: 600, color: BRAND_COLORS.inkPrimary }}>
                    {dec.title}
                  </strong>
                  {dec.reason ? ` — ${dec.reason}` : ''}
                </p>
              ))}
            </section>
          )}

          {/* Unterschriftsblock — feine 0.6pt Haarlinie, 18 mm freie Schreibhöhe */}
          <div style={{ marginTop: 'auto', paddingTop: '2mm' }}>
            <p
              style={{
                fontSize: '7pt',
                lineHeight: 1.36,
                color: BRAND_COLORS.inkSecondary,
                margin: '0 0 0.8mm 0',
                fontStyle: 'italic',
                borderTop: SINGLE_DOC_HAIRLINE,
                paddingTop: '2mm',
              }}
            >
              Selbstverpflichtung: Ich treffe meine finanziellen Entscheidungen langfristig,
              kostenbewusst und diszipliniert nach den oben festgelegten Grundsätzen — auch in
              unruhigen Marktphasen.
            </p>

            <SingleDocSignatureRow
              writeHeightMm={17.5}
              gapMm={14}
              fields={[
                { label: 'Ort, Datum', sublabel: `Stand: ${summary.effectiveManifestDate}` },
                {
                  label: `Persönliche Unterschrift (${displayOwner})`,
                  prefilledText: summary.manifestSigned
                    ? `${displayOwner} (digital bestätigt am ${summary.effectiveManifestDate})`
                    : undefined,
                },
              ]}
            />
          </div>
        </SingleDocPageBody>
      </div>
    </div>,
    document.body
  );
};
