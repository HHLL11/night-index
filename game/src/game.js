import { paintChart, paintHero, paintSiteInset } from './art.js';
import { eventById } from './events.js';
import {
  advance, chooseApproach, chooseEvent, course, courseForecast, createMission,
  destinations, distance, goals, home, land, map, nearby, points, ready,
  scan, sites,
} from './mission.js';
import {
  approaches, evaluateContracts, forecastSummary, gradeForScore, rarities,
} from './systems.js';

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
let insetSiteId = null;
let choiceKey = '';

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
  if (screen !== 'play' || mission.pendingChoice) return;
  if (frozen) {
    frozen = false;
    startFrames();
  }
  course(mission, site);
  const forecast = courseForecast(mission, mission.target ?? site);
  const base = site.name ? `Course set for ${site.name}.` : 'Course set for waypoint.';
  const warning = forecast.status === 'STRANDED'
    ? ' Forecast: the return burn is out of reach from there.'
    : forecast.status === 'TIGHT'
      ? ' Forecast: a tight return — watch the reserves.'
      : '';
  setText(nodes.message, `${base}${warning}`);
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

function renderObjectives() {
  const chips = evaluateContracts(mission).map(contract => {
    const chip = document.createElement('span');
    chip.className = `objective-chip${contract.complete ? ' done' : ''}`;
    chip.textContent = `${contract.complete ? '✓ ' : ''}${contract.label} · +${contract.bonus}`;
    chip.title = contract.detail;
    return chip;
  });
  nodes['objectives-list'].replaceChildren(...chips);
  setText(nodes['score-live'], `SCORE ${points(mission).total.toLocaleString('en-US')}`);
}

function renderCargo() {
  const items = sites.filter(site => mission.samples.has(site.id)).map(site => {
    const item = document.createElement('li');
    const rarity = rarities[mission.sampleRarity[site.id]];
    item.textContent = `${site.sample} · ${rarity.label} · ${mission.sampleValues[site.id]}`;
    item.className = `rarity-${mission.sampleRarity[site.id]}`;
    return item;
  });
  if (mission.fragments > 0) {
    const item = document.createElement('li');
    item.textContent = `Core fragment ×${mission.fragments} · ${mission.fragments * 90}`;
    items.push(item);
  }
  if (!items.length) {
    const item = document.createElement('li');
    item.className = 'cargo-empty';
    item.textContent = 'Hold empty — land at a charted site.';
    items.push(item);
  }
  nodes['cargo-list'].replaceChildren(...items);
}

function renderChoice() {
  const pending = mission.pendingChoice;
  const key = pending ? `${pending.type}:${pending.siteId ?? ''}:${pending.eventId ?? ''}` : '';
  nodes['choice-panel'].hidden = !pending;
  nodes['site-actions'].hidden = Boolean(pending);
  document.querySelector('.local-site').classList.toggle('choosing', Boolean(pending));
  if (!pending || key === choiceKey) return;
  choiceKey = key;
  const options = [];
  if (pending.type === 'approach') {
    const site = sites.find(candidate => candidate.id === pending.siteId);
    setText(nodes['choice-title'], `Survey approach — ${site.name}`);
    setText(nodes['choice-detail'], site.sample
      ? `${site.kind}. A landing sample waits below; bolder approaches improve its grade.`
      : `${site.kind}. No landing surface; bolder approaches earn more chart credit.`);
    for (const approach of approaches) {
      options.push({
        key: approach.key, label: approach.label, detail: approach.detail,
        pick: () => pickChoice(() => chooseApproach(mission, approach.id)),
      });
    }
  } else {
    const event = eventById(pending.eventId);
    setText(nodes['choice-title'], event.title);
    setText(nodes['choice-detail'], event.detail);
    event.options.forEach((option, index) => {
      options.push({
        key: String(index + 1), label: option.label, detail: option.detail,
        pick: () => pickChoice(() => chooseEvent(mission, index)),
      });
    });
  }
  nodes['choice-options'].replaceChildren(...options.map(option => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'choice-option';
    const head = document.createElement('span');
    head.className = 'choice-head';
    const kbd = document.createElement('kbd');
    kbd.textContent = option.key;
    const label = document.createElement('strong');
    label.textContent = option.label;
    head.append(kbd, label);
    const detail = document.createElement('span');
    detail.className = 'choice-effect';
    detail.textContent = option.detail;
    button.append(head, detail);
    button.addEventListener('click', option.pick);
    return button;
  }));
}

function pickChoice(action) {
  if (screen !== 'play') return;
  const feedback = action();
  choiceKey = '';
  setText(nodes.message, feedback);
  if (mission.result) showEnd(true);
  else {
    updateFlight();
    paintChart(nodes.chart, mission, 1.4);
    if (!frozen) startFrames();
  }
}

function focusedSite(site, contact) {
  if (mission.pendingChoice?.siteId) {
    return sites.find(candidate => candidate.id === mission.pendingChoice.siteId) ?? site ?? home;
  }
  return site ?? contact ?? home;
}

function updateFlight() {
  updateInstrument('fuel', mission.fuel);
  updateInstrument('hull', mission.hull);
  setText(nodes['chart-value'], `${mission.charts.size} / ${goals.charts}`);
  setText(nodes['sample-value'], `${mission.samples.size} / ${goals.samples}`);
  tickGroups.chart.forEach((tick, index) => tick.classList.toggle('filled', index < mission.charts.size));
  tickGroups.sample.forEach((tick, index) => tick.classList.toggle('filled', index < mission.samples.size));
  setText(nodes['navigation-mode'], mission.pendingChoice ? 'CHOICE OPEN' : mission.target ? 'AUTOPILOT' : 'MANUAL HELM');
  const forecast = courseForecast(mission, mission.target ?? home);
  const estimate = forecast.outbound;
  const hazardText = estimate.zones.length ? ` · VIA ${estimate.zones.map(z => z.kind.toUpperCase()).join(' + ')}` : '';
  const hullText = estimate.hull >= 1 ? ` · HULL −${Math.round(estimate.hull)}` : '';
  setText(nodes['route-info'], `${mission.target ? 'COURSE' : 'HOME'} ≈ ${Math.ceil(estimate.fuel)} PROP.${hazardText}${hullText} · ${forecastSummary(forecast)}`);
  nodes['route-info'].classList.toggle('forecast-warn', forecast.status !== 'SAFE');
  nodes['route-info'].classList.toggle('forecast-stranded', forecast.status === 'STRANDED');

  const site = nearby(mission);
  const charted = mission.charts.has(site?.id);
  const sampled = mission.samples.has(site?.id);
  const contact = destinations.find(candidate => candidate.id === mission.target?.id);
  let status = 'WITHIN RANGE';
  const title = site?.name ?? contact?.name ?? 'Open space';
  let info = '';
  if (!site) {
    status = mission.target ? 'COURSE LOCKED' : 'NO SIGNAL IN RANGE';
    info = contact ? `En route · ${Math.ceil(distance(mission, contact))} units to intercept.` : 'Fly toward a marked site to scan.';
  } else if (site === home) {
    info = ready(mission)
      ? 'Quotas met. Transmit your survey to finish.'
      : `Resupply available: +60 propellant, +20 hull, −120 score. Charts ${mission.charts.size}/4 · samples ${mission.samples.size}/3.`;
  } else if (sampled) {
    status = 'SAMPLE RECOVERED';
    info = `${site.sample} (${rarities[mission.sampleRarity[site.id]].label}) is aboard.`;
  } else if (charted) {
    status = 'SITE CHARTED';
    const hint = mission.qualityHints[site.id];
    info = site.sample
      ? `Landing cost · ${site.fuel} propellant.${hint ? ` Sample grade hint: ${rarities[hint].label}.` : ''}`
      : 'Survey data recorded. No landing surface.';
  } else {
    info = site.sample ? `${site.kind} · Landing site available after scan.` : `${site.kind} · Scan from orbit.`;
  }
  setText(nodes['site-state'], status);
  setText(nodes['site-name'], title);
  setText(nodes['site-info'], info);
  setText(nodes.scan.lastElementChild, site === home ? (ready(mission) ? 'Transmit' : 'Resupply') : 'Scan');
  nodes.scan.disabled = !site || (site === home ? false : charted) || Boolean(mission.pendingChoice);
  nodes.land.disabled = !site?.sample || !charted || sampled || mission.fuel < site.fuel || Boolean(mission.pendingChoice);
  const focus = focusedSite(site, contact);
  if (focus.id !== insetSiteId) {
    insetSiteId = focus.id;
    paintSiteInset(nodes['site-art'], focus, mission, 1.4);
  }
  renderObjectives();
  renderCargo();
  renderChoice();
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
  setText(nodes.score, score.total.toLocaleString('en-US'));
  setText(nodes['score-charts'], score.charts.toLocaleString('en-US'));
  setText(nodes['score-samples'], score.samples.toLocaleString('en-US'));
  setText(nodes['score-events'], score.events.toLocaleString('en-US'));
  setText(nodes['score-contracts'], score.contracts.toLocaleString('en-US'));
  setText(nodes['score-reserves'], score.reserves.toLocaleString('en-US'));
  setText(nodes['score-efficiency'], score.efficiency.toLocaleString('en-US'));
  setText(nodes['score-nerve'], score.nerve.toLocaleString('en-US'));
  setText(nodes['score-returned'], score.returned.toLocaleString('en-US'));
  setText(nodes['score-penalty'], score.penalty ? `−${score.penalty.toLocaleString('en-US')}` : '0');
  setText(nodes['end-grade'], gradeForScore(score.total, won));
  setText(nodes['end-charts'], `Charted sites (${mission.charts.size} / ${sites.length})`);
  setText(nodes['end-cargo'], `Recovered samples (${mission.samples.size})`);
  const doneContracts = evaluateContracts(mission).filter(c => c.complete);
  setText(nodes['end-contracts'], doneContracts.length
    ? `Contracts (${doneContracts.map(c => c.label).join('; ')})`
    : 'Contracts (none completed)');
  setText(nodes['end-reserves'], `Ship reserves (${Math.floor(mission.fuel)}% prop. / ${Math.floor(mission.hull)}% hull)`);
  setText(nodes['end-penalty'], `Resupply penalty (${mission.resupplies}×)`);
  const closest = Number.isFinite(mission.closestMargin)
    ? ` · closest home margin ${Math.floor(mission.closestMargin)}%`
    : '';
  setText(nodes['end-stats'], `Distance flown ${Math.round(mission.distanceFlown).toLocaleString('en-US')} units · ${mission.log.length} log entries${closest} · seed ${mission.seed}`);
  const cargo = sites.filter(site => mission.samples.has(site.id)).map(site => {
    const item = document.createElement('li');
    item.textContent = `${site.sample} · ${rarities[mission.sampleRarity[site.id]].label}`;
    item.className = `rarity-${mission.sampleRarity[site.id]}`;
    return item;
  });
  if (mission.fragments > 0) {
    const item = document.createElement('li');
    item.textContent = `Core fragment ×${mission.fragments}`;
    cargo.push(item);
  }
  if (!cargo.length) {
    const item = document.createElement('li');
    item.textContent = 'None recovered';
    cargo.push(item);
  }
  nodes['end-samples'].replaceChildren(...cargo);
  const findings = sites.filter(site => mission.charts.has(site.id)).map(site => {
    const item = document.createElement('li');
    const name = document.createElement('strong');
    name.textContent = site.name;
    const signal = document.createElement('span');
    signal.textContent = site.signal;
    item.append(name, signal);
    return item;
  });
  if (!findings.length) {
    const item = document.createElement('li');
    item.textContent = 'No sites charted.';
    findings.push(item);
  }
  nodes['end-findings'].replaceChildren(...findings);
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
  choiceKey = '';
  insetSiteId = null;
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
  choiceKey = '';
  setText(nodes.message, feedback);
  if (mission.result) showEnd(true);
  else {
    updateFlight();
    paintChart(nodes.chart, mission, 1.4);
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
    if (['1', '2', '3'].includes(key) && mission.pendingChoice) {
      if (mission.pendingChoice.type === 'approach') {
        pickChoice(() => chooseApproach(mission, approaches[Number(key) - 1].id));
      } else if (key !== '3') {
        pickChoice(() => chooseEvent(mission, Number(key) - 1));
      }
    }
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

function flyTo(id) {
  const site = destinations.find(candidate => candidate.id === id);
  course(mission, site);
  let guard = 0;
  while (mission.target && !mission.result && guard < 4000) {
    advance(mission, 1 / 30);
    guard += 1;
  }
}

function bestEventPick() {
  const event = eventById(mission.pendingChoice.eventId);
  let best = 0;
  let bestScore = -Infinity;
  event.options.forEach((option, index) => {
    const value = (option.fuel ?? 0) * 1.2 + (option.hull ?? 0) + (option.bonus ?? 0) / 25;
    if (value > bestScore) { bestScore = value; best = index; }
  });
  return best;
}

function survey(id, approachId, withLanding = true) {
  flyTo(id);
  scan(mission);
  if (mission.pendingChoice?.type === 'approach') chooseApproach(mission, approachId);
  if (mission.pendingChoice?.type === 'event') chooseEvent(mission, bestEventPick());
  const site = sites.find(candidate => candidate.id === id);
  if (withLanding && site?.sample) land(mission);
}

function replayScreenshot(ending) {
  mission = createMission(defaultSeed);
  if (ending === 'event') {
    survey('morrow', 'lowpass');
    survey('silt', 'probe');
    survey('verge', 'lowpass');
    flyTo('cinder');
    scan(mission);
    chooseApproach(mission, 'lowpass'); // leaves the encounter choice open
    frozen = true;
    showScreen('play');
    setText(nodes.message, 'Cinder Loom charted — an encounter is waiting for your call.');
    updateFlight();
    paintChart(nodes.chart, mission, 1.4);
  } else if (ending) {
    survey('morrow', 'lowpass');
    survey('silt', 'probe');
    survey('needle', 'orbital', false);
    flyTo('home');
    scan(mission); // relay resupply before quotas are met
    survey('fold', 'orbital', false);
    survey('echo', 'lowpass');
    survey('verge', 'lowpass');
    survey('cinder', 'orbital');
    flyTo('home');
    scan(mission); // transmit
    showEnd();
  } else {
    survey('morrow', 'lowpass');
    survey('silt', 'probe');
    flyTo('needle');
    mission.x -= 28; // hold beside the shard cluster, still inside the survey ring
    mission.y -= 22;
    scan(mission); // leaves the approach choice open for the screenshot
    frozen = true;
    showScreen('play');
    setText(nodes.message, 'Needle Drift in range — choose a survey approach.');
    updateFlight();
    paintChart(nodes.chart, mission, 1.4);
  }
}

const shot = query.get('shot');
setText(nodes['seed-label'], `SURVEY SEED ${shot === 'play' || shot === 'end' || shot === 'event' ? defaultSeed : seed}`);
if (shot === 'play' || shot === 'end' || shot === 'event') replayScreenshot(shot === 'end' ? true : shot === 'event' ? 'event' : false);
else {
  showScreen('start');
  paintHero(nodes['hero-art']);
}
