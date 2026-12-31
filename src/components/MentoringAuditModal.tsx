import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, Check, Loader2, Send, X } from "lucide-react";

type WizardStep = "intro" | 1 | 2 | 3;

const STAND_OPTIONS = [
  "Noch komplett am Anfang (kein Depot)",
  "Erste ETFs oder Aktien laufen, aber ohne klares System",
  "Depot vorhanden, ich möchte Struktur & Strategie optimieren",
] as const;

const SPARRATE_OPTIONS = [
  "Unter 200 €",
  "200 – 500 €",
  "500 – 1.000 €",
  "Über 1.000 €",
] as const;

const ZEITRAHMEN_OPTIONS = [
  "Sofort / in den nächsten 4 Wochen",
  "In den nächsten 2–3 Monaten",
  "Ich informiere mich erst mal unverbindlich",
] as const;

const STEP_META: Record<1 | 2 | 3, { title: string; counter: string; progress: number }> = {
  1: { title: "Ausgangslage", counter: "01 von 03", progress: 1 / 3 },
  2: { title: "Ziel & Start", counter: "02 von 03", progress: 2 / 3 },
  3: { title: "Kontakt", counter: "03 von 03", progress: 1 },
};

interface FormValues {
  alterBeruf: string;
  standInvestieren: string;
  sparrate: string;
  huerdeOderZiel: string;
  zeitrahmen: string;
  name: string;
  email: string;
  phone: string;
}

const EMPTY_VALUES: FormValues = {
  alterBeruf: "",
  standInvestieren: "",
  sparrate: "",
  huerdeOderZiel: "",
  zeitrahmen: "",
  name: "",
  email: "",
  phone: "",
};

type FieldErrorKey =
  | "alterBeruf"
  | "standInvestieren"
  | "sparrate"
  | "huerdeOderZiel"
  | "zeitrahmen"
  | "name"
  | "email"
  | "phone"
  | "consent";

export interface MentoringAuditModalProps {
  isOpen: boolean;
  isSubmitting: boolean;
  isSuccess: boolean;
  auditConsent: boolean;
  onChangeAuditConsent: (next: boolean) => void;
  hasPreviousCalculator: boolean;
  onReturnToPreviousCalculator: () => void;
  onClose: () => void;
  onCloseCompletely: () => void;
  onOpenDatenschutz: () => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

export const MentoringAuditModal: React.FC<MentoringAuditModalProps> = ({
  isOpen,
  isSubmitting,
  isSuccess,
  auditConsent,
  onChangeAuditConsent,
  hasPreviousCalculator,
  onReturnToPreviousCalculator,
  onClose,
  onCloseCompletely,
  onOpenDatenschutz,
  onSubmit,
}) => {
  const [step, setStep] = useState<WizardStep>("intro");
  const [values, setValues] = useState<FormValues>(EMPTY_VALUES);
  const [errors, setErrors] = useState<Partial<Record<FieldErrorKey, string>>>({});
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);
  const prevOpenRef = useRef(false);

  // Zurücksetzen beim Schließen / erneuten Öffnen nach Erfolg
  useEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = isOpen;
    if (wasOpen && !isOpen) {
      setStep("intro");
      setValues(EMPTY_VALUES);
      setErrors({});
      onChangeAuditConsent(false);
    }
  }, [isOpen, onChangeAuditConsent]);

  // Bei Erfolg Felder & Consent direkt leeren (Erfolgsansicht bleibt sichtbar bis zum Schließen)
  useEffect(() => {
    if (isSuccess) {
      setStep("intro");
      setValues(EMPTY_VALUES);
      setErrors({});
      onChangeAuditConsent(false);
    }
  }, [isSuccess, onChangeAuditConsent]);

  // Bei Schrittwechsel nach oben im Inhaltsbereich scrollen (falls sehr kleiner Viewport)
  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [step, isSuccess]);

  if (!isOpen || typeof document === "undefined") return null;

  const setField = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const validateStep = (target: 1 | 2 | 3): boolean => {
    const nextErrors: Partial<Record<FieldErrorKey, string>> = {};
    if (target === 1) {
      if (!values.alterBeruf.trim()) {
        nextErrors.alterBeruf = "Bitte kurz Alter und Beruf angeben.";
      }
      if (!values.standInvestieren) {
        nextErrors.standInvestieren = "Bitte wähle deinen aktuellen Stand.";
      }
      if (!values.sparrate) {
        nextErrors.sparrate = "Bitte wähle eine realistische Sparrate.";
      }
    } else if (target === 2) {
      if (!values.huerdeOderZiel.trim()) {
        nextErrors.huerdeOderZiel = "Bitte beschreibe kurz deine Hürde oder dein Ziel.";
      }
      if (!values.zeitrahmen) {
        nextErrors.zeitrahmen = "Bitte wähle einen Zeitrahmen.";
      }
    } else if (target === 3) {
      if (!values.name.trim()) {
        nextErrors.name = "Bitte gib deinen Vor- und Nachnamen an.";
      }
      const trimmedEmail = values.email.trim();
      if (!trimmedEmail || !trimmedEmail.includes("@") || !trimmedEmail.includes(".")) {
        nextErrors.email = "Bitte gib eine gültige E-Mail-Adresse an.";
      }
      if (!values.phone.trim()) {
        nextErrors.phone = "Bitte gib deine Telefonnummer für den Rückruf an.";
      }
      if (!auditConsent) {
        nextErrors.consent = "Bitte stimme der Datenschutzerklärung zu.";
      }
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleNext = () => {
    if (step === "intro") {
      setErrors({});
      setStep(1);
    } else if (step === 1) {
      if (validateStep(1)) setStep(2);
    } else if (step === 2) {
      if (validateStep(2)) setStep(3);
    }
  };

  const handleBack = () => {
    setErrors({});
    if (step === 1) setStep("intro");
    else if (step === 2) setStep(1);
    else if (step === 3) setStep(2);
  };

  const handleFormKeyDown = (e: React.KeyboardEvent<HTMLFormElement>) => {
    if (e.key !== "Enter") return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === "TEXTAREA" || tag === "BUTTON" || tag === "A") return;
    if (step === "intro" || step === 1 || step === 2) {
      e.preventDefault();
      handleNext();
    }
  };

  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    if (step !== 3) {
      e.preventDefault();
      handleNext();
      return;
    }
    if (!validateStep(3)) {
      e.preventDefault();
      return;
    }
    onSubmit(e);
  };

  const activeMeta = step === "intro" ? null : STEP_META[step];

  return createPortal(
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      data-audit-modal="true"
      data-audit-step={isSuccess ? "success" : String(step)}
      className="fixed inset-0 z-[200] flex items-center justify-center p-0 sm:p-4 md:p-6 bg-black/90 sm:bg-black/80 backdrop-blur-md text-[#efe7dd] font-['Montserrat',sans-serif]"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Mentoring-Audit – Der Status Quo"
        className="relative flex flex-col w-full h-[100dvh] sm:h-auto sm:max-h-[90vh] sm:max-w-2xl bg-[#111111] sm:border sm:border-[#e0937a]/30 sm:rounded-2xl shadow-[0_0_50px_rgba(224,147,122,0.14)] overflow-hidden"
      >
        {/* Fester Kopf (scrollt nie weg!) */}
        <div className="relative shrink-0 border-b border-white/[0.08] bg-[#111111]">
          {isSuccess ? (
            <div className="flex h-14 items-center justify-end px-4 sm:px-5">
              <button
                type="button"
                onClick={onClose}
                aria-label="Mentoring-Audit schließen"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 hover:bg-white/[0.05] hover:text-[#e0937a] transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          ) : step === "intro" ? (
            <div className="flex h-14 items-center justify-between px-4 sm:px-5">
              {hasPreviousCalculator ? (
                <button
                  type="button"
                  onClick={onReturnToPreviousCalculator}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#e0937a]/30 bg-[#1a1817] px-3 text-xs font-medium text-[#efe7dd] hover:border-[#e0937a] hover:text-[#e0937a] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5 text-[#e0937a]" />
                  <span>Zurück</span>
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Mentoring-Audit schließen"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 hover:bg-white/[0.05] hover:text-[#e0937a] transition-colors cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          ) : (
            <div className="flex h-[60px] items-center justify-between gap-3 px-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-2.5">
                <img
                  src="/Icon_Verlauf_HighRes.png"
                  alt=""
                  className="h-6 w-6 shrink-0 object-contain"
                />
                <div className="min-w-0 leading-tight">
                  <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#e0937a]">
                    Mentoring-Audit
                  </p>
                  <p className="truncate text-xs font-medium text-[#efe7dd]/80">
                    {activeMeta?.title}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2.5">
                <span
                  data-audit-counter="true"
                  className="text-xs font-semibold tracking-[0.06em] text-[#efe7dd]/70 tabular-nums"
                >
                  {activeMeta?.counter}
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Mentoring-Audit schließen"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gray-400 hover:bg-white/[0.05] hover:text-[#e0937a] transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
          )}

          {/* 2 px Kupfer-Fortschrittslinie direkt an der Unterkante */}
          {!isSuccess && activeMeta && (
            <div className="h-[2px] w-full bg-white/[0.06] overflow-hidden">
              <div
                data-audit-progress="true"
                className="h-full w-full bg-[#e0937a] origin-left transition-transform duration-300 ease-out"
                style={{ transform: `scaleX(${activeMeta.progress})` }}
              />
            </div>
          )}
        </div>

        {/* Erfolgsansicht */}
        {isSuccess ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
            <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-[#e0937a]/20 sm:h-24 sm:w-24">
              <Check className="h-10 w-10 text-[#e0937a] sm:h-12 sm:w-12" />
            </div>
            <h3 className="mb-3 font-serif-elegant text-2xl font-bold text-[#efe7dd] sm:text-3xl">
              Audit erfolgreich übermittelt.
            </h3>
            <p className="max-w-md text-sm font-light leading-relaxed text-gray-400 sm:text-base">
              Ich habe deine Daten erhalten und melde mich in Kürze bei dir.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-8 rounded-lg bg-[#e0937a] px-9 py-3.5 text-sm font-bold text-[#141211] transition-colors hover:bg-[#efe7dd] cursor-pointer"
            >
              Schließen
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleFormSubmit}
            onKeyDown={handleFormKeyDown}
            noValidate
            className="flex min-h-0 flex-1 flex-col"
          >
            {/* Versteckte Felder für nicht aktive Schritte (genau 1x je name im DOM!) */}
            {step !== 1 && (
              <>
                <input type="hidden" name="1_alter_beruf" value={values.alterBeruf} />
                <input type="hidden" name="2_stand_investieren" value={values.standInvestieren} />
                <input type="hidden" name="3_sparrate" value={values.sparrate} />
              </>
            )}
            {step !== 2 && (
              <>
                <input type="hidden" name="4_huerde_oder_ziel" value={values.huerdeOderZiel} />
                <input type="hidden" name="5_zeitrahmen" value={values.zeitrahmen} />
              </>
            )}
            {step !== 3 && (
              <>
                <input type="hidden" name="name" value={values.name} />
                <input type="hidden" name="email" value={values.email} />
                <input type="hidden" name="phone" value={values.phone} />
              </>
            )}

            {/* Inhaltsbereich (ohne Scrollen auf Desktop & Standard-Smartphones) */}
            <div
              ref={scrollBodyRef}
              className="flex-1 min-h-0 overflow-y-auto px-5 py-5 sm:px-8 sm:py-6 flex flex-col justify-center"
            >
              {/* SEITE 0: Intro / Begrüßung */}
              {step === "intro" && (
                <div className="mx-auto flex max-w-lg flex-col items-center text-center py-2">
                  <img
                    src="/YAGIBASAN_CAPITAL_Gesamtes_Logo_Verlauf_HighRes.png"
                    alt="Yagibasan Capital Logo"
                    className="mb-5 h-24 w-24 sm:h-28 sm:w-28 object-contain drop-shadow-[0_0_16px_rgba(224,147,122,0.28)]"
                  />
                  <h2 className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.22em] text-[#e0937a]">
                    Mentoring-Audit
                  </h2>
                  <h3 className="mb-4 font-serif-elegant text-[28px] sm:text-4xl font-bold leading-tight text-[#efe7dd]">
                    Der Status Quo
                  </h3>
                  <p className="mb-6 text-[13.5px] sm:text-[15px] font-light leading-relaxed text-[#b8aea5]">
                    Finanzielle Autonomie beginnt mit radikaler Ehrlichkeit. Dieser Fragebogen dient als Fundament unserer strategischen Zusammenarbeit. Bitte fülle die Felder offen und detailliert aus.
                  </p>
                  <div className="mb-2 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] font-medium text-[#efe7dd]/65">
                    <span>5 kurze Fragen · ca. 1 Minute</span>
                  </div>
                  <div className="mb-7 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] text-[#8a817c] tabular-nums">
                    <span>01 Ausgangslage</span>
                    <span aria-hidden="true">·</span>
                    <span>02 Ziel &amp; Start</span>
                    <span aria-hidden="true">·</span>
                    <span>03 Kontakt</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-[#e0937a] px-8 text-sm font-bold text-[#141211] transition-colors hover:bg-[#efe7dd] cursor-pointer"
                  >
                    <span>Audit starten</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}

              {/* SCHRITT 01 von 03: I. Dein Status Quo (Fragen 1–3) */}
              {step === 1 && (
                <div className="space-y-4 sm:space-y-5">
                  <div className="border-b border-[#e0937a]/20 pb-2">
                    <h4 className="text-sm sm:text-base font-bold text-[#e0937a]">
                      I. Dein Status Quo
                    </h4>
                  </div>

                  {/* Frage 1 */}
                  <div>
                    <label
                      htmlFor="audit-q1"
                      className="mb-1.5 block text-xs sm:text-[13px] font-medium text-[#efe7dd]/90"
                    >
                      1. Alter &amp; aktuelle berufliche Situation
                    </label>
                    <input
                      id="audit-q1"
                      type="text"
                      name="1_alter_beruf"
                      value={values.alterBeruf}
                      onChange={(e) => setField("alterBeruf", e.target.value)}
                      placeholder="z. B. 30, Angestellter"
                      className={`h-11 w-full rounded-lg border bg-[#141312] px-3.5 text-sm text-[#efe7dd] placeholder:text-[#8a817c]/75 focus:outline-none transition-colors ${
                        errors.alterBeruf
                          ? "border-[#d97777]/70 focus:border-[#d97777]"
                          : "border-white/10 focus:border-[#e0937a]"
                      }`}
                    />
                    {errors.alterBeruf && (
                      <p className="mt-1 text-[11px] text-[#d97777]">{errors.alterBeruf}</p>
                    )}
                  </div>

                  {/* Frage 2 — 3 Auswahl-Karten */}
                  <div>
                    <span className="mb-1.5 block text-xs sm:text-[13px] font-medium text-[#efe7dd]/90">
                      2. Wo stehst du beim Thema Investieren gerade?
                    </span>
                    <div className="flex flex-col gap-2" role="radiogroup" aria-label="2. Wo stehst du beim Thema Investieren gerade?">
                      {STAND_OPTIONS.map((opt) => {
                        const selected = values.standInvestieren === opt;
                        return (
                          <label
                            key={opt}
                            className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                              selected
                                ? "border-[#e0937a]/65 bg-[#e0937a]/[0.10] text-[#f4ede3]"
                                : "border-white/[0.08] bg-[#141312] text-[#b8aea5] hover:border-[#e0937a]/35 hover:text-[#efe7dd]"
                            }`}
                          >
                            <input
                              type="radio"
                              name="2_stand_investieren"
                              value={opt}
                              checked={selected}
                              onChange={() => setField("standInvestieren", opt)}
                              className="sr-only"
                            />
                            <span
                              aria-hidden="true"
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                                selected ? "border-[#e0937a]" : "border-white/25"
                              }`}
                            >
                              {selected && <span className="h-2 w-2 rounded-full bg-[#e0937a]" />}
                            </span>
                            <span className="text-[12.5px] sm:text-[13.5px] leading-snug">{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                    {errors.standInvestieren && (
                      <p className="mt-1 text-[11px] text-[#d97777]">{errors.standInvestieren}</p>
                    )}
                  </div>

                  {/* Frage 3 — Auswahl-Chips */}
                  <div>
                    <span className="mb-1.5 block text-xs sm:text-[13px] font-medium text-[#efe7dd]/90">
                      3. Welche monatliche Sparrate ist für dich aktuell realistisch?
                    </span>
                    <div
                      className="grid grid-cols-2 sm:grid-cols-4 gap-2.5"
                      role="radiogroup"
                      aria-label="3. Welche monatliche Sparrate ist für dich aktuell realistisch?"
                    >
                      {SPARRATE_OPTIONS.map((opt) => {
                        const selected = values.sparrate === opt;
                        return (
                          <label
                            key={opt}
                            className={`flex min-h-[42px] cursor-pointer items-center justify-center rounded-xl border px-2.5 py-2 text-center text-[12px] sm:text-[12.5px] font-medium tabular-nums transition-colors ${
                              selected
                                ? "border-[#e0937a]/70 bg-[#e0937a]/[0.14] text-[#f4ede3]"
                                : "border-white/[0.08] bg-[#141312] text-[#b8aea5] hover:border-[#e0937a]/35 hover:text-[#efe7dd]"
                            }`}
                          >
                            <input
                              type="radio"
                              name="3_sparrate"
                              value={opt}
                              checked={selected}
                              onChange={() => setField("sparrate", opt)}
                              className="sr-only"
                            />
                            <span className="whitespace-nowrap">{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                    {errors.sparrate && (
                      <p className="mt-1 text-[11px] text-[#d97777]">{errors.sparrate}</p>
                    )}
                  </div>
                </div>
              )}

              {/* SCHRITT 02 von 03: I. Dein Status Quo (Fragen 4–5) */}
              {step === 2 && (
                <div className="space-y-5">
                  <div className="border-b border-[#e0937a]/20 pb-2">
                    <h4 className="text-sm sm:text-base font-bold text-[#e0937a]">
                      I. Dein Status Quo
                    </h4>
                  </div>

                  {/* Frage 4 */}
                  <div>
                    <label
                      htmlFor="audit-q4"
                      className="mb-1.5 block text-xs sm:text-[13px] font-medium text-[#efe7dd]/90"
                    >
                      4. Was ist gerade deine größte Hürde oder dein wichtigstes Ziel?
                    </label>
                    <textarea
                      id="audit-q4"
                      name="4_huerde_oder_ziel"
                      rows={3}
                      value={values.huerdeOderZiel}
                      onChange={(e) => setField("huerdeOderZiel", e.target.value)}
                      placeholder="Kurz in 2–3 Sätzen: Was bremst dich aktuell oder wo willst du hin?"
                      className={`w-full resize-none rounded-lg border bg-[#141312] px-3.5 py-2.5 text-sm leading-relaxed text-[#efe7dd] placeholder:text-[#8a817c]/75 focus:outline-none transition-colors ${
                        errors.huerdeOderZiel
                          ? "border-[#d97777]/70 focus:border-[#d97777]"
                          : "border-white/10 focus:border-[#e0937a]"
                      }`}
                    />
                    {errors.huerdeOderZiel && (
                      <p className="mt-1 text-[11px] text-[#d97777]">{errors.huerdeOderZiel}</p>
                    )}
                  </div>

                  {/* Frage 5 — 3 Auswahl-Karten */}
                  <div>
                    <span className="mb-1.5 block text-xs sm:text-[13px] font-medium text-[#efe7dd]/90">
                      5. Wann möchtest du das Thema aktiv angehen?
                    </span>
                    <div className="flex flex-col gap-2.5" role="radiogroup" aria-label="5. Wann möchtest du das Thema aktiv angehen?">
                      {ZEITRAHMEN_OPTIONS.map((opt) => {
                        const selected = values.zeitrahmen === opt;
                        return (
                          <label
                            key={opt}
                            className={`flex min-h-[46px] cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 transition-colors ${
                              selected
                                ? "border-[#e0937a]/65 bg-[#e0937a]/[0.10] text-[#f4ede3]"
                                : "border-white/[0.08] bg-[#141312] text-[#b8aea5] hover:border-[#e0937a]/35 hover:text-[#efe7dd]"
                            }`}
                          >
                            <input
                              type="radio"
                              name="5_zeitrahmen"
                              value={opt}
                              checked={selected}
                              onChange={() => setField("zeitrahmen", opt)}
                              className="sr-only"
                            />
                            <span
                              aria-hidden="true"
                              className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors ${
                                selected ? "border-[#e0937a]" : "border-white/25"
                              }`}
                            >
                              {selected && <span className="h-2 w-2 rounded-full bg-[#e0937a]" />}
                            </span>
                            <span className="text-[12.5px] sm:text-[13.5px] leading-snug">{opt}</span>
                          </label>
                        );
                      })}
                    </div>
                    {errors.zeitrahmen && (
                      <p className="mt-1 text-[11px] text-[#d97777]">{errors.zeitrahmen}</p>
                    )}
                  </div>
                </div>
              )}

              {/* SCHRITT 03 von 03: II. Kontaktdaten */}
              {step === 3 && (
                <div className="space-y-4 sm:space-y-5">
                  <div className="border-b border-[#e0937a]/20 pb-2">
                    <h4 className="text-sm sm:text-base font-bold text-[#e0937a]">
                      II. Kontaktdaten
                    </h4>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="audit-name"
                        className="mb-1.5 block text-xs sm:text-[13px] font-medium text-[#efe7dd]/90"
                      >
                        Vor- und Nachname
                      </label>
                      <input
                        id="audit-name"
                        type="text"
                        name="name"
                        value={values.name}
                        onChange={(e) => setField("name", e.target.value)}
                        className={`h-11 w-full rounded-lg border bg-[#141312] px-3.5 text-sm text-[#efe7dd] focus:outline-none transition-colors ${
                          errors.name
                            ? "border-[#d97777]/70 focus:border-[#d97777]"
                            : "border-white/10 focus:border-[#e0937a]"
                        }`}
                      />
                      {errors.name && (
                        <p className="mt-1 text-[11px] text-[#d97777]">{errors.name}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="audit-email"
                        className="mb-1.5 block text-xs sm:text-[13px] font-medium text-[#efe7dd]/90"
                      >
                        E-Mail-Adresse
                      </label>
                      <input
                        id="audit-email"
                        type="email"
                        name="email"
                        value={values.email}
                        onChange={(e) => setField("email", e.target.value)}
                        className={`h-11 w-full rounded-lg border bg-[#141312] px-3.5 text-sm text-[#efe7dd] focus:outline-none transition-colors ${
                          errors.email
                            ? "border-[#d97777]/70 focus:border-[#d97777]"
                            : "border-white/10 focus:border-[#e0937a]"
                        }`}
                      />
                      {errors.email && (
                        <p className="mt-1 text-[11px] text-[#d97777]">{errors.email}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="audit-phone"
                        className="mb-1.5 block text-xs sm:text-[13px] font-medium text-[#efe7dd]/90"
                      >
                        Telefonnummer (Für Rückruf)
                      </label>
                      <input
                        id="audit-phone"
                        type="tel"
                        name="phone"
                        value={values.phone}
                        onChange={(e) => setField("phone", e.target.value)}
                        className={`h-11 w-full rounded-lg border bg-[#141312] px-3.5 text-sm text-[#efe7dd] focus:outline-none transition-colors ${
                          errors.phone
                            ? "border-[#d97777]/70 focus:border-[#d97777]"
                            : "border-white/10 focus:border-[#e0937a]"
                        }`}
                      />
                      {errors.phone && (
                        <p className="mt-1 text-[11px] text-[#d97777]">{errors.phone}</p>
                      )}
                    </div>
                  </div>

                  <div
                    className={`rounded-xl border bg-[#141312] p-3.5 sm:p-4 transition-colors ${
                      errors.consent ? "border-[#d97777]/60" : "border-white/[0.08]"
                    }`}
                  >
                    <label className="flex cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        name="datenschutz_akzeptiert"
                        checked={auditConsent}
                        onChange={(e) => {
                          onChangeAuditConsent(e.target.checked);
                          if (e.target.checked && errors.consent) {
                            setErrors((prev) => {
                              const next = { ...prev };
                              delete next.consent;
                              return next;
                            });
                          }
                        }}
                        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#e0937a]"
                      />
                      <span className="text-[11.5px] sm:text-xs font-light leading-relaxed text-[#b8aea5]">
                        Ich habe die{" "}
                        <a
                          href="#datenschutz"
                          onClick={() => {
                            onOpenDatenschutz();
                            onCloseCompletely();
                          }}
                          className="text-[#e0937a] hover:underline"
                        >
                          Datenschutzerklärung
                        </a>{" "}
                        zur Kenntnis genommen und stimme zu, dass meine Angaben zur Kontaktaufnahme und für Rückfragen dauerhaft gespeichert werden.
                      </span>
                    </label>
                    {errors.consent && (
                      <p className="mt-1.5 pl-7 text-[11px] text-[#d97777]">{errors.consent}</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Feste Fußleiste nur auf Schritten 01–03 */}
            {step !== "intro" && (
              <div className="shrink-0 flex items-center justify-between gap-3 border-t border-white/[0.08] bg-[#111111] px-5 pt-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:px-8 sm:pb-4">
                <button
                  type="button"
                  onClick={handleBack}
                  className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.02] px-3.5 text-xs sm:text-sm font-medium text-[#efe7dd]/80 hover:border-[#e0937a]/35 hover:text-[#efe7dd] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Zurück</span>
                </button>

                {step === 3 ? (
                  <button
                    type="submit"
                    disabled={isSubmitting || !auditConsent}
                    className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg px-5 sm:px-6 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap ${
                      isSubmitting || !auditConsent
                        ? "border border-[#e0937a]/15 bg-[#e0937a]/20 text-[#9c8e85] cursor-not-allowed"
                        : "bg-[#e0937a] text-[#141211] hover:bg-[#efe7dd] cursor-pointer"
                    }`}
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span className="sm:hidden">Wird gesendet…</span>
                        <span className="hidden sm:inline">Audit wird übermittelt…</span>
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4 shrink-0" />
                        <span className="sm:hidden">Audit absenden</span>
                        <span className="hidden sm:inline">Audit absenden &amp; Erstgespräch anfragen</span>
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-lg bg-[#e0937a] px-6 text-xs sm:text-sm font-bold text-[#141211] hover:bg-[#efe7dd] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>Weiter</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}
          </form>
        )}
      </div>
    </div>,
    document.body
  );
};

export default MentoringAuditModal;
