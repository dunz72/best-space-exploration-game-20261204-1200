// Rendering: the belt, the worlds, the ship and its drift, drawn on one canvas.
// The camera follows the ship; the HUD is drawn by hud.js over the same frame.
import { COLORS, SCAN_RANGE, VIEW_H, VIEW_W, WORLD_H, WORLD_W } from './config.js';
import { shipSpeed } from './ship.js';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { x: 0, y: 0, zoom: 1, w: VIEW_W, h: VIEW_H };

  function toScreen(wx, wy) {
    return { x: (wx - view.x) * view.zoom, y: (wy - view.y) * view.zoom };
  }

  function drawBackground(state) {
    ctx.fillStyle = COLORS.space;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Nebulae: soft coloured clouds far behind everything.
    for (const neb of state.nebulae) {
      const p = toScreen(neb.x, neb.y);
      const r = neb.r * view.zoom;
      if (p.x < -r || p.y < -r || p.x > VIEW_W + r || p.y > VIEW_H + r) continue;
      const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      grad.addColorStop(0, `${neb.color}88`);
      grad.addColorStop(1, `${neb.color}00`);
      ctx.fillStyle = grad;
      ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
    }
    // Stars, twinkling, with a little parallax so the belt feels deep.
    for (const star of state.stars) {
      const px = (star.x - view.x * star.depth) * view.zoom;
      const py = (star.y - view.y * star.depth) * view.zoom;
      if (px < 0 || py < 0 || px > VIEW_W || py > VIEW_H) continue;
      const tw = 0.55 + 0.45 * Math.sin(state.time * 1.7 + star.twinkle);
      ctx.globalAlpha = tw;
      ctx.fillStyle = '#e8f2ff';
      ctx.beginPath();
      ctx.arc(px, py, star.r * view.zoom, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawBody(state, body) {
    const p = toScreen(body.x, body.y);
    const r = Math.max(2, body.radius * view.zoom);
    if (p.x < -r - 80 || p.y < -r - 80 || p.x > VIEW_W + r + 80 || p.y > VIEW_H + r + 80) return;
    // A faint ring for scanned-but-unsurveyed chart sites: somewhere worth flying to.
    if (body.chart && !body.surveyed && body.scanned) {
      ctx.strokeStyle = 'rgba(53, 224, 200, 0.5)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (body.kind === 'station') {
      drawStation(p, r, body);
    } else if (body.kind === 'anomaly') {
      drawAnomaly(state, p, r, body);
    } else {
      drawPlanet(p, r, body);
    }
    if (body.ring) {
      ctx.strokeStyle = 'rgba(190, 220, 220, 0.55)';
      ctx.lineWidth = Math.max(2, r * 0.09);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 1.7, r * 0.42, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Label: name above, and what a scan learned below it.
    ctx.textAlign = 'center';
    ctx.font = `600 ${Math.max(12, 13 * view.zoom + 2)}px system-ui, sans-serif`;
    ctx.fillStyle = body.surveyed ? '#7be495' : '#dfe9f2';
    ctx.fillText(body.name, p.x, p.y - r - 10);
    ctx.font = `${Math.max(10, 11 * view.zoom)}px system-ui, sans-serif`;
    ctx.fillStyle = '#8fa3b8';
    const sub = body.scanned
      ? (body.surveyed ? 'CHARTED ✓' : body.surveysLeft > 0 ? 'SCANNED — survey in range' : 'DEPLETED')
      : 'UNSCANNED';
    ctx.fillText(sub, p.x, p.y + r + 18);
  }

  function drawPlanet(p, r, body) {
    const grad = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.1, p.x, p.y, r);
    grad.addColorStop(0, lighten(body.color, 0.55));
    grad.addColorStop(0.55, body.color);
    grad.addColorStop(1, darken(body.color, 0.55));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    // Craters and bands, rotated with the world's slow spin.
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(body.spin);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    for (const crater of body.craters) {
      const cx = Math.cos(crater.a) * crater.d;
      const cy = Math.sin(crater.a) * crater.d;
      ctx.beginPath();
      ctx.arc(cx, cy, crater.r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (body.kind === 'gas') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      for (let i = -2; i <= 2; i += 1) {
        ctx.fillRect(-r, i * r * 0.32, r * 2, r * 0.13);
      }
    }
    if (body.kind === 'ice') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(0, 0, r * (0.3 + i * 0.22), i * 1.3, i * 1.3 + 2.4);
        ctx.stroke();
      }
    }
    ctx.restore();
    // Atmosphere glow.
    ctx.strokeStyle = `${body.color}66`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawStation(p, r, body) {
    ctx.strokeStyle = body.color;
    ctx.lineWidth = 2.5;
    ctx.fillStyle = '#0d1a26';
    // A ring station: hub, spokes, docking lights.
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = body.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + body.spin;
      const lx = p.x + Math.cos(a) * r;
      const ly = p.y + Math.sin(a) * r;
      ctx.fillStyle = i % 2 === 0 ? '#ffd76a' : '#7fd4ff';
      ctx.beginPath();
      ctx.arc(lx, ly, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawAnomaly(state, p, r, body) {
    const pulse = 0.6 + 0.4 * Math.sin(state.time * 2.4);
    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.4);
    grad.addColorStop(0, `${body.color}cc`);
    grad.addColorStop(0.5, `${body.color}44`);
    grad.addColorStop(1, `${body.color}00`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 2.4 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = body.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.75, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.8, state.time, state.time + 4.2);
    ctx.stroke();
  }

  function drawAsteroids(state) {
    ctx.fillStyle = '#8a7f74';
    for (const rock of state.asteroids) {
      const p = toScreen(rock.x, rock.y);
      const r = rock.radius * view.zoom;
      if (p.x < -r || p.y < -r || p.x > VIEW_W + r || p.y > VIEW_H + r) continue;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(rock.angle);
      ctx.fillStyle = `rgb(${Math.round(138 * rock.shade)}, ${Math.round(127 * rock.shade)}, ${Math.round(116 * rock.shade)})`;
      ctx.beginPath();
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 7) * Math.PI * 2;
        const rr = r * rock.points[i];
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawScanPulse(state) {
    const scan = state.scan;
    if (scan.pulse <= 0) return;
    const p = toScreen(scan.pulseX, scan.pulseY);
    const radius = scan.pulse * SCAN_RANGE * view.zoom;
    ctx.strokeStyle = `rgba(53, 224, 200, ${1 - scan.pulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(53, 224, 200, ${(1 - scan.pulse) * 0.5})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(p.x, p.y, radius * 0.6, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawWaypoint(state) {
    if (!state.waypoint) return;
    const ship = toScreen(state.ship.x, state.ship.y);
    const target = toScreen(state.waypoint.x, state.waypoint.y);
    ctx.strokeStyle = 'rgba(255, 180, 84, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(target.x, target.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const dist = Math.round(Math.hypot(state.waypoint.x - state.ship.x, state.waypoint.y - state.ship.y));
    if (dist > state.waypoint.radius + 120) {
      ctx.fillStyle = '#ffb454';
      ctx.font = '600 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      const wp = toScreen(state.waypoint.x, state.waypoint.y);
      ctx.fillText(`${state.waypoint.name} — ${dist}u`, wp.x, wp.y - state.waypoint.radius * view.zoom - 30);
      ctx.textAlign = 'left';
    }
  }

  function drawShip(state) {
    const ship = state.ship;
    const p = toScreen(ship.x, ship.y);
    // Exhaust trail.
    for (const part of state.particles) {
      const pp = toScreen(part.x, part.y);
      ctx.globalAlpha = Math.max(0, part.life / part.maxLife);
      ctx.fillStyle = part.color;
      ctx.beginPath();
      ctx.arc(pp.x, pp.y, part.size * view.zoom, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(ship.angle);
    // Engine flame when thrusting: the drift you can see.
    if (ship.thrusting) {
      const flame = 16 + Math.random() * 10;
      const grad = ctx.createLinearGradient(-12, 0, -12 - flame, 0);
      grad.addColorStop(0, 'rgba(255, 214, 106, 0.95)');
      grad.addColorStop(1, 'rgba(255, 106, 60, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-12, -5);
      ctx.lineTo(-12 - flame, 0);
      ctx.lineTo(-12, 5);
      ctx.closePath();
      ctx.fill();
    }
    // The ship itself: a survey dart, teal hull, white spine.
    ctx.fillStyle = '#35e0c8';
    ctx.strokeStyle = '#eafcff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, -10);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-12, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#eafcff';
    ctx.beginPath();
    ctx.arc(4, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    // Survey progress ring while a survey channels.
    if (state.scan.survey) {
      ctx.rotate(-ship.angle);
      ctx.strokeStyle = '#ffb454';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 26, -Math.PI / 2, -Math.PI / 2 + state.scan.survey.progress * Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
    // Hit flash.
    if (ship.invulnerable > 0 && Math.floor(state.time * 12) % 2 === 0) {
      ctx.strokeStyle = 'rgba(255, 106, 94, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 24, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Ship label with speed, on a dark chip so it reads over a planet too.
    const label = `SURVEYOR-1 · ${Math.round(shipSpeed(ship))} u/s`;
    ctx.textAlign = 'center';
    ctx.font = '600 12px system-ui, sans-serif';
    const labelW = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(4, 6, 14, 0.65)';
    ctx.fillRect(p.x - labelW / 2 - 6, p.y + 20, labelW + 12, 18);
    ctx.fillStyle = '#dfe9f2';
    ctx.fillText(label, p.x, p.y + 33);
  }

  function draw(state) {
    drawBackground(state);
    for (const body of state.bodies) drawBody(state, body);
    drawAsteroids(state);
    drawScanPulse(state);
    drawWaypoint(state);
    drawShip(state);
  }

  function centreOnShip(state, zoom) {
    view.zoom = zoom;
    view.x = state.ship.x - VIEW_W / (2 * zoom);
    view.y = state.ship.y - VIEW_H / (2 * zoom);
    clampView();
  }

  function centreOnMap(zoom) {
    view.zoom = zoom;
    view.x = WORLD_W / 2 - VIEW_W / (2 * zoom);
    view.y = WORLD_H / 2 - VIEW_H / (2 * zoom);
    clampView();
  }

  function clampView() {
    const w = VIEW_W / view.zoom;
    const h = VIEW_H / view.zoom;
    if (w >= WORLD_W) view.x = (WORLD_W - w) / 2;
    else view.x = Math.max(0, Math.min(WORLD_W - w, view.x));
    if (h >= WORLD_H) view.y = (WORLD_H - h) / 2;
    else view.y = Math.max(0, Math.min(WORLD_H - h, view.y));
  }

  function setZoom(zoom) {
    view.zoom = Math.max(0.18, Math.min(1.4, zoom));
    clampView();
  }

  return { view, draw, centreOnShip, centreOnMap, setZoom, toScreen };
}

function lighten(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) + 255 * amount);
  const g = Math.min(255, ((n >> 8) & 255) + 255 * amount);
  const b = Math.min(255, (n & 255) + 255 * amount);
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

function darken(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, ((n >> 16) & 255) * (1 - amount));
  const g = Math.max(0, ((n >> 8) & 255) * (1 - amount));
  const b = Math.max(0, (n & 255) * (1 - amount));
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}
