export const map = { width: 864, height: 482 };
export const home = { id: 'home', name: 'Kestrel Relay', x: 122, y: 353, kind: 'Relay', color: '#b7acf9' };
export const sites = [
  { id: 'morrow', name: 'Morrow Glass', x: 282, y: 314, kind: 'Silicate moon', color: '#c4afff', fuel: 7, sample: 'Fused glass', signal: 'An impact fused the whole basin into a single sheet.' },
  { id: 'silt', name: 'Silt Crown', x: 220, y: 146, kind: 'Dust world', color: '#f0a07e', fuel: 10, sample: 'Copper silt', signal: 'Copper dunes are migrating against the prevailing wind.' },
  { id: 'needle', name: 'Needle Drift', x: 388, y: 112, kind: 'Debris field', color: '#b4c6ee', signal: 'The shards repeat the same radio pulse every nine seconds.' },
  { id: 'verge', name: 'Tidal Verge', x: 473, y: 241, kind: 'Ice moon', color: '#a2ddd9', fuel: 9, sample: 'Brine core', signal: 'Tidal flexing has opened a vent above a liquid ocean.' },
  { id: 'cinder', name: 'Cinder Loom', x: 575, y: 369, kind: 'Volcanic body', color: '#f59a69', fuel: 13, sample: 'Basalt thread', signal: 'The plume carries fibers of rapidly cooling basalt.' },
  { id: 'fold', name: 'Far Fold', x: 705, y: 154, kind: 'Gas giant', color: '#a49bf0', signal: 'A dark band in the rings marks a moonlet still forming.' },
  { id: 'echo', name: 'Echo Basin', x: 744, y: 316, kind: 'Crater world', color: '#eac6a0', fuel: 8, sample: 'Porous nickel', signal: 'The crater walls trap metallic grains from the stellar wind.' },
];
export const destinations = [home, ...sites];
export const goals = { charts: 4, samples: 3 };
export const speed = 140;
export const fuelPerUnit = 0.045;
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

const encounters = [
  { name: 'Cold pocket', detail: 'Recovered vapor in a cold trap.', fuel: 7 },
  { name: 'Micrometeor strike', detail: 'The outer plating took a hit.', hull: -18 },
  { name: 'Quiet pass', detail: 'No anomalies interrupted the scan.' },
  { name: 'Plasma surge', detail: 'Thrusters fired to hold position.', fuel: -11 },
  { name: 'Service beacon', detail: 'A maintenance signal guided a patch repair.', hull: 13 },
  { name: 'Gravel wake', detail: 'Fine debris scored the side plating.', hull: -10 },
];

export function createMission(seed) {
  return {
    seed, random: randomFrom(seed), x: home.x, y: home.y, angle: -0.5,
    fuel: 100, hull: 100, charts: new Set(), samples: new Set(), target: null,
    log: [{ title: 'Undock confirmed', detail: 'Kestrel Relay is standing by for your transmission.', tone: 'info' }],
    trail: [{ x: home.x, y: home.y }], result: null,
  };
}

export function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
export function nearby(mission) { return destinations.find(site => distance(mission, site) <= range); }
export function ready(mission) { return mission.charts.size >= goals.charts && mission.samples.size >= goals.samples; }

export function course(mission, destination) {
  if (mission.result) return;
  mission.target = { x: destination.x, y: destination.y, id: destination.id };
}

function checkLoss(mission) {
  if (mission.fuel === 0 || mission.hull === 0) {
    mission.result = mission.hull === 0 ? 'hull' : 'fuel';
    mission.target = null;
  }
}

export function advance(mission, seconds, steerX = 0, steerY = 0) {
  if (mission.result) return;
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
    mission.fuel = Math.max(0, mission.fuel - distance(old, mission) * fuelPerUnit);
    if (distance(mission, mission.trail.at(-1)) >= 11) {
      mission.trail.push({ x: mission.x, y: mission.y });
      if (mission.trail.length > 100) mission.trail.shift();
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
  if (!site) return 'Fly inside a site’s survey ring to scan.';
  if (site === home) {
    if (!ready(mission)) return 'Chart four sites and recover three samples before transmitting.';
    mission.result = 'win';
    mission.target = null;
    report(mission, 'Archive received', 'Kestrel Relay verified your field records.', 'good');
    return '';
  }
  if (mission.charts.has(site.id)) return `${site.name} is already charted.`;
  mission.charts.add(site.id);
  report(mission, `${site.name} charted`, site.signal, 'good');
  const encounter = encounters[Math.floor(mission.random() * encounters.length)];
  mission.fuel = Math.max(0, Math.min(100, mission.fuel + (encounter.fuel ?? 0)));
  mission.hull = Math.max(0, Math.min(100, mission.hull + (encounter.hull ?? 0)));
  const delta = encounter.fuel ?? encounter.hull ?? 0;
  const effect = delta ? ` ${delta > 0 ? '+' : '−'}${Math.abs(delta)} ${encounter.fuel ? 'propellant' : 'hull'}.` : '';
  if (delta) report(mission, encounter.name, encounter.detail + effect, delta < 0 ? 'warn' : 'good');
  checkLoss(mission);
  return `Survey recorded · ${encounter.name}`;
}

export function land(mission) {
  const site = nearby(mission);
  if (mission.result) return '';
  if (!site?.sample) return 'There is no landing site in range.';
  if (!mission.charts.has(site.id)) return 'Scan this site before attempting to land.';
  if (mission.samples.has(site.id)) return `${site.sample} is already aboard.`;
  if (mission.fuel < site.fuel) return `Landing requires ${site.fuel} propellant.`;
  mission.fuel = Math.max(0, mission.fuel - site.fuel);
  mission.samples.add(site.id);
  report(mission, `${site.sample} secured`, `Recovered at ${site.name}. −${site.fuel} propellant.`, 'sample');
  checkLoss(mission);
  return ready(mission) ? 'Quotas met. Return to Kestrel Relay to transmit.' : `${site.sample} is aboard.`;
}

export function points(mission) {
  const charts = mission.charts.size * 140;
  const samples = mission.samples.size * 180;
  const reserves = Math.floor(mission.fuel) * 2 + Math.floor(mission.hull);
  const returned = mission.result === 'win' ? 350 : 0;
  return { charts, samples, reserves, returned, total: charts + samples + reserves + returned };
}
