/* 💩 Hunt: a 17x17 word search where only six O's are visible.
   Players type letters into the other squares. Nothing is checked until Submit is pressed,
   and then only the three squares of the hidden POO are looked at. */
(function () {
  'use strict';
  var N = 17;
  var OS = [[0, 9], [4, 11], [5, 12], [8, 3], [10, 15], [16, 10]];
  var POO = [[14, 10, 'P'], [15, 10, 'O'], [16, 10, 'O']];   // [row, col, letter]
  var grid = document.getElementById('hunt-grid');
  if (!grid) return;
  var msg = document.getElementById('hunt-msg');
  var cells = {};
  function isFixed(r, c) { return OS.some(function (p) { return p[0] === r && p[1] === c; }); }

  for (var r = 0; r < N; r++) {
    for (var c = 0; c < N; c++) {
      var cell;
      if (isFixed(r, c)) {
        cell = document.createElement('div');
        cell.className = 'hunt__cell hunt__cell--given';
        cell.textContent = 'O';
      } else {
        cell = document.createElement('input');
        cell.type = 'text'; cell.maxLength = 1; cell.className = 'hunt__cell';
        cell.setAttribute('autocomplete', 'off'); cell.setAttribute('autocapitalize', 'characters');
        cell.setAttribute('spellcheck', 'false'); cell.setAttribute('aria-label', 'Row ' + (r + 1) + ', column ' + (c + 1));
        cell.dataset.r = r; cell.dataset.c = c;
      }
      cells[r + ',' + c] = cell;
      grid.appendChild(cell);
    }
  }

  function reset() {
    Object.keys(cells).forEach(function (k) { cells[k].classList.remove('is-right'); });
    msg.textContent = ''; msg.className = 'hunt__msg';
  }
  grid.addEventListener('input', function (e) {
    var t = e.target; if (!t.matches('input')) return;
    t.value = t.value.slice(-1).toUpperCase();   // at most one character per square
    reset();
  });
  grid.addEventListener('focusin', function (e) { if (e.target.matches('input')) e.target.select(); });   // typing replaces the old letter; the selection itself is drawn invisibly
  grid.addEventListener('keydown', function (e) {
    var t = e.target; if (!t.matches('input')) return;
    var d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (!d) return;
    var r = +t.dataset.r + d[0], c = +t.dataset.c + d[1], n;
    while (r >= 0 && c >= 0 && r < N && c < N) {   // skip over the fixed O squares
      n = cells[r + ',' + c];
      if (n.matches('input')) { n.focus(); break; }
      r += d[0]; c += d[1];
    }
    e.preventDefault();
  });

  document.getElementById('hunt-submit').addEventListener('click', function () {
    reset();
    var ok = POO.every(function (p) {
      var el = cells[p[0] + ',' + p[1]];
      var v = el.matches('input') ? el.value : el.textContent;
      return v.toUpperCase() === p[2];
    });
    if (ok) {
      POO.forEach(function (p) { cells[p[0] + ',' + p[1]].classList.add('is-right'); });
      msg.textContent = 'Congratulations! You found where the POO is hiding.'; msg.className = 'hunt__msg is-win';
    } else {
      msg.textContent = 'Not quite! Keep trying.'; msg.className = 'hunt__msg is-no';
    }
  });
  document.getElementById('hunt-clear').addEventListener('click', function () {
    Object.keys(cells).forEach(function (k) { if (cells[k].matches('input')) cells[k].value = ''; });
    reset();
  });

  /* solution slides */
  var slides = [].slice.call(document.querySelectorAll('.hunt__slide')), i = 0;
  var count = document.getElementById('hunt-count');
  function show(n) {
    i = Math.max(0, Math.min(slides.length - 1, n));
    slides.forEach(function (s, k) { s.hidden = k !== i; });
    count.textContent = (i + 1) + ' / ' + slides.length;
  }
  document.getElementById('hunt-prev').addEventListener('click', function () { show(i - 1); });
  document.getElementById('hunt-next').addEventListener('click', function () { show(i + 1); });
  document.getElementById('hunt-show').addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft') { show(i - 1); e.preventDefault(); }
    if (e.key === 'ArrowRight') { show(i + 1); e.preventDefault(); }
  });

  /* fullscreen for the rules + puzzle (real Fullscreen API where it exists, a fixed overlay otherwise) */
  var stage = document.getElementById('hunt-stage'), fbtn = document.getElementById('hunt-full');
  function fit() {
    if (!stage.classList.contains('is-full')) { stage.style.removeProperty('--hunt-board'); return; }
    var rules = stage.querySelector('.hunt__rules'), bar = stage.querySelector('.hunt__bar');
    var cs = getComputedStyle(stage), pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    var h = window.innerHeight - pad - rules.offsetHeight - (bar ? bar.offsetHeight : 0) - 14 * 2 - 24;
    var narrow = window.innerWidth <= 760, wmax = narrow ? window.innerWidth - 2 * parseFloat(cs.paddingLeft) : window.innerWidth * 0.62;
    stage.style.setProperty('--hunt-board', Math.max(240, Math.min(wmax, h)) + 'px');
  }
  function setFull(on) {
    stage.classList.toggle('is-full', on); document.body.classList.toggle('hunt-lock', on);
    fbtn.textContent = on ? 'Exit fullscreen' : 'Fullscreen'; fbtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    fit();
  }
  fbtn.addEventListener('click', function () {
    var on = !stage.classList.contains('is-full');
    if (on) {
      setFull(true);
      if (stage.requestFullscreen) { try { var pr = stage.requestFullscreen(); if (pr && pr.catch) pr.catch(function () {}); } catch (x) {} }
    } else {
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
      setFull(false);
    }
  });
  window.addEventListener('resize', fit);
  document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && stage.classList.contains('is-full')) setFull(false); else fit(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && stage.classList.contains('is-full') && !document.fullscreenElement) setFull(false); });
})();
