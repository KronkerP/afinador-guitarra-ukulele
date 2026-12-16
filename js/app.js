(function () {
  var T = window.Tunings, P = window.Pitch;
  var $ = function (id) { return document.getElementById(id); };
  var IN_TUNE = 5, NEAR = 25, HOLD_MS = 500, SILENCE_MS = 700;

  var st = { inst: null, tuning: null, mode: 'auto', sel: 0, done: {}, ctx: null, stream: null,
    analyser: null, buf: null, raf: 0, last: 0, hist: [], lastTarget: -1, lastSignal: 0, inTuneSince: 0, wake: null, muteUntil: 0, shown: -1 };

  // ---------- navegación ----------
  function show(id) {
    Array.prototype.forEach.call(document.querySelectorAll('.screen'), function (s) { s.classList.toggle('active', s.id === id); });
    window.scrollTo(0, 0);
  }

  function renderInstruments() {
    var h = '';
    T.INSTRUMENTS.forEach(function (i) {
      h += '<button class="inst" data-id="' + i.id + '"><svg class="ico" viewBox="0 0 48 48" aria-hidden="true"><use href="#i-' + i.icon + '"/></svg><span><b>' + i.name + '</b><span class="sub">' + i.desc + '</span></span></button>';
    });
    $('instList').innerHTML = h;
    Array.prototype.forEach.call($('instList').children, function (b) {
      b.onclick = function () { st.inst = T.INSTRUMENTS.filter(function (i) { return i.id === b.dataset.id; })[0]; renderTunings(); show('s-tun'); };
    });
  }

  function renderTunings() {
    $('tunTitle').textContent = st.inst.name;
    var h = '';
    st.inst.groups.forEach(function (g, gi) {
      h += '<div class="group"><h2>' + g.name + '</h2>';
      g.tunings.forEach(function (t, ti) {
        var std = gi === 0 && ti === 0;
        h += '<button class="tun' + (std ? ' std' : '') + '" data-g="' + gi + '" data-t="' + ti + '"><b>' + t.name + (std ? '<span class="badge">PRINCIPAL</span>' : '') + '</b><span class="n">' + t.sub + '</span></button>';
      });
      h += '</div>';
    });
    $('tunList').innerHTML = h;
    Array.prototype.forEach.call(document.querySelectorAll('.tun'), function (b) {
      b.onclick = function () { openTuner(st.inst.groups[+b.dataset.g].tunings[+b.dataset.t]); };
    });
  }

  // ---------- afinador ----------
  function strings() { return st.tuning.notes.map(function (n) { var m = T.noteToMidi(n); return { midi: m, freq: T.midiToFreq(m), name: T.midiToName(m), label: T.midiToLabel(m) }; }); }
  var S = [];

  function openTuner(tuning) {
    st.tuning = tuning; S = strings(); st.done = {}; st.sel = 0; st.hist = []; st.lastTarget = -1;
    $('tunerTitle').textContent = st.inst.name + ' · ' + tuning.name;
    renderStrings(); setIdle(); show('tuner');
    startAudio();
  }

  function renderStrings() {
    var n = S.length, h = '';
    S.forEach(function (s, i) {
      var num = st.inst.id === 'guitar' ? n - i : n - i; // cuerda 6..1 / 4..1
      var cls = 'str' + (st.done[i] ? ' done' : '') + (st.mode === 'man' && st.sel === i ? ' sel' : '');
      h += '<button class="' + cls + '" data-i="' + i + '"><i>' + (st.done[i] ? '✔' : num) + '</i><b>' + s.name + '</b></button>';
    });
    $('strings').innerHTML = h;
    Array.prototype.forEach.call($('strings').children, function (b) {
      b.onclick = function () { setMode('man'); st.sel = +b.dataset.i; st.hist = []; renderStrings(); setIdle(); playNote(S[st.sel].freq, 0); };
    });
  }

  function setMode(m) {
    st.mode = m; st.hist = []; st.lastTarget = -1;
    $('mAuto').classList.toggle('on', m === 'auto'); $('mMan').classList.toggle('on', m === 'man');
    renderStrings(); setIdle();
  }
  $('mAuto').onclick = function () { setMode('auto'); };
  $('mMan').onclick = function () { setMode('man'); };
  $('reset').onclick = function () { st.done = {}; st.inTuneSince = 0; renderStrings(); setIdle(); };

  // ---------- medidor ----------
  (function buildGauge() {
    var CX = 200, CY = 190, R = 140, K = 80 / 50; // grados por cent
    var t = '';
    for (var c = -50; c <= 50; c += 10) {
      var a = c * K * Math.PI / 180, big = c % 50 === 0 || c === 0;
      var r1 = R - 20, r2 = R - (big ? 38 : 30);
      t += '<line x1="' + (CX + r1 * Math.sin(a)).toFixed(1) + '" y1="' + (CY - r1 * Math.cos(a)).toFixed(1) + '" x2="' + (CX + r2 * Math.sin(a)).toFixed(1) + '" y2="' + (CY - r2 * Math.cos(a)).toFixed(1) + '"' + (c === 0 ? ' stroke="#9aa3b2"' : '') + '/>';
    }
    $('ticks').innerHTML = t;
    var a5 = IN_TUNE * K * Math.PI / 180;
    $('zone').setAttribute('d', 'M ' + (CX - R * Math.sin(a5)).toFixed(1) + ' ' + (CY - R * Math.cos(a5)).toFixed(1) + ' A ' + R + ' ' + R + ' 0 0 1 ' + (CX + R * Math.sin(a5)).toFixed(1) + ' ' + (CY - R * Math.cos(a5)).toFixed(1));
    window.__K = K;
  })();

  function setNeedle(cents) {
    var c = Math.max(-50, Math.min(50, cents));
    $('needle').style.transform = 'rotate(' + (c * window.__K).toFixed(1) + 'deg)';
  }
  function setColor(c) { $('tuner').style.setProperty('--c', c); }

  function setIdle(msg) {
    setNeedle(0); setColor('var(--muted)'); $('tuner').classList.remove('ok');
    var s = S[st.mode === 'man' ? st.sel : 0];
    $('note').textContent = st.mode === 'man' && s ? s.name : '–';
    $('target').textContent = st.mode === 'man' && s ? 'Cuerda objetivo · ' + s.freq.toFixed(1) + ' Hz' : '';
    $('advice').innerHTML = msg || (st.mode === 'man' ? 'Toca esta cuerda' : 'Toca una cuerda');
  }

  function allDone() { return S.every(function (_, i) { return st.done[i]; }); }

  function render(target, freq, cents, now) {
    var s = S[target], abs = Math.abs(cents), ok = abs <= IN_TUNE; st.shown = target;
    $('note').innerHTML = s.name;
    $('target').textContent = 'Objetivo ' + s.freq.toFixed(1) + ' Hz  ·  Detectado ' + freq.toFixed(1) + ' Hz (' + (cents > 0 ? '+' : '') + Math.round(cents) + '¢)';
    setNeedle(cents);
    var col = ok ? 'var(--green)' : abs <= NEAR ? 'var(--orange)' : 'var(--red)';
    setColor(col); $('tuner').classList.toggle('ok', ok);
    if (ok) {
      $('advice').innerHTML = '✔ ¡AFINADA!';
      if (!st.inTuneSince) st.inTuneSince = now;
      if (now - st.inTuneSince >= HOLD_MS && !st.done[target]) {
        st.done[target] = true; chime(allDone()); if (navigator.vibrate) navigator.vibrate(allDone() ? [60, 60, 120] : 80);
        if (st.mode === 'man') { for (var k = 1; k <= S.length; k++) { var nx = (target + k) % S.length; if (!st.done[nx]) { st.sel = nx; if (!allDone()) playNote(S[nx].freq, 0.85); break; } } }
        renderStrings();
        $('status').textContent = allDone() ? '🎉 ¡Todas las cuerdas afinadas!' : '';
      }
    } else {
      st.inTuneSince = 0;
      var big = abs > NEAR;
      $('advice').innerHTML = cents < 0
        ? '⬆ TENSAR<small>' + (big ? 'la cuerda está muy grave · sube mucho' : 'un poco grave · sube poco a poco') + '</small>'
        : '⬇ DESTENSAR<small>' + (big ? 'la cuerda está muy aguda · baja mucho' : 'un poco aguda · baja poco a poco') + '</small>';
    }
  }

  function median(a) { var b = a.slice().sort(function (x, y) { return x - y; }); return b[b.length >> 1]; }

  function loop(now) {
    st.raf = requestAnimationFrame(loop);
    if (now - st.last < 40) return; st.last = now;
    if (performance.now() < st.muteUntil) return;
    st.analyser.getFloatTimeDomainData(st.buf);
    var r = P.detectPitch(st.buf, st.ctx.sampleRate, { minHz: 55, maxHz: 700 });
    if (r.freq > 0) {
      var target;
      if (st.mode === 'man') target = st.sel;
      else {
        var best = 1e9; target = 0;
        S.forEach(function (s, i) { var d = Math.abs(1200 * Math.log2(r.freq / s.freq)); if (d < best) { best = d; target = i; } });
        if (best > 700) return;
      }
      if (target !== st.lastTarget) { st.hist = []; st.lastTarget = target; st.inTuneSince = 0; }
      var cents = 1200 * Math.log2(r.freq / S[target].freq);
      if (st.mode === 'man' && Math.abs(cents) > 700) return; // otra cuerda / ruido
      st.hist.push(cents); if (st.hist.length > 5) st.hist.shift();
      st.lastSignal = now;
      render(target, r.freq, median(st.hist), now);
    } else if (now - st.lastSignal > SILENCE_MS && st.lastSignal) {
      st.lastSignal = 0; st.hist = []; st.inTuneSince = 0; st.lastTarget = -1;
      setIdle();
    }
  }

  // ---------- audio ----------
  function chime(final) {
    if (!st.ctx) return;
    var t0 = st.ctx.currentTime, freqs = final ? [784, 988, 1319] : [988, 1319];
    freqs.forEach(function (f, i) {
      var o = st.ctx.createOscillator(), g = st.ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      var s = t0 + i * 0.11;
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.28, s + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.5);
      o.connect(g); g.connect(st.ctx.destination); o.start(s); o.stop(s + 0.55);
    });
  }

  // Salida fuerte: ganancia alta + compresor + saturación suave (más energía sostenida, sin cortes duros)
  function softClipCurve(k) {
    var n = 2048, c = new Float32Array(n), norm = Math.tanh(k);
    for (var i = 0; i < n; i++) { var x = (i * 2) / (n - 1) - 1; c[i] = Math.tanh(k * x) / norm; }
    return c;
  }
  function outNode() {
    if (!st.out) {
      var master = st.ctx.createGain(); master.gain.value = 3.2;
      var comp = st.ctx.createDynamicsCompressor();
      comp.threshold.value = -26; comp.knee.value = 4; comp.ratio.value = 20; comp.attack.value = 0.002; comp.release.value = 0.12;
      var makeup = st.ctx.createGain(); makeup.gain.value = 2.2;
      var shaper = st.ctx.createWaveShaper(); shaper.curve = softClipCurve(2.2); shaper.oversample = '2x';
      var fin = st.ctx.createGain(); fin.gain.value = 0.98;
      master.connect(comp); comp.connect(makeup); makeup.connect(shaper); shaper.connect(fin); fin.connect(st.ctx.destination);
      st.master = master; st.out = fin;
    }
    return st.master;
  }

  // Tono de referencia: cuerda pulsada (fundamental + armónicos). Con muchos armónicos medios (800–3000 Hz)
  // el altavoz del celular lo reproduce mucho más fuerte que un tono grave puro.
  function playNote(freq, delay) {
    var AC = window.AudioContext || window.webkitAudioContext;
    st.ctx = st.ctx || new AC();
    if (st.ctx.resume) st.ctx.resume();
    var dst = outNode();
    var t0 = st.ctx.currentTime + (delay || 0), dur = 2.6;
    var amps = freq < 200 ? [0.3, 0.8, 0.9, 0.8, 0.65, 0.5, 0.4, 0.3]
             : freq < 400 ? [0.7, 0.75, 0.6, 0.5, 0.35, 0.25]
             : [0.85, 0.6, 0.4, 0.25];
    var peak = 0.3;
    amps.forEach(function (a, i) {
      var f = freq * (i + 1);
      if (f > 6000) return;
      var o = st.ctx.createOscillator(), g = st.ctx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak * a, t0 + 0.006);
      g.gain.exponentialRampToValueAtTime(peak * a * 0.7, t0 + 0.5);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur / (1 + i * 0.25));
      o.connect(g); g.connect(dst); o.start(t0); o.stop(t0 + dur + 0.05);
    });
    st.muteUntil = performance.now() + ((delay || 0) + dur) * 1000 + 350;
    st.hist = []; st.inTuneSince = 0; st.lastSignal = 0;
  }
  $('hear').onclick = function () {
    var i = st.mode === 'man' ? st.sel : (st.shown >= 0 ? st.shown : 0);
    playNote(S[i].freq, 0);
  };

  function startAudio() {
    $('startBtn').style.display = 'none'; $('status').className = 'status'; $('status').textContent = 'Activando micrófono…';
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      $('status').className = 'status err';
      $('status').textContent = 'Este navegador no permite usar el micrófono aquí. Abre la app desde una dirección https.'; return;
    }
    if (st.stream) { resume(); return; }
    var AC = window.AudioContext || window.webkitAudioContext;
    st.ctx = st.ctx || new AC();
    if (st.ctx.resume) st.ctx.resume();
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
      .then(function (stream) {
        st.stream = stream;
        var src = st.ctx.createMediaStreamSource(stream);
        st.analyser = st.ctx.createAnalyser(); st.analyser.fftSize = 4096; st.analyser.smoothingTimeConstant = 0;
        st.buf = new Float32Array(st.analyser.fftSize);
        src.connect(st.analyser);
        $('status').textContent = 'Escuchando…';
        cancelAnimationFrame(st.raf); st.raf = requestAnimationFrame(loop);
        if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (w) { st.wake = w; }).catch(function () {});
      })
      .catch(function (e) {
        $('status').className = 'status err';
        $('status').textContent = e && e.name === 'NotAllowedError' ? 'Permiso de micrófono denegado. Actívalo en los ajustes del navegador y vuelve a intentar.' :
          e && e.name === 'NotFoundError' ? 'No se encontró ningún micrófono.' : 'No se pudo activar el micrófono.';
        $('startBtn').style.display = 'block';
      });
  }
  function resume() { if (st.ctx && st.ctx.state === 'suspended') st.ctx.resume(); $('status').textContent = 'Escuchando…'; cancelAnimationFrame(st.raf); st.raf = requestAnimationFrame(loop); }
  function stopAudio() {
    cancelAnimationFrame(st.raf);
    if (st.stream) { st.stream.getTracks().forEach(function (t) { t.stop(); }); st.stream = null; }
    if (st.wake) { st.wake.release().catch(function () {}); st.wake = null; }
    $('status').textContent = '';
  }
  $('startBtn').onclick = startAudio;
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { if ($('tuner').classList.contains('active')) stopAudio(); }
    else if ($('tuner').classList.contains('active')) startAudio();
  });
  $('back1').onclick = function () { show('s-inst'); };
  $('back2').onclick = function () { stopAudio(); show('s-tun'); };

  renderInstruments();
  var hadController = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
  if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) navigator.serviceWorker.register('sw.js').then(function (r) { r.update(); }).catch(function () {});
    var reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (reloaded || !hadController) return; reloaded = true; if (!$('tuner').classList.contains('active')) location.reload(); });
  window.__tuner = st;
})();
