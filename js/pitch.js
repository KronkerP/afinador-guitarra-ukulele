// Detector de tono McLeod (MPM) – sin dependencias.
(function (root) {
  function detectPitch(buf, sampleRate, opts) {
    opts = opts || {};
    var minHz = opts.minHz || 55, maxHz = opts.maxHz || 1100;
    var clarityMin = opts.clarity || 0.85;
    var N = buf.length;
    // volumen mínimo
    var sum = 0;
    for (var i = 0; i < N; i++) sum += buf[i] * buf[i];
    var rms = Math.sqrt(sum / N);
    if (rms < (opts.minRms || 0.008)) return { freq: -1, rms: rms, clarity: 0 };

    var maxLag = Math.min(Math.floor(sampleRate / minHz), N >> 1);
    var minLag = Math.max(2, Math.floor(sampleRate / maxHz));
    var W = N - maxLag; // ventana fija de comparación
    var nsdf = new Float32Array(maxLag + 1);
    for (var tau = 0; tau <= maxLag; tau++) {
      var r = 0;
      for (var k = 0; k < W; k++) r += buf[k] * buf[k + tau];
      nsdf[tau] = r;
    }
    // normalización: m(tau) = sum_{k<W} (x[k]^2 + x[k+tau]^2)
    var sq = new Float64Array(N + 1);
    for (var q = 0; q < N; q++) sq[q + 1] = sq[q] + buf[q] * buf[q];
    for (var t = 0; t <= maxLag; t++) {
      var mm = sq[W] + (sq[W + t] - sq[t]);
      nsdf[t] = mm > 0 ? (2 * nsdf[t]) / mm : 0;
    }
    // picos clave
    var peaks = [];
    var pos = 0;
    while (pos < maxLag && nsdf[pos] > 0) pos++; // saltar primer lóbulo
    for (var p = pos; p < maxLag; p++) {
      if (nsdf[p] > 0 && nsdf[p] > nsdf[p - 1] && nsdf[p] >= nsdf[p + 1]) {
        if (p >= minLag) peaks.push(p);
      }
    }
    if (!peaks.length) return { freq: -1, rms: rms, clarity: 0 };
    var best = 0;
    for (var a = 0; a < peaks.length; a++) if (nsdf[peaks[a]] > best) best = nsdf[peaks[a]];
    if (best < clarityMin) return { freq: -1, rms: rms, clarity: best };
    var chosen = peaks[0];
    for (var b = 0; b < peaks.length; b++) {
      if (nsdf[peaks[b]] >= 0.93 * best) { chosen = peaks[b]; break; }
    }
    // interpolación parabólica
    var x0 = nsdf[chosen - 1], x1 = nsdf[chosen], x2 = nsdf[chosen + 1];
    var denom = x0 - 2 * x1 + x2;
    var shift = denom !== 0 ? 0.5 * (x0 - x2) / denom : 0;
    var period = chosen + shift;
    return { freq: sampleRate / period, rms: rms, clarity: best };
  }
  var api = { detectPitch: detectPitch };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Pitch = api;
})(typeof self !== 'undefined' ? self : this);
