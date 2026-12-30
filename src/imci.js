// =============================================================================
// imci.js — WHO IMCI under-5 triage (deterministic, offline, auditable).
// =============================================================================
// Integrated Management of Childhood Illness (IMCI) is the WHO/UNICEF standard
// for assessing and classifying sick children aged 2 months to 5 years at
// first-level facilities and in the community. This module encodes the core
// danger-sign and main-symptom logic as PLAIN RULES so it runs fully offline
// with no AI, is auditable line-by-line, and never hallucinates on a child's
// health. Nia (AI) sits ON TOP for natural-language intake; the clinical call
// is made here, by rules.
//
// SAFETY: this is DECISION SUPPORT for caregivers and community health workers,
// not a diagnosis or prescription. Any RED classification means seek care now.
// A qualified health worker must verify before treatment. (See DISCLAIMER.)
//
// Levels: RED = urgent referral / severe; YELLOW = treat at facility today;
//         GREEN = home care + advice + when to return.
//
// Basis: WHO IMCI chart booklet (general danger signs; cough/pneumonia fast-
// breathing thresholds; diarrhoea/dehydration; fever; ear; malnutrition/anaemia).
// =============================================================================
'use strict';

const RED = 'RED', YELLOW = 'YELLOW', GREEN = 'GREEN';
const RANK = { GREEN: 0, YELLOW: 1, RED: 2 };
const worse = (a, b) => (RANK[b] > RANK[a] ? b : a);

// Fast-breathing cutoffs by age (breaths/min) — pneumonia if at/above.
function fastBreathingCutoff(ageMonths) {
  if (ageMonths < 2) return 60;       // young infant (separate IMCI chart)
  if (ageMonths < 12) return 50;      // 2–11 months
  return 40;                          // 12–59 months
}

// s = symptoms object (all optional booleans/numbers). Returns classifications.
function assessIMCI({ ageMonths = null, symptoms = {} } = {}) {
  const s = symptoms || {};
  const classifications = [];
  const dangerSigns = [];
  let level = GREEN;
  // Age may arrive as text or be missing or nonsense. Only a real number counts.
  const age = ageMonths === null || ageMonths === '' || !(Number(ageMonths) >= 0) ? null : Number(ageMonths);
  const youngInfant = age !== null && age < 2;
  const hasFever = s.feverDays != null || !!s.feverNow || !!s.fever;
  const add = (name, lvl, advice) => { classifications.push({ name, level: lvl, advice }); level = worse(level, lvl); };

  // ---- General danger signs (any one → very severe disease, URGENT) ----
  if (s.notFeeding) dangerSigns.push('not able to drink or breastfeed');
  if (s.vomitsEverything) dangerSigns.push('vomits everything');
  if (s.convulsions) dangerSigns.push('convulsions');
  if (s.convulsingNow) dangerSigns.push('convulsing now');
  if (s.lethargic || s.unconscious) dangerSigns.push('lethargic or unconscious');
  if (dangerSigns.length) {
    add('General danger sign present', RED,
      'This child has a danger sign and needs urgent care NOW. Go to the nearest health facility or hospital immediately; if very ill, call an ambulance. Keep the child warm and, if breastfeeding and able, keep feeding.');
  }

  // ---- Young infant (under 2 months): the IMCI young-infant chart is stricter ----
  const infantBreathing = youngInfant && (s.chestIndrawing || s.stridorCalm || Number(s.breathsPerMin) >= fastBreathingCutoff(age));
  if (youngInfant && (hasFever || infantBreathing)) {
    add('Possible serious infection in a baby under 2 months', RED,
      'Fever or fast or hard breathing in a baby under 2 months is an emergency. Go to a health facility NOW. Keep the baby warm and keep breastfeeding on the way.');
  }

  // ---- Cough or difficult breathing ----
  if (s.coughDays != null || s.breathsPerMin != null || s.chestIndrawing || s.stridorCalm) {
    if (s.chestIndrawing || s.stridorCalm) {
      add('Severe pneumonia or very severe disease', RED,
        'Fast or hard breathing with the chest pulling in is dangerous. Seek urgent care at a facility now.');
    } else if (age === null && Number(s.breathsPerMin) >= 60) {
      add('Very fast breathing (age not given)', RED,
        'This breathing is very fast for a child of any age. Seek urgent care at a facility now.');
    } else if (age === null && Number(s.breathsPerMin) >= 40) {
      add('Possibly fast breathing (age needed)', YELLOW,
        'Whether this breathing is too fast depends on age. Have the child seen at a facility today.');
    } else if (s.breathsPerMin != null && age !== null && !youngInfant && s.breathsPerMin >= fastBreathingCutoff(age)) {
      add('Pneumonia (fast breathing)', YELLOW,
        'Breathing is faster than normal for the age. The child should be seen and started on the right antibiotic at a facility today.');
    } else if (s.coughDays != null && s.coughDays >= 14) {
      add('Cough 14 days or more', YELLOW, 'A long cough needs assessment (including for TB). Please attend a facility.');
    } else if (!infantBreathing && (s.coughDays != null || s.breathsPerMin != null)) {
      add('Cough or cold (no pneumonia)', GREEN,
        'Soothe the throat, offer fluids and feeds, and keep the child comfortable. Return if breathing becomes fast or difficult, or the child cannot drink.');
    }
  }

  // ---- Diarrhoea ----
  if (s.diarrhoeaDays != null || s.bloodInStool || s.sunkenEyes || s.skinPinchSlow || s.skinPinchVerySlow || s.drinksEagerly) {
    const severe = [s.lethargic || s.unconscious, s.sunkenEyes, (s.notFeeding || s.drinkingPoorly), s.skinPinchVerySlow].filter(Boolean).length >= 2;
    const some = [s.restless, s.sunkenEyes, s.drinksEagerly, s.skinPinchSlow].filter(Boolean).length >= 2;
    if (severe) {
      add('Severe dehydration', RED, 'The child is dangerously dry and needs urgent fluids at a facility now. If able to drink, give oral rehydration solution on the way.');
    } else if (some || s.sunkenEyes) {
      add('Some dehydration', YELLOW, 'Give oral rehydration solution (ORS) and zinc, and have the child checked at a facility today. Keep offering fluids and feeds.');
    } else if (s.diarrhoeaDays != null && s.diarrhoeaDays >= 14) {
      add('Persistent diarrhoea (14 days or more)', YELLOW, 'Long-lasting diarrhoea needs assessment. Keep giving ORS, zinc and feeds, and attend a facility.');
    } else if (s.diarrhoeaDays != null) {
      add('Diarrhoea, no dehydration', GREEN, 'Give extra fluids, ORS after each loose stool, zinc for 10 to 14 days, and keep feeding. Return if the child drinks poorly, has sunken eyes, blood in stool, or gets worse.');
    }
    if (s.bloodInStool) add('Dysentery (blood in stool)', YELLOW, 'Blood in the stool needs treatment at a facility today.');
  }

  // ---- Fever (assume malaria-risk area in Kenya unless told otherwise) ----
  if (hasFever && !youngInfant) {
    if (s.stiffNeck || dangerSigns.length) {
      add('Very severe febrile disease', RED, 'Fever with a danger sign or a stiff neck is an emergency. Seek urgent care now.');
    } else if (s.feverDays != null && s.feverDays >= 7) {
      add('Fever 7 days or more', YELLOW, 'A fever lasting a week needs assessment at a facility.');
    } else {
      add('Fever (assess for malaria)', YELLOW, 'In malaria areas, fever should be tested (a rapid malaria test) and treated if positive. Please attend a facility today; offer fluids and keep the child cool.');
    }
  }

  // ---- Ear problem ----
  if (s.earSwellingBehind) add('Mastoiditis', RED, 'A tender swelling behind the ear is serious. Seek urgent care now.');
  else if (s.earPain || s.earDischargeDays != null) {
    if (s.earDischargeDays != null && s.earDischargeDays >= 14) add('Chronic ear infection', GREEN, 'Keep the ear dry by wicking; attend a facility for ongoing care.');
    else add('Acute ear infection', YELLOW, 'Give pain relief and have the ear treated at a facility today.');
  }

  // ---- Acute malnutrition / oedema (MUAC handled in muac.js, oedema here) ----
  if (s.oedemaBothFeet) add('Severe acute malnutrition (oedema)', RED, 'Swelling of both feet is a danger sign of severe malnutrition. The child needs urgent referral to a nutrition or health facility now.');

  if (!classifications.length) {
    add('No specific IMCI classification from the information given', GREEN, 'No urgent signs reported. Keep feeding and fluids, watch the child, and return or seek care if anything worsens or a danger sign appears.');
  }

  return { level, referral: level === RED, dangerSigns, classifications };
}

module.exports = { assessIMCI, fastBreathingCutoff, RED, YELLOW, GREEN };
