// Survey systems for Night Index: hazard zones, scan approaches, sample
// rarity, contract objectives, and scoring grades. Pure data + helpers;
// mission.js owns the mutable run state.

export const hazards = [
  {
    id: 'drift', name: 'Needle Drift debris', kind: 'Debris drift',
    x: 388, y: 112, r: 82, fuelFactor: 1.35, hullPerSec: 1.4, color: '#b4c6ee',
    note: 'Shard field: slow, hull-scraping transit.',
  },
  {
    id: 'gravity', name: 'Far Fold gravity well', kind: 'Gravity well',
    x: 705, y: 154, r: 112, fuelFactor: 2.0, hullPerSec: 0, color: '#a49bf0',
    note: 'Deep well: crossings burn heavy propellant.',
  },
  {
    id: 'radiation', name: 'Cinder radiation belt', kind: 'Radiation belt',
    x: 575, y: 369, r: 94, fuelFactor: 1.15, hullPerSec: 2.2, color: '#f59a69',
    note: 'Plume radiation erodes hull while inside.',
  },
];

export function hazardAt(x, y) {
  return hazards.find(zone => Math.hypot(x - zone.x, y - zone.y) <= zone.r) ?? null;
}

// Integrate a straight course in segments so hazard exposure is priced
// into the route readout the player sees before committing.
export function routeCost(from, to, { fuelPerUnit, speed }) {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const steps = Math.max(1, Math.ceil(length / 9));
  let fuel = 0;
  let hull = 0;
  const crossed = new Set();
  for (let step = 0; step < steps; step += 1) {
    const t = (step + 0.5) / steps;
    const zone = hazardAt(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t);
    const segment = length / steps;
    fuel += segment * fuelPerUnit * (zone ? zone.fuelFactor : 1);
    if (zone) {
      hull += (segment / speed) * zone.hullPerSec;
      crossed.add(zone.id);
    }
  }
  return { fuel, hull, zones: hazards.filter(zone => crossed.has(zone.id)) };
}

export const approaches = [
  {
    id: 'orbital', key: '1', label: 'Orbital scan',
    detail: 'Safe survey from range. Standard chart credit.',
    fuel: 0, bonus: 0, rarityBonus: 0,
  },
  {
    id: 'lowpass', key: '2', label: 'Low pass',
    detail: 'Skim the surface: 6 propellant, +70 chart credit, sample quality revealed.',
    fuel: 6, bonus: 70, rarityBonus: 0.08,
  },
  {
    id: 'probe', key: '3', label: 'Surface probe',
    detail: 'Drop a probe: 3 propellant, hull risk, +180 chart credit, best sample odds.',
    fuel: 3, bonus: 180, rarityBonus: 0.16, hullRisk: 0.45, hullHit: 14,
  },
];

export const rarities = {
  common: { label: 'Common', mult: 1 },
  rare: { label: 'Rare', mult: 1.6 },
  exotic: { label: 'Exotic', mult: 2.5 },
};

export function rollRarity(random, bonus = 0) {
  const roll = random() + bonus;
  if (roll > 0.92) return 'exotic';
  if (roll > 0.62) return 'rare';
  return 'common';
}

export function sampleValue(rarityKey) {
  return Math.round(180 * rarities[rarityKey].mult);
}

export const contracts = [
  {
    id: 'giant', label: 'Chart the gas giant', detail: 'Scan Far Fold', bonus: 250,
    done: mission => mission.charts.has('fold'),
  },
  {
    id: 'exotic', label: 'Recover an exotic sample', detail: 'Land an exotic-grade find', bonus: 300,
    done: mission => Object.values(mission.sampleRarity).includes('exotic'),
  },
  {
    id: 'full', label: 'Complete the full survey', detail: 'Chart all seven sites', bonus: 500,
    done: mission => mission.charts.size >= 7,
  },
];

export function evaluateContracts(mission) {
  return contracts.map(contract => ({ ...contract, complete: contract.done(mission) }));
}

export function contractBonus(mission) {
  return evaluateContracts(mission).reduce((sum, c) => sum + (c.complete ? c.bonus : 0), 0);
}

export function gradeForScore(total, won) {
  if (!won) return 'Lost survey';
  if (total >= 3000) return 'Master Archivist';
  if (total >= 2400) return 'Archivist';
  if (total >= 1900) return 'Pathfinder';
  if (total >= 1400) return 'Surveyor';
  return 'Drifter';
}

export const resupply = { fuel: 60, hull: 20, penalty: 120 };
export const fragmentValue = 90;

// Reserve forecast thresholds: a course is judged on whether the ship can
// still reach home after flying it, not only on the outbound burn.
export const forecastLimits = { tightHomeFuel: 12, tightHull: 25 };

export function returnStatus(arrivalFuel, returnFuel, arrivalHull) {
  if (arrivalFuel < returnFuel) return 'STRANDED';
  if (arrivalFuel - returnFuel < forecastLimits.tightHomeFuel
    || arrivalHull < forecastLimits.tightHull) return 'TIGHT';
  return 'SAFE';
}

export function forecastSummary(forecast) {
  const arrive = Math.max(0, Math.floor(forecast.arrivalFuel));
  const home = Math.max(0, Math.floor(forecast.homeFuel));
  return `ARRIVE ${arrive}% · HOME ${home}% · ${forecast.status}`;
}
