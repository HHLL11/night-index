import { paintChart, paintHero } from './art.js';
import {
  advance, course, createMission, destinations, distance, fuelPerUnit,
  goals, home, land, map, nearby, points, ready, scan, sites,
} from './mission.js';

const query = new URLSearchParams(location.search);
const defaultSeed = 6107;
const seedText = query.get('seed');
const seed = seedText && /^\d{1,10}$/.test(seedText) ? Number(seedText) >>> 0 : defaultSeed;
const keys = new Set();
const steering = {
  arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
  arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
};
const nodes = Object.fromEntries([...document.querySelectorAll('[id]')].map(node => [node.id, node]));
const screens = ['start', 'play', 'end'];
const tickGroups = { chart: [], sample: [] };
let mission;
let screen;
let frozen = false;
let logLength = 0;
let frame;
let previousTime;
let debriefPainted = false;

function setText(node, value) {
  const text = String(value);
  if (node.textContent !== text) node.textContent = text;
}

function showScreen(next, focus = false) {
  screen = next;
  for (const id of screens) nodes[id].hidden = id !== next;
  setText(nodes.phase.lastChild, { start: ' Flight briefing', play: ' Survey in progress', end: ' Flight debrief' }[next]);
  if (focus && next === 'end') nodes.restart.focus();
}

for (const [type, count] of [['chart', goals.charts], ['sample', goals.samples]]) {
  for (let index = 0; index < count; index += 1) {
    const tick = document.createElement('b');
    tickGroups[type].push(tick);
    nodes[`${type}-ticks`].append(tick);
  }
}

for (const site of destinations) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'chart-site';
  button.style.left = `${site.x / map.width * 100}%`;
  button.style.top = `${site.y / map.height * 100}%`;
  button.setAttribute('aria-label', `Set course to ${site.name}`);
  button.title = `${site.name} · ${site.kind}`;
  button.addEventListener('click', event => {
    event.stopPropagation();
    setCourse(site);
  });
  nodes['chart-sites'].append(button);
}

function setCourse(site) {
  if (screen !== 'play') return;
  if (frozen) {
    frozen = false;
    startFrames();
  }
  course(mission, site);
  setText(nodes.message, site.name ? `Course set for ${site.name}.` : 'Course set for waypoint.');
  updateFlight();
}

function renderLog() {
  if (logLength === mission.log.length) return;
  const entries = mission.log.map(entry => {
    const item = document.createElement('li');
    item.className = entry.tone;
    const dot = document.createElement('span');
    dot.setAttribute('aria-hidden', 'true');
    const content = document.createElement('div');
    const title = document.createElement('strong');
    const description = document.createElement('p');
    title.textContent = entry.title;
    description.textContent = entry.detail;
    content.append(title, description);
    item.append(dot, content);
    return item;
  });
  nodes.log.replaceChildren(...entries);
  nodes.log.scrollTop = 0;
  logLength = mission.log.length;
  setText(nodes['log-count'], `${String(logLength).padStart(2, '0')} ${logLength === 1 ? 'ENTRY' : 'ENTRIES'}`);
}

function updateInstrument(type, value) {
  setText(nodes[`${type}-value`], `${value > 0 ? Math.max(1, Math.floor(value)) : 0}%`);
  const bar = nodes[`${type}-bar`];
  bar.style.width = `${value}%`;
  bar.parentElement.classList.toggle('critical', value < 20);
}

function updateFlight() {
  updateInstrument('fuel', mission.fuel);
  updateInstrument('hull', mission.hull);
  setText(nodes['chart-value'], `${mission.charts.size} / ${goals.charts}`);
  setText(nodes['sample-value'], `${mission.samples.size} / ${goals.samples}`);
  tickGroups.chart.forEach((tick, index) => tick.classList.toggle('filled', index < mission.charts.size));
  tickGroups.sample.forEach((tick, index) => tick.classList.toggle('filled', index < mission.samples.size));
  setText(nodes['navigation-mode'], mission.target ? 'AUTOPILOT' : 'MANUAL HELM');
  const travel = mission.target ? distance(mission, mission.target) : distance(mission, home);
  setText(nodes['route-info'], `${mission.target ? 'COURSE' : 'HOME'} ≈ ${Math.ceil(travel * fuelPerUnit)} PROP.`);

  const site = nearby(mission);
  const charted = mission.charts.has(site?.id);
  const sampled = mission.samples.has(site?.id);
  const contact = destinations.find(candidate => candidate.id === mission.target?.id);
  let status = 'WITHIN RANGE';
  const title = site?.name ?? contact?.name ?? 'Open space';
  let info = '';
  if (!site) {
    status = mission.target ? 'COURSE LOCKED' : 'NO SIGNAL IN RANGE';
    info = contact ? `En route · ${Math.ceil(travel)} units to intercept.` : 'Fly toward a marked site to scan.';
  } else if (site === home) {
    info = ready(mission) ? 'Quotas met. Transmit your survey to finish.' : 'Chart four sites and recover three samples.';
  } else if (sampled) {
    status = 'SAMPLE RECOVERED';
    info = `${site.sample} is aboard.`;
  } else if (charted) {
    status = 'SITE CHARTED';
    info = site.sample ? `Landing cost · ${site.fuel} propellant.` : 'Survey data recorded. No landing surface.';
  } else {
    info = site.sample ? `${site.kind} · Landing site available after scan.` : `${site.kind} · Scan from orbit.`;
  }
  setText(nodes['site-state'], status);
  setText(nodes['site-name'], title);
  setText(nodes['site-info'], info);
  setText(nodes.scan.lastElementChild, site === home ? 'Transmit' : 'Scan');
  nodes.scan.disabled = !site || (site === home ? !ready(mission) : charted);
  nodes.land.disabled = !site?.sample || !charted || sampled || mission.fuel < site.fuel;
  renderLog();
}

function showEnd(focus = false) {
  const won = mission.result === 'win';
  const heading = nodes['end-heading'];
  setText(heading.querySelector('em').firstChild, won ? 'received' : 'lost');
  setText(nodes['end-status'].lastChild, won ? ' MISSION COMPLETE' : ' MISSION ENDED');
  setText(nodes['end-description'], won
    ? 'Kestrel Relay verified your field records. The survey is part of the archive.'
    : mission.result === 'hull'
      ? 'Hull integrity reached zero. The ship was lost before the archive could receive its survey.'
      : 'The ship ran out of propellant before its survey could reach Kestrel Relay.');
  const score = points(mission);
  for (const [name, value] of Object.entries(score)) {
    setText(nodes[name === 'total' ? 'score' : `score-${name}`], value.toLocaleString('en-US'));
  }
  setText(nodes['end-charts'], `Charted sites (${mission.charts.size} / ${sites.length})`);
  setText(nodes['end-cargo'], `Recovered samples (${mission.samples.size})`);
  setText(nodes['end-reserves'], `Ship reserves (${Math.floor(mission.fuel)}% prop. / ${Math.floor(mission.hull)}% hull)`);
  const cargo = sites.filter(site => mission.samples.has(site.id)).map(site => site.sample);
  nodes['end-samples'].replaceChildren(...(cargo.length ? cargo : ['None recovered']).map(sample => {
    const item = document.createElement('li');
    item.textContent = sample;
    return item;
  }));
  if (!debriefPainted) {
    paintHero(nodes['debrief-art'], true);
    debriefPainted = true;
  }
  showScreen('end', focus);
}

function frameStep(now) {
  frame = undefined;
  if (screen !== 'play' || frozen) return;
  const dt = previousTime === undefined ? 0 : Math.min((now - previousTime) / 1000, 0.05);
  previousTime = now;
  let x = 0;
  let y = 0;
  for (const key of keys) {
    x += steering[key][0];
    y += steering[key][1];
  }
  advance(mission, dt, Math.sign(x), Math.sign(y));
  if (mission.result) {
    showEnd(true);
    return;
  }
  updateFlight();
  paintChart(nodes.chart, mission, now / 1000);
  frame = requestAnimationFrame(frameStep);
}

function startFrames() {
  previousTime = undefined;
  frame ??= requestAnimationFrame(frameStep);
}

function launch() {
  keys.clear();
  mission = createMission(seed);
  logLength = 0;
  frozen = false;
  showScreen('play');
  setText(nodes.message, 'Select a site to set your first course.');
  updateFlight();
  paintChart(nodes.chart, mission, 0);
  startFrames();
}

function operate(action) {
  if (screen !== 'play') return;
  const feedback = action(mission);
  setText(nodes.message, feedback);
  if (mission.result) showEnd(true);
  else {
    updateFlight();
    if (frozen) paintChart(nodes.chart, mission, 1.4);
  }
}

nodes.launch.addEventListener('click', launch);
nodes.restart.addEventListener('click', launch);
nodes.scan.addEventListener('click', () => operate(scan));
nodes.land.addEventListener('click', () => operate(land));
nodes['chart-area'].addEventListener('click', event => {
  const bounds = nodes.chart.getBoundingClientRect();
  const waypoint = {
    x: Math.max(12, Math.min(map.width - 12, (event.clientX - bounds.left) / bounds.width * map.width)),
    y: Math.max(12, Math.min(map.height - 12, (event.clientY - bounds.top) / bounds.height * map.height)),
  };
  setCourse(waypoint);
});
window.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const key = event.key.toLowerCase();
  if (key === 'enter' && screen !== 'play' && !event.repeat) {
    event.preventDefault();
    launch();
  }
  if (screen !== 'play') return;
  if (Object.hasOwn(steering, key)) {
    if (event.target === nodes.log && key.startsWith('arrow')) return;
    event.preventDefault();
    keys.add(key);
    if (frozen) {
      frozen = false;
      startFrames();
    }
  } else if (!event.repeat) {
    if (key === 'e') operate(scan);
    if (key === 'l') operate(land);
    if (key === 'escape' && mission.target) {
      mission.target = null;
      setText(nodes.message, 'Course cleared.');
      updateFlight();
      if (frozen) paintChart(nodes.chart, mission, 1.4);
    }
  }
});
window.addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

function replayScreenshot(ending) {
  mission = createMission(defaultSeed);
  const route = ending ? ['morrow', 'silt', 'needle', 'verge', 'home'] : ['morrow', 'silt'];
  for (const id of route) {
    const site = destinations.find(candidate => candidate.id === id);
    course(mission, site);
    while (mission.target) advance(mission, 1 / 30);
    scan(mission);
    if (site.sample) land(mission);
  }
  if (ending) showEnd();
  else {
    course(mission, destinations.find(site => site.id === 'verge'));
    for (let ticks = 0; ticks < 24; ticks += 1) advance(mission, 1 / 30);
    frozen = true;
    showScreen('play');
    setText(nodes.message, 'Two samples aboard. Continue to Tidal Verge.');
    updateFlight();
    paintChart(nodes.chart, mission, 1.4);
  }
}

const shot = query.get('shot');
setText(nodes['seed-label'], `SURVEY SEED ${shot === 'play' || shot === 'end' ? defaultSeed : seed}`);
if (shot === 'play' || shot === 'end') replayScreenshot(shot === 'end');
else {
  showScreen('start');
  paintHero(nodes['hero-art']);
}
