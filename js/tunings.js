// Afinaciones: notas de la cuerda más grave a la más aguda (ukulele: orden de cuerdas 4→1).
(function (root) {
  var NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function noteToMidi(n) {
    var m = /^([A-G])(#|b)?(-?\d)$/.exec(n);
    var v = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
    return 12 * (parseInt(m[3], 10) + 1) + v;
  }
  function midiToFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  var NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  function midiToName(m) { return NAMES[m % 12]; }
  function midiToLabel(m) { return NAMES[m % 12] + (Math.floor(m / 12) - 1); }

  var INSTRUMENTS = [
    {
      id: 'guitar', name: 'Guitarra acústica', icon: 'guitar', desc: '6 cuerdas',
      groups: [
        { name: 'Estándar', tunings: [
          { id: 'std', name: 'Estándar', sub: 'E A D G B E', notes: ['E2','A2','D3','G3','B3','E4'] } ] },
        { name: 'Estándar bajada', tunings: [
          { id: 'half', name: 'Medio tono abajo', sub: 'Eb Ab Db Gb Bb Eb', notes: ['Eb2','Ab2','Db3','Gb3','Bb3','Eb4'] },
          { id: 'full', name: 'Un tono abajo', sub: 'D G C F A D', notes: ['D2','G2','C3','F3','A3','D4'] } ] },
        { name: 'Drop', tunings: [
          { id: 'dropd', name: 'Drop D', sub: 'D A D G B E', notes: ['D2','A2','D3','G3','B3','E4'] },
          { id: 'ddropd', name: 'Double Drop D', sub: 'D A D G B D', notes: ['D2','A2','D3','G3','B3','D4'] } ] },
        { name: 'Abiertas', tunings: [
          { id: 'openg', name: 'Open G', sub: 'D G D G B D', notes: ['D2','G2','D3','G3','B3','D4'] },
          { id: 'opend', name: 'Open D', sub: 'D A D F# A D', notes: ['D2','A2','D3','F#3','A3','D4'] },
          { id: 'opene', name: 'Open E', sub: 'E B E G# B E', notes: ['E2','B2','E3','G#3','B3','E4'] },
          { id: 'openc', name: 'Open C', sub: 'C G C G C E', notes: ['C2','G2','C3','G3','C4','E4'] } ] },
        { name: 'Alternativas', tunings: [
          { id: 'dadgad', name: 'DADGAD', sub: 'D A D G A D', notes: ['D2','A2','D3','G3','A3','D4'] } ] }
      ]
    },
    {
      id: 'ukulele', name: 'Ukulele', icon: 'ukulele', desc: 'Soprano, concierto y tenor · 4 cuerdas',
      groups: [
        { name: 'Estándar', tunings: [
          { id: 'std', name: 'Estándar (reentrante)', sub: 'G C E A', notes: ['G4','C4','E4','A4'] } ] },
        { name: 'Variantes del estándar', tunings: [
          { id: 'lowg', name: 'Low G', sub: 'G(grave) C E A', notes: ['G3','C4','E4','A4'] },
          { id: 'd6', name: 'D6 (canadiense)', sub: 'A D F# B', notes: ['A4','D4','F#4','B4'] },
          { id: 'half', name: 'Medio tono abajo', sub: 'F# B D# G#', notes: ['F#4','B3','D#4','G#4'] } ] },
        { name: 'Barítono', tunings: [
          { id: 'bari', name: 'Barítono', sub: 'D G B E', notes: ['D3','G3','B3','E4'] } ] }
      ]
    }
  ];
  var api = { INSTRUMENTS: INSTRUMENTS, noteToMidi: noteToMidi, midiToFreq: midiToFreq, midiToName: midiToName, midiToLabel: midiToLabel };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Tunings = api;
})(typeof self !== 'undefined' ? self : this);
