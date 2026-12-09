// runner.js – Mini-Testrunner ohne Abhängigkeiten.
// Läuft im Browser (selftest.html) und zur Not auch unter Node (node test/run-node.mjs).

const tests = [];

/** Registriert einen Test. */
export function test(name, fn) {
  tests.push({ name, fn });
}

export function assert(condition, message = 'Bedingung nicht erfüllt') {
  if (!condition) throw new Error(message);
}

export function assertEqual(actual, expected, message = '') {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a !== e) throw new Error(`${message ? message + ': ' : ''}erwartet ${e}, bekommen ${a}`);
}

export function assertThrows(fn, pattern, message = 'Fehler erwartet') {
  try {
    fn();
  } catch (err) {
    if (pattern && !pattern.test(err.message)) {
      throw new Error(`${message}: falsche Meldung „${err.message}“`);
    }
    return;
  }
  throw new Error(message);
}

/** Führt alle Tests aus. @returns {Promise<{name, ok, error?}[]>} */
export async function runAll() {
  const results = [];
  for (const t of tests) {
    try {
      await t.fn();
      results.push({ name: t.name, ok: true });
    } catch (error) {
      results.push({ name: t.name, ok: false, error });
    }
  }
  return results;
}
