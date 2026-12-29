import React from 'react';
import { createPortal } from 'react-dom';
import type { EmergencyFolderEntry } from '../EmergencyFolderCard';
import {
  BRAND_COLORS,
  FONT_SANS_STACK,
  FONT_SERIF_STACK,
} from './brandAssets';
import { fmtPrintDate } from './exportHelpers';
import {
  SINGLE_DOC_HAIRLINE,
  SINGLE_DOC_PAPER_BG,
  SINGLE_DOC_RULE_LIGHT,
  SINGLE_DOC_SHEET_BG,
  SingleDocHeader,
  SingleDocPageBody,
  SingleDocSignatureRow,
} from './SingleDocChrome';

export interface EmergencyAreaPrintMeta {
  id: string;
  num: string;
  label: string;
}

export const EMERGENCY_PRINT_AREAS: readonly EmergencyAreaPrintMeta[] = [
  { id: 'ef-bank', num: '01', label: 'Giro- & Tagesgeldkonten' },
  { id: 'ef-broker', num: '02', label: 'Wertpapierdepots & Sparpläne' },
  { id: 'ef-crypto', num: '03', label: 'Krypto-Wallets & Verwahrung' },
  { id: 'ef-insurance', num: '04', label: 'Versicherungen (BU, Risiko-LV, KV)' },
  { id: 'ef-property', num: '05', label: 'Immobilien, Grundbuch & Darlehen' },
  { id: 'ef-contracts', num: '06', label: 'Laufende Verträge, Miete & Abos' },
  { id: 'ef-poa', num: '07', label: 'Vorsorgevollmacht & Bankvollmacht' },
  { id: 'ef-livingwill', num: '08', label: 'Patientenverfügung' },
  { id: 'ef-will', num: '09', label: 'Testament / Erbvertrag' },
  { id: 'ef-contact', num: '10', label: 'Vertrauensperson & Steuerberater' },
];

export interface PrintEmergencyFolderProps {
  entries: readonly EmergencyFolderEntry[];
  ownerName: string;
  effectiveDateIso: string;
  trustedPersonDisplay: string;
  folderPhysicalLocation: string;
  familyLetterWhy: string;
  familyLetterWishes: string;
  familyLetterTrustedHelp: string;
  includeLetterPage?: boolean;
}

const StationerySection: React.FC<{
  roman: string;
  title: string;
  text: string;
  lineCount: number;
}> = ({ roman, title, text, lineCount }) => {
  const clean = text.trim();
  return (
    <section style={{ marginBottom: '5.2mm' }}>
      <p
        style={{
          margin: '0 0 1.4mm 0',
          fontSize: '6.9pt',
          fontWeight: 600,
          letterSpacing: '0.14em',
          textTransform: 'uppercase',
          color: BRAND_COLORS.inkPrimary,
          borderBottom: `0.5pt solid ${SINGLE_DOC_RULE_LIGHT}`,
          paddingBottom: '1.2mm',
          fontFamily: FONT_SANS_STACK,
        }}
      >
        <span
          className="yc-print-serif"
          style={{
            fontFamily: FONT_SERIF_STACK,
            fontSize: '9.6pt',
            color: BRAND_COLORS.copperOnLight,
            marginRight: '2.2mm',
            fontWeight: 600,
          }}
        >
          {roman}.
        </span>
        {title}
      </p>

      {clean ? (
        <div
          style={{
            minHeight: `${lineCount * 6.4}mm`,
            whiteSpace: 'pre-wrap',
            fontFamily: FONT_SERIF_STACK,
            fontSize: '9.5pt',
            lineHeight: 1.72,
            color: BRAND_COLORS.inkPrimary,
            paddingTop: '1.4mm',
            borderLeft: `1.5pt solid ${BRAND_COLORS.copperOnLight}`,
            paddingLeft: '4mm',
          }}
        >
          {clean}
        </div>
      ) : (
        <div>
          {Array.from({ length: lineCount }, (_, idx) => (
            <div
              key={idx}
              style={{
                height: '6.4mm',
                borderBottom: `0.45pt solid ${SINGLE_DOC_RULE_LIGHT}`,
                boxSizing: 'border-box',
              }}
            />
          ))}
        </div>
      )}
    </section>
  );
};

export const PrintEmergencyFolder: React.FC<PrintEmergencyFolderProps> = ({
  entries,
  ownerName,
  effectiveDateIso,
  trustedPersonDisplay,
  folderPhysicalLocation,
  familyLetterWhy,
  familyLetterWishes,
  familyLetterTrustedHelp,
  includeLetterPage = true,
}) => {
  if (typeof document === 'undefined') return null;

  const dateDE = fmtPrintDate(effectiveDateIso);
  const totalPages = includeLetterPage ? 2 : 1;
  const doneCount = entries.filter(
    (e) => e.status === 'done' || (e.status === undefined && e.done)
  ).length;
  const cleanOwner = ownerName.trim();
  const cleanContact = trustedPersonDisplay.trim();
  const cleanLocation = folderPhysicalLocation.trim();
  const ownerDisplayLabel = cleanOwner || 'Inhaber';

  return createPortal(
    <div
      id="yc-print-emergency-root"
      aria-label="Druckbarer 2-Seiten-Notfall-Ordner"
      className="yc-print-portal yc-paper-doc"
    >
      {/* ===================== SEITE 1: NOTFALL-ORDNER ===================== */}
      <div className="yc-print-page yc-print-page--flush-top">
        <SingleDocHeader
          topRightLabel={`NOTFALL-ORDNER · ERNSTFALL-REGISTER · ${dateDE}`}
          title="Notfall-Ordner"
          subtitle="Übersicht wichtiger Unterlagen, Verwahrorte und Ansprechpartner"
          titleRightSlot={
            <>
              <div
                className="yc-num"
                style={{
                  fontSize: '16.5pt',
                  fontWeight: 600,
                  lineHeight: 1.05,
                  color: BRAND_COLORS.copperOnDark,
                  whiteSpace: 'nowrap',
                }}
              >
                {doneCount} / {EMERGENCY_PRINT_AREAS.length}
              </div>
              <p
                style={{
                  margin: '1mm 0 0 0',
                  fontSize: '6.2pt',
                  letterSpacing: '0.14em',
                  textTransform: 'uppercase',
                  color: BRAND_COLORS.champagneOnDark,
                  whiteSpace: 'nowrap',
                }}
              >
                Bereiche erfasst
              </p>
            </>
          }
        />

        <SingleDocPageBody
          page={1}
          total={totalPages}
          outerPadding="5.5mm 14mm 9mm 14mm"
          innerPadding="5mm 7mm 5mm 7mm"
          watermarkHeightMm={148}
          watermarkOpacity={0.032}
          watermarkRightMm={-16}
          watermarkTopMm={48}
        >
          {/* Meta-Zeile (feine 0.6pt Haarlinien!) */}
          <section
            style={{
              display: 'grid',
              gridTemplateColumns: '0.9fr 1.15fr 1.15fr',
              gap: '6mm',
              marginBottom: '4mm',
              padding: '2.5mm 0 3mm 0',
              borderTop: SINGLE_DOC_HAIRLINE,
              borderBottom: SINGLE_DOC_HAIRLINE,
            }}
          >
            {[
              { label: 'Inhaber', value: cleanOwner },
              { label: 'Vertrauensperson / Telefon', value: cleanContact },
              { label: 'Ordner-Standort', value: cleanLocation },
            ].map((field) => (
              <div key={field.label} style={{ minWidth: 0 }}>
                <span
                  style={{
                    display: 'block',
                    fontSize: '5.8pt',
                    fontWeight: 600,
                    letterSpacing: '0.14em',
                    textTransform: 'uppercase',
                    color: BRAND_COLORS.inkSecondary,
                  }}
                >
                  {field.label}
                </span>
                <div
                  style={{
                    marginTop: '0.9mm',
                    minHeight: '6.2mm',
                    borderBottom: `0.45pt solid ${SINGLE_DOC_RULE_LIGHT}`,
                    display: 'flex',
                    alignItems: 'flex-end',
                    paddingBottom: '0.6mm',
                    fontSize: '8.7pt',
                    fontWeight: 500,
                    color: BRAND_COLORS.inkPrimary,
                  }}
                >
                  {field.value || '\u00a0'}
                </div>
              </div>
            ))}
          </section>

          {/* Schlanker Sicherheitshinweis */}
          <p
            style={{
              margin: '0 0 3.8mm 0',
              borderLeft: `1.6pt solid ${BRAND_COLORS.copperOnLight}`,
              paddingLeft: '3mm',
              fontSize: '7pt',
              lineHeight: 1.38,
              color: BRAND_COLORS.inkSecondary,
            }}
          >
            Ausschließlich Aktenordner, Verwahrorte und Ansprechpartner notieren —{' '}
            <strong style={{ color: BRAND_COLORS.inkPrimary, fontWeight: 600 }}>niemals</strong>{' '}
            Passwörter, PINs, TANs oder Seed-Phrasen.
          </p>

          {/* Tabelle 01–10: REGISTER-BEREICH 38 % -> ALLE 10 Einträge sauber auf 1 Zeile! */}
          <table className="yc-editorial-table" style={{ width: '100%' }}>
            <thead>
              <tr>
                <th
                  style={{
                    width: '38%',
                    textAlign: 'left',
                    borderBottom: SINGLE_DOC_HAIRLINE,
                  }}
                >
                  Register-Bereich
                </th>
                <th
                  style={{
                    width: '12%',
                    textAlign: 'left',
                    borderBottom: SINGLE_DOC_HAIRLINE,
                  }}
                >
                  Status
                </th>
                <th
                  style={{
                    width: '28%',
                    textAlign: 'left',
                    borderBottom: SINGLE_DOC_HAIRLINE,
                  }}
                >
                  Aufbewahrungsort / Aktenzeichen
                </th>
                <th
                  style={{
                    width: '22%',
                    textAlign: 'left',
                    borderBottom: SINGLE_DOC_HAIRLINE,
                  }}
                >
                  Ansprechpartner / Datum
                </th>
              </tr>
            </thead>
            <tbody>
              {EMERGENCY_PRINT_AREAS.map((area) => {
                const entry = entries.find((e) => e.id === area.id);
                const st = entry?.status ?? (entry?.done ? 'done' : 'open');
                const isDone = st === 'done';
                const isWip = st === 'wip';
                const locText = entry?.location?.trim() || entry?.note?.trim() || '';
                const conText = entry?.contact?.trim() || '';
                const chkText = entry?.lastChecked ? fmtPrintDate(entry.lastChecked) : '';

                return (
                  <tr
                    key={area.id}
                    style={{
                      height: '12.1mm',
                      borderBottom: `0.45pt solid ${SINGLE_DOC_RULE_LIGHT}`,
                    }}
                  >
                    <td
                      style={{
                        verticalAlign: 'middle',
                        paddingRight: '2.2mm',
                        borderBottomColor: SINGLE_DOC_RULE_LIGHT,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'baseline',
                          gap: '2mm',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <span
                          className="yc-num"
                          style={{
                            fontSize: '6.8pt',
                            fontWeight: 600,
                            color: BRAND_COLORS.copperOnLight,
                            width: '5.2mm',
                            flexShrink: 0,
                          }}
                        >
                          {area.num}
                        </span>
                        <strong
                          style={{
                            fontSize: '7.65pt',
                            fontWeight: 600,
                            color: BRAND_COLORS.inkPrimary,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {area.label}
                        </strong>
                      </div>
                    </td>

                    <td
                      style={{
                        verticalAlign: 'middle',
                        borderBottomColor: SINGLE_DOC_RULE_LIGHT,
                      }}
                    >
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '1.6mm',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            width: '9.5px',
                            height: '9.5px',
                            borderRadius: '0px',
                            border: isDone
                              ? `1pt solid ${BRAND_COLORS.sage}`
                              : `0.8pt solid ${BRAND_COLORS.inkSecondary}`,
                            backgroundColor: isDone ? BRAND_COLORS.sageBg : 'transparent',
                            color: BRAND_COLORS.sage,
                            fontSize: '7px',
                            fontWeight: 700,
                            lineHeight: 1,
                            flexShrink: 0,
                          }}
                        >
                          {isDone ? '✓' : ''}
                        </span>
                        <span
                          style={{
                            fontSize: '7.2pt',
                            fontWeight: isDone || isWip ? 600 : 400,
                            color: isDone
                              ? BRAND_COLORS.sage
                              : isWip
                                ? BRAND_COLORS.copperOnLight
                                : BRAND_COLORS.inkSecondary,
                          }}
                        >
                          {isDone ? 'Erledigt' : isWip ? 'In Arbeit' : 'Offen'}
                        </span>
                      </span>
                    </td>

                    <td
                      style={{
                        verticalAlign: 'middle',
                        paddingRight: '2.6mm',
                        borderBottomColor: SINGLE_DOC_RULE_LIGHT,
                      }}
                    >
                      {locText ? (
                        <span style={{ fontSize: '7.5pt', color: BRAND_COLORS.inkPrimary }}>
                          {locText}
                        </span>
                      ) : (
                        <div
                          style={{
                            height: '5.5mm',
                            borderBottom: `0.45pt solid ${SINGLE_DOC_RULE_LIGHT}`,
                          }}
                        />
                      )}
                    </td>

                    <td
                      style={{
                        verticalAlign: 'middle',
                        borderBottomColor: SINGLE_DOC_RULE_LIGHT,
                      }}
                    >
                      {conText ? (
                        <span style={{ fontSize: '7.5pt', color: BRAND_COLORS.inkPrimary }}>
                          {conText}
                        </span>
                      ) : (
                        <div
                          style={{
                            height: '5.5mm',
                            borderBottom: `0.45pt solid ${SINGLE_DOC_RULE_LIGHT}`,
                          }}
                        />
                      )}
                      {chkText && (
                        <span
                          className="yc-num"
                          style={{
                            display: 'block',
                            marginTop: '0.5mm',
                            fontSize: '6.2pt',
                            color: BRAND_COLORS.inkSecondary,
                          }}
                        >
                          Geprüft: {chkText}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Rechtlicher Hinweis (§ 1358 BGB) & 3-Spalten-Signatur (+3 mm Abstand!) */}
          <div style={{ marginTop: 'auto', paddingTop: '5mm' }}>
            <p
              style={{
                borderLeft: `1.6pt solid ${BRAND_COLORS.copperOnLight}`,
                paddingLeft: '3.2mm',
                margin: '0 0 6.5mm 0',
                fontSize: '6.85pt',
                lineHeight: 1.42,
                color: BRAND_COLORS.inkSecondary,
              }}
            >
              <strong style={{ color: BRAND_COLORS.inkPrimary, fontWeight: 600 }}>
                Rechtlicher Hinweis (Deutschland):
              </strong>{' '}
              Ohne ausdrückliche Vorsorgevollmacht und Bankvollmacht sind Angehörige gegenüber
              Banken nicht automatisch vertretungsberechtigt (§&nbsp;1358&nbsp;BGB gilt nur eng
              begrenzt für akute Gesundheitssorge). Dieses Register ersetzt weder Testament noch
              notarielle Vollmacht.
            </p>

            <SingleDocSignatureRow
              writeHeightMm={22}
              gapMm={8}
              fields={[
                { label: 'Ort, Datum', sublabel: `Stand: ${dateDE}` },
                { label: `Unterschrift (${ownerDisplayLabel})` },
                { label: 'Kenntnisnahme Vertrauensperson' },
              ]}
            />
          </div>
        </SingleDocPageBody>
      </div>

      {/* ===================== SEITE 2: BRIEF AN MEINE FAMILIE ===================== */}
      {includeLetterPage && (
        <div className="yc-print-page yc-print-page--flush-top">
          {/* Schlanker Brand-Header — rechts einzeilig, NICHTS unter dem Logo! */}
          <SingleDocHeader
            topRightLabel={`FAMILIEN-BRIEF · BEGLEITBLATT · ${dateDE}`}
            paddingXmm={14}
            iconHeightMm={9.8}
          />

          {/* Zartes Büttenpapier-Gefühl: Papierrand #F5EFE6 vs. hellere Innenfläche #FDFAF5 */}
          <SingleDocPageBody
            page={2}
            total={2}
            outerBg={SINGLE_DOC_PAPER_BG}
            sheetBg={SINGLE_DOC_SHEET_BG}
            outerPadding="6.5mm 14mm 9.5mm 14mm"
            innerPadding="8mm 10mm 5.5mm 10mm"
            watermarkHeightMm={158}
            watermarkOpacity={0.03}
            watermarkRightMm={-14}
            watermarkTopMm={42}
          >
            <div style={{ marginBottom: '6.5mm' }}>
              <div
                style={{
                  width: '20mm',
                  height: '0.85pt',
                  backgroundColor: BRAND_COLORS.copperRule,
                  marginBottom: '3.6mm',
                }}
              />
              <h2
                className="yc-print-serif"
                style={{
                  fontFamily: FONT_SERIF_STACK,
                  fontSize: '23pt',
                  fontWeight: 400,
                  lineHeight: 1.14,
                  color: BRAND_COLORS.inkPrimary,
                  margin: 0,
                }}
              >
                Brief an meine Familie
              </h2>
              <p
                style={{
                  margin: '2mm 0 0 0',
                  fontFamily: FONT_SERIF_STACK,
                  fontStyle: 'italic',
                  fontSize: '8.5pt',
                  color: BRAND_COLORS.inkSecondary,
                }}
              >
                Persönliche Gedanken und Orientierung von{' '}
                <strong style={{ color: BRAND_COLORS.inkPrimary, fontWeight: 600, fontStyle: 'normal' }}>
                  {cleanOwner || '____________________________'}
                </strong>{' '}
                · <span className="yc-num">{dateDE}</span>
              </p>
            </div>

            <StationerySection
              roman="I"
              title="Warum ich dieses Vermögen aufgebaut habe"
              text={familyLetterWhy}
              lineCount={6}
            />
            <StationerySection
              roman="II"
              title="Meine drei Wünsche für euren Umgang mit dem Geld"
              text={familyLetterWishes}
              lineCount={6}
            />
            <StationerySection
              roman="III"
              title="Seriöse Ansprechpartner (ohne Provisions-Verkauf)"
              text={familyLetterTrustedHelp}
              lineCount={5}
            />

            {/* § 2247 BGB Hinweis & Unterschrift */}
            <div style={{ marginTop: 'auto', paddingTop: '3mm' }}>
              <p
                style={{
                  borderLeft: `1.6pt solid ${BRAND_COLORS.copperOnLight}`,
                  paddingLeft: '3.2mm',
                  margin: '0 0 5mm 0',
                  fontSize: '6.85pt',
                  lineHeight: 1.42,
                  color: BRAND_COLORS.inkSecondary,
                }}
              >
                <strong style={{ color: BRAND_COLORS.inkPrimary, fontWeight: 600 }}>
                  Hinweis gemäß §&nbsp;2247&nbsp;BGB:
                </strong>{' '}
                Dieses Begleitblatt vermittelt persönliche Werte und Orientierung — es ist{' '}
                <strong style={{ color: BRAND_COLORS.inkPrimary, fontWeight: 600 }}>
                  kein
                </strong>{' '}
                formgültiges Testament. Ein eigenhändiges Testament muss vollständig
                handschriftlich verfasst sowie mit Ort, Datum und Vor- und Familiennamen
                unterschrieben sein.
              </p>

              <SingleDocSignatureRow
                writeHeightMm={21}
                gapMm={16}
                fields={[
                  { label: 'Ort, Datum', sublabel: `Stand: ${dateDE}` },
                  { label: `Unterschrift (${ownerDisplayLabel})` },
                ]}
              />
            </div>
          </SingleDocPageBody>
        </div>
      )}
    </div>,
    document.body
  );
};
