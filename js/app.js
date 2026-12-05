import {
  PI,
  MAX_M,
  referenceOrder,
  evaluateTemperature,
  evaluateTerms,
  validateConfig,
  createCsvGrid,
} from './math.js';

const DEFAULTS = Object.freeze({
  c: 1,
  u0: 100,
  r: 0.5,
  theta: PI / 2,
  M: 6,
  showGrid: true,
  showIso: true,
  showPoint: true,
});

const state = { ...DEFAULTS };

const dom = {
  canvas: document.getElementById('plate'),
  engineStatus: document.getElementById('engine-status'),
  engineStatusText: document.getElementById('engine-status-text'),
  bootError: document.getElementById('boot-error'),
  toast: document.getElementById('toast'),

  inputC: document.getElementById('input-c'),
  inputU0: document.getElementById('input-u0'),
  inputM: document.getElementById('input-M'),
  rangeM: document.getElementById('range-M'),
  inputR: document.getElementById('input-r'),
  rangeR: document.getElementById('range-r'),
  inputThetaRad: document.getElementById('input-theta-rad'),
  inputThetaDeg: document.getElementById('input-theta-deg'),
  rangeTheta: document.getElementById('range-theta'),

  errorC: document.getElementById('error-c'),
  errorU0: document.getElementById('error-u0'),
  errorM: document.getElementById('error-M'),
  errorR: document.getElementById('error-r'),
  errorTheta: document.getElementById('error-theta'),

  rDomainLabel: document.getElementById('r-domain-label'),
  thetaDomainLabel: document.getElementById('theta-domain-label'),

  toggleGrid: document.getElementById('toggle-grid'),
  toggleIso: document.getElementById('toggle-iso'),
  togglePoint: document.getElementById('toggle-point'),
  layerNote: document.getElementById('layer-note'),

  legendBar: document.getElementById('legend-bar'),
  legendTicks: document.getElementById('legend-ticks'),
  legendRange: document.getElementById('legend-range'),

  tempValue: document.getElementById('temp-value'),
  refValue: document.getElementById('ref-value'),
  refMLabel: document.getElementById('ref-M-label'),
  errorValue: document.getElementById('error-value'),
  errorRelative: document.getElementById('error-relative'),
  positionPolar: document.getElementById('position-polar'),
  positionCartesian: document.getElementById('position-cartesian'),

  currentMBadge: document.getElementById('current-M-badge'),
  chart: document.getElementById('chart'),
  statError: document.getElementById('stat-error'),
  statRel: document.getElementById('stat-rel'),
  statCurrent: document.getElementById('stat-current'),
  noteRefM: document.getElementById('note-ref-M'),
  edgeCaution: document.getElementById('edge-caution'),

  termsBody: document.getElementById('terms-body'),
  termsCount: document.getElementById('terms-count'),
  tableFoot: document.getElementById('table-foot'),

  csvRes: document.getElementById('csv-res'),
  exportCsv: document.getElementById('export-csv'),
  reset: document.getElementById('reset-app'),
  quickCenter: document.getElementById('quick-center'),
  quickDemo: document.getElementById('quick-demo'),
  quickEdge: document.getElementById('quick-edge'),
};

const errorEls = {
  c: dom.errorC,
  u0: dom.errorU0,
  M: dom.errorM,
  r: dom.errorR,
  theta: dom.errorTheta,
};

const errorWrappers = {
  c: [dom.inputC.parentElement],
  u0: [dom.inputU0.parentElement],
  M: [dom.inputM],
  r: [dom.inputR],
  theta: [dom.inputThetaRad.parentElement, dom.inputThetaDeg.parentElement],
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function parseNumber(raw) {
  const text = String(raw).trim().replace(',', '.');
  if (text === '') return NaN;
  return Number(text);
}

function formatInput(value, decimals = 6) {
  if (!Number.isFinite(value)) return '';
  let text = value.toFixed(decimals);
  if (text.includes('.')) text = text.replace(/0+$/, '').replace(/\.$/, '');
  return text === '-0' ? '0' : text;
}

function formatTemperature(value) {
  if (!Number.isFinite(value)) return '—';
  if (Math.abs(value) < 5e-7) return '0.000000';
  return value.toFixed(6);
}

function formatAxisNumber(value) {
  if (!Number.isFinite(value)) return '—';
  if (Math.abs(value) < 1e-12) return '0';
  const rounded = Number(value.toPrecision(4));
  return String(rounded);
}

function formatTerm(value) {
  if (!Number.isFinite(value)) return '—';
  if (value === 0) return '0.000000';
  if (Math.abs(value) < 1e-4) return value.toExponential(3);
  return value.toFixed(6);
}

function showToast(message, isError = false) {
  dom.toast.textContent = message;
  dom.toast.classList.toggle('error', isError);
  dom.toast.classList.add('show');
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => {
    dom.toast.classList.remove('show');
  }, 3800);
}

function setFieldError(key, message) {
  errorEls[key].textContent = message || '';
  for (const wrapper of errorWrappers[key]) {
    wrapper.classList.toggle('is-invalid', Boolean(message));
  }
}

function setErrors(errors) {
  for (const key of Object.keys(errorEls)) {
    setFieldError(key, errors[key]);
  }
}

function clearFieldError(key) {
  setFieldError(key, '');
}

/* ------------------------------------------------------------------ */
/* Color y mapa de calor                                              */
/* ------------------------------------------------------------------ */

function makeTurboLut() {
  const lut = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i += 1) {
    const x = i / 255;
    const x2 = x * x;
    const x3 = x2 * x;
    const x4 = x3 * x;
    const x5 = x4 * x;
    const r = 0.13572138 + 4.6153926 * x - 42.66032258 * x2 + 132.13108234 * x3 - 152.94239396 * x4 + 59.28637943 * x5;
    const g = 0.09140261 + 2.19418839 * x + 4.84296658 * x2 - 14.18503333 * x3 + 4.27729857 * x4 + 2.82956604 * x5;
    const b = 0.1066733 + 12.64194608 * x - 60.58204836 * x2 + 110.36276771 * x3 - 89.90310912 * x4 + 27.34824973 * x5;
    lut[i * 3] = Math.round(clamp(r, 0, 1) * 255);
    lut[i * 3 + 1] = Math.round(clamp(g, 0, 1) * 255);
    lut[i * 3 + 2] = Math.round(clamp(b, 0, 1) * 255);
  }
  return lut;
}

const TURBO = makeTurboLut();
const heatmapCanvas = document.createElement('canvas');
const heatmapCtx = heatmapCanvas.getContext('2d');

let heatmapDirty = true;
let heatmapKey = '';
let view = { lo: 0, hi: 100, vmin: 0, vmax: 100 };

function turboCss(t) {
  const index = Math.round(clamp(t, 0, 1) * 255) * 3;
  return `rgb(${TURBO[index]}, ${TURBO[index + 1]}, ${TURBO[index + 2]})`;
}

function computeGeometry(width, height) {
  const compact = width < 620;
  const left = compact ? 34 : 58;
  const right = compact ? 32 : 58;
  const top = compact ? 22 : 28;
  const bottom = compact ? 32 : 43;

  const availableW = Math.max(20, width - left - right);
  const availableH = Math.max(20, height - top - bottom);
  const plotW = Math.max(20, Math.min(availableW, availableH * 2));
  const plotH = plotW / 2;
  const plotX = (width - plotW) / 2;
  const plotY = top + (availableH - plotH) / 2;
  const cx = width / 2;
  const by = plotY + plotH;

  return {
    width,
    height,
    plotX,
    plotY,
    plotW,
    plotH,
    cx,
    by,
    radius: plotW / 2,
  };
}

function setupCanvas() {
  const rect = dom.canvas.getBoundingClientRect();
  const width = Math.max(1, rect.width);
  const height = Math.max(1, rect.height);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const pixelWidth = Math.max(1, Math.round(width * dpr));
  const pixelHeight = Math.max(1, Math.round(height * dpr));

  if (dom.canvas.width !== pixelWidth || dom.canvas.height !== pixelHeight) {
    dom.canvas.width = pixelWidth;
    dom.canvas.height = pixelHeight;
  }

  const ctx = dom.canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, width, height, dpr };
}

function ensureHeatmap(geometry, dpr) {
  // Resolución interna limitada para mantener fluidez aun con M grande.
  const pixelWidth = Math.round(clamp(geometry.plotW * Math.min(dpr, 1.7), 260, 1120));
  const pixelHeight = Math.max(100, Math.round((pixelWidth * geometry.plotH) / geometry.plotW));
  const key = `${state.c}|${state.u0}|${state.M}|${pixelWidth}|${pixelHeight}`;

  if (!heatmapDirty && key === heatmapKey && heatmapCanvas.width === pixelWidth) {
    return;
  }

  const values = new Float32Array(pixelWidth * pixelHeight);
  const inside = new Uint8Array(pixelWidth * pixelHeight);
  let vmin = Infinity;
  let vmax = -Infinity;

  for (let py = 0; py < pixelHeight; py += 1) {
    // La fila 0 es y = c (arriba); la última fila es y = 0 (diámetro).
    const yn = 1 - (py + 0.5) / pixelHeight;
    for (let px = 0; px < pixelWidth; px += 1) {
      const xn = ((px + 0.5) / pixelWidth) * 2 - 1;
      const q = Math.hypot(xn, yn);
      const index = py * pixelWidth + px;
      if (q > 1) continue;

      const theta = Math.atan2(yn, xn);
      const value = evaluateTemperature(q * state.c, theta, state.c, state.u0, state.M);
      values[index] = value;
      inside[index] = 1;
      if (value < vmin) vmin = value;
      if (value > vmax) vmax = value;
    }
  }

  if (!Number.isFinite(vmin)) {
    vmin = 0;
    vmax = 0;
  }

  let lo = Math.min(0, vmin);
  let hi = Math.max(0, state.u0, vmax);
  if (Math.abs(hi - lo) < 1e-12) {
    lo -= 0.5;
    hi += 0.5;
  }

  const span = hi - lo;
  const image = heatmapCtx.createImageData(pixelWidth, pixelHeight);
  const data = image.data;

  for (let py = 0; py < pixelHeight; py += 1) {
    for (let px = 0; px < pixelWidth; px += 1) {
      const index = py * pixelWidth + px;
      const offset = index * 4;
      if (!inside[index]) {
        data[offset + 3] = 0;
        continue;
      }

      const value = values[index];
      const t = clamp((value - lo) / span, 0, 1);
      const colorIndex = Math.round(t * 255) * 3;
      data[offset] = TURBO[colorIndex];
      data[offset + 1] = TURBO[colorIndex + 1];
      data[offset + 2] = TURBO[colorIndex + 2];

      // Suavizado del borde del semicírculo.
      const xn = ((px + 0.5) / pixelWidth) * 2 - 1;
      const yn = 1 - (py + 0.5) / pixelHeight;
      const q = Math.hypot(xn, yn);
      const alpha = clamp((1 - q) * pixelHeight * 2, 0, 1);
      data[offset + 3] = Math.round(alpha * 255);
    }
  }

  heatmapCanvas.width = pixelWidth;
  heatmapCanvas.height = pixelHeight;
  heatmapCtx.putImageData(image, 0, 0);

  heatmapKey = key;
  heatmapDirty = false;
  view = { lo, hi, vmin, vmax };
  updateLegend();
}

function updateLegend() {
  const span = view.hi - view.lo;
  const stops = [];
  for (let i = 0; i <= 10; i += 1) {
    stops.push(`${turboCss(i / 10)} ${i * 10}%`);
  }
  dom.legendBar.style.background = `linear-gradient(90deg, ${stops.join(', ')})`;
  dom.legendRange.textContent = `${view.lo.toFixed(1)} … ${view.hi.toFixed(1)} °C`;

  const tickCount = 6;
  dom.legendTicks.textContent = '';
  for (let i = 0; i < tickCount; i += 1) {
    const ratio = i / (tickCount - 1);
    const value = view.lo + span * ratio;
    const tick = document.createElement('span');
    tick.className = 'legend-tick';
    tick.style.left = `${ratio * 100}%`;
    if (i === 0) tick.style.transform = 'translateX(0)';
    if (i === tickCount - 1) tick.style.transform = 'translateX(-100%)';
    tick.textContent = value.toFixed(Math.abs(span) < 10 ? 2 : 0);
    dom.legendTicks.appendChild(tick);
  }
}

function drawPlate() {
  const { ctx, width, height, dpr } = setupCanvas();
  if (width < 10 || height < 10) return;

  const geometry = computeGeometry(width, height);
  ensureHeatmap(geometry, dpr);

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(
    heatmapCanvas,
    geometry.plotX,
    geometry.plotY,
    geometry.plotW,
    geometry.plotH,
  );

  if (state.showGrid) drawPolarGrid(ctx, geometry);
  if (state.showIso) drawIsotherms(ctx, geometry);
  drawOutline(ctx, geometry);
  drawAngleLabels(ctx, geometry);
  if (state.showPoint) drawPointMarker(ctx, geometry, width, height);
}

function drawPolarGrid(ctx, geometry) {
  const { cx, by, radius } = geometry;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, by, radius + 1, PI, 2 * PI);
  ctx.clip();

  ctx.strokeStyle = 'rgba(225, 239, 255, 0.17)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 1; i <= 5; i += 1) {
    ctx.moveTo(cx + (radius * i) / 5, by);
    ctx.arc(cx, by, (radius * i) / 5, PI, 2 * PI);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(225, 239, 255, 0.13)';
  ctx.beginPath();
  for (let degrees = 30; degrees < 180; degrees += 30) {
    const theta = (degrees * PI) / 180;
    ctx.moveTo(cx, by);
    ctx.lineTo(cx + Math.cos(theta) * radius, by - Math.sin(theta) * radius);
  }
  ctx.stroke();
  ctx.restore();
}

function drawIsotherms(ctx, geometry) {
  const { plotX, plotY, plotW, plotH, radius, cx, by } = geometry;
  const nx = Math.round(clamp(plotW / 4, 90, 240));
  const ny = Math.round(nx / 2);
  const values = new Float32Array(nx * ny);
  const inside = new Uint8Array(nx * ny);
  let vmin = Infinity;
  let vmax = -Infinity;

  for (let iy = 0; iy < ny; iy += 1) {
    const yn = iy / (ny - 1);
    for (let ix = 0; ix < nx; ix += 1) {
      const xn = (ix / (nx - 1)) * 2 - 1;
      const q = Math.hypot(xn, yn);
      const index = iy * nx + ix;
      if (q > 1) continue;
      const theta = Math.atan2(yn, xn);
      const value = evaluateTemperature(q * state.c, theta, state.c, state.u0, state.M);
      values[index] = value;
      inside[index] = 1;
      if (value < vmin) vmin = value;
      if (value > vmax) vmax = value;
    }
  }

  if (!Number.isFinite(vmin) || Math.abs(vmax - vmin) < 1e-10) return;

  const levelCount = 9;
  const path = new Path2D();
  const xs = new Array(nx);
  const ys = new Array(ny);
  for (let ix = 0; ix < nx; ix += 1) {
    xs[ix] = plotX + (ix / (nx - 1)) * plotW;
  }
  for (let iy = 0; iy < ny; iy += 1) {
    ys[iy] = plotY + (1 - iy / (ny - 1)) * plotH;
  }

  for (let levelIndex = 1; levelIndex <= levelCount; levelIndex += 1) {
    const level = vmin + ((vmax - vmin) * levelIndex) / (levelCount + 1);

    for (let iy = 0; iy < ny - 1; iy += 1) {
      for (let ix = 0; ix < nx - 1; ix += 1) {
        const i00 = iy * nx + ix;
        const i10 = i00 + 1;
        const i01 = i00 + nx;
        const i11 = i01 + 1;
        if (!inside[i00] || !inside[i10] || !inside[i01] || !inside[i11]) continue;

        const vTL = values[i00];
        const vTR = values[i10];
        const vBL = values[i01];
        const vBR = values[i11];
        const xTL = xs[ix];
        const xTR = xs[ix + 1];
        const yT = ys[iy];
        const yB = ys[iy + 1];
        const points = [];

        const addEdge = (a, b, ax, ay, bx, by2) => {
          if ((a > level) === (b > level)) return;
          const t = (level - a) / (b - a);
          points.push([ax + (bx - ax) * t, ay + (by2 - ay) * t]);
        };

        addEdge(vTL, vTR, xTL, yT, xTR, yT);
        addEdge(vTR, vBR, xTR, yT, xTR, yB);
        addEdge(vBR, vBL, xTR, yB, xTL, yB);
        addEdge(vBL, vTL, xTL, yB, xTL, yT);

        if (points.length === 2) {
          path.moveTo(points[0][0], points[0][1]);
          path.lineTo(points[1][0], points[1][1]);
        } else if (points.length === 4) {
          path.moveTo(points[0][0], points[0][1]);
          path.lineTo(points[1][0], points[1][1]);
          path.moveTo(points[2][0], points[2][1]);
          path.lineTo(points[3][0], points[3][1]);
        }
      }
    }
  }

  // Sombra suave para que las isotermas se lean sobre cualquier color.
  ctx.save();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = 'rgba(2, 7, 15, 0.42)';
  ctx.stroke(path);
  ctx.lineWidth = 1.05;
  ctx.strokeStyle = 'rgba(245, 250, 255, 0.68)';
  ctx.stroke(path);
  ctx.restore();

  // Pequeña marca del origen.
  ctx.beginPath();
  ctx.arc(cx, by, 2, 0, 2 * PI);
  ctx.fillStyle = 'rgba(240, 248, 255, 0.7)';
  ctx.fill();
}

function drawOutline(ctx, geometry) {
  const { cx, by, radius, plotX, plotW } = geometry;
  ctx.save();
  ctx.lineWidth = 1.35;
  ctx.strokeStyle = 'rgba(232, 243, 255, 0.72)';
  ctx.beginPath();
  ctx.arc(cx, by, radius, PI, 2 * PI);
  ctx.stroke();

  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(232, 243, 255, 0.36)';
  ctx.beginPath();
  ctx.moveTo(plotX, by);
  ctx.lineTo(plotX + plotW, by);
  ctx.stroke();

  // Marcas y etiquetas del eje x.
  ctx.font = '9.5px "SFMono-Regular", "Cascadia Code", Consolas, monospace';
  ctx.fillStyle = 'rgba(206, 222, 242, 0.58)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const ticks = [-1, -0.5, 0, 0.5, 1];
  for (const fraction of ticks) {
    const x = cx + fraction * radius;
    ctx.strokeStyle = 'rgba(232, 243, 255, 0.28)';
    ctx.beginPath();
    ctx.moveTo(x, by);
    ctx.lineTo(x, by + 4);
    ctx.stroke();
    ctx.fillText(formatAxisNumber(fraction * state.c), x, by + 8);
  }

  ctx.fillStyle = 'rgba(206, 222, 242, 0.42)';
  ctx.textAlign = 'right';
  ctx.fillText('x', plotX + plotW, by + 22);
  ctx.restore();
}

function drawAngleLabels(ctx, geometry) {
  const { cx, by, radius } = geometry;
  ctx.save();
  ctx.font = '9.5px "SFMono-Regular", "Cascadia Code", Consolas, monospace';
  ctx.fillStyle = 'rgba(206, 222, 242, 0.55)';
  ctx.textBaseline = 'middle';
  for (let degrees = 0; degrees <= 180; degrees += 30) {
    const theta = (degrees * PI) / 180;
    const distance = radius + 13;
    let x = cx + Math.cos(theta) * distance;
    let y = by - Math.sin(theta) * distance;
    if (degrees === 0) {
      ctx.textAlign = 'left';
      y = by - 14;
    } else if (degrees === 180) {
      ctx.textAlign = 'right';
      y = by - 14;
    } else {
      ctx.textAlign = 'center';
    }
    ctx.fillText(`${degrees}°`, x, y);
  }
  ctx.restore();
}

function projectPoint(geometry, r, theta) {
  const q = r / state.c;
  const xn = q * Math.cos(theta);
  const yn = q * Math.sin(theta);
  return {
    x: geometry.plotX + ((xn + 1) / 2) * geometry.plotW,
    y: geometry.plotY + (1 - yn) * geometry.plotH,
  };
}

function roundRectPath(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawPointMarker(ctx, geometry, width, height) {
  const point = projectPoint(geometry, state.r, state.theta);
  const temperature = evaluateTemperature(state.r, state.theta, state.c, state.u0, state.M);

  ctx.save();
  ctx.setLineDash([3, 4]);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(geometry.cx, geometry.by);
  ctx.lineTo(point.x, point.y);
  ctx.stroke();
  ctx.setLineDash([]);

  const glow = ctx.createRadialGradient(point.x, point.y, 1, point.x, point.y, 18);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
  glow.addColorStop(0.45, 'rgba(77, 216, 245, 0.2)');
  glow.addColorStop(1, 'rgba(77, 216, 245, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(point.x, point.y, 18, 0, 2 * PI);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(point.x, point.y, 7.5, 0, 2 * PI);
  ctx.fillStyle = 'rgba(4, 12, 23, 0.88)';
  ctx.fill();
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(point.x, point.y, 3.1, 0, 2 * PI);
  ctx.fillStyle = '#7ceaff';
  ctx.fill();

  const label = `P · ${Number.isFinite(temperature) ? temperature.toFixed(3) : '—'} °C`;
  ctx.font = '600 10.5px "SFMono-Regular", "Cascadia Code", Consolas, monospace';
  const textWidth = ctx.measureText(label).width;
  const boxWidth = textWidth + 14;
  const boxHeight = 20;
  let boxX = point.x + 12;
  let boxY = point.y - 34;
  if (boxX + boxWidth > width - 6) boxX = point.x - boxWidth - 12;
  if (boxY < 5) boxY = point.y + 13;
  if (boxY + boxHeight > height - 5) boxY = point.y - boxHeight - 13;

  roundRectPath(ctx, boxX, boxY, boxWidth, boxHeight, 6);
  ctx.fillStyle = 'rgba(5, 13, 25, 0.9)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(77, 216, 245, 0.36)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(231, 243, 255, 0.92)';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, boxX + 7, boxY + boxHeight / 2 + 0.5);
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* Lecturas, gráfica y tabla                                          */
/* ------------------------------------------------------------------ */

function updateChrome() {
  const refM = referenceOrder(state.M);
  dom.currentMBadge.textContent = `M = ${state.M}`;
  dom.refMLabel.textContent = String(refM);
  dom.noteRefM.textContent = String(refM);
  dom.termsCount.textContent = `${state.M} ${state.M === 1 ? 'término' : 'términos'}`;
  dom.rDomainLabel.textContent = `[0, ${formatAxisNumber(state.c)}]`;
  dom.thetaDomainLabel.textContent = '[0, π] rad';
  dom.rangeM.max = String(Math.max(60, state.M));

  const layers = [];
  if (state.showGrid) layers.push('malla polar (r/c cada 0.2, θ cada 30°)');
  if (state.showIso) layers.push('9 isotermas entre los extremos calculados');
  if (state.showPoint) layers.push('marcador del punto');
  dom.layerNote.textContent = layers.length
    ? `Capas: ${layers.join(' · ')}. Escala ajustada al mínimo y máximo calculados.`
    : 'Todas las capas están desactivadas; solo se muestra el mapa de calor.';
}

function updateReadout() {
  const refM = referenceOrder(state.M);
  const current = evaluateTemperature(state.r, state.theta, state.c, state.u0, state.M);
  const reference = evaluateTemperature(state.r, state.theta, state.c, state.u0, refM);
  const absoluteError = Math.abs(current - reference);
  const relativeError = Math.abs(reference) > 1e-12
    ? (absoluteError / Math.abs(reference)) * 100
    : NaN;

  const x = state.r * Math.cos(state.theta);
  const y = state.r * Math.sin(state.theta);
  const degrees = (state.theta * 180) / PI;

  dom.tempValue.textContent = formatTemperature(current);
  dom.refValue.textContent = formatTemperature(reference);
  dom.errorValue.textContent = formatTemperature(absoluteError);
  dom.errorRelative.textContent = Number.isFinite(relativeError)
    ? `rel. ${relativeError.toFixed(3)} %`
    : 'referencia ≈ 0';
  dom.positionPolar.textContent = `r = ${state.r.toFixed(4)} · θ = ${state.theta.toFixed(4)} rad (${degrees.toFixed(2)}°)`;
  dom.positionCartesian.textContent = `(x, y) = (${x.toFixed(4)}, ${y.toFixed(4)})`;

  dom.statError.textContent = formatTemperature(absoluteError);
  dom.statRel.textContent = Number.isFinite(relativeError) ? `${relativeError.toFixed(3)} %` : '—';
  dom.statCurrent.textContent = formatTemperature(current);
}

function pushWarning() {
  const ratio = state.r / state.c;
  const nearDiameter = state.theta < 0.1 || state.theta > PI - 0.1;

  if (ratio > 0.8 && nearDiameter) {
    dom.edgeCaution.hidden = false;
    dom.edgeCaution.textContent = 'Cerca del diámetro (θ ≈ 0 o θ ≈ π) y del borde curvo aparece el fenómeno de Gibbs: la suma truncada oscila alrededor del salto y M_ref = ' + referenceOrder(state.M) + ' también es una aproximación.';
  } else if (ratio > 0.97) {
    dom.edgeCaution.hidden = false;
    dom.edgeCaution.textContent = 'El punto está sobre o muy cerca del borde curvo. La serie truncada oscila alrededor de u₀; aumentar M reduce la amplitud, pero no convierte la suma finita en el valor exacto del límite.';
  } else {
    dom.edgeCaution.hidden = true;
    dom.edgeCaution.textContent = '';
  }
}

function renderChart() {
  const refM = referenceOrder(state.M);
  const reference = evaluateTemperature(state.r, state.theta, state.c, state.u0, refM);
  const maxM = Math.max(30, state.M + 10);
  const data = [];
  let valueMin = Infinity;
  let valueMax = -Infinity;

  for (let m = 1; m <= maxM; m += 1) {
    const value = evaluateTemperature(state.r, state.theta, state.c, state.u0, m);
    data.push({ m, value });
    if (value < valueMin) valueMin = value;
    if (value > valueMax) valueMax = value;
  }
  if (reference < valueMin) valueMin = reference;
  if (reference > valueMax) valueMax = reference;

  if (!Number.isFinite(valueMin) || !Number.isFinite(valueMax)) return;

  if (Math.abs(valueMax - valueMin) < 1e-9) {
    const base = Number.isFinite(reference) ? reference : 0;
    valueMin = base - 1;
    valueMax = base + 1;
  } else {
    const pad = (valueMax - valueMin) * 0.08;
    valueMin -= pad;
    valueMax += pad;
  }

  const W = 600;
  const H = 264;
  const margin = { left: 58, right: 18, top: 20, bottom: 38 };
  const innerW = W - margin.left - margin.right;
  const innerH = H - margin.top - margin.bottom;
  const baseY = margin.top + innerH;
  const xFor = (m) => margin.left + ((m - 1) / Math.max(1, maxM - 1)) * innerW;
  const yFor = (value) => margin.top + (1 - (value - valueMin) / (valueMax - valueMin)) * innerH;

  const xTicks = [...new Set([1, Math.round(maxM * 0.25), Math.round(maxM * 0.5), Math.round(maxM * 0.75), maxM])]
    .filter((value) => value >= 1 && value <= maxM);
  const yTicks = [];
  for (let i = 0; i <= 4; i += 1) {
    yTicks.push(valueMin + ((valueMax - valueMin) * i) / 4);
  }

  const linePath = data
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${xFor(point.m).toFixed(2)},${yFor(point.value).toFixed(2)}`)
    .join(' ');
  const areaPath = `${linePath} L${xFor(maxM).toFixed(2)},${baseY} L${xFor(1).toFixed(2)},${baseY} Z`;

  let grid = '';
  for (const value of yTicks) {
    const y = yFor(value);
    grid += `<line class="chart-grid-line" x1="${margin.left}" y1="${y.toFixed(2)}" x2="${W - margin.right}" y2="${y.toFixed(2)}"/>`;
    grid += `<text class="chart-text" x="${margin.left - 8}" y="${(y + 3).toFixed(2)}" text-anchor="end">${value.toFixed(Math.abs(valueMax - valueMin) < 2 ? 2 : 1)}</text>`;
  }
  for (const tick of xTicks) {
    const x = xFor(tick);
    grid += `<line class="chart-grid-line" x1="${x.toFixed(2)}" y1="${margin.top}" x2="${x.toFixed(2)}" y2="${baseY}"/>`;
    grid += `<text class="chart-text" x="${x.toFixed(2)}" y="${baseY + 16}" text-anchor="middle">${tick}</text>`;
  }

  const yRef = yFor(reference);
  const currentX = xFor(state.M);
  const currentY = yFor(evaluateTemperature(state.r, state.theta, state.c, state.u0, state.M));
  let refLabelY = yRef - 6;
  if (refLabelY < margin.top + 10) refLabelY = yRef + 14;
  if (refLabelY > baseY - 3) refLabelY = yRef - 7;

  const zeroLine = valueMin < 0 && valueMax > 0
    ? `<line class="chart-axis-line" x1="${margin.left}" y1="${yFor(0).toFixed(2)}" x2="${W - margin.right}" y2="${yFor(0).toFixed(2)}"/>`
    : '';

  const svg = `
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="chart-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#4dd8f5" stop-opacity="0.22"/>
          <stop offset="100%" stop-color="#4dd8f5" stop-opacity="0"/>
        </linearGradient>
      </defs>
      ${grid}
      ${zeroLine}
      <path d="${areaPath}" fill="url(#chart-fill)"/>
      <path d="${linePath}" class="chart-series"/>
      <line class="chart-ref-line" x1="${margin.left}" y1="${yRef.toFixed(2)}" x2="${W - margin.right}" y2="${yRef.toFixed(2)}"/>
      <line class="chart-current-line" x1="${currentX.toFixed(2)}" y1="${margin.top}" x2="${currentX.toFixed(2)}" y2="${baseY}"/>
      <circle class="chart-dot" cx="${currentX.toFixed(2)}" cy="${currentY.toFixed(2)}" r="3.6"/>
      <circle class="chart-dot chart-ref-dot" cx="${W - margin.right - 3}" cy="${yRef.toFixed(2)}" r="2.8"/>
      <text class="chart-ref-label" x="${W - margin.right}" y="${refLabelY.toFixed(2)}" text-anchor="end">M_ref=${refM} · ${reference.toFixed(4)} °C</text>
      <text class="chart-current-label" x="${(currentX + 6).toFixed(2)}" y="${margin.top + 9}" text-anchor="${currentX > W - margin.right - 55 ? 'end' : 'start'}">M=${state.M}</text>
      <text class="chart-text" x="${margin.left}" y="${margin.top - 8}" text-anchor="start">°C</text>
      <text class="chart-text" x="${W - margin.right}" y="${baseY + 31}" text-anchor="end">M (armónicos impares)</text>
    </svg>
  `;

  dom.chart.innerHTML = svg;
  dom.chart.setAttribute(
    'aria-label',
    `Convergencia en el punto seleccionado: suma parcial hasta M=${state.M} y referencia M=${refM}.`,
  );
  pushWarning();
}

function renderTable() {
  const terms = evaluateTerms(state.r, state.theta, state.c, state.u0, state.M);
  const fragment = document.createDocumentFragment();

  terms.forEach((term, index) => {
    const row = document.createElement('tr');
    if (index === terms.length - 1) row.className = 'final-row';
    const cells = [
      term.n,
      formatTerm(term.radial),
      formatTerm(term.sine),
      formatTerm(term.contribution),
      formatTerm(term.partial),
    ];
    cells.forEach((value) => {
      const td = document.createElement('td');
      td.textContent = String(value);
      row.appendChild(td);
    });
    fragment.appendChild(row);
  });

  dom.termsBody.textContent = '';
  dom.termsBody.appendChild(fragment);

  const coefficient = (4 * state.u0) / PI;
  const final = terms.length ? terms[terms.length - 1].partial : 0;
  dom.tableFoot.innerHTML = `u<sub>M</sub> = (4u₀/π) · Σ términos = ${coefficient.toFixed(6)} · Σ. Última fila: u<sub>M</sub> = ${formatTemperature(final)} °C.`;
}

function refreshAll() {
  updateChrome();
  drawPlate();
  updateReadout();
  renderChart();
  renderTable();
}

/* ------------------------------------------------------------------ */
/* Entrada y validación                                               */
/* ------------------------------------------------------------------ */

function syncInputs() {
  dom.inputC.value = formatInput(state.c, 6);
  dom.inputU0.value = formatInput(state.u0, 6);
  dom.inputM.value = String(state.M);
  dom.rangeM.max = String(Math.max(60, state.M));
  dom.rangeM.value = String(state.M);

  dom.rangeR.max = String(state.c);
  dom.rangeR.step = String(Math.max(state.c / 1000, 1e-9));
  dom.inputR.max = String(state.c);
  syncPointInputs();

  dom.toggleGrid.checked = state.showGrid;
  dom.toggleIso.checked = state.showIso;
  dom.togglePoint.checked = state.showPoint;
}

function syncPointInputs() {
  dom.inputR.value = formatInput(state.r, 6);
  dom.rangeR.value = String(state.r);
  dom.inputThetaRad.value = formatInput(state.theta, 9);
  dom.inputThetaDeg.value = formatInput((state.theta * 180) / PI, 6);
  dom.rangeTheta.value = String((state.theta * 180) / PI);
}

function applyConfig(key, rawValue) {
  const value = parseNumber(rawValue);
  const candidate = { ...state, [key]: value };

  // Al reducir c, conservamos el punto dentro de la placa ajustando r.
  if (key === 'c' && Number.isFinite(value) && value > 0 && candidate.r > value) {
    candidate.r = value;
  }

  const result = validateConfig(candidate);
  setErrors(result.errors);
  if (!result.valid) {
    showToast('Revisa los campos marcados en rojo.', true);
    return;
  }

  const rWasAdjusted = candidate.r !== state.r;
  state[key] = value;
  if (rWasAdjusted) state.r = candidate.r;

  if (key === 'c' || key === 'u0' || key === 'M') heatmapDirty = true;
  syncInputs();
  refreshAll();

  if (rWasAdjusted) {
    showToast('r se ajustó a c para mantener el punto dentro de la placa.');
  }
}

function setPoint(r, theta, { full = true, sync = true } = {}) {
  const candidate = { ...state, r, theta };
  const result = validateConfig(candidate);
  if (!result.valid) {
    setFieldError('r', result.errors.r);
    setFieldError('theta', result.errors.theta);
    return false;
  }

  clearFieldError('r');
  clearFieldError('theta');
  state.r = clamp(r, 0, state.c);
  state.theta = clamp(theta, 0, PI);
  if (sync) syncPointInputs();
  drawPlate();
  updateReadout();
  if (full) {
    updateChrome();
    renderChart();
    renderTable();
  }
  return true;
}

/* ------------------------------------------------------------------ */
/* Eventos                                                            */
/* ------------------------------------------------------------------ */

function bindEvents() {
  const configFields = [
    ['c', dom.inputC],
    ['u0', dom.inputU0],
    ['M', dom.inputM],
  ];

  for (const [key, input] of configFields) {
    input.addEventListener('input', () => clearFieldError(key));
    input.addEventListener('change', () => applyConfig(key, input.value));
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        input.blur();
      }
    });
  }

  dom.rangeM.addEventListener('input', () => {
    applyConfig('M', dom.rangeM.value);
  });

  dom.inputR.addEventListener('input', () => clearFieldError('r'));
  dom.inputR.addEventListener('change', () => {
    setPoint(parseNumber(dom.inputR.value), state.theta, { full: true });
  });
  dom.rangeR.addEventListener('input', () => {
    setPoint(parseNumber(dom.rangeR.value), state.theta, { full: true });
  });

  dom.inputThetaRad.addEventListener('input', () => clearFieldError('theta'));
  dom.inputThetaRad.addEventListener('change', () => {
    setPoint(state.r, parseNumber(dom.inputThetaRad.value), { full: true });
  });

  dom.inputThetaDeg.addEventListener('input', () => clearFieldError('theta'));
  dom.inputThetaDeg.addEventListener('change', () => {
    const degrees = parseNumber(dom.inputThetaDeg.value);
    setPoint(state.r, (degrees * PI) / 180, { full: true });
  });

  dom.rangeTheta.addEventListener('input', () => {
    const degrees = parseNumber(dom.rangeTheta.value);
    setPoint(state.r, (degrees * PI) / 180, { full: true });
  });

  for (const input of [dom.inputR, dom.inputThetaRad, dom.inputThetaDeg]) {
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        input.blur();
      }
    });
  }

  dom.toggleGrid.addEventListener('change', () => {
    state.showGrid = dom.toggleGrid.checked;
    updateChrome();
    drawPlate();
  });
  dom.toggleIso.addEventListener('change', () => {
    state.showIso = dom.toggleIso.checked;
    updateChrome();
    drawPlate();
  });
  dom.togglePoint.addEventListener('change', () => {
    state.showPoint = dom.togglePoint.checked;
    updateChrome();
    drawPlate();
  });

  dom.quickCenter.addEventListener('click', () => {
    setPoint(0, 0, { full: true });
    showToast('Punto en el centro: r = 0, u = 0 °C.');
  });
  dom.quickDemo.addEventListener('click', () => {
    setPoint(0.5, PI / 2, { full: true });
    showToast('Punto de prueba PVF-01 aplicado: r = 0.5, θ = π/2.');
  });
  dom.quickEdge.addEventListener('click', () => {
    setPoint(state.c, PI / 2, { full: true });
    showToast('Punto sobre el borde curvo: observa la oscilación de la serie truncada.');
  });

  dom.reset.addEventListener('click', () => {
    Object.assign(state, DEFAULTS);
    setErrors({});
    heatmapDirty = true;
    syncInputs();
    refreshAll();
    showToast('Valores restablecidos: c=1, u₀=100, r=0.5, θ=π/2, M=6.');
  });

  dom.exportCsv.addEventListener('click', exportCsv);

  bindCanvasPointerEvents();
  bindCanvasKeyboard();
}

function canvasEventToPoint(event) {
  const rect = dom.canvas.getBoundingClientRect();
  const geometry = computeGeometry(rect.width, rect.height);
  const xCss = event.clientX - rect.left;
  const yCss = event.clientY - rect.top;
  const xn = ((xCss - geometry.plotX) / geometry.plotW) * 2 - 1;
  const yn = 1 - (yCss - geometry.plotY) / geometry.plotH;
  if (!Number.isFinite(xn) || !Number.isFinite(yn)) return null;
  const q = Math.hypot(xn, yn);
  if (q > 1 || yn < 0) return null;
  const theta = Math.atan2(yn, xn);
  return {
    r: clamp(q * state.c, 0, state.c),
    theta: clamp(theta, 0, PI),
  };
}

function bindCanvasPointerEvents() {
  let dragging = false;
  let pendingEvent = null;
  let frame = null;

  const applyPointer = (event, full) => {
    const point = canvasEventToPoint(event);
    if (!point) return;
    setPoint(point.r, point.theta, { full, sync: true });
  };

  dom.canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    event.preventDefault();
    dom.canvas.focus({ preventScroll: true });
    dragging = true;
    dom.canvas.setPointerCapture(event.pointerId);
    dom.canvas.style.cursor = 'grabbing';
    applyPointer(event, true);
  });

  dom.canvas.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    event.preventDefault();
    pendingEvent = event;
    if (frame !== null) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      if (pendingEvent) {
        applyPointer(pendingEvent, false);
        pendingEvent = null;
      }
    });
  });

  const endDrag = (event) => {
    if (!dragging) return;
    dragging = false;
    dom.canvas.style.cursor = 'crosshair';
    if (dom.canvas.hasPointerCapture?.(event.pointerId)) {
      dom.canvas.releasePointerCapture(event.pointerId);
    }
    applyPointer(event, true);
    updateChrome();
    renderChart();
    renderTable();
  };

  dom.canvas.addEventListener('pointerup', endDrag);
  dom.canvas.addEventListener('pointercancel', endDrag);
  dom.canvas.addEventListener('pointerleave', () => {
    if (!dragging) dom.canvas.style.cursor = 'crosshair';
  });
}

function bindCanvasKeyboard() {
  dom.canvas.addEventListener('keydown', (event) => {
    const thetaStep = PI / 180;
    const radialStep = state.c / 100;
    const factor = event.shiftKey ? 5 : 1;
    let deltaR = 0;
    let deltaTheta = 0;

    if (event.key === 'ArrowLeft') deltaTheta = -thetaStep * factor;
    else if (event.key === 'ArrowRight') deltaTheta = thetaStep * factor;
    else if (event.key === 'ArrowUp') deltaR = radialStep * factor;
    else if (event.key === 'ArrowDown') deltaR = -radialStep * factor;
    else return;

    event.preventDefault();
    setPoint(
      clamp(state.r + deltaR, 0, state.c),
      clamp(state.theta + deltaTheta, 0, PI),
      { full: true },
    );
  });
}

function exportCsv() {
  const [nr, nt] = dom.csvRes.value.split('x').map(Number);
  const originalLabel = dom.exportCsv.textContent;
  dom.exportCsv.disabled = true;
  dom.exportCsv.textContent = 'Generando…';

  window.setTimeout(() => {
    try {
      const csv = createCsvGrid({
        c: state.c,
        u0: state.u0,
        M: state.M,
        nr,
        nt,
      });
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const safeC = formatInput(state.c, 4).replace('.', 'p');
      const safeU0 = formatInput(state.u0, 4).replace('.', 'p').replace('-', 'm');
      link.href = url;
      link.download = `pvf_placa_semicircular_c${safeC}_u0${safeU0}_M${state.M}_${nr}x${nt}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
      showToast(`CSV exportado: ${nr} × ${nt} = ${(nr * nt).toLocaleString('es-MX')} puntos evaluados.`);
    } catch (error) {
      showToast(`No se pudo generar el CSV: ${error.message}`, true);
    } finally {
      dom.exportCsv.disabled = false;
      dom.exportCsv.textContent = originalLabel;
    }
  }, 30);
}

/* ------------------------------------------------------------------ */
/* Inicio                                                             */
/* ------------------------------------------------------------------ */

function showFatalError(error) {
  const message = error?.stack || error?.message || String(error);
  dom.engineStatus.classList.add('is-error');
  dom.engineStatusText.textContent = 'Error de inicialización';
  dom.bootError.hidden = false;
  dom.bootError.textContent = `No se pudo iniciar la aplicación:\n\n${message}`;
  console.error(error);
}

function init() {
  dom.inputM.max = String(MAX_M);
  bindEvents();
  syncInputs();
  refreshAll();
  dom.engineStatusText.textContent = 'Motor numérico listo';
  dom.engineStatus.classList.remove('is-error');

  const resizeObserver = new ResizeObserver(() => {
    cancelAnimationFrame(init.resizeFrame);
    init.resizeFrame = requestAnimationFrame(() => {
      heatmapDirty = true;
      drawPlate();
    });
  });
  resizeObserver.observe(dom.canvas.parentElement);

  window.__PVF__ = {
    getState: () => ({ ...state }),
    getPoint: () => {
      const refM = referenceOrder(state.M);
      const current = evaluateTemperature(state.r, state.theta, state.c, state.u0, state.M);
      const reference = evaluateTemperature(state.r, state.theta, state.c, state.u0, refM);
      return {
        ...state,
        referenceM: refM,
        temperatureC: current,
        referenceC: reference,
        absoluteError: Math.abs(current - reference),
      };
    },
    evaluateTemperature,
    createCsvGrid,
  };
}

window.addEventListener('error', (event) => {
  if (event.error) showFatalError(event.error);
});
window.addEventListener('unhandledrejection', (event) => {
  showFatalError(event.reason);
});

try {
  init();
} catch (error) {
  showFatalError(error);
}
