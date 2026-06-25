// =============================================================================
// climate.js — Climate-health early warning for children (offline rules).
// =============================================================================
// Children are uniquely vulnerable to climate hazards, yet are "largely absent
// from the design of the climate technologies meant to protect them" (UNICEF).
// This layer takes a location's current climate signals (from any feed: a met
// service, a sensor, or a manual report) and turns them into CHILD-SPECIFIC
// early warnings and triage adjustments, plus a routing note so a sick child is
// sent to the nearest *open* facility when a shock cuts access.
//
// Signals in (all optional): heatIndexC, floodRisk ('none'|'watch'|'warning'),
//   airQualityPm25 (µg/m³), drought (bool), outbreak ('cholera'|'measles'|
//   'malaria'|'diarrhoea'|null). All rule-based, runs offline.
// =============================================================================
'use strict';

function climateChildRisk({ ageMonths = null, climate = {}, nearestOpenFacility = null } = {}) {
  const c = climate || {};
  const alerts = [];
  const adjustments = [];
  const young = ageMonths != null && ageMonths < 24;

  // ---- Heat ----
  if (c.heatIndexC != null) {
    if (c.heatIndexC >= 40) {
      alerts.push('Extreme heat. Young children and babies can become dangerously dehydrated fast.');
      adjustments.push('Offer breastmilk or safe fluids often, keep the child cool and shaded, and watch closely for dry mouth, few wet nappies, sunken eyes or poor feeding. Seek care early if these appear.');
    } else if (c.heatIndexC >= 35) {
      alerts.push('High heat. Raised risk of dehydration in small children.');
      adjustments.push('Give extra fluids and keep the child out of direct sun during the hottest hours.');
    }
  }

  // ---- Flood ----
  if (c.floodRisk === 'warning' || c.floodRisk === 'watch') {
    alerts.push('Flooding ' + (c.floodRisk === 'warning' ? 'now' : 'expected') + '. High risk of diarrhoea and cholera, and roads or clinics may be cut off.');
    adjustments.push('Use only safe or boiled water, keep oral rehydration solution (ORS) ready, and wash hands. If a child has watery diarrhoea, start ORS immediately and seek care.');
  }

  // ---- Air quality ----
  if (c.airQualityPm25 != null && c.airQualityPm25 >= 55) {
    alerts.push('Poor air quality. Children, especially with cough or asthma, are at risk.');
    adjustments.push('Keep children indoors with windows closed where possible, avoid smoke, and watch for fast or difficult breathing.');
  }

  // ---- Drought ----
  if (c.drought) {
    alerts.push('Drought conditions. Rising risk of child malnutrition as food and water grow scarce.');
    adjustments.push('Screen the arm circumference (MUAC) regularly, prioritise energy-rich feeds and breastfeeding, and refer early if the child is losing weight.');
  }

  // ---- Active outbreak ----
  if (c.outbreak) {
    const map = {
      cholera: 'Cholera outbreak nearby. Treat any watery diarrhoea as an emergency: start ORS and seek care now.',
      measles: 'Measles outbreak nearby. Check the child is vaccinated; fever with a rash needs assessment.',
      malaria: 'Malaria transmission high. Test any fever and use a treated bed net.',
      'diarrhoea': 'Diarrhoeal disease rising. Safe water, hand-washing and quick ORS for any loose stools.',
    };
    if (map[c.outbreak]) { alerts.push(map[c.outbreak]); }
  }

  let routing = null;
  if ((c.floodRisk === 'warning' || c.outbreak) ) {
    routing = nearestOpenFacility
      ? 'During this shock, the nearest open facility is ' + nearestOpenFacility + '. Head there if care is needed.'
      : 'During this shock a usual clinic may be closed or unreachable. Confirm the nearest open facility before travelling, and call ahead if you can.';
  }

  return { alerts, adjustments, routing, hasClimateRisk: alerts.length > 0 };
}

module.exports = { climateChildRisk };
