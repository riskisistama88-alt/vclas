/**
 * js/solver-worker.js
 * Web Worker — menjalankan algoritma CSP Backtracking di thread terpisah
 * agar UI tidak freeze dan tidak terkena timeout PHP.
 *
 * MAIN THREAD -> WORKER:
 *   postMessage({ teachers, settings, piketSchedule })
 *
 * WORKER -> MAIN THREAD:
 *   postMessage({ type: 'progress', restart, maxRestarts })   // opsional, info berkala
 *   postMessage({ type: 'result', success, schedule, restarts, backtracks })
 *   postMessage({ type: 'error', message })
 */

importScripts('solver-core.js');

let cancelled = false;

self.onmessage = function (e) {
  const msg = e.data || {};

  if (msg.type === 'cancel') {
    cancelled = true;
    return;
  }

  cancelled = false;
  const { teachers, settings, piketSchedule } = msg;

  try {
    if (!teachers || !settings || !settings.classes || settings.classes.length === 0) {
      self.postMessage({ type: 'error', message: 'Data guru/kelas/settings tidak lengkap dikirim ke worker.' });
      return;
    }

    const result = self.MongoSchedSolver.solve(teachers, settings, piketSchedule || {}, {
      maxRestarts: 400,
      backtrackLimitPerRestart: 15000,
    });

    self.postMessage({
      type: 'result',
      success: result.success,
      schedule: result.schedule,
      restarts: result.restarts,
      backtracks: result.backtracks,
      lastAttemptInfo: result.lastAttemptInfo,
    });
  } catch (err) {
    self.postMessage({ type: 'error', message: 'Solver error: ' + (err && err.message ? err.message : String(err)) });
  }
};
