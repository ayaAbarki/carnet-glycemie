// Courbe d'évolution de l'HbA1c (Canvas 2D, sans bibliothèque).
const BRAND = '#0f766e', INK = '#1c2b2b', MUTED = '#6b7b7b', GRID = '#e6ecec';

function parse(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).getTime(); }
function label(s) { const [y, m, d] = s.split('-'); return `${d}/${m}/${y.slice(2)}`; }

/**
 * Dessine la courbe dans `canvas`. `entries` : [{date:'AAAA-MM-JJ', value: 7.2}, ...]
 * Retourne la position de chaque point (pour l'info-bulle au toucher).
 */
export function drawHbaChart(canvas, entries, { width, height, dpr = window.devicePixelRatio || 1, fontScale = 1, labels = true } = {}) {
  const pts = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
  canvas.style.width = width + 'px'; canvas.style.height = height + 'px';
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.direction = 'ltr';
  if (!pts.length) return [];

  const fs = n => `${n * fontScale}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  const pad = { l: 44 * fontScale, r: 22, t: 26 * fontScale, b: 30 * fontScale };
  const inner = 14;                                   // marge pour que les points ne touchent pas les bords
  const plotW = width - pad.l - pad.r, plotH = height - pad.t - pad.b;

  const ts = pts.map(p => parse(p.date));
  let t0 = Math.min(...ts), t1 = Math.max(...ts);
  if (t0 === t1) { t0 -= 864e5 * 30; t1 += 864e5 * 30; }
  const vals = pts.map(p => p.value);
  let v0 = Math.floor((Math.min(...vals) - 0.5) * 2) / 2, v1 = Math.ceil((Math.max(...vals) + 0.5) * 2) / 2;
  const step = (v1 - v0) > 4 ? 1 : 0.5;

  const x = t => pad.l + inner + (t - t0) / (t1 - t0) * (plotW - 2 * inner);
  const y = v => pad.t + (v1 - v) / (v1 - v0) * plotH;

  // Grille horizontale discrète + graduations
  ctx.font = fs(11); ctx.fillStyle = MUTED; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  ctx.strokeStyle = GRID; ctx.lineWidth = 1;
  for (let v = v0; v <= v1 + 1e-9; v += step) {
    const yy = Math.round(y(v)) + 0.5;
    ctx.beginPath(); ctx.moveTo(pad.l, yy); ctx.lineTo(width - pad.r, yy); ctx.stroke();
    ctx.fillText((Number.isInteger(v) ? v : v.toFixed(1)) + '%', pad.l - 8, yy);
  }

  const P = pts.map((p, i) => ({ x: x(ts[i]), y: y(p.value), p }));

  // Ligne
  ctx.strokeStyle = BRAND; ctx.lineWidth = 2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath(); P.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)); ctx.stroke();

  // Points (anneau blanc de 2px)
  for (const q of P) {
    ctx.beginPath(); ctx.arc(q.x, q.y, 6, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
    ctx.beginPath(); ctx.arc(q.x, q.y, 4.5, 0, Math.PI * 2); ctx.fillStyle = BRAND; ctx.fill();
  }

  // Valeurs : toutes si peu de points, sinon première, dernière, min et max
  // Valeurs : toutes si peu de points, sinon première, dernière, min et max
  const show = new Set();
  if (labels) {
  if (P.length <= 6) P.forEach((_, i) => show.add(i));
  else {
    show.add(0); show.add(P.length - 1);
    show.add(vals.indexOf(Math.min(...vals))); show.add(vals.indexOf(Math.max(...vals)));
  }
  ctx.font = `600 ${fs(12)}`; ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
  show.forEach(i => ctx.fillText(P[i].p.value + '%', P[i].x, P[i].y - 9));
  }

  // Dates sous l'axe, sans chevauchement
  ctx.font = fs(10.5); ctx.fillStyle = MUTED; ctx.textBaseline = 'top';
  // on part de la dernière date (toujours affichée) et on remonte
  let lastX = Infinity; const minGap = 58 * fontScale;
  for (let i = P.length - 1; i >= 0; i--) {
    const q = P[i];
    if (lastX - q.x < minGap) continue;
    ctx.fillText(label(q.p.date), q.x, height - pad.b + 8);
    lastX = q.x;
  }
  return P;
}
