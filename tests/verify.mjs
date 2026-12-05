/**
 * Verificación numérica del modelo PVF.
 * Ejecutar con:  node tests/verify.mjs
 *
 * No usa dependencias externas. Sale con código 1 si algún caso falla.
 */

import {
  PI,
  MAX_M,
  DEFAULT_REFERENCE_M,
  referenceOrder,
  evaluateTemperature,
  evaluateTerms,
  validateConfig,
  createCsvGrid,
} from '../js/math.js';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function approx(actual, expected, tolerance, message) {
  if (!Number.isFinite(actual)) {
    throw new Error(`${message}: se obtuvo ${actual}, no un número finito.`);
  }
  const error = Math.abs(actual - expected);
  if (error > tolerance) {
    throw new Error(`${message}: se obtuvo ${actual}, se esperaba ${expected} (±${tolerance}). Error=${error}.`);
  }
}

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failed += 1;
    console.log(`  ✗ ${name}`);
    console.log(`      ${error.message}`);
  }
}

console.log('\nPVF · Placa semicircular — verificación numérica\n');

test('PVF-01: caso base c=1, u0=100, r=0.5, θ=π/2, M=6 ≈ 59.032464 °C', () => {
  const value = evaluateTemperature(0.5, PI / 2, 1, 100, 6);
  approx(value, 59.032464, 1e-6, 'Temperatura');
});

test('PVF-02a: la suma converge al subir M (M=6, 20, 50, 200)', () => {
  const reference = evaluateTemperature(0.5, PI / 2, 1, 100, DEFAULT_REFERENCE_M);
  const e6 = Math.abs(evaluateTemperature(0.5, PI / 2, 1, 100, 6) - reference);
  const e20 = Math.abs(evaluateTemperature(0.5, PI / 2, 1, 100, 20) - reference);
  const e50 = Math.abs(evaluateTemperature(0.5, PI / 2, 1, 100, 50) - reference);
  assert(e20 < e6, `El error con M=20 (${e20}) debería ser menor que con M=6 (${e6}).`);
  assert(e50 < e20, `El error con M=50 (${e50}) debería ser menor que con M=20 (${e20}).`);
  approx(reference, 59.0334470602, 1e-8, 'Referencia M=200');
});

test('PVF-02b: la referencia M=200 coincide con la serie infinita conocida en θ=π/2', () => {
  // En θ=π/2, Σ sin((2k+1)π/2) q^(2k+1)/(2k+1) = arctan(q).
  const exact = ((4 * 100) / PI) * Math.atan(0.5);
  const reference = evaluateTemperature(0.5, PI / 2, 1, 100, 200);
  approx(reference, exact, 1e-8, 'Referencia frente a la forma cerrada');
});

test('PVF-03: r=0 produce 0 °C para todo ángulo y todo M', () => {
  for (const theta of [0, PI / 6, PI / 2, (3 * PI) / 4, PI]) {
    for (const M of [1, 2, 6, 25, 200]) {
      const value = evaluateTemperature(0, theta, 1, 100, M);
      assert(value === 0, `Se esperaba 0 para r=0, θ=${theta}, M=${M}; se obtuvo ${value}.`);
    }
  }
});

test('PVF-04: θ=0 y θ=π producen 0 °C (tolerancia numérica)', () => {
  for (const r of [0, 0.25, 0.5, 0.9, 1]) {
    for (const M of [1, 6, 50, 200]) {
      for (const theta of [0, PI]) {
        const value = evaluateTemperature(r, theta, 1, 100, M);
        assert(
          Math.abs(value) < 1e-9,
          `Se esperaba ≈0 para r=${r}, θ=${theta}, M=${M}; se obtuvo ${value}.`,
        );
      }
    }
  }
});

test('PVF-05: entradas inválidas son rechazadas con mensajes claros', () => {
  const valid = { c: 1, u0: 100, r: 0.5, theta: PI / 2, M: 6 };
  assert(validateConfig(valid).valid, 'La configuración base debería ser válida.');

  const invalidCases = [
    ['c=0', { ...valid, c: 0 }],
    ['c negativo', { ...valid, c: -1 }],
    ['c=NaN', { ...valid, c: NaN }],
    ['c=Infinity', { ...valid, c: Infinity }],
    ['u0=NaN', { ...valid, u0: NaN }],
    ['u0=Infinity', { ...valid, u0: Infinity }],
    ['r negativo', { ...valid, r: -0.01 }],
    ['r>c', { ...valid, r: 1.01 }],
    ['r=NaN', { ...valid, r: NaN }],
    ['θ negativo', { ...valid, theta: -0.01 }],
    ['θ>π', { ...valid, theta: PI + 0.01 }],
    ['θ=NaN', { ...valid, theta: NaN }],
    ['M=0', { ...valid, M: 0 }],
    ['M negativo', { ...valid, M: -3 }],
    ['M no entero', { ...valid, M: 1.5 }],
    [`M>${MAX_M}`, { ...valid, M: MAX_M + 1 }],
  ];

  for (const [label, config] of invalidCases) {
    const result = validateConfig(config);
    assert(!result.valid, `Debería rechazarse: ${label}.`);
    assert(Object.keys(result.errors).length > 0, `Falta mensaje para: ${label}.`);
    for (const message of Object.values(result.errors)) {
      assert(typeof message === 'string' && message.length > 8, `Mensaje poco claro para: ${label}.`);
    }
  }

  assert(validateConfig({ ...valid, u0: 0 }).valid, 'u0=0 es una entrada numérica válida.');
  assert(validateConfig({ ...valid, r: 0 }).valid, 'r=0 es válido.');
  assert(validateConfig({ ...valid, r: 1 }).valid, 'r=c es válido.');
  assert(validateConfig({ ...valid, theta: 0 }).valid, 'θ=0 es válido.');
  assert(validateConfig({ ...valid, theta: PI }).valid, 'θ=π es válido.');
});

test('PVF-06: coincidencia con el cálculo manual término a término (M=6)', () => {
  const c = 1;
  const u0 = 100;
  const r = 0.5;
  const theta = PI / 2;
  const M = 6;
  const coefficient = (4 * u0) / PI;
  let manual = 0;

  for (let k = 0; k < M; k += 1) {
    const n = 2 * k + 1;
    manual += coefficient * (Math.pow(r / c, n) / n) * Math.sin(n * theta);
  }

  const evaluated = evaluateTemperature(r, theta, c, u0, M);
  approx(evaluated, manual, 1e-12, 'Serie evaluada frente al cálculo manual');
  approx(manual, 59.032464, 1e-6, 'Cálculo manual');

  const terms = evaluateTerms(r, theta, c, u0, M);
  assert(terms.length === M, `Se esperaban ${M} términos; hay ${terms.length}.`);
  for (const term of terms) {
    const n = term.n;
    const expectedRadial = Math.pow(r / c, n);
    const expectedSine = Math.sin(n * theta);
    const expectedContribution = coefficient * (expectedRadial / n) * expectedSine;
    approx(term.radial, expectedRadial, 1e-15, `Factor radial n=${n}`);
    approx(term.sine, expectedSine, 1e-15, `Seno n=${n}`);
    approx(term.contribution, expectedContribution, 1e-14, `Contribución n=${n}`);
  }
  approx(terms.at(-1).partial, evaluated, 1e-12, 'Suma parcial final');
});

test('Exportación CSV: encabezado, dimensiones y consistencia de la rejilla', () => {
  const nr = 5;
  const nt = 7;
  const csv = createCsvGrid({ c: 2, u0: 80, M: 9, nr, nt });
  const lines = csv.trim().split('\n');
  assert(lines[0] === 'r,theta,x,y,temperatura_C', `Encabezado inesperado: ${lines[0]}`);
  assert(lines.length === nr * nt + 1, `Se esperaban ${nr * nt} filas de datos; hay ${lines.length - 1}.`);

  for (let i = 0; i < nr; i += 1) {
    const r = (2 * i) / (nr - 1);
    for (let j = 0; j < nt; j += 1) {
      const theta = (PI * j) / (nt - 1);
      const columns = lines[1 + i * nt + j].split(',').map(Number);
      assert(columns.length === 5, 'Cada fila debe tener 5 columnas.');
      approx(columns[0], r, 1e-8, 'r exportado');
      approx(columns[1], theta, 1e-8, 'theta exportado');
      approx(columns[2], r * Math.cos(theta), 1e-7, 'x exportado');
      approx(columns[3], r * Math.sin(theta), 1e-7, 'y exportado');
      approx(columns[4], evaluateTemperature(r, theta, 2, 80, 9), 1e-7, 'temperatura exportada');
    }
  }
});

test('Orden de referencia: 200 por defecto y siempre mayor que M', () => {
  assert(referenceOrder(6) === 200, 'Para M=6, M_ref debe ser 200.');
  assert(referenceOrder(100) === 200, 'Para M=100, M_ref debe ser 200.');
  assert(referenceOrder(300) === 600, 'Para M=300, M_ref debe ser 600.');
});

console.log(`\nResultado: ${passed} pruebas correctas, ${failed} fallidas.\n`);

if (failed > 0) {
  process.exitCode = 1;
}
