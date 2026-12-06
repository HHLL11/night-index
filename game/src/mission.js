import { drawEvent, eventById } from './events.js';
import {
  approaches, contractBonus, fragmentValue, hazardAt, rarities,
  resupply as resupplyTerms, returnStatus, rollRarity, routeCost, sampleValue,
} from './systems.js';

export const map = { width: 864, height: 482 };
export const home = { id: 'home', name: 'Kestrel Relay', x: 122, y: 353, kind: 'Relay', color: '#b7acf9', radius: 12 };
export const sites = [
  { id: 'morrow', name: 'Morrow Glass', x: 282, y: 314, kind: 'Silicate moon', color: '#c4afff', radius: 13, fuel: 6, sample: 'Fused glass', signal: 'An impact fused the whole basin into a single sheet.' },
  { id: 'silt', name: 'Silt Crown', x: 220, y: 146, kind: 'Dust world', color: '#f0a07e', radius: 15, fuel: 8, sample: 'Copper silt', signal: 'Copper dunes are migrating against the prevailing wind.' },
  { id: 'needle', name: 'Needle Drift', x: 388, y: 112, kind: 'Debris field', color: '#b4c6ee', radius: 11, signal: 'The shards repeat the same radio pulse every nine seconds.' },
  { id: 'verge', name: 'Tidal Verge', x: 473, y: 241, kind: 'Ice moon', color: '#a2ddd9', radius: 14, fuel: 7, sample: 'Brine core', signal: 'Tidal flexing has opened a vent above a liquid ocean.' },
  { id: 'cinder', name: 'Cinder Loom', x: 575, y: 369, kind: 'Volcanic body', color: '#f59a69', radius: 15, fuel: 11, sample: 'Basalt thread', signal: 'The plume carries fibers of rapidly cooling basalt.' },
  { id: 'fold', name: 'Far Fold', x: 705, y: 154, kind: 'Gas giant', color: '#a49bf0', radius: 20, signal: 'A dark band in the rings marks a moonlet still forming.' },
  { id: 'echo', name: 'Echo Basin', x: 744, y: 316, kind: 'Crater world', color: '#eac6a0', radius: 14, fuel: 6, sample: 'Porous nickel', signal: 'The crater walls trap metallic grains from the stellar wind.' },
];
export const destinations = [home, ...sites];
export const goals = { charts: 4, samples: 3 };
export const speed = 140;
export const fuelPerUnit = 0.034;
export const range = 39;

export function randomFrom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6D2B79F5) >>> 0;
    let mixed = Math.imul(value ^ (value >>> 15), value | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

export function createMission(seed) {
  return {
    seed, random: randomFrom(seed), x: home.x, y: home.y, angle: -0.5,
    fuel: 100, hull: 100, charts: new Set(), samples: new Set(),
    sampleRarity: {}, sampleValues: {}, qualityHints: {},
    approachBonus: 0, eventBonus: 0, fragments: 0, resupplies: 0,
    distanceFlown: 0, target: null, pendingChoice: null, usedEvents: [],
    hazardNow: null, closestMargin: Infinity, warnedStranded: false,
    log: [{ title: 'Undock confirmed', detail: 'Kestrel Relay is standing by. Contracts: chart Far Fold, land an exotic sample, complete the full survey.', tone: 'info' }],
    trail: [{ x: home.x, y: home.y }], result: null,
  };
}

export function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
export function nearby(mission) { return destinations.find(site => distance(mission, site) <= range); }
export function ready(mission) { return mission.charts.size >= goals.charts && mission.samples.size >= goals.samples; }

export function course(mission, destination) {
  if (mission.result || mission.pendingChoice) return;
  mission.target = { x: destination.x, y: destination.y, id: destination.id };
}

export function routeEstimate(mission, destination) {
  return routeCost(mission, destination, { fuelPerUnit, speed });
}

// Price a course end to end: the burn to reach the destination, the burn
// to come home from there, and whether the ship survives both legs.
export function courseForecast(mission, destination) {
  const outbound = routeEstimate(mission, destination);
  const homeward = routeCost(destination, home, { fuelPerUnit, speed });
  const arrivalFuel = mission.fuel - outbound.fuel;
  const arrivalHull = mission.hull - outbound.hull;
  const homeFuel = arrivalFuel - homeward.fuel;
  return {
    outbound,
    homeward,
    arrivalFuel,
    arrivalHull,
    homeFuel,
    homeHull: arrivalHull - homeward.hull,
    status: returnStatus(arrivalFuel, homeward.fuel, arrivalHull),
  };
}

// Propellant margin over the direct burn home from the ship's position:
// negative means the relay is already out of reach without a resupply
// the ship cannot take, so the run is living on borrowed distance.
export function homeMargin(mission) {
  return mission.fuel - routeCost(mission, home, { fuelPerUnit, speed }).fuel;
}

function checkLoss(mission) {
  if (mission.fuel <= 0 || mission.hull <= 0) {
    mission.fuel = Math.max(0, mission.fuel);
    mission.hull = Math.max(0, mission.hull);
    mission.result = mission.hull <= 0 ? 'hull' : 'fuel';
    mission.target = null;
    mission.pendingChoice = null;
  }
}

function clampReserves(mission) {
  mission.fuel = Math.max(0, Math.min(100, mission.fuel));
  mission.hull = Math.max(0, Math.min(100, mission.hull));
}

export function advance(mission, seconds, steerX = 0, steerY = 0) {
  if (mission.result || mission.pendingChoice) return;
  const manual = steerX !== 0 || steerY !== 0;
  if (manual) mission.target = null;
  if (!manual && !mission.target) return;
  const dx = manual ? steerX : mission.target.x - mission.x;
  const dy = manual ? steerY : mission.target.y - mission.y;
  const length = Math.hypot(dx, dy);
  const step = Math.min(speed * seconds, manual ? Infinity : length);
  if (length > 0) {
    const old = { x: mission.x, y: mission.y };
    mission.x = Math.max(12, Math.min(map.width - 12, old.x + dx / length * step));
    mission.y = Math.max(12, Math.min(map.height - 12, old.y + dy / length * step));
    mission.angle = Math.atan2(dy, dx);
    const flown = distance(old, mission);
    mission.distanceFlown += flown;
    const zone = hazardAt((old.x + mission.x) / 2, (old.y + mission.y) / 2);
    mission.hazardNow = zone ? zone.id : null;
    mission.fuel -= flown * fuelPerUnit * (zone ? zone.fuelFactor : 1);
    if (zone) mission.hull -= zone.hullPerSec * seconds;
    clampReserves(mission);
    const margin = homeMargin(mission);
    if (margin < mission.closestMargin) mission.closestMargin = margin;
    if (margin < 0 && !mission.warnedStranded) {
      mission.warnedStranded = true;
      report(mission, 'Return out of reach', 'Propellant no longer covers the burn home. Every unit flown now is borrowed.', 'warn');
    } else if (margin > 5) {
      mission.warnedStranded = false;
    }
    if (distance(mission, mission.trail.at(-1)) >= 11) {
      mission.trail.push({ x: mission.x, y: mission.y });
      if (mission.trail.length > 140) mission.trail.shift();
    }
  }
  if (!manual && step >= length) mission.target = null;
  checkLoss(mission);
}

function report(mission, title, detail, tone = 'info') {
  mission.log.unshift({ title, detail, tone });
}

export function scan(mission) {
  const site = nearby(mission);
  if (mission.result) return '';
  if (mission.pendingChoice) return 'Resolve the open choice first.';
  if (!site) return 'Fly inside a site’s survey ring to scan.';
  if (site === home) {
    if (ready(mission)) {
      mission.result = 'win';
      mission.target = null;
      report(mission, 'Archive received', 'Kestrel Relay verified your field records.', 'good');
      return '';
    }
    if (mission.fuel >= 99 && mission.hull >= 99) {
      return 'Reserves are full. Chart four sites and recover three samples before transmitting.';
    }
    mission.fuel = Math.min(100, mission.fuel + resupplyTerms.fuel);
    mission.hull = Math.min(100, mission.hull + resupplyTerms.hull);
    mission.resupplies += 1;
    report(mission, 'Relay resupply', `+${resupplyTerms.fuel} propellant, +${resupplyTerms.hull} hull. −${resupplyTerms.penalty} score.`, 'info');
    return 'Resupplied at Kestrel Relay. Quotas still open.';
  }
  if (mission.charts.has(site.id)) return `${site.name} is already charted.`;
  mission.pendingChoice = { type: 'approach', siteId: site.id };
  mission.target = null;
  return `Choose a survey approach for ${site.name}.`;
}

export function chooseApproach(mission, approachId) {
  const pending = mission.pendingChoice;
  if (!pending || pending.type !== 'approach') return '';
  const site = sites.find(candidate => candidate.id === pending.siteId);
  const approach = approaches.find(candidate => candidate.id === approachId) ?? approaches[0];
  if (mission.fuel < approach.fuel) return `${approach.label} needs ${approach.fuel} propellant. Pick another approach.`;
  mission.fuel -= approach.fuel;
  mission.charts.add(site.id);
  mission.approachBonus += approach.bonus;
  if (site.sample) mission.qualityHints[site.id] = rollRarity(mission.random, approach.rarityBonus);
  report(mission, `${site.name} charted`, `${approach.label}. ${site.signal}`, 'good');
  if (approach.id === 'probe') {
    if (mission.random() < approach.hullRisk) {
      mission.hull -= approach.hullHit;
      report(mission, 'Probe impact', `The probe clipped debris. −${approach.hullHit} hull.`, 'warn');
    } else {
      report(mission, 'Probe returned clean', 'Surface telemetry streamed without damage.', 'good');
      if (mission.random() < 0.4) {
        mission.fragments += 1;
        report(mission, 'Core fragment recovered', `A probe fragment joins the cargo. +${fragmentValue} points.`, 'sample');
      }
    }
  }
  clampReserves(mission);
  checkLoss(mission);
  if (mission.result) return 'The survey was lost during the approach.';
  const event = drawEvent(mission.random, mission.usedEvents);
  mission.pendingChoice = { type: 'event', eventId: event.id, siteId: site.id };
  return `${site.name} charted · ${event.title}`;
}

export function chooseEvent(mission, optionIndex) {
  const pending = mission.pendingChoice;
  if (!pending || pending.type !== 'event') return '';
  const event = eventById(pending.eventId);
  const option = event.options[optionIndex] ?? event.options[0];
  mission.fuel += option.fuel ?? 0;
  mission.hull += option.hull ?? 0;
  mission.eventBonus += option.bonus ?? 0;
  clampReserves(mission);
  mission.usedEvents.push(event.id);
  mission.pendingChoice = null;
  const net = (option.fuel ?? 0) + (option.hull ?? 0) + (option.bonus ?? 0) / 25;
  report(mission, event.title, option.outcome, net < 0 ? 'warn' : 'good');
  checkLoss(mission);
  return option.outcome;
}

export function land(mission) {
  const site = nearby(mission);
  if (mission.result) return '';
  if (mission.pendingChoice) return 'Resolve the open choice first.';
  if (!site?.sample) return 'There is no landing site in range.';
  if (!mission.charts.has(site.id)) return 'Scan this site before attempting to land.';
  if (mission.samples.has(site.id)) return `${site.sample} is already aboard.`;
  if (mission.fuel < site.fuel) return `Landing requires ${site.fuel} propellant.`;
  mission.fuel -= site.fuel;
  mission.samples.add(site.id);
  const rarity = mission.qualityHints[site.id] ?? rollRarity(mission.random, 0);
  mission.sampleRarity[site.id] = rarity;
  mission.sampleValues[site.id] = sampleValue(rarity);
  report(
    mission,
    `${site.sample} secured`,
    `${rarities[rarity].label} grade at ${site.name}. ${mission.sampleValues[site.id]} points. −${site.fuel} propellant.`,
    'sample',
  );
  clampReserves(mission);
  checkLoss(mission);
  return ready(mission) ? 'Quotas met. Return to Kestrel Relay to transmit.' : `${site.sample} is aboard (${rarities[rarity].label}).`;
}

export function points(mission) {
  const charts = mission.charts.size * 140 + mission.approachBonus;
  const samples = Object.values(mission.sampleValues).reduce((sum, v) => sum + v, 0)
    + mission.fragments * fragmentValue;
  const contracts = contractBonus(mission);
  const efficiency = mission.result === 'win' ? Math.round((mission.fuel + mission.hull) / 2) : 0;
  // Nerve pays for winning after the home margin nearly closed: the
  // forecast makes the risk a choice, so surviving it earns credit.
  const nerve = mission.result === 'win' && mission.closestMargin < 6
    ? (mission.closestMargin < 2 ? 120 : 60)
    : 0;
  const reserves = Math.floor(mission.fuel) * 2 + Math.floor(mission.hull);
  const returned = mission.result === 'win' ? 350 : 0;
  const penalty = mission.resupplies * resupplyTerms.penalty;
  const total = charts + samples + mission.eventBonus + contracts + efficiency + nerve + reserves + returned - penalty;
  return {
    charts, samples, events: mission.eventBonus, contracts, efficiency,
    nerve, reserves, returned, penalty, total,
  };
}
