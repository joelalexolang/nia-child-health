// Minimal, dependency-free test harness. Proves the engine behaves correctly
// offline across the core child-health scenarios. Run: `npm test`.
'use strict';
const { assessChild } = require('../src');

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name); }
}

console.log('nia-child-health — test run\n');

// 1) General danger sign -> RED + referral
let r = assessChild({ ageMonths: 14, symptoms: { lethargic: true } });
check('danger sign (lethargic) -> RED', r.level === 'RED');
check('danger sign -> referral', r.referral === true);

// 2) Fast breathing for age -> pneumonia (YELLOW)
r = assessChild({ ageMonths: 6, symptoms: { coughDays: 2, breathsPerMin: 55 } });
check('fast breathing @6mo (>=50) -> YELLOW', r.level === 'YELLOW');

// 3) Chest indrawing -> severe pneumonia (RED)
r = assessChild({ ageMonths: 30, symptoms: { coughDays: 3, chestIndrawing: true } });
check('chest indrawing -> RED', r.level === 'RED');

// 4) Diarrhoea with severe dehydration -> RED
r = assessChild({ ageMonths: 18, symptoms: { diarrhoeaDays: 2, sunkenEyes: true, skinPinchVerySlow: true, drinkingPoorly: true } });
check('severe dehydration -> RED', r.level === 'RED');

// 5) MUAC < 115 -> SAM (RED)
r = assessChild({ ageMonths: 18, muacMm: 110, symptoms: {} });
check('MUAC 110 -> SAM RED', r.level === 'RED' && r.nutrition.status === 'SAM');

// 6) MUAC 120 -> MAM (YELLOW)
r = assessChild({ ageMonths: 18, muacMm: 120, symptoms: {} });
check('MUAC 120 -> MAM YELLOW', r.nutrition.status === 'MAM' && r.level === 'YELLOW');

// 7) Immunization: 70-day-old, nothing given -> PENTA1 overdue, PENTA2 due now
r = assessChild({ ageMonths: 2, dob: '2026-04-17', today: '2026-06-26', immunizationsGiven: [], symptoms: {} });
const overdueCodes = (r.immunization.overdue || []).map((v) => v.code);
const dueCodes = (r.immunization.dueNow || []).map((v) => v.code);
check('PENTA1 overdue at 70 days', overdueCodes.includes('PENTA1'));
check('PENTA2 due now at 70 days', dueCodes.includes('PENTA2'));

// 8) Climate: extreme heat for a young child -> alert present
r = assessChild({ ageMonths: 8, symptoms: {}, climate: { heatIndexC: 41 } });
check('extreme heat -> climate alert', r.climate.alerts.length > 0);

// 9) Flood -> routing note
r = assessChild({ ageMonths: 18, symptoms: {}, climate: { floodRisk: 'warning' } });
check('flood -> routing note', !!r.climate.routing);

// 10) Healthy child -> GREEN, no referral
r = assessChild({ ageMonths: 24, muacMm: 132, symptoms: {} });
check('healthy -> GREEN', r.level === 'GREEN' && r.referral === false);

// 11) Young infant (< 2 months): fever or fast breathing is always urgent
r = assessChild({ ageMonths: 1, symptoms: { feverDays: 1 } });
check('1 month with fever -> RED', r.level === 'RED' && r.referral === true);
r = assessChild({ ageMonths: 1, symptoms: { breathsPerMin: 64 } });
check('1 month breathing 64 -> RED', r.level === 'RED' && !r.triage.classifications.some((c) => c.level === 'GREEN'));
r = assessChild({ ageMonths: 1, symptoms: { breathsPerMin: 45 } });
check('1 month breathing 45 -> not urgent', r.level === 'GREEN');

// 12) Missing age must never turn fast breathing into reassurance
r = assessChild({ symptoms: { breathsPerMin: 80 } });
check('age unknown, breathing 80 -> RED', r.level === 'RED');
r = assessChild({ symptoms: { breathsPerMin: 45 } });
check('age unknown, breathing 45 -> YELLOW', r.level === 'YELLOW');
r = assessChild({ ageMonths: 6, symptoms: { fever: true } });
check('"fever" is understood -> YELLOW', r.level === 'YELLOW');

console.log('\nDemo output (SAM + heat case):');
console.log(assessChild({ ageMonths: 16, muacMm: 112, symptoms: { diarrhoeaDays: 3, sunkenEyes: true, drinksEagerly: true, restless: true }, climate: { heatIndexC: 38, drought: true }, dob: '2025-01-10', today: '2026-06-26', immunizationsGiven: ['BCG','OPV0'] }).summary);

console.log('\n' + pass + ' passed, ' + fail + ' failed.');
process.exit(fail ? 1 : 0);
