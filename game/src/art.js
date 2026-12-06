import { destinations, distance, home, map, randomFrom, range } from './mission.js';
import { hazards } from './systems.js';

const tau = Math.PI * 2;
const ink = '#0a0a13';
const violet = '#b7acf9';
const ember = '#ffae8b';
const mint = '#a5e1ca';

function ring(ctx, x, y, radius, color, width = 1) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, tau);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function dot(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, tau);
  ctx.fillStyle = color;
  ctx.fill();
}

function line(ctx, x, y, toX, toY, color) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(toX, toY);
  ctx.strokeStyle = color;
  ctx.stroke();
}

function haze(ctx, x, y, radius, color) {
  const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, color);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function stars(ctx, width, height, count, seed) {
  const random = randomFrom(seed);
  for (let index = 0; index < count; index += 1) {
    const x = random() * width;
    const y = random() * height;
    const size = random();
    const alpha = (random() * 0.6 + 0.11) * (size > 0.95 ? 1 : 0.74);
    dot(ctx, x, y, size > 0.98 ? 1.4 : 0.35 + size * 0.45, `rgba(211,204,247,${alpha})`);
    if (size > 0.991) {
      line(ctx, x - 5, y, x + 5, y, 'rgba(217,207,255,.32)');
      line(ctx, x, y - 5, x, y + 5, 'rgba(217,207,255,.32)');
    }
  }
}

function hash(x, y) {
  let bits = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  bits = Math.imul(bits ^ (bits >>> 13), 1274126177);
  return ((bits ^ (bits >>> 16)) >>> 0) / 4294967295;
}

function noise(x, y) {
  const rx = Math.floor(x);
  const ry = Math.floor(y);
  const fx = x - rx;
  const fy = y - ry;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const top = hash(rx, ry) * (1 - sx) + hash(rx + 1, ry) * sx;
  const bottom = hash(rx, ry + 1) * (1 - sx) + hash(rx + 1, ry + 1) * sx;
  return top * (1 - sy) + bottom * sy;
}

function planet(ctx, x, y, radius) {
  const size = radius * 2 + 4;
  const surface = ctx.createImageData(size, size);
  for (let row = 0; row < size; row += 1) {
    const ny = (row - size / 2) / radius;
    for (let col = 0; col < size; col += 1) {
      const nx = (col - size / 2) / radius;
      const radial = Math.hypot(nx, ny);
      if (radial > 1.006) continue;
      const z = Math.sqrt(Math.max(0, 1 - radial * radial));
      const u = Math.atan2(nx, z) * 2.4;
      const v = (ny + nx * 0.34 - z * 0.13) * 5.2;
      const broad = noise(u + 7, v + 9);
      const filaments = Math.sin(v * 7.3 + broad * 7.1 + noise(u * 3, v * 2) * 1.7);
      const grain = noise(u * 27, v * 22);
      const terrain = 0.35 + 0.30 * broad + 0.14 * filaments + 0.11 * grain;
      const light = Math.max(0, nx * 0.54 - ny * 0.51 + z * 0.47);
      const shade = Math.pow(light, 1.27) * 1.45;
      const rim = Math.pow(1 - z, 7) * Math.max(0.13, nx * 0.58 - ny * 0.39 + 0.17);
      const copper = Math.max(0, nx * 0.42 - ny * 0.6 + filaments * 0.14);
      const pixel = (row * size + col) * 4;
      surface.data[pixel] = 9 + (105 + 86 * copper) * terrain * shade + rim * 135;
      surface.data[pixel + 1] = 8 + (91 + 37 * copper) * terrain * shade + rim * 101;
      surface.data[pixel + 2] = 21 + (161 - 30 * copper) * terrain * shade + rim * 164;
      surface.data[pixel + 3] = 255 * Math.min(1, Math.max(0, (1.006 - radial) * radius));
    }
  }
  const raster = document.createElement('canvas');
  raster.width = raster.height = size;
  raster.getContext('2d').putImageData(surface, 0, 0);
  ctx.drawImage(raster, x - size / 2, y - size / 2);
}

function planetaryRings(ctx, x, y, radius, front) {
  const random = randomFrom(1809);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.49);
  for (let index = 0; index < 150; index += 1) {
    const track = index / 150;
    const factor = 1.19 + track * 0.83;
    const strength = random() * 0.37 * Math.sin(Math.PI * track);
    const gap = Math.abs(track - 0.56) < 0.043 || Math.abs(track - 0.78) < 0.016;
    if (gap) continue;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * factor, radius * factor * 0.29, 0, front ? 0 : Math.PI, front ? Math.PI : tau);
    ctx.strokeStyle = front ? `rgba(200,177,235,${strength})` : `rgba(170,157,225,${strength * 0.73})`;
    ctx.lineWidth = 0.55 + random() * 0.6;
    ctx.stroke();
  }
  ctx.restore();
}

export function paintHero(canvas, debrief = false) {
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  const x = debrief ? 315 : 410;
  const y = debrief ? 165 : 307;
  const radius = debrief ? 105 : 185;
  haze(ctx, x + 39, y - 11, radius * 2.2, 'rgba(88,65,161,.28)');
  haze(ctx, x + 73, y - 77, radius * 1.58, 'rgba(173,104,144,.15)');
  stars(ctx, width, height, debrief ? 250 : 415, debrief ? 91 : 55);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.49);
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 2.25, radius * 0.83, 0, 0, tau);
  ctx.setLineDash([2, 6]);
  ctx.strokeStyle = 'rgba(185,167,240,.3)';
  ctx.stroke();
  ctx.restore();
  planetaryRings(ctx, x, y, radius, false);
  planet(ctx, x, y, radius);
  planetaryRings(ctx, x, y, radius, true);
  if (debrief) {
    // Archive signal waves rising from the relay satellite.
    for (let wave = 0; wave < 3; wave += 1) {
      ctx.beginPath();
      ctx.arc(432, 108, 20 + wave * 13, -0.7, 0.9);
      ctx.strokeStyle = `rgba(165,225,202,${0.5 - wave * 0.13})`;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  const satellite = debrief ? { x: 432, y: 108 } : { x: 576, y: 113 };
  const edge = debrief ? 498 : 649;
  ring(ctx, satellite.x, satellite.y, 13, 'rgba(202,180,254,.43)');
  dot(ctx, satellite.x, satellite.y, 2.4, ember);
  line(ctx, satellite.x + 13, satellite.y, edge, satellite.y, 'rgba(202,180,254,.37)');
  line(ctx, edge, satellite.y, edge, satellite.y + 13, 'rgba(202,180,254,.37)');
  ctx.fillStyle = '#b5a9cf';
  ctx.font = '10px monospace';
  ctx.fillText(debrief ? 'RELAY' : 'FAR FOLD', edge - (debrief ? 26 : 42), satellite.y + 29);
  if (!debrief) {
    const probe = { x: 203, y: 417 };
    ring(ctx, probe.x, probe.y, 16, 'rgba(255,174,139,.32)');
    ship(ctx, probe.x, probe.y, -0.5, 0.85, 0);
    line(ctx, probe.x - 19, probe.y + 1, 142, probe.y + 1, 'rgba(255,174,139,.42)');
    ctx.fillStyle = ember;
    ctx.fillText('KESTREL', 98, probe.y + 4);
  }
}

// --- Chart bodies -------------------------------------------------------

function seededPoints(seed, count, radius) {
  const random = randomFrom(seed);
  const points = [];
  for (let i = 0; i < count; i += 1) {
    const angle = random() * tau;
    const dist = Math.sqrt(random()) * radius * 0.82;
    points.push({ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, s: random() });
  }
  return points;
}

function bodyBase(ctx, x, y, radius, color) {
  const globe = ctx.createRadialGradient(x - radius * 0.42, y - radius * 0.46, 1, x, y, radius);
  globe.addColorStop(0, color);
  globe.addColorStop(0.55, `${color}b8`);
  globe.addColorStop(1, '#1d1530');
  dot(ctx, x, y, radius, globe);
  // Terminator shading on the lower-right limb.
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, tau);
  ctx.clip();
  const shade = ctx.createRadialGradient(x + radius * 0.7, y + radius * 0.7, radius * 0.1, x, y, radius * 1.5);
  shade.addColorStop(0, 'rgba(5,4,12,.55)');
  shade.addColorStop(1, 'transparent');
  ctx.fillStyle = shade;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
  ring(ctx, x, y, radius, `${color}9a`);
}

function clipBody(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, tau);
  ctx.clip();
}

export function drawBody(ctx, site, x, y, radius, time = 0) {
  const { color } = site;
  haze(ctx, x, y, radius * 2.5, `${color}2e`);
  if (site.id === 'home') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = ink;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5;
    const s = radius * 0.72;
    ctx.fillRect(-s, -s, s * 2, s * 2);
    ctx.strokeRect(-s, -s, s * 2, s * 2);
    ctx.restore();
    ctx.strokeStyle = `${color}aa`;
    ctx.lineWidth = 2;
    line(ctx, x - radius * 1.5, y, x - radius * 0.7, y, `${color}aa`);
    line(ctx, x + radius * 0.7, y, x + radius * 1.5, y, `${color}aa`);
    dot(ctx, x, y, 3, color);
    const blink = 0.45 + 0.55 * Math.abs(Math.sin(time * 2.2));
    dot(ctx, x, y - radius * 0.95, 2, `rgba(255,174,139,${blink})`);
    return;
  }
  if (site.id === 'needle') {
    // Debris field: a tumbling shard cluster around a pulsing core.
    const shards = seededPoints(4102, 26, radius * 1.7);
    for (const shard of shards) {
      ctx.save();
      ctx.translate(x + shard.x, y + shard.y);
      ctx.rotate(shard.s * tau + time * 0.05);
      ctx.fillStyle = shard.s > 0.6 ? '#cdd9f4' : '#8fa3cc';
      const s = 1.6 + shard.s * 3.4;
      ctx.beginPath();
      ctx.moveTo(s, 0); ctx.lineTo(-s * 0.7, s * 0.6); ctx.lineTo(-s * 0.4, -s * 0.7);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    const pulse = 5 + Math.sin(time * 2.4) * 1.6;
    dot(ctx, x, y, 2.2, '#e8efff');
    ring(ctx, x, y, pulse, 'rgba(180,198,238,.55)');
    return;
  }
  if (site.id === 'fold') {
    ctx.beginPath();
    ctx.ellipse(x, y, radius * 1.85, radius * 0.42, -0.38, Math.PI, tau);
    ctx.strokeStyle = `${color}88`;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  bodyBase(ctx, x, y, radius, color);
  ctx.save();
  clipBody(ctx, x, y, radius);
  if (site.id === 'fold') {
    for (let band = -3; band <= 3; band += 1) {
      ctx.beginPath();
      ctx.ellipse(x, y + band * radius * 0.24, radius * 1.05, radius * 0.16, 0, 0, tau);
      ctx.strokeStyle = band % 2 ? 'rgba(70,52,130,.5)' : 'rgba(214,200,255,.34)';
      ctx.lineWidth = radius * 0.11;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(x + radius * 0.34, y + radius * 0.3, radius * 0.3, radius * 0.16, -0.2, 0, tau);
    ctx.fillStyle = 'rgba(255,174,139,.5)';
    ctx.fill();
  } else if (site.id === 'verge') {
    ctx.strokeStyle = 'rgba(235,255,250,.55)';
    ctx.lineWidth = 1;
    const cracks = seededPoints(7331, 7, radius);
    for (const crack of cracks) {
      ctx.beginPath();
      ctx.moveTo(x + crack.x, y + crack.y);
      ctx.lineTo(x + crack.x * 0.4 + radius * 0.2, y + crack.y * 0.5 - radius * 0.15);
      ctx.lineTo(x + crack.x * 0.1 - radius * 0.25, y + crack.y * 0.2 + radius * 0.3);
      ctx.stroke();
    }
    dot(ctx, x + radius * 0.3, y - radius * 0.34, 2.2, 'rgba(190,255,240,.95)');
    haze(ctx, x + radius * 0.3, y - radius * 0.34, radius * 0.5, 'rgba(162,221,217,.35)');
  } else if (site.id === 'cinder') {
    ctx.strokeStyle = 'rgba(255,140,80,.85)';
    ctx.lineWidth = 1.3;
    const fissures = seededPoints(9182, 6, radius);
    for (const f of fissures) {
      ctx.beginPath();
      ctx.moveTo(x + f.x, y + f.y);
      ctx.lineTo(x + f.x * 0.3, y + f.y * 0.4 + radius * 0.2);
      ctx.lineTo(x - f.x * 0.5, y + f.y * 0.1 - radius * 0.2);
      ctx.stroke();
    }
    dot(ctx, x - radius * 0.2, y + radius * 0.25, 2.6, 'rgba(255,190,120,.95)');
  } else if (site.id === 'echo') {
    for (const crater of seededPoints(5510, 5, radius)) {
      ring(ctx, x + crater.x, y + crater.y, 2 + crater.s * radius * 0.22, 'rgba(90,64,40,.65)', 1.4);
      ring(ctx, x + crater.x, y + crater.y, 1 + crater.s * radius * 0.12, 'rgba(255,240,210,.4)');
    }
  } else if (site.id === 'silt') {
    ctx.strokeStyle = 'rgba(120,60,35,.5)';
    ctx.lineWidth = 1.6;
    for (let band = -2; band <= 2; band += 1) {
      ctx.beginPath();
      for (let px = -radius; px <= radius; px += 4) {
        const py = y + band * radius * 0.3 + Math.sin(px * 0.14 + band) * radius * 0.07;
        if (px === -radius) ctx.moveTo(x + px, py); else ctx.lineTo(x + px, py);
      }
      ctx.stroke();
    }
  } else if (site.id === 'morrow') {
    ctx.beginPath();
    ctx.moveTo(x - radius * 0.7, y + radius * 0.5);
    ctx.lineTo(x + radius * 0.55, y - radius * 0.65);
    ctx.strokeStyle = 'rgba(240,230,255,.6)';
    ctx.lineWidth = radius * 0.34;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(90,70,150,.55)';
    ctx.lineWidth = 1;
    line(ctx, x - radius * 0.5, y - radius * 0.2, x + radius * 0.4, y + radius * 0.45, 'rgba(90,70,150,.55)');
    line(ctx, x - radius * 0.1, y - radius * 0.7, x + radius * 0.2, y + radius * 0.6, 'rgba(90,70,150,.45)');
  }
  ctx.restore();
  if (site.id === 'fold') {
    ctx.beginPath();
    ctx.ellipse(x, y, radius * 1.85, radius * 0.42, -0.38, 0, Math.PI);
    ctx.strokeStyle = `${color}cc`;
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  if (site.id === 'cinder') {
    // Volcanic plume drifting off the limb.
    for (let puff = 0; puff < 4; puff += 1) {
      const t = (time * 0.14 + puff * 0.25) % 1;
      dot(ctx, x + radius * 0.15 + t * radius * 0.5, y - radius * (0.8 + t * 0.7), 2 + t * 4, `rgba(245,154,105,${0.4 - t * 0.3})`);
    }
  }
}

function createChart() {
  const background = document.createElement('canvas');
  background.width = map.width;
  background.height = map.height;
  const ctx = background.getContext('2d');
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, map.width, map.height);
  haze(ctx, 650, 191, 340, 'rgba(87,58,150,.3)');
  haze(ctx, 280, 432, 300, 'rgba(63,57,119,.22)');
  haze(ctx, 765, 324, 230, 'rgba(119,54,79,.18)');
  haze(ctx, 180, 120, 240, 'rgba(54,80,140,.16)');
  haze(ctx, 470, 260, 260, 'rgba(80,50,120,.14)');
  stars(ctx, map.width, map.height, 560, 1782);
  stars(ctx, map.width, map.height, 130, 9021);
  for (let x = 26; x < map.width; x += 54) line(ctx, x, 0, x, map.height, 'rgba(184,169,244,.056)');
  for (let y = 31; y < map.height; y += 46) line(ctx, 0, y, map.width, y, 'rgba(184,169,244,.056)');
  for (let x = 26; x < map.width; x += 108) {
    for (let y = 31; y < map.height; y += 92) {
      line(ctx, x - 3, y, x + 3, y, 'rgba(214,191,255,.16)');
      line(ctx, x, y - 3, x, y + 3, 'rgba(214,191,255,.16)');
    }
  }
  ctx.save();
  ctx.translate(678, 175);
  ctx.rotate(-0.31);
  ctx.setLineDash([2, 7]);
  for (const radius of [108, 157, 223, 291]) {
    ctx.beginPath();
    ctx.ellipse(0, 0, radius, radius * 0.58, 0, 0, tau);
    ctx.strokeStyle = 'rgba(189,161,243,.14)';
    ctx.stroke();
  }
  ctx.restore();
  // Hazard zones: translucent fields with dashed rims and labels.
  for (const zone of hazards) {
    const fill = ctx.createRadialGradient(zone.x, zone.y, 0, zone.x, zone.y, zone.r);
    fill.addColorStop(0, `${zone.color}1f`);
    fill.addColorStop(0.8, `${zone.color}12`);
    fill.addColorStop(1, 'transparent');
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(zone.x, zone.y, zone.r, 0, tau);
    ctx.fill();
    ctx.setLineDash([4, 6]);
    ring(ctx, zone.x, zone.y, zone.r, `${zone.color}66`);
    ctx.setLineDash([]);
    ctx.textAlign = 'center';
    ctx.font = '700 9px monospace';
    ctx.fillStyle = `${zone.color}e0`;
    ctx.fillText(zone.kind.toUpperCase(), zone.x, zone.y - zone.r - 5);
  }
  return background;
}

function ship(ctx, x, y, angle, scale = 1, time = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  // Engine flame with a steady flicker.
  const flame = 7 + Math.sin(time * 17) * 2 + Math.sin(time * 29) * 1.2;
  const jet = ctx.createLinearGradient(-6, 0, -6 - flame, 0);
  jet.addColorStop(0, 'rgba(255,190,140,.95)');
  jet.addColorStop(1, 'transparent');
  ctx.fillStyle = jet;
  ctx.beginPath();
  ctx.moveTo(-6, 3.4); ctx.lineTo(-6 - flame, 0); ctx.lineTo(-6, -3.4);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffb28e';
  ctx.strokeStyle = '#190f18';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.lineTo(-9, 8);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-9, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#3a2440';
  ctx.beginPath();
  ctx.moveTo(6, 0); ctx.lineTo(-3, 3.4); ctx.lineTo(-3, -3.4);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function marker(ctx, site, mission, time) {
  const { x, y } = site;
  // Bodies draw larger than their survey footprint so each world reads
  // as a place even when the whole chart is shrunk to a thumbnail.
  const radius = (site.radius ?? 12) * 1.18;
  const visited = mission.charts.has(site.id);
  const sampled = mission.samples.has(site.id);
  const close = distance(site, mission) <= range;
  const targeted = mission.target?.id === site.id;
  if (close || targeted) {
    ctx.setLineDash([3, 5]);
    ring(ctx, x, y, range, targeted ? 'rgba(255,174,139,.54)' : 'rgba(204,182,251,.44)');
    ctx.setLineDash([]);
  }
  if (close) ring(ctx, x, y, radius + 13 + Math.sin(time * 2.4) * 3, 'rgba(203,182,255,.3)');
  drawBody(ctx, site, x, y, radius, time);
  if (visited) {
    ring(ctx, x, y, radius + 5, 'rgba(165,225,202,.75)', 1.4);
    dot(ctx, x + radius + 4, y - radius - 3, 3.2, mint);
    ring(ctx, x + radius + 4, y - radius - 3, 3.8, ink);
  }
  if (sampled) {
    dot(ctx, x - radius - 4, y - radius - 3, 3.2, ember);
    ring(ctx, x - radius - 4, y - radius - 3, 3.8, ink);
  }
  if (mission.qualityHints[site.id] === 'exotic' && !sampled) {
    const sx = x + radius + 8;
    const sy = y + radius * 0.4;
    line(ctx, sx - 4, sy, sx + 4, sy, 'rgba(255,220,160,.9)');
    line(ctx, sx, sy - 4, sx, sy + 4, 'rgba(255,220,160,.9)');
  }
  ctx.textAlign = 'center';
  ctx.font = '700 14px system-ui';
  ctx.fillStyle = 'rgba(5,4,12,.85)';
  ctx.fillText(site.name, x + 1, y + radius + 17);
  ctx.fillStyle = close ? '#ffffff' : '#e6defc';
  ctx.fillText(site.name, x, y + radius + 16);
  ctx.font = '700 9px monospace';
  ctx.fillStyle = '#c0b2de';
  ctx.fillText(site === home ? 'HOME RELAY' : site.kind.toUpperCase(), x, y + radius + 30);
}

let chart;
export function paintChart(canvas, mission, time) {
  chart ??= createChart();
  const ctx = canvas.getContext('2d');
  ctx.drawImage(chart, 0, 0);
  ctx.lineWidth = 1;
  // Fading flight trail, newest segment brightest.
  if (mission.trail.length > 1) {
    const points = [...mission.trail, { x: mission.x, y: mission.y }];
    ctx.lineWidth = 1.8;
    for (let i = 1; i < points.length; i += 1) {
      const alpha = 0.14 + 0.62 * (i / points.length);
      line(ctx, points[i - 1].x, points[i - 1].y, points[i].x, points[i].y, `rgba(196,180,250,${alpha})`);
    }
    ctx.lineWidth = 1;
  }
  if (mission.target) {
    // The forecast's return leg, faint and dashed: the course is priced
    // as a round trip, so the chart draws both halves of the decision.
    if (mission.target.id !== home.id) {
      ctx.setLineDash([3, 7]);
      ctx.lineWidth = 1.2;
      line(ctx, mission.target.x, mission.target.y, home.x, home.y, 'rgba(165,225,202,.34)');
      ctx.setLineDash([]);
      ctx.lineWidth = 1;
    }
    const steps = 26;
    ctx.lineWidth = 2;
    for (let i = 0; i < steps; i += 1) {
      const t0 = i / steps;
      const t1 = (i + 0.55) / steps;
      const mx = mission.x + (mission.target.x - mission.x) * ((t0 + t1) / 2);
      const my = mission.y + (mission.target.y - mission.y) * ((t0 + t1) / 2);
      const inHazard = hazards.some(z => Math.hypot(mx - z.x, my - z.y) <= z.r);
      line(
        ctx,
        mission.x + (mission.target.x - mission.x) * t0,
        mission.y + (mission.target.y - mission.y) * t0,
        mission.x + (mission.target.x - mission.x) * t1,
        mission.y + (mission.target.y - mission.y) * t1,
        inHazard ? 'rgba(255,120,110,.95)' : 'rgba(255,174,139,.88)',
      );
    }
    ctx.lineWidth = 1;
    ctx.save();
    ctx.translate(mission.target.x, mission.target.y);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = ember;
    ctx.strokeRect(-5, -5, 10, 10);
    ctx.restore();
  }
  for (const site of destinations) marker(ctx, site, mission, time);
  // Survey ring around the ship with a slow pulse.
  const pulse = 0.22 + 0.1 * Math.sin(time * 2.4);
  ctx.setLineDash([2, 5]);
  ring(ctx, mission.x, mission.y, range, `rgba(190,176,250,${pulse})`);
  ctx.setLineDash([]);
  haze(ctx, mission.x, mission.y, 34, 'rgba(255,174,139,.38)');
  ring(ctx, mission.x, mission.y, 15, 'rgba(255,220,190,.5)', 1.2);
  ship(ctx, mission.x, mission.y, mission.angle, 1.35, time);
  if (mission.hazardNow) {
    const zone = hazards.find(z => z.id === mission.hazardNow);
    if (zone) {
      ring(ctx, zone.x, zone.y, zone.r, 'rgba(255,120,110,.5)', 1.6);
      ctx.textAlign = 'left';
      ctx.font = '10px monospace';
      ctx.fillStyle = '#ff9a8a';
      ctx.fillText(`HAZARD: ${zone.kind.toUpperCase()}`, 14, 20);
    }
  }
  ctx.textAlign = 'left';
  ctx.font = '10px monospace';
  ctx.fillStyle = violet;
  ctx.fillText('N', 31, 430);
  line(ctx, 35, 436, 35, 454, '#7b6e9c');
  line(ctx, 30, 449, 40, 449, '#7b6e9c');
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9b8cb6';
  ctx.fillText(`X ${Math.round(mission.x).toString().padStart(3, '0')}  Y ${Math.round(mission.y).toString().padStart(3, '0')}`, 840, 453);
}

// Close-up of the focused site for the side-panel inset.
export function paintSiteInset(canvas, site, mission, time = 0) {
  const ctx = canvas.getContext('2d');
  const { width, height } = canvas;
  ctx.fillStyle = '#0c0a16';
  ctx.fillRect(0, 0, width, height);
  stars(ctx, width, height, 90, 6107 + site.x);
  const cx = width * 0.42;
  const cy = height * 0.52;
  const radius = Math.min(width, height) * 0.34;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.3);
  ctx.setLineDash([2, 6]);
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 1.7, radius * 0.62, 0, 0, tau);
  ctx.strokeStyle = 'rgba(189,161,243,.35)';
  ctx.stroke();
  ctx.restore();
  ctx.setLineDash([]);
  drawBody(ctx, site, cx, cy, radius, time);
  // Rotating scan sweep.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(time * 0.7);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, radius * 1.45, -0.22, 0.22);
  ctx.closePath();
  ctx.fillStyle = 'rgba(165,225,202,.1)';
  ctx.fill();
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.font = '9px monospace';
  ctx.fillStyle = '#9b8cb6';
  ctx.fillText(site.kind.toUpperCase(), 10, height - 10);
  ctx.textAlign = 'right';
  const state = mission.samples.has(site.id) ? 'SAMPLED'
    : mission.charts.has(site.id) ? 'CHARTED' : 'UNCHARTED';
  ctx.fillStyle = state === 'UNCHARTED' ? '#9b8cb6' : mint;
  ctx.fillText(state, width - 10, height - 10);
}
