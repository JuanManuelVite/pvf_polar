/**
 * Núcleo numérico del PVF en coordenadas polares.
 *
 * Placa semicircular de radio c (y >= 0), borde curvo a u0 y diámetro a 0.
 * Solución estacionaria (Laplace) truncada a M armónicos impares:
 *
 *   u(r, theta) = (4 u0 / pi) * sum_{k=0}^{M-1}
 *                   ((r/c)^(2k+1) / (2k+1)) * sin((2k+1) theta)
 *
 * Las funciones trigonométricas de JavaScript trabajan en radianes.
 */

export const PI = Math.PI;
export const DEFAULT_REFERENCE_M = 200;
export const MAX_M = 500;

/**
 * Orden de referencia usado para estudiar convergencia. Se mantiene en 200
 * para M <= 100 y crece con M para que siempre sea mayor que la suma estudiada.
 */
export function referenceOrder(M) {
  return Math.max(DEFAULT_REFERENCE_M, 2 * M);
}

/**
 * Evalúa la suma parcial de M armónicos impares.
 * Usa recurrencias para q^n y sin(n theta), matemáticamente equivalentes a la
 * fórmula explícita, pero más rápidas para el mapa de calor.
 */
export function evaluateTemperature(r, theta, c, u0, M) {
  if (
    !Number.isFinite(r) ||
    !Number.isFinite(theta) ||
    !Number.isFinite(c) ||
    !Number.isFinite(u0) ||
    !Number.isInteger(M) ||
    M < 1
  ) {
    return NaN;
  }

  const q = r / c;
  if (q === 0) return 0;

  const q2 = q * q;
  const sinTheta = Math.sin(theta);
  const cosTheta = Math.cos(theta);
  const sin2Theta = Math.sin(2 * theta);
  const cos2Theta = Math.cos(2 * theta);

  let qn = q;
  let sinN = sinTheta;
  let cosN = cosTheta;
  let sum = 0;

  for (let k = 0; k < M; k += 1) {
    if (k > 0) {
      qn *= q2;
      const nextSin = sinN * cos2Theta + cosN * sin2Theta;
      cosN = cosN * cos2Theta - sinN * sin2Theta;
      sinN = nextSin;
    }
    sum += (qn / (2 * k + 1)) * sinN;
  }

  return ((4 * u0) / PI) * sum;
}

/**
 * Términos individuales de la serie, en el mismo orden de la fórmula.
 * Devuelve n, factor radial, seno, contribución y suma parcial.
 */
export function evaluateTerms(r, theta, c, u0, M) {
  const coefficient = (4 * u0) / PI;
  const q = r / c;
  const terms = [];
  let partial = 0;

  for (let k = 0; k < M; k += 1) {
    const n = 2 * k + 1;
    const radial = Math.pow(q, n);
    const sine = Math.sin(n * theta);
    const contribution = coefficient * (radial / n) * sine;
    partial += contribution;
    terms.push({
      k,
      n,
      radial,
      sine,
      contribution,
      partial,
    });
  }

  return terms;
}

export function validateConfig({ c, u0, r, theta, M }) {
  const errors = {};

  if (!Number.isFinite(c) || c <= 0) {
    errors.c = 'El radio c debe ser un número finito mayor que 0.';
  }

  if (!Number.isFinite(u0)) {
    errors.u0 = 'u0 debe ser un número finito (en °C).';
  }

  const validC = Number.isFinite(c) && c > 0;
  if (!Number.isFinite(r) || r < 0 || (validC && r > c)) {
    errors.r = validC
      ? `r debe cumplir 0 ≤ r ≤ c (c = ${c}).`
      : 'r debe ser un número finito mayor o igual que 0.';
  }

  // La tolerancia evita rechazar π cuando el campo lo muestra redondeado.
  if (!Number.isFinite(theta) || theta < 0 || theta > PI + 1e-9) {
    errors.theta = 'θ debe estar en el intervalo [0, π] radianes (0° a 180°).';
  }

  if (!Number.isInteger(M) || M < 1) {
    errors.M = 'M debe ser un entero mayor o igual que 1.';
  } else if (M > MAX_M) {
    errors.M = `Para cuidar el rendimiento de la app, use M ≤ ${MAX_M}.`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Rejilla uniforme en (r, theta) para exportación:
 * nr valores de r en [0, c] y nt valores de theta en [0, pi].
 * Encabezado exacto: r,theta,x,y,temperatura_C
 */
export function createCsvGrid({ c, u0, M, nr = 61, nt = 121 }) {
  if (!Number.isInteger(nr) || nr < 2 || !Number.isInteger(nt) || nt < 2) {
    throw new Error('La rejilla CSV requiere al menos 2 filas y 2 columnas.');
  }

  const lines = ['r,theta,x,y,temperatura_C'];

  for (let i = 0; i < nr; i += 1) {
    const r = (c * i) / (nr - 1);
    for (let j = 0; j < nt; j += 1) {
      const theta = (PI * j) / (nt - 1);
      const x = r * Math.cos(theta);
      const y = r * Math.sin(theta);
      const temperature = evaluateTemperature(r, theta, c, u0, M);
      lines.push(
        [r, theta, x, y, temperature]
          .map((value) => (Object.is(value, -0) ? 0 : value).toFixed(8))
          .join(','),
      );
    }
  }

  return `${lines.join('\n')}\n`;
}
