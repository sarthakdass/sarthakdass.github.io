/* Crossword player. Expects window.XW = {id,title,author,w,h,grid:[row strings, '.' = block],across:{n:clue},down:{n:clue}} */
(function () {
  'use strict';
  var D = window.XW; if (!D) return;
  var W = D.w, H = D.h, N = W * H, sol = D.grid.join('');
  var $ = function (id) { return document.getElementById(id); };
  function blk(i) { return sol.charAt(i) === '.'; }

  /* ---------- numbering and words ---------- */
  var num = [], words = [], wordAt = { A: [], D: [] }, n = 0;
  for (var r = 0; r < H; r++) for (var c = 0; c < W; c++) {
    var i = r * W + c; num[i] = 0; if (blk(i)) continue;
    var sa = (c === 0 || blk(i - 1)) && c + 1 < W && !blk(i + 1);
    var sd = (r === 0 || blk(i - W)) && r + 1 < H && !blk(i + W);
    if (sa || sd) num[i] = ++n;
  }
  function addWords(dir, step) {
    for (var i = 0; i < N; i++) {
      if (!num[i]) continue;
      var start = dir === 'A' ? ((i % W === 0 || blk(i - 1)) && i % W + 1 < W && !blk(i + 1))
                              : ((i < W || blk(i - W)) && i + W < N && !blk(i + W));
      if (!start) continue;
      var cells = [], j = i;
      while (j < N && !blk(j)) { cells.push(j); if (dir === 'A') { if (j % W === W - 1) break; } j += step; }
      var clue = (dir === 'A' ? D.across : D.down)[num[i]] || '';
      var w = { dir: dir, num: num[i], cells: cells, clue: clue, idx: words.length };
      words.push(w); cells.forEach(function (k) { wordAt[dir][k] = w; });
    }
  }
  addWords('A', 1); addWords('D', W);   // order: all across, then all down

  /* ---------- state ---------- */
  var KEY = 'xw:' + D.id, SKEY = 'xw-settings';
  var st = { ch: [], pen: [], mark: [], t: 0, rev: false, done: false };
  for (var k = 0; k < N; k++) { st.ch[k] = ''; st.pen[k] = false; st.mark[k] = ''; }
  try { var sv = JSON.parse(localStorage.getItem(KEY) || 'null'); if (sv && sv.ch && sv.ch.length === N) st = sv; } catch (e) {}
  var set = { timer: 'show', typing: 'over', end: 'remain', tab: 'switch', arrow: 'move' };
  try { var ss = JSON.parse(localStorage.getItem(SKEY) || 'null'); if (ss) for (var q in set) if (ss[q]) set[q] = ss[q]; } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} }
  function saveSet() { try { localStorage.setItem(SKEY, JSON.stringify(set)); } catch (e) {} }

  var sel = -1, dir = 'A', pencil = false;
  for (var s0 = 0; s0 < N; s0++) if (!blk(s0)) { sel = s0; break; }
  if (!wordAt.A[sel]) dir = 'D';
  var cur = function () { return wordAt[dir][sel] || wordAt[dir === 'A' ? 'D' : 'A'][sel]; };

  /* ---------- build the board ---------- */
  var gridEl = $('xw-grid'), cellEls = [];
  gridEl.style.setProperty('--xw-w', W);
  for (var b = 0; b < N; b++) {
    var d = document.createElement('div'); d.className = 'xw__c' + (blk(b) ? ' is-block' : ''); d.dataset.i = b;
    if (!blk(b)) {
      if (num[b]) { var sn = document.createElement('span'); sn.className = 'n'; sn.textContent = num[b]; d.appendChild(sn); }
      var sl = document.createElement('span'); sl.className = 'l'; d.appendChild(sl);
    }
    cellEls.push(d); gridEl.appendChild(d);
  }
  var wrapEl = $('xw-wrap'), inp = $('xw-in'), msg = $('xw-msg');
  var barNum = $('xw-barnum'), barClue = $('xw-barclue');

  var lists = { A: $('xw-across'), D: $('xw-down') }, liEls = [];
  words.forEach(function (w) {
    var li = document.createElement('li'); li.dataset.w = w.idx;
    li.innerHTML = '<b>' + w.num + '</b><span></span>'; li.lastChild.textContent = w.clue;
    lists[w.dir].appendChild(li); liEls[w.idx] = li;
  });

  /* ---------- rendering ---------- */
  function filled(w) { return w.cells.every(function (i) { return st.ch[i]; }); }
  function scrollTo(li) {
    var ol = li.parentNode, top = li.offsetTop - ol.offsetTop;
    if (top < ol.scrollTop || top + li.offsetHeight > ol.scrollTop + ol.clientHeight) ol.scrollTop = Math.max(0, top - ol.clientHeight / 2 + li.offsetHeight / 2);
  }
  function render() {
    var w = cur(), inWord = {}, cross = wordAt[w.dir === 'A' ? 'D' : 'A'][sel];
    w.cells.forEach(function (i) { inWord[i] = 1; });
    for (var i = 0; i < N; i++) {
      if (blk(i)) continue;
      var el = cellEls[i], m = st.mark[i];
      el.className = 'xw__c' + (inWord[i] ? ' is-word' : '') + (i === sel ? ' is-sel' : '') + (st.pen[i] && st.ch[i] ? ' is-pencil' : '') + (m === 'x' ? ' is-wrong' : '') + (m === 'r' ? ' is-rev' : '');
      el.lastChild.textContent = st.ch[i];
    }
    words.forEach(function (x) {
      var li = liEls[x.idx];
      li.className = (x === w ? 'is-active' : '') + (x === cross ? ' is-cross' : '') + (filled(x) ? ' is-done' : '');
    });
    scrollTo(liEls[w.idx]); if (cross) scrollTo(liEls[cross.idx]);
    barNum.textContent = w.num + ' ' + (w.dir === 'A' ? 'Across' : 'Down'); barClue.textContent = w.clue;
  }
  var pending = null;
  var stage = $('xw'), fbtn = $('xw-full'), isFull = false;
  function fit() {
    if (!isFull) { stage.style.removeProperty('--xw-board'); return; }
    var narrow = window.innerWidth <= 860;
    if (narrow) { stage.style.removeProperty('--xw-board'); return; }
    var used = stage.querySelector('.xw__tools').offsetHeight + stage.querySelector('.xw__bar').offsetHeight + msg.offsetHeight + 24 + 14 + 10 + 32;
    var side = Math.max(260, Math.min(window.innerHeight - used, window.innerWidth - 340));
    stage.style.setProperty('--xw-board', side + 'px');
  }
  function sizeLists() { fit(); $('xw-lists').style.setProperty('--xw-h', wrapEl.offsetHeight + 'px'); }
  window.addEventListener('resize', sizeLists);
  function setFull(on) {
    isFull = on; stage.classList.toggle('is-full', on); document.body.classList.toggle('xw-lock', on);
    fbtn.setAttribute('aria-pressed', on ? 'true' : 'false'); fbtn.title = on ? 'Exit fullscreen' : 'Fullscreen';
    sizeLists(); setTimeout(sizeLists, 60);
  }
  fbtn.addEventListener('click', function () {
    if (!isFull) { setFull(true); if (stage.requestFullscreen) stage.requestFullscreen().catch(function () {}); }
    else { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen(); setFull(false); }
    focusIn();
  });
  document.addEventListener('fullscreenchange', function () { if (!document.fullscreenElement && isFull) setFull(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isFull && pop.hidden && !pending) setFull(false); });

  /* ---------- movement ---------- */
  function go(i) { sel = i; if (!wordAt[dir][i]) dir = dir === 'A' ? 'D' : 'A'; render(); }
  function firstOpen(w) { for (var j = 0; j < w.cells.length; j++) if (!st.ch[w.cells[j]]) return w.cells[j]; return w.cells[0]; }
  function pick(w, openOnly) { dir = w.dir; sel = openOnly ? firstOpen(w) : w.cells[0]; render(); }
  function stepWord(delta) { var w = cur(), j = (w.idx + delta + words.length) % words.length; pick(words[j], true); }
  function nextIncomplete(from) {
    for (var s = 1; s <= words.length; s++) { var w = words[(from.idx + s) % words.length]; if (!filled(w)) return w; }
    return null;
  }
  function endOfWord() {
    var w = cur();
    if (set.end === 'remain') return;
    if (set.end === 'next') { pick(words[(w.idx + 1) % words.length], set.typing === 'jump'); return; }
    var nx = nextIncomplete(w); if (nx) pick(nx, true);
  }
  function advance() {
    var w = cur(), p = w.cells.indexOf(sel), j;
    if (set.typing === 'jump') {
      for (j = p + 1; j < w.cells.length; j++) if (!st.ch[w.cells[j]]) { sel = w.cells[j]; render(); return; }
      endOfWord(); return;
    }
    if (p < w.cells.length - 1) { sel = w.cells[p + 1]; render(); } else endOfWord();
  }
  function flip() { var o = dir === 'A' ? 'D' : 'A'; if (wordAt[o][sel]) dir = o; render(); }
  function arrow(dr, dc) {
    var want = dr ? 'D' : 'A';
    if (want !== dir && wordAt[want][sel] && set.arrow === 'pause') { dir = want; render(); return; }
    if (set.arrow === 'move' && wordAt[want][sel]) dir = want;
    var r = Math.floor(sel / W) + dr, c = sel % W + dc;
    while (r >= 0 && c >= 0 && r < H && c < W) { var j = r * W + c; if (!blk(j)) { sel = j; if (!wordAt[dir][j]) dir = want; render(); return; } r += dr; c += dc; }
    render();
  }
  function tabKey(back) {
    if (set.tab === 'switch') { flip(); return; }
    if (set.tab === 'next' || back) { stepWord(back ? -1 : 1); return; }
    var nx = nextIncomplete(cur()); if (nx) pick(nx, true);
  }

  /* ---------- typing ---------- */
  var clock;
  function say(t, cls) { msg.textContent = t; msg.className = 'xw__msg' + (cls ? ' ' + cls : ''); }
  function put(i, ch, isPencil) { st.ch[i] = ch; st.pen[i] = ch ? isPencil : false; st.mark[i] = ''; }
  function type(ch) {
    if (st.done) return;
    begin(); put(sel, ch, pencil); say(''); save(); advance(); render(); finishCheck();
  }
  function back() {
    if (st.done) return;
    if (st.ch[sel]) { put(sel, '', false); }
    else { var w = cur(), p = w.cells.indexOf(sel); if (p > 0) { sel = w.cells[p - 1]; put(sel, '', false); } }
    save(); render();
  }
  function finishCheck() {
    for (var i = 0; i < N; i++) if (!blk(i) && st.ch[i] !== sol.charAt(i)) return;
    st.done = true; save(); clearInterval(clock); clock = null;
    say('Solved in ' + fmt(st.t) + (st.rev ? ' (with reveals).' : '!') , 'is-win');
  }

  inp.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key;
    if (k.length === 1 && /[a-z]/i.test(k)) { type(k.toUpperCase()); e.preventDefault(); return; }
    var handled = true;
    switch (k) {
      case 'ArrowLeft': arrow(0, -1); break; case 'ArrowRight': arrow(0, 1); break;
      case 'ArrowUp': arrow(-1, 0); break; case 'ArrowDown': arrow(1, 0); break;
      case 'Backspace': back(); break;
      case 'Delete': if (!st.done) { put(sel, '', false); save(); render(); } break;
      case 'Tab': case 'Enter': tabKey(e.shiftKey); break;
      case ' ': flip(); break;
      default: handled = false;
    }
    if (handled) e.preventDefault();
  });
  inp.addEventListener('beforeinput', function (e) { if (e.inputType === 'deleteContentBackward') { back(); e.preventDefault(); } });
  inp.addEventListener('input', function () { var v = inp.value; inp.value = ''; var ch = v.slice(-1); if (/[a-z]/i.test(ch)) type(ch.toUpperCase()); });
  function focusIn() { try { inp.focus({ preventScroll: true }); } catch (e) { inp.focus(); } }

  gridEl.addEventListener('click', function (e) {
    var t = e.target.closest('.xw__c'); if (!t || t.classList.contains('is-block')) return;
    var i = +t.dataset.i; begin();
    if (i === sel) { var o = dir === 'A' ? 'D' : 'A'; if (wordAt[o][i]) dir = o; render(); }
    else go(i);
    focusIn();
  });
  [lists.A, lists.D].forEach(function (ol) { ol.addEventListener('click', function (e) {
    var li = e.target.closest('li'); if (!li) return; begin(); pick(words[+li.dataset.w], true); focusIn();
  }); });
  $('xw-prev').addEventListener('click', function () { stepWord(-1); focusIn(); });
  $('xw-next').addEventListener('click', function () { stepWord(1); focusIn(); });

  /* ---------- pencil ---------- */
  var pbtn = $('xw-pencil');
  pbtn.addEventListener('click', function () { pencil = !pencil; pbtn.setAttribute('aria-pressed', pencil ? 'true' : 'false'); focusIn(); });

  /* ---------- check / reveal ---------- */
  function targets(scope) {
    if (scope === 'sq') return [sel];
    if (scope === 'word') return cur().cells;
    var a = []; for (var i = 0; i < N; i++) if (!blk(i)) a.push(i); return a;
  }
  function doCheck(scope) {
    if (st.done) return; var bad = 0, any = 0;
    targets(scope).forEach(function (i) { if (!st.ch[i]) return; any++; if (st.ch[i] !== sol.charAt(i)) { st.mark[i] = 'x'; bad++; } else if (st.mark[i] === 'x') st.mark[i] = ''; });
    save(); render();
    if (!any) say('Nothing to check yet.'); else if (bad) say(bad + (bad === 1 ? ' square is' : ' squares are') + ' incorrect.', 'is-bad'); else say('All correct so far.');
  }
  function doReveal(scope) {
    if (st.done) return;
    targets(scope).forEach(function (i) { if (st.ch[i] !== sol.charAt(i) || st.mark[i] !== 'r') { st.ch[i] = sol.charAt(i); st.pen[i] = false; st.mark[i] = 'r'; } });
    st.rev = true; save(); render(); say(''); finishCheck();
  }
  var cbox = $('xw-confirm'), minis = [].slice.call(document.querySelectorAll('.xw__mini'));
  var actions = { 'xw-check-sq': ['sq', doCheck], 'xw-check-word': ['word', doCheck], 'xw-check-all': ['all', doCheck],
                  'xw-rev-sq': ['sq', doReveal], 'xw-rev-word': ['word', doReveal], 'xw-rev-all': ['all', doReveal] };
  function cancelPending() { pending = null; cbox.hidden = true; minis.forEach(function (m) { m.classList.remove('is-pending'); }); }
  minis.forEach(function (b) {
    b.addEventListener('click', function () {
      cancelPending(); pending = actions[b.id]; b.classList.add('is-pending'); cbox.hidden = false;
      cbox.className = 'xw__confirm ' + (b.classList.contains('xw__mini--check') ? 'is-check' : 'is-reveal');
      $('xw-yes').focus();
    });
  });
  $('xw-yes').addEventListener('click', function () { var a = pending; cancelPending(); if (a) a[1](a[0]); focusIn(); });
  $('xw-cancel').addEventListener('click', function () { cancelPending(); focusIn(); });
  document.addEventListener('click', function (e) { if (pending && !cbox.contains(e.target) && !e.target.closest('.xw__mini')) cancelPending(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && pending) { cancelPending(); focusIn(); } });

  /* ---------- reset ---------- */
  var rbtn = $('xw-reset'), rTimer;
  rbtn.addEventListener('click', function () {
    if (rbtn.dataset.sure !== '1') { rbtn.dataset.sure = '1'; rbtn.textContent = 'Click again to clear'; rTimer = setTimeout(function () { rbtn.dataset.sure = ''; rbtn.textContent = 'Reset'; }, 3000); return; }
    clearTimeout(rTimer); rbtn.dataset.sure = ''; rbtn.textContent = 'Reset';
    for (var i = 0; i < N; i++) { st.ch[i] = ''; st.pen[i] = false; st.mark[i] = ''; }
    st.t = 0; st.rev = false; st.done = false; save(); say(''); render(); startClock(); focusIn();
  });

  /* ---------- timer ---------- */
  var timerEl = $('xw-timer');
  function fmt(t) { var h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60; return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (s < 10 ? '0' : '') + s; }
  function tick() { if (document.hidden || st.done) return; st.t++; timerEl.textContent = fmt(st.t); if (st.t % 5 === 0) save(); }
  function startClock() { clearInterval(clock); clock = null; timerEl.textContent = fmt(st.t); }
  function begin() { if (!clock && !st.done) clock = setInterval(tick, 1000); }
  document.addEventListener('visibilitychange', save);
  window.addEventListener('pagehide', save);

  /* ---------- settings ---------- */
  var gear = $('xw-gear'), pop = $('xw-pop');
  function applySet() {
    timerEl.hidden = set.timer === 'hide';
    [].forEach.call(pop.querySelectorAll('.xw__opt'), function (b) { b.setAttribute('aria-checked', set[b.parentNode.dataset.key] === b.dataset.v ? 'true' : 'false'); });
  }
  gear.addEventListener('click', function () { var open = pop.hidden; pop.hidden = !open; gear.setAttribute('aria-expanded', open ? 'true' : 'false'); if (!open) focusIn(); });
  pop.addEventListener('click', function (e) {
    var b = e.target.closest('.xw__opt'); if (!b) return;
    set[b.parentNode.dataset.key] = b.dataset.v; saveSet(); applySet(); focusIn();
  });
  document.addEventListener('click', function (e) { if (!pop.hidden && !pop.contains(e.target) && !gear.contains(e.target)) { pop.hidden = true; gear.setAttribute('aria-expanded', 'false'); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !pop.hidden) { pop.hidden = true; gear.setAttribute('aria-expanded', 'false'); gear.focus(); } });

  /* ---------- go ---------- */
  applySet(); render(); startClock(); sizeLists();
  if (st.done) say('Solved in ' + fmt(st.t) + (st.rev ? ' (with reveals).' : '!'), 'is-win');
  if (window.matchMedia && matchMedia('(pointer: fine)').matches) focusIn();
  window.addEventListener('load', sizeLists);
})();
