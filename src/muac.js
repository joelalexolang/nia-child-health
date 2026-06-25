// =============================================================================
// muac.js — Mid-Upper-Arm-Circumference malnutrition screening (offline).
// =============================================================================
// MUAC is the simplest, most field-robust screen for acute malnutrition in
// children 6–59 months. A coloured tape gives the answer with no electricity,
// scales or training beyond a short demo, which is exactly why it works at the
// community point of care and during climate shocks when facilities are cut off.
//
// Cut-offs (WHO / Kenya IMAM guidelines, children 6–59 months):
//   < 115 mm  → Severe Acute Malnutrition (SAM)      → RED  (urgent referral)
//   115–124 mm → Moderate Acute Malnutrition (MAM)   → YELLOW (supplementary feeding)
//   ≥ 125 mm  → Adequate                              → GREEN
// Oedema of both feet = SAM regardless of MUAC (handled in imci.js).
// Under 6 months: MUAC is not validated; use weight-for-length at a facility.
// =============================================================================
'use strict';

function screenMUAC({ ageMonths = null, muacMm = null, oedemaBothFeet = false } = {}) {
  if (oedemaBothFeet) {
    return { status: 'SAM', level: 'RED', muacMm,
      note: 'Swelling of both feet means severe acute malnutrition regardless of arm size. Urgent referral to a nutrition or health facility is needed now.' };
  }
  if (muacMm == null) return { status: 'UNKNOWN', level: 'GREEN', muacMm: null, note: 'No MUAC measurement provided. If you have a MUAC tape, measure the middle of the upper arm and tell me the number, or the colour.' };
  if (ageMonths != null && ageMonths < 6) {
    return { status: 'NOT_APPLICABLE', level: 'YELLOW', muacMm,
      note: 'For a baby under 6 months, MUAC is not reliable. Please have the baby weighed and measured at a facility.' };
  }
  if (muacMm < 115) {
    return { status: 'SAM', level: 'RED', muacMm,
      note: 'This is in the RED zone (severe acute malnutrition). The child needs urgent referral to a therapeutic feeding or health facility now.' };
  }
  if (muacMm < 125) {
    return { status: 'MAM', level: 'YELLOW', muacMm,
      note: 'This is in the YELLOW zone (moderate acute malnutrition). The child should be enrolled in a supplementary feeding programme and reviewed; keep feeding energy-rich foods and attend the facility.' };
  }
  return { status: 'ADEQUATE', level: 'GREEN', muacMm,
    note: 'This is in the GREEN zone (adequate nutrition for now). Keep up good feeding, and re-screen if the child falls sick or loses weight.' };
}

module.exports = { screenMUAC };
