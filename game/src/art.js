import { destinations, distance, home, map, randomFrom, range } from './mission.js';

const tau = Math.PI * 2;
const ink = '#0a0a13';
const violet = '#b7acf9';
const ember = '#ffae8b';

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
  const x = debrief ? 328 : 410;
  const y = debrief ? 263 : 307;
  const radius = debrief ? 113 : 185;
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
    ship(ctx, probe.x, probe.y, -0.5, 0.85);
    line(ctx, probe.x - 19, probe.y + 1, 142, probe.y + 1, 'rgba(255,174,139,.42)');
    ctx.fillStyle = ember;
    ctx.fillText('KESTREL', 98, probe.y + 4);
  }
}

function createChart() {
  const background = document.createElement('canvas');
  background.width = map.width;
  background.height = map.height;
  const ctx = background.getContext('2d');
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, map.width, map.height);
  haze(ctx, 650, 191, 320, 'rgba(87,58,150,.27)');
  haze(ctx, 280, 432, 280, 'rgba(63,57,119,.19)');
  haze(ctx, 765, 324, 218, 'rgba(119,54,79,.16)');
  stars(ctx, map.width, map.height, 395, 1782);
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
  return background;
}

function ship(ctx, x, y, angle, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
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
  ctx.restore();
}

function marker(ctx, site, mission, time) {
  const { x, y, color } = site;
  const visited = mission.charts.has(site.id);
  const close = distance(site, mission) <= range;
  const targeted = mission.target?.id === site.id;
  if (close || targeted) {
    ctx.setLineDash([3, 5]);
    ring(ctx, x, y, range, targeted ? 'rgba(255,174,139,.54)' : 'rgba(204,182,251,.44)');
    ctx.setLineDash([]);
  }
  if (close) ring(ctx, x, y, 26 + Math.sin(time * 2.4) * 4, 'rgba(203,182,255,.26)');
  haze(ctx, x, y, site.id === 'fold' ? 43 : 29, `${color}36`);
  if (site === home || site.id === 'needle') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = ink;
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.fillRect(-8, -8, 16, 16);
    ctx.strokeRect(-8, -8, 16, 16);
    ctx.restore();
    dot(ctx, x, y, site === home ? 3 : 1.8, color);
  } else {
    const radius = site.id === 'fold' ? 15 : 10;
    const globe = ctx.createRadialGradient(x - radius * 0.41, y - radius * 0.46, 1, x, y, radius);
    globe.addColorStop(0, color);
    globe.addColorStop(0.56, `${color}b0`);
    globe.addColorStop(1, '#211833');
    dot(ctx, x, y, radius, globe);
    ring(ctx, x, y, radius, `${color}8a`);
    if (site.id === 'fold') {
      ctx.beginPath();
      ctx.ellipse(x, y, 26, 6, -0.4, 0, Math.PI);
      ctx.strokeStyle = color;
      ctx.stroke();
    }
  }
  if (visited) {
    dot(ctx, x + 14, y - 12, 3.4, '#a5e1ca');
    ring(ctx, x + 14, y - 12, 4, ink);
  }
  ctx.textAlign = 'center';
  ctx.font = '600 13px system-ui';
  ctx.fillStyle = close ? '#f5efff' : '#d2c8e8';
  ctx.fillText(site.name, x, y + 25);
  ctx.font = '9px monospace';
  ctx.fillStyle = '#9b8cb6';
  ctx.fillText(site === home ? 'HOME RELAY' : site.kind.toUpperCase(), x, y + 39);
}

let chart;
export function paintChart(canvas, mission, time) {
  chart ??= createChart();
  const ctx = canvas.getContext('2d');
  ctx.drawImage(chart, 0, 0);
  ctx.lineWidth = 1;
  if (mission.trail.length > 1) {
    ctx.beginPath();
    ctx.moveTo(mission.trail[0].x, mission.trail[0].y);
    for (const point of mission.trail) ctx.lineTo(point.x, point.y);
    ctx.lineTo(mission.x, mission.y);
    ctx.strokeStyle = 'rgba(181,162,243,.41)';
    ctx.stroke();
  }
  if (mission.target) {
    ctx.setLineDash([5, 6]);
    line(ctx, mission.x, mission.y, mission.target.x, mission.target.y, 'rgba(255,174,139,.76)');
    ctx.setLineDash([]);
    ring(ctx, mission.target.x, mission.target.y, 7, ember);
  }
  for (const site of destinations) marker(ctx, site, mission, time);
  haze(ctx, mission.x, mission.y, 27, 'rgba(255,174,139,.29)');
  ship(ctx, mission.x, mission.y, mission.angle);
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
