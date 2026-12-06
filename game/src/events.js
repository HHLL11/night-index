// Encounter deck for Night Index. After each first scan the survey draws
// one event; the player picks one of two responses with different
// propellant / hull / score tradeoffs. Effects are applied by mission.js.

export const events = [
  {
    id: 'cold-trap', title: 'Cold trap vapor',
    detail: 'A shadowed pocket holds recoverable vapor ice.',
    options: [
      { label: 'Harvest the vapor', detail: '+9 propellant', fuel: 9, outcome: 'Vapor condensed into the reserve tanks.' },
      { label: 'Chart the trap geometry', detail: '+60 survey points', bonus: 60, outcome: 'The trap geometry joins the archive.' },
    ],
  },
  {
    id: 'micrometeor', title: 'Micrometeor shower',
    detail: 'A grit stream crosses the survey ring.',
    options: [
      { label: 'Roll the hull through it', detail: '−6 hull, +50 survey points', hull: -6, bonus: 50, outcome: 'Plating scored, stream density recorded.' },
      { label: 'Burn clear of the stream', detail: '−7 propellant', fuel: -7, outcome: 'A short burn leaves the grit behind.' },
    ],
  },
  {
    id: 'beacon', title: 'Service beacon',
    detail: 'An old maintenance beacon answers the scan pulse.',
    options: [
      { label: 'Accept the patch routine', detail: '+14 hull', hull: 14, outcome: 'The beacon guides a patch repair.' },
      { label: 'Salvage its power cell', detail: '+8 propellant, −4 hull', fuel: 8, hull: -4, outcome: 'The cell feeds the tanks; the hull takes a knock.' },
    ],
  },
  {
    id: 'plasma', title: 'Plasma surge',
    detail: 'Charged plasma floods the local field lines.',
    options: [
      { label: 'Ride the surge', detail: '+6 propellant, −8 hull', fuel: 6, hull: -8, outcome: 'The surge throws the ship forward, roughly.' },
      { label: 'Hold position', detail: '−10 propellant', fuel: -10, outcome: 'Thrusters fire until the surge passes.' },
    ],
  },
  {
    id: 'gravel', title: 'Gravel wake',
    detail: 'Fine debris trails across the departure vector.',
    options: [
      { label: 'Thread the wake', detail: '−12 hull, +90 survey points', hull: -12, bonus: 90, outcome: 'Side plating scored; wake composition logged.' },
      { label: 'Detour wide', detail: '−9 propellant', fuel: -9, outcome: 'A wide detour keeps the hull clean.' },
    ],
  },
  {
    id: 'echo-signal', title: 'Echo signal',
    detail: 'The scan pulse returns twice, nine seconds apart.',
    options: [
      { label: 'Triangulate the echo', detail: '−4 propellant, +110 survey points', fuel: -4, bonus: 110, outcome: 'The echo resolves into a buried reflector.' },
      { label: 'Log it and move on', detail: '+30 survey points', bonus: 30, outcome: 'The echo is noted for the archive.' },
    ],
  },
  {
    id: 'ice-vent', title: 'Ice vent plume',
    detail: 'A vent throws bright crystals across the ring.',
    options: [
      { label: 'Sample the plume', detail: '−6 hull, +130 survey points', hull: -6, bonus: 130, outcome: 'Crystals captured; the vent spits grit at the hull.' },
      { label: 'Photograph only', detail: '+50 survey points', bonus: 50, outcome: 'Plume spectra recorded from a safe distance.' },
    ],
  },
  {
    id: 'solar-wind', title: 'Solar wind gust',
    detail: 'A gust front rolls through the outer ring.',
    options: [
      { label: 'Sail the gust', detail: '+11 propellant, −5 hull', fuel: 11, hull: -5, outcome: 'The gust carries the ship; arrays shudder.' },
      { label: 'Reef the arrays', detail: '+20 survey points', bonus: 20, outcome: 'Arrays folded; wind profile measured.' },
    ],
  },
  {
    id: 'derelict', title: 'Silent derelict',
    detail: 'A dead probe tumbles at the edge of the ring.',
    options: [
      { label: 'Board it briefly', detail: '−5 propellant, −10 hull, +160 survey points', fuel: -5, hull: -10, bonus: 160, outcome: 'Its memory core survives; docking was rough.' },
      { label: 'Scan from range', detail: '+60 survey points', bonus: 60, outcome: 'Hull markings photographed for the archive.' },
    ],
  },
  {
    id: 'quiet', title: 'Quiet sector',
    detail: 'No anomalies interrupt the survey.',
    options: [
      { label: 'Deep calibration', detail: '+80 survey points', bonus: 80, outcome: 'Instruments calibrated against the silence.' },
      { label: 'Conserve and drift', detail: '+5 propellant', fuel: 5, outcome: 'A slow drift saves propellant.' },
    ],
  },
];

export function drawEvent(random, usedIds = []) {
  const fresh = events.filter(event => !usedIds.includes(event.id));
  const deck = fresh.length ? fresh : events;
  return deck[Math.floor(random() * deck.length)];
}

export function eventById(id) {
  return events.find(event => event.id === id) ?? events[0];
}
