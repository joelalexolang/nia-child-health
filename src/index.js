// =============================================================================
// nia-child-health — open-source children's-health engine for M-Kliniki / Nia.
// =============================================================================
// One deterministic, offline-capable entry point that fuses:
//   • WHO IMCI under-5 triage          (imci.js)
//   • MUAC acute-malnutrition screen   (muac.js)
//   • Kenya KEPI immunization status   (immunization.js)
//   • Climate-health early warning     (climate.js)
// into a single safe assessment + a structured metric record (the real-time,
// child-impact data UNICEF's Venture Fund asks every grantee to generate).
//
// AI (Nia) wraps this for natural-language intake and warmth; the clinical
// decision is made HERE, by auditable rules, so it is safe and works offline.
//
// SAFETY: decision support for caregivers and community health workers, NOT a
// diagnosis or prescription. RED = seek care now. A health worker must verify.
// =============================================================================
'use strict';

const { assessIMCI, RED, YELLOW, GREEN } = require('./imci');
const { screenMUAC } = require('./muac');
const { immunizationStatus } = require('./immunization');
const { climateChildRisk } = require('./climate');

const RANK = { GREEN: 0, YELLOW: 1, RED: 2 };
const worse = (a, b) => (RANK[b] > RANK[a] ? b : a);

const DISCLAIMER =
  'This is guidance to help you decide what to do, not a diagnosis or a prescription. ' +
  'A RED result means seek care now. Please have a qualified health worker check the child, ' +
  'especially before any medicine is given.';

function assessChild(input = {}) {
  const {
    ageMonths = null, sex = null, symptoms = {},
    muacMm = null, oedemaBothFeet = false,
    dob = null, immunizationsGiven = [], today = null,
    climate = {}, nearestOpenFacility = null,
  } = input;

  const triage = assessIMCI({ ageMonths, symptoms });
  const nutrition = screenMUAC({ ageMonths, muacMm, oedemaBothFeet });
  const immunization = (dob && today) ? immunizationStatus({ dob, given: immunizationsGiven, today }) : null;
  const climateRisk = climateChildRisk({ ageMonths, climate, nearestOpenFacility });

  let level = worse(triage.level, nutrition.level || GREEN);
  const referral = level === RED || triage.referral || nutrition.status === 'SAM';

  // Human-readable, action-first summary.
  const lines = [];
  const head = level === RED ? 'URGENT: this child needs care now.'
    : level === YELLOW ? 'This child should be seen at a facility today.'
    : 'No urgent signs from what you told me. Keep watching the child.';
  lines.push(head);
  for (const c of triage.classifications) if (c.level !== GREEN) lines.push('• ' + c.name + ': ' + c.advice);
  if (nutrition.level && nutrition.level !== GREEN) lines.push('• Nutrition: ' + nutrition.note);
  if (immunization && (immunization.overdue || []).length) lines.push('• Immunization: ' + immunization.overdue.length + ' dose(s) overdue (' + immunization.overdue.map((v) => v.code).join(', ') + '). Please catch up at the clinic.');
  else if (immunization && (immunization.dueNow || []).length) lines.push('• Immunization: due now: ' + immunization.dueNow.map((v) => v.code).join(', ') + '.');
  for (const a of climateRisk.alerts) lines.push('• Climate: ' + a);
  if (climateRisk.routing) lines.push('• ' + climateRisk.routing);

  // Structured metric for impact reporting (no PII here by design).
  const metric = {
    ts: today || null,
    ageMonths,
    sex: sex || null,
    level,
    referral,
    dangerSigns: triage.dangerSigns,
    classifications: triage.classifications.filter((c) => c.level !== GREEN).map((c) => c.name),
    muacStatus: nutrition.status || null,
    immunizationOverdue: immunization ? (immunization.overdue || []).map((v) => v.code) : [],
    climateAlerts: climateRisk.alerts.length,
  };

  return { level, referral, summary: lines.join('\n'), triage, nutrition, immunization, climate: climateRisk, disclaimer: DISCLAIMER, metric };
}

module.exports = { assessChild, assessIMCI, screenMUAC, immunizationStatus, climateChildRisk, DISCLAIMER, RED, YELLOW, GREEN };
