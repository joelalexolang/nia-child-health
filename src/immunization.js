// =============================================================================
// immunization.js — Kenya routine immunization schedule (KEPI) + due calculator.
// =============================================================================
// Encodes Kenya's national routine childhood immunization schedule so a caregiver
// or community health worker can, OFFLINE, know what a child is due for from just
// a date of birth and the doses already received. Missed-dose reminders are one
// of UNICEF's named child-health priorities (restoring immunization coverage).
//
// Schedule reflects Kenya's KEPI routine antigens. Regional/phased antigens
// (e.g. RTS,S malaria vaccine in endemic counties, yellow fever in risk counties)
// are marked `regional:true` and surfaced as optional. Always confirm against the
// child's clinic card and the current national schedule — schedules update.
// =============================================================================
'use strict';

// ageDays = the earliest age the dose is due. Grace handled by the caller.
const W = 7; // days per week
const SCHEDULE = [
  { code: 'BCG',     label: 'BCG (tuberculosis)',                 ageDays: 0 },
  { code: 'OPV0',    label: 'OPV birth dose (polio)',             ageDays: 0 },
  { code: 'OPV1',    label: 'OPV 1 (polio)',                      ageDays: 6 * W },
  { code: 'PENTA1',  label: 'Pentavalent 1 (DPT-HepB-Hib)',       ageDays: 6 * W },
  { code: 'PCV1',    label: 'Pneumococcal 1 (PCV)',               ageDays: 6 * W },
  { code: 'ROTA1',   label: 'Rotavirus 1',                        ageDays: 6 * W },
  { code: 'OPV2',    label: 'OPV 2 (polio)',                      ageDays: 10 * W },
  { code: 'PENTA2',  label: 'Pentavalent 2 (DPT-HepB-Hib)',       ageDays: 10 * W },
  { code: 'PCV2',    label: 'Pneumococcal 2 (PCV)',               ageDays: 10 * W },
  { code: 'ROTA2',   label: 'Rotavirus 2',                        ageDays: 10 * W },
  { code: 'OPV3',    label: 'OPV 3 (polio)',                      ageDays: 14 * W },
  { code: 'PENTA3',  label: 'Pentavalent 3 (DPT-HepB-Hib)',       ageDays: 14 * W },
  { code: 'PCV3',    label: 'Pneumococcal 3 (PCV)',               ageDays: 14 * W },
  { code: 'IPV',     label: 'IPV (inactivated polio)',            ageDays: 14 * W },
  { code: 'VITA6',   label: 'Vitamin A (6 months)',               ageDays: 182 },
  { code: 'MR1',     label: 'Measles-Rubella 1',                  ageDays: 274 },        // ~9 months
  { code: 'YF',      label: 'Yellow fever',                       ageDays: 274, regional: true },
  { code: 'MALARIA1',label: 'Malaria vaccine (RTS,S) dose 1',     ageDays: 182, regional: true },
  { code: 'MR2',     label: 'Measles-Rubella 2',                  ageDays: 548 },        // 18 months
  { code: 'VITA18',  label: 'Vitamin A (18 months)',              ageDays: 548 },
];

function _ageDays(dob, today) {
  const a = new Date(dob), b = today ? new Date(today) : new Date(Date.parse(dob) + 0);
  if (isNaN(a)) return null;
  const now = today ? new Date(today) : null;
  const ref = now && !isNaN(now) ? now : null;
  if (!ref) return null;
  return Math.floor((ref - a) / 86400000);
}

// dob: ISO date string. given: array of codes already received. today: ISO (required, no Date.now in lib).
function immunizationStatus({ dob = null, given = [], today = null } = {}) {
  if (!dob || !today) return { error: 'dob and today (ISO dates) are required' };
  const ageDays = _ageDays(dob, today);
  if (ageDays == null || ageDays < 0) return { error: 'invalid dob/today' };
  const had = new Set((given || []).map((g) => String(g).toUpperCase()));
  const OVERDUE_GRACE = 14; // days past due before we call it "overdue"

  const overdue = [], dueNow = [], upcoming = [];
  for (const v of SCHEDULE) {
    if (had.has(v.code)) continue;
    const item = { code: v.code, label: v.label, dueAtDays: v.ageDays, regional: !!v.regional };
    if (ageDays >= v.ageDays + OVERDUE_GRACE) overdue.push(item);
    else if (ageDays >= v.ageDays) dueNow.push(item);
    else upcoming.push(Object.assign({ inDays: v.ageDays - ageDays }, item));
  }
  upcoming.sort((a, b) => a.inDays - b.inDays);
  const nextVisit = upcoming.length ? upcoming[0] : null;
  return { ageDays, overdue, dueNow, upcoming: upcoming.slice(0, 4), nextVisit };
}

module.exports = { immunizationStatus, SCHEDULE };
