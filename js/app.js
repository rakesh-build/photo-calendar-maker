/* App shell: template picker, year / week / format controls, photo slots, live preview, downloads. */
(function () {
  'use strict';
  var CM = window.CalendarMaker;
  var $ = function (id) { return document.getElementById(id); };

  var DEFAULTS = { templateId: 'watercolor-girl', year: 2027, weekStart: 0, format: 'phone', paper: 'A3', placeholders: true, title: '', toolbarMin: false, toolbarPos: null, pillPos: null, opts: {}, exportPages: 'all' };
  var state = {};
  var photos = {};          /* "templateId/slotId" -> { blob, url, w, h, zoom, px, py, name } */
  var selected = null;
  var curPage = 0;          /* page on screen for multi-page templates (Month per Page) */
  var MAX_EDGE = 1800;

  /* ---------- helpers ---------- */
  function tpl() { return CM.templates.get(state.templateId); }
  function pkey(slotId) { return state.templateId + '/' + slotId; }
  function slotDef(id) { var t = tpl(); for (var i = 0; i < t.slots.length; i++) if (t.slots[i].id === id) return t.slots[i]; return null; }
  function pageCount() { return tpl().pages || 1; }
  function pageOfSlot(id) { var s = slotDef(id); return s && s.page != null ? s.page : null; }
  function goToSlotPage(id) { var pg = pageOfSlot(id); if (pg != null) curPage = pg; }
  function setStatus(msg) { $('status').textContent = msg || ''; }
  function clampYear(y) { y = parseInt(y, 10); if (isNaN(y)) return DEFAULTS.year; return Math.max(CM.cal.MIN_YEAR, Math.min(CM.cal.MAX_YEAR, y)); }

  function currentPhotos() {
    var out = {};
    tpl().slots.forEach(function (s) {
      var p = photos[pkey(s.id)];
      if (p) out[s.id] = { href: p.url, blob: p.blob, w: p.w, h: p.h, zoom: p.zoom, px: p.px, py: p.py };
    });
    return out;
  }

  var saveTimer = null;
  function saveSettings() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { CM.store.putSettings(JSON.parse(JSON.stringify(state))); }, 150);
  }
  var photoTimers = {};
  function savePhoto(key) {
    clearTimeout(photoTimers[key]);
    photoTimers[key] = setTimeout(function () {
      var p = photos[key];
      if (p) CM.store.putPhoto(key, { blob: p.blob, w: p.w, h: p.h, zoom: p.zoom, px: p.px, py: p.py, name: p.name });
    }, 200);
  }

  function savePhotoNow(key) {
    clearTimeout(photoTimers[key]);
    var p = photos[key];
    if (p) CM.store.putPhoto(key, { blob: p.blob, w: p.w, h: p.h, zoom: p.zoom, px: p.px, py: p.py, name: p.name });
  }

  /* ---------- rendering ---------- */
  var rafId = 0;
  function renderSoon() {
    if (rafId) return;
    rafId = requestAnimationFrame(function () { rafId = 0; renderNow(); });
  }
  function renderNow() {
    var t = tpl();
    if (!t || t.status === 'soon') return;
    var fmt = CM.formats[state.format];
    document.documentElement.style.setProperty('--ratio', (fmt.W / fmt.H).toFixed(5));
    $('preview').innerHTML = CM.render.buildSvg(t, state, {
      format: state.format, idPrefix: 'pv-', interactive: true, selected: selected,
      photos: currentPhotos(), showPlaceholders: state.placeholders, embedFonts: false, page: curPage
    });
    renderPager();
    positionHandle();
    positionToolbar();
    miniSoon();
  }

  /* ---------- phone: sticky thumbnail of the calendar, tap to scroll to the preview ---------- */
  var miniRaf = 0;
  function miniSoon() {
    if (miniRaf) return;
    miniRaf = requestAnimationFrame(function () { miniRaf = 0; renderMini(); });
  }
  /* shown only on phones, and only while less than half of the big preview is on screen */
  function placeMini() {
    var m = $('mini'), tb = $('toolbar'), toast = $('toast');
    if (desktopMQ.matches) { m.hidden = true; return; }
    var bar = tb.hidden ? downloadBarHeight() : tb.offsetHeight;
    var r = $('preview').getBoundingClientRect();
    var seen = Math.min(r.bottom, window.innerHeight - bar) - Math.max(r.top, 0);
    m.hidden = seen >= r.height / 2;
    /* floats just above the download bar, or above the photo tools sheet when that is open */
    m.style.bottom = (bar + 10 + (toast.hidden ? 0 : toast.offsetHeight + 10)) + 'px';
  }
  function renderMini() {
    var t = tpl();
    if (!t || t.status === 'soon') return;
    placeMini();
    if (desktopMQ.matches) { $('mini-art').innerHTML = ''; return; }
    /* own id prefix, so gradients and clips do not clash with the big preview */
    $('mini-art').innerHTML = CM.render.buildSvg(t, state, {
      format: state.format, idPrefix: 'mini-', interactive: false, selected: null,
      photos: currentPhotos(), showPlaceholders: state.placeholders, embedFonts: false, page: curPage
    });
  }
  function bindMini() {
    $('mini').addEventListener('click', function () {
      var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      $('stage').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
    });
    window.addEventListener('scroll', placeMini, { passive: true });
    window.addEventListener('resize', miniSoon);
    /* the bottom sheet, the toast and the panels change height without a render */
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(placeMini);
      [document.body, $('toolbar'), $('toast'), $('download')].forEach(function (el) { ro.observe(el); });
    }
  }

  function renderTemplates() {
    var box = $('templates');
    box.innerHTML = '';
    CM.templates.all().forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button';
      var soon = t.status === 'soon';
      b.className = 'tcard' + (soon ? ' soon' : '');
      b.setAttribute('aria-pressed', String(!soon && t.id === state.templateId));
      if (soon) { b.disabled = true; b.setAttribute('aria-disabled', 'true'); }
      b.title = t.blurb || '';
      b.innerHTML = '<img class="thumb" src="thumbs/' + t.id + '.jpg" alt="" width="180" height="320"><span class="head"><strong></strong>' + (soon ? '<span class="badge">Coming soon</span>' : '') + '</span><span class="b"></span>';
      b.querySelector('strong').textContent = t.name;
      b.querySelector('.b').textContent = t.blurb || '';
      b.addEventListener('click', function () {
        if (soon || t.id === state.templateId) return;
        state.templateId = t.id; selected = null; curPage = 0; saveSettings(); renderAll();
      });
      box.appendChild(b);
    });
  }

  function renderSlots() {
    var t = tpl(), box = $('slots'), n = 0;
    box.innerHTML = '';
    t.slots.forEach(function (s) {
      var p = photos[pkey(s.id)];
      if (p) n++;
      var big = !!s.big || s.id === 'center';
      var cell = document.createElement('div');
      cell.className = 'slot-cell' + (big ? ' center' : '') + (t.slots.length === 1 ? ' solo' : '');
      var b = document.createElement('button');
      b.type = 'button';
      b.dataset.slot = s.id;
      b.className = 'slot' + (big ? ' center' : '') + (p ? ' filled' : '') + (selected === s.id ? ' selected' : '');
      b.setAttribute('aria-label', s.label + (p ? ' (photo added)' : ' (empty)'));
      if (p) b.style.backgroundImage = 'url("' + p.url + '")';
      b.innerHTML = (p ? '' : '<span class="plus" aria-hidden="true">+</span>') + '<span class="n"></span>';
      b.querySelector('.n').textContent = s.label;
      b.addEventListener('click', function () { selectSlot(s.id, true); });
      bindDrop(b, s.id);
      if (p && t.slots.length > 1) bindSlotDrag(cell, s.id);
      if (p && t.slots.length > 1) b.title = 'Drag onto another slot to move or swap';
      cell.appendChild(b);
      if (p) {
        var x = document.createElement('button');
        x.type = 'button';
        x.className = 'slot-x';
        x.dataset.remove = s.id;
        x.setAttribute('aria-label', 'Remove ' + s.label + ' photo');
        x.title = 'Remove photo';
        x.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
        x.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); removeWithUndo(s.id); });
        cell.appendChild(x);
      }
      box.appendChild(cell);
    });
    $('photo-count').textContent = n + ' of ' + t.slots.length;
  }

  /* ---------- photo toolbar: docked top right or dragged anywhere (desktop), bottom bar (phone) ---------- */
  var desktopMQ = window.matchMedia('(min-width: 960px)');
  var ICON = {
    up: '<svg class="tb-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 10l5-5 5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    down: '<svg class="tb-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    grip: '<svg class="tb-grip-ico" viewBox="0 0 10 16" aria-hidden="true"><g fill="currentColor"><circle cx="2.5" cy="3" r="1.4"/><circle cx="7.5" cy="3" r="1.4"/><circle cx="2.5" cy="8" r="1.4"/><circle cx="7.5" cy="8" r="1.4"/><circle cx="2.5" cy="13" r="1.4"/><circle cx="7.5" cy="13" r="1.4"/></g></svg>',
    dock: '<svg class="tb-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3h10v10H3z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8.5 3h4.5v4.5H8.5z" fill="currentColor"/></svg>',
    minus: '<svg class="tb-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8h9" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    plus: '<svg class="tb-ico" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8h9M8 3.5v9" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>'
  };
  function effZoom(id) {
    var p = photos[pkey(id)], img = imgEl(id);
    if (!p) return 1;
    return img ? CM.svg.coverGeom(boxOf(img), p).zoomEff : p.zoom;
  }
  function renderEditor() {
    var box = $('toolbar');
    if (!selected || !slotDef(selected)) {
      box.hidden = true; box.innerHTML = '';
      document.body.classList.remove('has-sheet');
      document.body.style.paddingBottom = '';
      return;
    }
    var s = slotDef(selected), p = photos[pkey(selected)];
    box.classList.toggle('min', !!state.toolbarMin);
    if (state.toolbarMin) {
      box.innerHTML = '<button type="button" class="tb-pill" id="tb-expand" aria-expanded="false" title="Drag to move, click to show photo tools">' +
        '<span class="tb-grip" aria-hidden="true">' + ICON.grip + '</span>' +
        '<span class="tb-pill-name"></span><span class="tb-pill-zoom" id="tb-pill-zoom"></span>' + ICON.up + '</button>';
      box.hidden = false;
      box.setAttribute('aria-label', 'Photo tools for ' + s.label + ' (minimized)');
      box.querySelector('.tb-pill-name').textContent = s.label;
      $('tb-pill-zoom').textContent = p ? Math.round(effZoom(selected) * 100) + '%' : 'empty';
      $('tb-expand').addEventListener('click', function () {
        if (dragJustEnded) { dragJustEnded = false; return; }
        setToolbarMin(false);
      });
      bindToolbarDrag($('tb-expand'), 'pillPos');
      positionToolbar();
      return;
    }
    var html = '<div class="tb-head" id="tb-head" title="Drag to move. Double-click to dock top right.">' +
      '<span class="tb-grip" aria-hidden="true">' + ICON.grip + '</span><strong class="tb-title"></strong><span class="tb-head-btns">' +
      '<button type="button" class="tb-icon tb-dock" id="tb-dock" aria-label="Dock photo tools top right" title="Dock top right">' + ICON.dock + '</button>' +
      '<button type="button" class="tb-icon" id="tb-min" aria-label="Minimize photo tools" title="Minimize">' + ICON.down + '</button>' +
      '<button type="button" class="tb-icon tb-close" id="tb-close" aria-label="Close photo tools" title="Close">&times;</button></span></div>';
    if (p) {
      html += '<p class="tb-tip">Drag the photo to move it. Scroll or pinch to zoom. Double-click to reset.</p>';
      html += '<div class="sl sl-zoom"><label for="sl-zoom">Zoom</label>' +
        '<button type="button" class="tb-step" id="zoom-out" aria-label="Zoom out" title="Zoom out">' + ICON.minus + '</button>' +
        '<input id="sl-zoom" type="range" min="100" max="300" step="1" value="' + Math.round(p.zoom * 100) + '">' +
        '<button type="button" class="tb-step" id="zoom-in" aria-label="Zoom in" title="Zoom in">' + ICON.plus + '</button>' +
        '<output id="out-zoom">' + Math.round(p.zoom * 100) + '%</output></div>';
      html += slider('px', 'Left / right', -100, 100, 1, Math.round(p.px * 100), '');
      html += slider('py', 'Up / down', -100, 100, 1, Math.round(p.py * 100), '');
      html += '<p class="tb-note" id="tb-note" hidden></p>';
    } else {
      html += '<p class="tb-tip">No photo yet. Choose a file or drag one onto the slot.</p>';
    }
    html += '<div class="tb-btns"><button type="button" class="btn sm" id="ed-pick"' + (p ? ' aria-label="Replace photo"' : '') + '>' + (p ? 'Replace' : 'Choose photo') + '</button>';
    if (p) html += '<button type="button" class="btn sm" id="ed-reset" aria-label="Reset zoom and position">Reset</button><button type="button" class="btn sm ghost" id="ed-remove" aria-label="Remove photo">Remove</button>';
    if (p && tpl().slots.length > 1) html += '<select id="ed-move" class="tb-move" aria-label="Move to another slot" title="Move to another slot"></select>';
    html += '</div>';
    box.innerHTML = html;
    box.hidden = false;
    box.setAttribute('aria-label', 'Photo tools for ' + s.label);
    box.querySelector('.tb-title').textContent = s.label;
    fillMoveSelect();
    $('tb-close').addEventListener('click', deselect);
    $('tb-min').addEventListener('click', function () { setToolbarMin(true); });
    $('tb-dock').addEventListener('click', dockToolbar);
    $('tb-head').addEventListener('dblclick', function (e) { if (!e.target.closest('button')) dockToolbar(); });
    bindToolbarDrag($('tb-head'), 'toolbarPos');
    $('ed-pick').addEventListener('click', function () { openPicker(selected); });
    if (p) {
      ['zoom', 'px', 'py'].forEach(function (k) {
        var inp = $('sl-' + k);
        inp.addEventListener('input', function () {
          var v = parseInt(inp.value, 10) / 100;
          var t = {}; t[k] = v;
          setTransform(selected, t, { fromSlider: true });
        });
        inp.addEventListener('change', function () { savePhotoNow(pkey(selected)); });
      });
      function step(d) {
        var q = photos[pkey(selected)];
        if (q) setTransform(selected, { zoom: Math.round((q.zoom + d) * 10) / 10 }, { save: 'now' });
      }
      $('zoom-out').addEventListener('click', function () { step(-0.1); });
      $('zoom-in').addEventListener('click', function () { step(0.1); });
      $('ed-reset').addEventListener('click', function () { setTransform(selected, { zoom: 1, px: 0, py: 0 }, { save: 'now' }); });
      $('ed-remove').addEventListener('click', function () { removePhoto(selected); });
    }
    positionToolbar();
    syncSliders();
  }
  function fillMoveSelect() {
    var sel = $('ed-move');
    if (!sel) return;
    var from = selected;
    sel.appendChild(new Option('Move to', ''));
    tpl().slots.forEach(function (s) {
      if (s.id !== from) sel.appendChild(new Option(s.label + (photos[pkey(s.id)] ? ' (swap)' : ''), s.id));
    });
    sel.addEventListener('change', function () { if (sel.value) movePhoto(from, sel.value); });
  }
  function slider(k, label, min, max, step, val, unit) {
    return '<div class="sl"><label for="sl-' + k + '">' + label + '</label><input id="sl-' + k + '" type="range" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '"><output id="out-' + k + '">' + val + unit + '</output></div>';
  }
  /* Update slider positions, pill zoom and the auto zoom note from the photo state without rebuilding */
  function syncSliders(exceptKey) {
    var p = selected && photos[pkey(selected)];
    var ez = p ? effZoom(selected) : 1;
    if (p && $('tb-pill-zoom')) $('tb-pill-zoom').textContent = Math.round(ez * 100) + '%';
    if (!p || !$('sl-zoom')) return;
    var vals = { zoom: Math.round(p.zoom * 100), px: Math.round(p.px * 100), py: Math.round(p.py * 100) };
    Object.keys(vals).forEach(function (k) {
      if (k !== exceptKey) $('sl-' + k).value = vals[k];
      $('out-' + k).textContent = vals[k] + (k === 'zoom' ? '%' : '');
    });
    $('zoom-out').disabled = p.zoom <= 1.0001;
    $('zoom-in').disabled = p.zoom >= 2.9999;
    var note = $('tb-note');
    if (ez > p.zoom + 0.005) {
      note.hidden = false;
      note.textContent = 'Auto zoom ' + Math.round(ez * 100) + '% to make room to move. Center the slider to undo.';
    } else {
      note.hidden = true;
    }
  }
  function setToolbarMin(min) {
    state.toolbarMin = !!min;
    saveSettings();
    renderEditor();
    resetPanePad();
    ensureSlotVisible();
    var f = $(min ? 'tb-expand' : 'tb-min');
    if (f) f.focus();
  }
  function dockToolbar() {
    state.toolbarPos = null;
    state.pillPos = null;
    saveSettings();
    positionToolbar();
    resetPanePad();
    ensureSlotVisible();
  }

  /* Drag the toolbar (by its header) or the minimized pill anywhere in the viewport (desktop only) */
  var dragJustEnded = false;
  function bindToolbarDrag(handle, key) {
    var start = null;
    handle.addEventListener('pointerdown', function (e) {
      if (!desktopMQ.matches || e.button > 0) return;
      if (key === 'toolbarPos' && e.target.closest('button')) return;   /* header buttons stay buttons */
      var r = $('toolbar').getBoundingClientRect();
      start = { id: e.pointerId, x: e.clientX, y: e.clientY, left: r.left, top: r.top, moved: false };
      try { handle.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
      if (key === 'toolbarPos') e.preventDefault();      /* no text selection, no focus jump */
      e.stopPropagation();
    });
    handle.addEventListener('pointermove', function (e) {
      if (!start || e.pointerId !== start.id) return;
      var dx = e.clientX - start.x, dy = e.clientY - start.y;
      if (!start.moved && Math.abs(dx) + Math.abs(dy) < 4) return;
      start.moved = true;
      e.preventDefault();
      $('toolbar').classList.add('moving');
      state[key] = { x: Math.round(start.left + dx), y: Math.round(start.top + dy) };
      positionToolbar();
    });
    function end(e) {
      if (!start || e.pointerId !== start.id) return;
      try { handle.releasePointerCapture(e.pointerId); } catch (err) { /* released */ }
      $('toolbar').classList.remove('moving');
      if (start.moved) {
        var r = $('toolbar').getBoundingClientRect();   /* save the clamped spot */
        state[key] = { x: Math.round(r.left), y: Math.round(r.top) };
        saveSettings();
        dragJustEnded = key === 'pillPos';
        setTimeout(function () { dragJustEnded = false; }, 400);
      }
      start = null;
    }
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
  }

  /* Desktop: at the saved spot (clamped inside the viewport) or docked top right of the preview column.
     Phone: fixed bottom bar (CSS), the page gets bottom padding so nothing hides behind it. */
  function positionToolbar() {
    var tb = $('toolbar');
    if (tb.hidden) return;
    if (!desktopMQ.matches) {
      tb.dataset.mode = 'sheet';
      tb.style.left = ''; tb.style.top = ''; tb.style.maxHeight = '';
      tb.classList.remove('free');
      document.body.classList.add('has-sheet');
      document.body.style.paddingBottom = (tb.offsetHeight + 12) + 'px';
      return;
    }
    document.body.classList.remove('has-sheet');
    document.body.style.paddingBottom = '';
    var pos = state[state.toolbarMin ? 'pillPos' : 'toolbarPos'];
    var iw = document.documentElement.clientWidth, ih = window.innerHeight, m = 8;
    if (pos) {
      tb.dataset.mode = 'free';
      tb.classList.add('free');
      tb.style.maxHeight = (ih - 2 * m) + 'px';
      var tw = tb.offsetWidth, th = tb.offsetHeight;
      tb.style.left = Math.round(Math.max(m, Math.min(iw - tw - m, pos.x))) + 'px';
      tb.style.top = Math.round(Math.max(m, Math.min(ih - th - m, pos.y))) + 'px';
      return;
    }
    tb.dataset.mode = 'dock';
    tb.classList.remove('free');
    var stage = $('stage').getBoundingClientRect();
    var pane = $('preview-pane').getBoundingClientRect();
    var top = Math.max(12, pane.top) + 8;
    tb.style.top = Math.round(top) + 'px';
    var above = $('download').getBoundingClientRect().top - top - 8;   /* keep the download bar clear when the tools fit above it */
    tb.style.maxHeight = Math.max(120, above >= tb.scrollHeight + 2 ? above : ih - top - 12) + 'px';
    tb.style.left = Math.round(stage.right - 8 - tb.offsetWidth) + 'px';
  }

  /* Keep the selected slot visible and, when possible, not under the toolbar */
  function ensureSlotVisible(onlyIfCovered) {
    if (!selected) return;
    var hit = $('preview').querySelector('.cm-hit[data-slot="' + selected + '"]');
    if (!hit) return;
    var tb = $('toolbar');
    if (onlyIfCovered) {
      if (!desktopMQ.matches || tb.hidden) return;
      var c = hit.getBoundingClientRect(), t = tb.getBoundingClientRect();
      var mx = c.left + c.width / 2, my = c.top + Math.min(c.height / 2, 120);
      if (!(mx > t.left && mx < t.right && my > t.top && my < t.bottom)) return;
    }
    if (!desktopMQ.matches) {
      var r = hit.getBoundingClientRect();
      var bottom = window.innerHeight - (tb.hidden ? downloadBarHeight() : tb.offsetHeight) - 8;
      if (r.top >= 8 && r.bottom <= bottom) return;
      window.scrollBy(0, r.top + r.height / 2 - bottom / 2);
      return;
    }
    if (viewZoom <= 1) return;               /* the whole page is on screen */
    var pane = $('preview-pane');
    var pr = pane.getBoundingClientRect(), hr = hit.getBoundingClientRect();
    var tr = tb.hidden ? null : tb.getBoundingClientRect();
    var overlapX = tr && hr.right > tr.left - 6 && hr.left < tr.right + 6;
    var topLimit = overlapX ? Math.max(pr.top + 4, tr.bottom + 8) : pr.top + 4;
    var bottomLimit = pr.bottom - 4;
    var room = bottomLimit - topLimit;
    var delta = 0;
    var visible = Math.min(hr.bottom, bottomLimit) - Math.max(hr.top, topLimit);
    if (hr.height > room) { if (visible < Math.min(room, 240)) delta = hr.top - topLimit; }   /* tall slot: enough of it is on screen, else show its top */
    else if (hr.top < topLimit) delta = hr.top - topLimit;
    else if (hr.bottom > bottomLimit) delta = hr.bottom - bottomLimit;
    if (delta) pane.scrollTop += delta;
    /* top rows under the toolbar cannot scroll further: add room above the calendar */
    hr = hit.getBoundingClientRect();
    if (hr.height <= room && hr.top < topLimit - 1) {
      var pad = (parseFloat(pane.style.paddingTop) || 0) + (topLimit - hr.top);
      pane.style.paddingTop = Math.round(pad) + 'px';
      pane.scrollTop = 0;
    }
  }
  function resetPanePad() { $('preview-pane').style.paddingTop = ''; }
  function deselect() {
    selected = null;
    resetPanePad();
    renderSlots(); renderEditor();
    var hs = $('preview').querySelectorAll('.cm-hit.selected');
    Array.prototype.forEach.call(hs, function (h) { h.classList.remove('selected'); });
    positionHandle();
  }

  /* ---------- preview zoom: 100% shows the whole page, + and - scale it and the pane scrolls ---------- */
  var viewZoom = 1;
  function setViewZoom(z) {
    viewZoom = Math.max(1, Math.min(3, z));
    resetPanePad();
    applyViewZoom();
    var pane = $('preview-pane');
    if (viewZoom === 1) { pane.scrollTop = 0; pane.scrollLeft = 0; }
    positionToolbar(); ensureSlotVisible(); positionHandle();
  }
  function applyViewZoom() {
    var stage = $('stage');
    stage.style.setProperty('--pz', viewZoom);
    stage.classList.toggle('zoomed', viewZoom > 1);
    $('view-fit').textContent = Math.round(viewZoom * 100) + '%';
    $('view-out').disabled = viewZoom <= 1;
    $('view-in').disabled = viewZoom >= 3;
  }
  /* phones: the download bar is fixed to the bottom of the screen */
  function downloadBarHeight() { return desktopMQ.matches ? 0 : $('download').offsetHeight; }

  /* ---------- transform: one entry point for sliders, drag, wheel, pinch, keys ---------- */
  function clampT(p) {
    p.zoom = Math.max(1, Math.min(3, p.zoom));
    p.px = Math.max(-1, Math.min(1, p.px));
    p.py = Math.max(-1, Math.min(1, p.py));
  }
  function imgEl(id) { return $('preview').querySelector('image[data-slot="' + id + '"]'); }
  function boxOf(img) { return { x: +img.getAttribute('data-bx'), y: +img.getAttribute('data-by'), w: +img.getAttribute('data-bw'), h: +img.getAttribute('data-bh') }; }
  /* Move the <image> directly (no full re-render) so dragging stays smooth */
  function applyGeom(id) {
    var p = photos[pkey(id)], img = imgEl(id);
    if (!p) return;
    if (!img) { renderSoon(); return; }
    var g = CM.svg.coverGeom(boxOf(img), p);
    img.setAttribute('x', g.x.toFixed(2)); img.setAttribute('y', g.y.toFixed(2));
    img.setAttribute('width', g.dw.toFixed(2)); img.setAttribute('height', g.dh.toFixed(2));
    miniSoon();
  }
  function setTransform(id, t, opts) {
    opts = opts || {};
    var p = photos[pkey(id)];
    if (!p) return;
    if (t.zoom != null) p.zoom = t.zoom;
    if (t.px != null) p.px = t.px;
    if (t.py != null) p.py = t.py;
    clampT(p);
    applyGeom(id);
    if (id === selected) syncSliders(opts.fromSlider ? Object.keys(t)[0] : null);
    if (opts.save === 'now') savePhotoNow(pkey(id)); else savePhoto(pkey(id));
  }
  /* Zoom keeping the photo point under (sx, sy) (SVG units) fixed */
  function zoomAt(id, z, sx, sy) {
    var p = photos[pkey(id)], img = imgEl(id);
    if (!p) return;
    z = Math.max(1, Math.min(3, z));
    if (!img || sx == null) { setTransform(id, { zoom: z }); return; }
    var b = boxOf(img), g0 = CM.svg.coverGeom(b, p);
    var u = (sx - g0.x) / g0.dw, v = (sy - g0.y) / g0.dh;
    var g1 = CM.svg.coverGeom(b, { w: p.w, h: p.h, zoom: z, px: 0, py: 0 });
    var nx = sx - u * g1.dw, ny = sy - v * g1.dh;
    var px = (nx - b.x - (b.w - g1.dw) / 2) / g1.rx;
    var py = (ny - b.y - (b.h - g1.dh) / 2) / g1.ry;
    setTransform(id, { zoom: z, px: px, py: py });
  }
  function toSvg(clientX, clientY) {
    var svg = $('preview').querySelector('svg');
    if (!svg || !svg.getScreenCTM()) return null;
    var pt = new DOMPoint(clientX, clientY).matrixTransform(svg.getScreenCTM().inverse());
    return { x: pt.x, y: pt.y };
  }
  function svgUnitsPerPx() {
    var svg = $('preview').querySelector('svg');
    var vb = svg.viewBox.baseVal, r = svg.getBoundingClientRect();
    return Math.max(vb.width / r.width, vb.height / r.height);
  }

  /* template options (for example Look: Off-white / Black) */
  function renderOptions() {
    var t = tpl(), box = $('row-opts'), cur = CM.render.resolveOpts(t, state);
    box.innerHTML = '';
    (t.options || []).forEach(function (o) {
      var row = document.createElement('div');
      row.className = 'row';
      var lbl = document.createElement('span');
      lbl.className = 'lbl'; lbl.id = 'lbl-opt-' + o.id; lbl.textContent = o.label;
      var seg = document.createElement('div');
      seg.className = 'seg'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-labelledby', lbl.id); seg.dataset.opt = o.id;
      o.choices.forEach(function (c) {
        var b = document.createElement('button');
        b.type = 'button'; b.dataset.v = c.v; b.textContent = c.label;
        b.setAttribute('aria-pressed', String(cur[o.id] === c.v));
        b.addEventListener('click', function () {
          state.opts = state.opts || {};
          state.opts[t.id] = state.opts[t.id] || {};
          state.opts[t.id][o.id] = c.v;
          saveSettings(); renderOptions(); renderNow();
        });
        seg.appendChild(b);
      });
      row.appendChild(lbl); row.appendChild(seg);
      box.appendChild(row);
    });
  }

  /* page selector for multi-page templates */
  function renderPager() {
    var t = tpl(), pg = $('pager'), n = t.pages || 1;
    pg.hidden = n < 2;
    if (n < 2) return;
    var sel = $('pg-select');
    if (sel.dataset.tid !== t.id) {
      sel.innerHTML = '';
      for (var i = 0; i < n; i++) {
        var op = document.createElement('option');
        op.value = String(i); op.textContent = n === 12 ? CM.cal.MONTH_NAMES[i] : 'Page ' + (i + 1);
        sel.appendChild(op);
      }
      sel.dataset.tid = t.id;
    }
    sel.value = String(curPage);
    $('pg-prev').disabled = curPage <= 0;
    $('pg-next').disabled = curPage >= n - 1;
  }
  function setPage(p) {
    var n = pageCount();
    p = Math.max(0, Math.min(n - 1, p));
    if (p === curPage) return;
    curPage = p;
    if (selected && pageOfSlot(selected) !== curPage) { selected = null; resetPanePad(); }
    renderSlots(); renderEditor(); renderNow();
  }

  function renderControls() {
    $('year').value = state.year;
    $('title').value = state.title;
    $('title').placeholder = state.year + ' CALENDAR';
    $('placeholders').checked = !!state.placeholders;
    $('paper').value = state.paper;
    $('row-paper').hidden = state.format !== 'print';
    renderOptions();
    var multi = pageCount() > 1;
    $('row-export').hidden = !multi;
    Array.prototype.forEach.call($('seg-export').querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', String(state.exportPages === b.dataset.v)); });
    ['seg-week:weekStart', 'seg-format:format'].forEach(function (pair) {
      var parts = pair.split(':');
      Array.prototype.forEach.call($(parts[0]).querySelectorAll('button'), function (b) {
        b.setAttribute('aria-pressed', String(String(state[parts[1]]) === b.dataset.v));
      });
    });
    renderPanelSums();
  }

  /* ---------- accordion panels (Template, Year and layout, Photos) ---------- */
  /* Open or closed state is kept in localStorage so it is known before the first paint. */
  var PANEL_KEY = 'cm-panels';
  var PANEL_DEFAULTS = { template: true, settings: false, photos: true };
  function readPanels() {
    try { var v = JSON.parse(localStorage.getItem(PANEL_KEY)); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; }
  }
  function setPanel(sec, open, animate) {
    var btn = sec.querySelector('.acc-btn'), body = sec.querySelector('.acc-body');
    if (animate) {
      sec.classList.add('anim');
      clearTimeout(sec._animT);
      sec._animT = setTimeout(function () { sec.classList.remove('anim'); }, 320);
    }
    sec.classList.toggle('collapsed', !open);
    btn.setAttribute('aria-expanded', String(open));
    if (open) body.removeAttribute('inert'); else body.setAttribute('inert', '');
  }
  function initPanels() {
    var saved = readPanels();
    Array.prototype.forEach.call(document.querySelectorAll('.card.acc'), function (sec) {
      var name = sec.dataset.panel;
      setPanel(sec, typeof saved[name] === 'boolean' ? saved[name] : PANEL_DEFAULTS[name] !== false, false);
      sec.querySelector('.acc-btn').addEventListener('click', function () {
        var open = sec.classList.contains('collapsed');
        setPanel(sec, open, true);
        var all = readPanels(); all[name] = open;
        try { localStorage.setItem(PANEL_KEY, JSON.stringify(all)); } catch (e) { /* private mode: just not remembered */ }
        if (desktopMQ.matches) positionToolbar();
      });
    });
  }
  function renderPanelSums() {
    var t = tpl();
    $('sum-template').textContent = t ? t.name : '';
    $('sum-settings').textContent = state.year + ', ' + (state.weekStart === 1 ? 'Monday' : 'Sunday') + ' start, ' + (state.format === 'print' ? 'Print poster' : 'Phone 9:16');
  }

  function renderAll() { renderTemplates(); renderControls(); renderSlots(); renderEditor(); renderNow(); }

  /* ---------- photo handling ---------- */
  function selectSlot(id, openIfEmpty, noScroll) {
    var changed = selected !== id;
    if (pageOfSlot(id) != null && pageOfSlot(id) !== curPage) { curPage = pageOfSlot(id); changed = true; }
    if (changed) {
      selected = id;
      resetPanePad();
      renderSlots(); renderEditor(); renderNow();
    } else if ($('toolbar').hidden) {
      renderEditor();
    }
    positionToolbar();
    if (!noScroll) ensureSlotVisible();
    else if (changed) ensureSlotVisible(true);   /* picked on the preview: only move it if the toolbar now covers it */
    if (openIfEmpty && !photos[pkey(id)]) openPicker(id);
  }

  var pickerTarget = null;
  function openPicker(slotId) {
    pickerTarget = slotId;
    var inp = $('file-input');
    inp.value = '';
    inp.click();
  }

  function decode(file) {
    if (window.createImageBitmap) {
      return createImageBitmap(file, { imageOrientation: 'from-image' }).catch(function () { return createImageBitmap(file); });
    }
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('decode')); };
      img.src = url;
    });
  }

  /* HEIC / HEIF (iPhone photos). Safari reads them itself; other browsers need the local decoder in vendor/libheif,
     which is loaded only when such a file shows up. */
  var heifLib = null;
  function loadHeif() {
    if (!heifLib) {
      heifLib = new Promise(function (resolve, reject) {
        var el = document.createElement('script');
        el.src = 'vendor/libheif/libheif-bundle.js';
        el.onload = function () { resolve(window.libheif()); };
        el.onerror = function () { el.remove(); reject(new Error('decoder')); };
        document.head.appendChild(el);
      }).then(function (lib) {
        /* the module object has its own then(), so wrap it to stop the promise from unwrapping it forever */
        return lib.ready ? lib.ready.then(function () { return { lib: lib }; }) : { lib: lib };
      });
      heifLib.catch(function () { heifLib = null; });
    }
    return heifLib;
  }
  function isHeic(file) {   /* looks at the file itself, so a HEIC renamed to .jpg is also caught */
    return file.slice(4, 12).arrayBuffer().then(function (b) {
      return /^ftyp(heic|heix|heim|heis|hevc|hevx|mif1|msf1)$/.test(String.fromCharCode.apply(null, new Uint8Array(b)));
    });
  }
  function decodeHeic(file) {
    showNote('Converting HEIC photo, please wait...');
    return Promise.all([loadHeif(), file.arrayBuffer()]).then(function (r) {
      /* one short pause so the message is painted before the decoder keeps the page busy */
      return new Promise(function (resolve) { setTimeout(resolve, 50); }).then(function () {
        var images = new r[0].lib.HeifDecoder().decode(new Uint8Array(r[1]));
        if (!images || !images.length) throw new Error('decode');
        var img = images[0], c = document.createElement('canvas');
        c.width = img.get_width(); c.height = img.get_height();
        var g = c.getContext('2d'), data = g.createImageData(c.width, c.height);
        return new Promise(function (resolve, reject) {
          img.display(data, function (out) {
            images.forEach(function (i) { i.free(); });
            if (!out) return reject(new Error('decode'));
            g.putImageData(out, 0, 0);
            resolve(c);
          });
        });
      });
    });
  }
  function decodeAny(file) {
    return decode(file).catch(function (err) {
      return isHeic(file).then(function (yes) { if (!yes) throw err; return decodeHeic(file); });
    });
  }

  /* Downscale to MAX_EDGE and re-encode as JPEG so storage and export stay light */
  function processFile(file) {
    return decodeAny(file).then(function (bmp) {
      var w = bmp.width, h = bmp.height, s = Math.min(1, MAX_EDGE / Math.max(w, h));
      var cw = Math.max(1, Math.round(w * s)), ch = Math.max(1, Math.round(h * s));
      var c = document.createElement('canvas');
      c.width = cw; c.height = ch;
      var g = c.getContext('2d');
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, cw, ch);
      g.drawImage(bmp, 0, 0, cw, ch);
      if (bmp.close) bmp.close();
      return new Promise(function (resolve, reject) {
        c.toBlob(function (b) { b ? resolve({ blob: b, w: cw, h: ch }) : reject(new Error('encode')); }, 'image/jpeg', 0.9);
      });
    });
  }

  function putPhoto(slotId, res, name) {
    var key = pkey(slotId), old = photos[key];
    if (old) URL.revokeObjectURL(old.url);
    photos[key] = { blob: res.blob, url: URL.createObjectURL(res.blob), w: res.w, h: res.h, zoom: 1, px: 0, py: 0, name: name || '' };
    CM.store.putPhoto(key, { blob: res.blob, w: res.w, h: res.h, zoom: 1, px: 0, py: 0, name: name || '' });
  }

  function addFiles(files, startSlot) {
    var list = Array.prototype.filter.call(files, function (f) { return /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(f.name); });
    if (!list.length) { setStatus('That file is not an image.'); showNote('That file is not an image.', 6000); return Promise.resolve(); }
    var t = tpl(), ids = t.slots.map(function (s) { return s.id; });
    var targets = [];
    if (startSlot) {
      targets.push(startSlot);
      if (list.length > 1) ids.forEach(function (id) { if (id !== startSlot && !photos[pkey(id)] && targets.length < list.length) targets.push(id); });
    } else {
      ids.forEach(function (id) { if (!photos[pkey(id)] && targets.length < list.length) targets.push(id); });
    }
    if (!targets.length) { setStatus('All slots already have photos. Remove one first, or click a slot to replace it.'); return Promise.resolve(); }
    setStatus('Adding ' + Math.min(list.length, targets.length) + ' photo(s)...');
    var chain = Promise.resolve(), failed = 0, bad = '';
    targets.forEach(function (slotId, i) {
      chain = chain.then(function () {
        return processFile(list[i]).then(function (res) { putPhoto(slotId, res, list[i].name); }, function () { failed++; bad = list[i].name; });
      });
    });
    return chain.then(function () {
      if (!selected || targets.indexOf(selected) < 0) selected = targets[0];
      goToSlotPage(selected);
      setStatus(failed ? failed + ' file(s) could not be read.' : 'Photo added.');
      if (failed) showNote('Could not read ' + (failed > 1 ? failed + ' photos' : bad || 'the photo') + '. The file may be damaged or of an unsupported kind. Save it as JPG and add it again.', 8000);
      else if ($('toast').textContent.indexOf('Converting') === 0) hideToast();
      renderSlots(); renderEditor(); renderNow();
      ensureSlotVisible();
      if (list.length > targets.length) setStatus('Only ' + targets.length + ' free slot(s), so ' + (list.length - targets.length) + ' photo(s) were skipped.');
    });
  }

  function removePhoto(slotId) {
    var key = pkey(slotId), p = photos[key];
    if (!p) return;
    URL.revokeObjectURL(p.url);
    delete photos[key];
    CM.store.deletePhoto(key);
    renderSlots(); renderEditor(); renderNow();
    setStatus('Photo removed.');
  }

  /* Remove one photo from the thumbnails, with a 6 second Undo that restores zoom and position */
  var undoState = null;
  function removeWithUndo(slotId) {
    var key = pkey(slotId), p = photos[key], s = slotDef(slotId);
    if (!p) return;
    var saved = { key: key, slotId: slotId, rec: { blob: p.blob, w: p.w, h: p.h, zoom: p.zoom, px: p.px, py: p.py, name: p.name } };
    URL.revokeObjectURL(p.url);
    delete photos[key];
    CM.store.deletePhoto(key);
    if (selected === slotId) { selected = null; resetPanePad(); }
    renderSlots(); renderEditor(); renderNow();
    showUndoToast((s ? s.label : 'Slot') + ' photo removed', function () { undoRemove(saved); });
  }
  /* short message in the toast, without Undo; stays until replaced when no time is given */
  function showNote(msg, ms) {
    var t = $('toast');
    hideToast();
    t.textContent = msg;
    t.hidden = false;
    if (ms) undoState = { timer: setTimeout(hideToast, ms) };
  }
  function showUndoToast(msg, undo) {
    var t = $('toast');
    if (undoState) clearTimeout(undoState.timer);
    undoState = { timer: setTimeout(hideToast, 6000) };
    t.innerHTML = '<span class="toast-msg"></span><button type="button" class="toast-undo" id="toast-undo">Undo</button>';
    t.querySelector('.toast-msg').textContent = msg;
    var tb = $('toolbar');
    t.style.bottom = (desktopMQ.matches ? 20 : (tb.hidden ? downloadBarHeight() : tb.offsetHeight) + 12) + 'px';
    t.hidden = false;
    $('toast-undo').addEventListener('click', function () { if (undoState) { hideToast(); undo(); } });
  }
  function hideToast() {
    var t = $('toast');
    t.hidden = true; t.innerHTML = '';
    if (undoState) clearTimeout(undoState.timer);
    undoState = null;
  }
  function undoRemove(sv) {
    var r = sv.rec;
    if (!photos[sv.key]) {
      photos[sv.key] = { blob: r.blob, url: URL.createObjectURL(r.blob), w: r.w, h: r.h, zoom: r.zoom, px: r.px, py: r.py, name: r.name };
      CM.store.putPhoto(sv.key, r);
    }
    goToSlotPage(sv.slotId);
    renderSlots(); renderEditor(); renderNow();
    setStatus('Photo restored.');
  }

  /* ---------- reorder: move a photo to another slot, or swap if that slot is filled ---------- */
  var SLOT_TYPE = 'application/x-cm-slot';
  var dragFrom = null;   /* slot id of the thumbnail being dragged */
  function record(p) { return p ? { blob: p.blob, w: p.w, h: p.h, zoom: p.zoom, px: p.px, py: p.py, name: p.name } : null; }
  function exchange(a, b) {
    var pa = photos[a], pb = photos[b];
    clearTimeout(photoTimers[a]); clearTimeout(photoTimers[b]);
    if (pa) photos[b] = pa; else delete photos[b];
    if (pb) photos[a] = pb; else delete photos[a];
    CM.store.writePhotos([{ key: a, value: record(pb) }, { key: b, value: record(pa) }]);
  }
  function showMoved(slotId, message) {
    var keepFocus = $('toolbar').contains(document.activeElement);
    selected = slotId;
    goToSlotPage(slotId);
    resetPanePad();
    renderSlots(); renderEditor(); renderNow();
    ensureSlotVisible();
    if (keepFocus && $('ed-move')) $('ed-move').focus();
    setStatus(message);
  }
  function movePhoto(fromId, toId) {
    slotMoving(false);   /* a re-drawn source cell may never get dragend */
    var a = pkey(fromId), b = pkey(toId), from = slotDef(fromId), to = slotDef(toId);
    if (fromId === toId || !from || !to || !photos[a]) return;
    var moved = photos[a], other = photos[b];
    var message = other ? from.label + ' and ' + to.label + ' photos swapped' : from.label + ' photo moved to ' + to.label;
    exchange(a, b);
    showMoved(toId, message + '.');
    showUndoToast(message, function () {
      if (photos[b] !== moved || photos[a] !== other) return;   /* changed since, leave it */
      exchange(a, b);
      if (pkey(fromId) === a) showMoved(fromId, 'Move undone.');
      else { renderSlots(); renderEditor(); renderNow(); }
    });
  }
  function bindSlotDrag(el, slotId) {
    el.draggable = true;
    el.addEventListener('dragstart', function (e) {
      dragFrom = slotId;
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData(SLOT_TYPE, slotId);
      el.classList.add('drag-source');
      setTimeout(function () { if (dragFrom) slotMoving(true); }, 0);   /* after the drag has started */
    });
    el.addEventListener('dragend', function () { dragFrom = null; slotMoving(false); el.classList.remove('drag-source'); });
  }
  /* while a photo is being moved, the floating toolbar lets the drop through to the slot under it */
  function slotMoving(on) { document.body.classList.toggle('slot-moving', on); }
  function isSlotDrag(e) {
    var t = e.dataTransfer && e.dataTransfer.types;
    return !!dragFrom && !!t && Array.prototype.indexOf.call(t, SLOT_TYPE) >= 0;
  }

  /* Move handle on the selected photo of the preview. Dragging the photo itself still pans it. */
  function positionHandle() {
    var h = $('move-handle');
    var hit = selected && photos[pkey(selected)] && tpl().slots.length > 1 && $('preview').querySelector('.cm-hit[data-slot="' + selected + '"]');
    h.hidden = !hit;
    if (!hit) return;
    var r = hit.getBoundingClientRect(), w = $('preview-wrap').getBoundingClientRect();
    h.style.left = Math.round(Math.max(0, r.left - w.left - h.offsetWidth / 2)) + 'px';
    h.style.top = Math.round(Math.max(0, r.top - w.top - h.offsetHeight / 2)) + 'px';
  }
  function slotAt(x, y) {
    var el = document.elementFromPoint(x, y);
    var hit = el && el.closest ? el.closest('.cm-hit, .slot, .slot-x') : null;
    if (!hit) return null;
    return { el: hit, id: hit.getAttribute('data-slot') || hit.getAttribute('data-remove') };
  }
  function bindMoveHandle() {
    var h = $('move-handle'), drag = null;
    function mark(el) {
      if (drag.over === el) return;
      if (drag.over) drag.over.classList.remove('dragover');
      drag.over = el;
      if (el) el.classList.add('dragover');
    }
    function stop() {
      mark(null);
      drag = null;
      slotMoving(false);
      h.classList.remove('moving');
      h.style.transform = '';
    }
    h.addEventListener('pointerdown', function (e) {
      if (e.button > 0 || !selected) return;
      e.preventDefault();
      drag = { id: e.pointerId, from: selected, x: e.clientX, y: e.clientY, over: null };
      try { h.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
      h.classList.add('moving');
    });
    h.addEventListener('pointermove', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      h.style.transform = 'translate(' + (e.clientX - drag.x) + 'px,' + (e.clientY - drag.y) + 'px)';
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 6) slotMoving(true);
      var s = slotAt(e.clientX, e.clientY);
      mark(s && s.id !== drag.from ? s.el : null);
    });
    h.addEventListener('pointerup', function (e) {
      if (!drag || e.pointerId !== drag.id) return;
      var from = drag.from, s = slotAt(e.clientX, e.clientY);
      stop();
      if (s) movePhoto(from, s.id);
    });
    h.addEventListener('pointercancel', stop);
    h.addEventListener('click', function () { if ($('ed-move')) $('ed-move').focus(); });   /* keyboard: go to the picker */
    $('preview-pane').addEventListener('scroll', positionHandle);
  }

  function bindDrop(el, slotId) {
    el.addEventListener('dragover', function (e) {
      var moving = isSlotDrag(e) && dragFrom !== slotId;
      if (!moving && !hasFiles(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = moving ? 'move' : 'copy';
      el.classList.add('dragover');
    });
    el.addEventListener('dragleave', function () { el.classList.remove('dragover'); });
    el.addEventListener('drop', function (e) {
      el.classList.remove('dragover');
      if (isSlotDrag(e)) {
        e.preventDefault();
        var from = dragFrom;
        dragFrom = null;
        movePhoto(from, slotId);
        return;
      }
      if (!hasFiles(e)) return;
      e.preventDefault();
      e.stopPropagation();
      selected = slotId;
      addFiles(e.dataTransfer.files, slotId);
    });
  }
  function hasFiles(e) {
    var t = e.dataTransfer && e.dataTransfer.types;
    if (!t) return false;
    for (var i = 0; i < t.length; i++) if (t[i] === 'Files') return true;
    return false;
  }

  /* ---------- downloads ---------- */
  function fileName(suffix, ext) {
    return 'calendar-' + state.year + '-' + state.templateId + '-' + suffix + '.' + ext;
  }
  function exportPageList() {
    var n = pageCount();
    if (n < 2) return [0];
    if (state.exportPages === 'one') return [curPage];
    var all = []; for (var i = 0; i < n; i++) all.push(i);
    return all;
  }
  function pageTag(pg) { return 'page-' + (pg < 9 ? '0' : '') + (pg + 1) + '-' + CM.cal.MONTH_NAMES[pg].toLowerCase(); }
  function doPng(btn, formatId, suffix) {
    var label = btn.textContent, list = exportPageList(), multi = pageCount() > 1;
    btn.disabled = true; btn.textContent = 'Rendering...';
    setStatus('Rendering your calendar...');
    var job;
    if (!multi) {
      job = CM.exporter.renderPng(tpl(), state, currentPhotos(), formatId, state.placeholders, 0).then(function (blob) {
        return { blob: blob, name: fileName(suffix, 'png') };
      });
    } else if (list.length === 1) {
      job = CM.exporter.renderPng(tpl(), state, currentPhotos(), formatId, state.placeholders, list[0]).then(function (blob) {
        return { blob: blob, name: fileName(suffix + '-' + pageTag(list[0]), 'png') };
      });
    } else {
      var files = [], chain = Promise.resolve();
      list.forEach(function (pg) {
        chain = chain.then(function () {
          setStatus('Rendering ' + CM.cal.MONTH_NAMES[pg] + ' (' + (files.length + 1) + ' of ' + list.length + ')...');
          return CM.exporter.renderPng(tpl(), state, currentPhotos(), formatId, state.placeholders, pg).then(function (blob) {
            files.push({ name: fileName(suffix + '-' + pageTag(pg), 'png'), blob: blob });
          });
        });
      });
      job = chain.then(function () { return CM.exporter.zip(files); }).then(function (blob) {
        return { blob: blob, name: fileName(suffix + '-all-' + list.length + '-months', 'zip') };
      });
    }
    job.then(function (r) {
      CM.exporter.download(r.blob, r.name);
      setStatus('Downloaded ' + r.name + ' (' + Math.round(r.blob.size / 1024) + ' KB).');
    }).catch(function (err) {
      setStatus('Export failed: ' + (err && err.message ? err.message : 'unknown error'));
    }).then(function () { btn.disabled = false; btn.textContent = label; });
  }
  function prepPrint() {
    return CM.exporter.preparePrint(tpl(), state, currentPhotos(), state.format, state.paper, state.placeholders, exportPageList());
  }
  function doPdf() {
    prepPrint();
    setStatus('In the print dialog choose "Save as PDF", margins "None".');
    setTimeout(function () { window.print(); }, 250);
  }

  /* ---------- events ---------- */
  function bind() {
    function setYear(y) { state.year = clampYear(y); saveSettings(); renderControls(); renderNow(); }
    $('year').addEventListener('change', function () { setYear($('year').value); });
    $('year').addEventListener('input', function () {
      var v = parseInt($('year').value, 10);
      if (!isNaN(v) && v >= CM.cal.MIN_YEAR && v <= CM.cal.MAX_YEAR) { state.year = v; saveSettings(); $('title').placeholder = v + ' CALENDAR'; renderSoon(); }
    });
    $('year-prev').addEventListener('click', function () { setYear(state.year - 1); });
    $('year-next').addEventListener('click', function () { setYear(state.year + 1); });
    $('seg-week').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      state.weekStart = parseInt(b.dataset.v, 10); saveSettings(); renderControls(); renderNow();
    });
    $('seg-format').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      state.format = b.dataset.v; saveSettings(); renderControls(); renderNow();
    });
    $('view-out').addEventListener('click', function () { setViewZoom(viewZoom - 0.25); });
    $('view-in').addEventListener('click', function () { setViewZoom(viewZoom + 0.25); });
    $('view-fit').addEventListener('click', function () { setViewZoom(1); });
    $('pg-prev').addEventListener('click', function () { setPage(curPage - 1); });
    $('pg-next').addEventListener('click', function () { setPage(curPage + 1); });
    $('pg-select').addEventListener('change', function () { setPage(parseInt($('pg-select').value, 10)); });
    $('seg-export').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      state.exportPages = b.dataset.v === 'one' ? 'one' : 'all'; saveSettings(); renderControls();
    });
    $('paper').addEventListener('change', function () { state.paper = $('paper').value; saveSettings(); });
    $('title').addEventListener('input', function () { state.title = $('title').value; saveSettings(); renderSoon(); });
    $('placeholders').addEventListener('change', function () { state.placeholders = $('placeholders').checked; saveSettings(); renderNow(); });

    $('file-input').addEventListener('change', function (e) {
      var f = e.target.files;
      if (f && f.length && pickerTarget) addFiles(f, pickerTarget);
    });
    $('file-multi').addEventListener('change', function (e) {
      if (e.target.files && e.target.files.length) addFiles(e.target.files, null);
    });
    $('btn-multi').addEventListener('click', function () { $('file-multi').value = ''; $('file-multi').click(); });
    $('btn-clear').addEventListener('click', function () {
      var t = tpl(), any = false;
      t.slots.forEach(function (s) { if (photos[pkey(s.id)]) { any = true; var p = photos[pkey(s.id)]; URL.revokeObjectURL(p.url); delete photos[pkey(s.id)]; CM.store.deletePhoto(pkey(s.id)); } });
      if (any) { renderSlots(); renderEditor(); renderNow(); setStatus('All photos removed.'); }
    });

    var prev = $('preview');
    function hitOf(el) { return el && el.closest ? el.closest('.cm-hit') : null; }
    /* empty slots: click opens the picker. Filled slots are handled on pointerdown (select + drag). */
    prev.addEventListener('click', function (e) {
      var h = hitOf(e.target);
      if (h && !photos[pkey(h.getAttribute('data-slot'))]) selectSlot(h.getAttribute('data-slot'), true);
    });
    prev.addEventListener('keydown', function (e) {
      var h = hitOf(e.target);
      if (!h) return;
      var id = h.getAttribute('data-slot'), p = photos[pkey(id)];
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectSlot(id, true); return; }
      if (!p) return;
      var step = e.shiftKey ? 0.2 : 0.05, t = null;
      if (e.key === 'ArrowLeft') t = { px: p.px - step };
      else if (e.key === 'ArrowRight') t = { px: p.px + step };
      else if (e.key === 'ArrowUp') t = { py: p.py - step };
      else if (e.key === 'ArrowDown') t = { py: p.py + step };
      else if (e.key === '+' || e.key === '=') t = { zoom: p.zoom + 0.1 };
      else if (e.key === '-') t = { zoom: p.zoom - 0.1 };
      if (t) { e.preventDefault(); if (selected !== id) selectSlot(id, false); setTransform(id, t); }
    });

    /* Direct manipulation: drag to move, two-finger pinch to zoom, double-tap to reset */
    var pointers = {};      /* pointerId -> {x, y} */
    var gesture = null;     /* { id, mode: 'drag' | 'pinch', ... } */
    var lastTap = { t: 0, id: null, x: 0, y: 0 };
    var lastDownSlot = null, lastDownType = 'mouse';
    function startDrag(id, e) {
      var p = photos[pkey(id)], img = imgEl(id);
      var b = img ? boxOf(img) : null, g = b ? CM.svg.coverGeom(b, p) : null;
      gesture = { id: id, mode: 'drag', sx: e.clientX, sy: e.clientY, px: p.px, py: p.py, moved: false,
        k: svgUnitsPerPx(), rangeX: g ? 2 * g.rx : 0, rangeY: g ? 2 * g.ry : 0 };
    }
    function startPinch() {
      var ids = Object.keys(pointers);
      var a = pointers[ids[0]], c = pointers[ids[1]];
      gesture = { id: gesture.id, mode: 'pinch', d0: Math.hypot(a.x - c.x, a.y - c.y) || 1, z0: photos[pkey(gesture.id)].zoom, moved: true };
    }
    prev.addEventListener('pointerdown', function (e) {
      var h = hitOf(e.target);
      lastDownType = e.pointerType || 'mouse';
      if (gesture && Object.keys(pointers).length === 1 && e.pointerType === 'touch') {
        pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
        try { prev.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
        startPinch();
        e.preventDefault();
        return;
      }
      if (!h || e.button > 0) return;
      var id = h.getAttribute('data-slot');
      lastDownSlot = id;
      if (!photos[pkey(id)]) return;           /* empty slot: the click opens the picker */
      e.preventDefault();
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      try { prev.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointer */ }
      selectSlot(id, false, true);
      startDrag(id, e);
      prev.classList.add('dragging');
    });
    prev.addEventListener('pointermove', function (e) {
      if (!gesture || !pointers[e.pointerId]) return;
      pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      e.preventDefault();
      if (gesture.mode === 'pinch') {
        var ids = Object.keys(pointers);
        if (ids.length < 2) return;
        var a = pointers[ids[0]], c = pointers[ids[1]];
        var d = Math.hypot(a.x - c.x, a.y - c.y);
        var m = toSvg((a.x + c.x) / 2, (a.y + c.y) / 2);
        zoomAt(gesture.id, gesture.z0 * d / gesture.d0, m && m.x, m && m.y);
        return;
      }
      var dx = e.clientX - gesture.sx, dy = e.clientY - gesture.sy;
      if (!gesture.moved && Math.abs(dx) + Math.abs(dy) < 3) return;
      gesture.moved = true;
      var t = {};
      if (gesture.rangeX > 0.5) t.px = gesture.px + 2 * dx * gesture.k / gesture.rangeX;
      if (gesture.rangeY > 0.5) t.py = gesture.py + 2 * dy * gesture.k / gesture.rangeY;
      setTransform(gesture.id, t);
    });
    function endPointer(e) {
      if (!pointers[e.pointerId]) return;
      delete pointers[e.pointerId];
      try { prev.releasePointerCapture(e.pointerId); } catch (err) { /* already released */ }
      if (!gesture) return;
      var left = Object.keys(pointers);
      if (gesture.mode === 'pinch') {
        if (left.length === 1) {   /* continue as a drag with the remaining finger */
          var q = pointers[left[0]];
          startDrag(gesture.id, { clientX: q.x, clientY: q.y });
          gesture.moved = true;
        } else if (!left.length) { savePhotoNow(pkey(gesture.id)); gesture = null; prev.classList.remove('dragging'); }
        return;
      }
      if (left.length) return;
      var g = gesture;
      gesture = null;
      prev.classList.remove('dragging');
      savePhotoNow(pkey(g.id));
      if (!g.moved && e.pointerType === 'touch' && e.type === 'pointerup') {
        var now = Date.now();
        if (now - lastTap.t < 320 && lastTap.id === g.id && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) {
          setTransform(g.id, { zoom: 1, px: 0, py: 0 }, { save: 'now' });
          lastTap.t = 0;
        } else {
          lastTap = { t: now, id: g.id, x: e.clientX, y: e.clientY };
        }
      }
    }
    prev.addEventListener('pointerup', endPointer);
    prev.addEventListener('pointercancel', endPointer);
    prev.addEventListener('dblclick', function (e) {
      if (lastDownType === 'touch') return;     /* touch uses the double-tap above */
      var id = (hitOf(e.target) && hitOf(e.target).getAttribute('data-slot')) || lastDownSlot;
      if (id && photos[pkey(id)]) { e.preventDefault(); setTransform(id, { zoom: 1, px: 0, py: 0 }, { save: 'now' }); }
    });
    /* stop the page from scrolling or zooming when a gesture starts on a photo */
    prev.addEventListener('touchstart', function (e) {
      var h = hitOf(e.target);
      if ((h && photos[pkey(h.getAttribute('data-slot'))]) || gesture) e.preventDefault();
    }, { passive: false });
    /* Wheel: zooms the selected photo; ctrl+wheel (trackpad pinch) zooms any photo. Otherwise the page scrolls. */
    prev.addEventListener('wheel', function (e) {
      var h = hitOf(e.target);
      if (!h) return;
      var id = h.getAttribute('data-slot'), p = photos[pkey(id)];
      if (!p || !(e.ctrlKey || selected === id)) return;
      e.preventDefault();
      if (selected !== id) selectSlot(id, false, true);
      var dy = e.deltaMode === 1 ? e.deltaY * 16 : (e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY);
      var k = e.ctrlKey ? 0.01 : 0.0015;
      var m = toSvg(e.clientX, e.clientY);
      zoomAt(id, p.zoom * Math.exp(-dy * k), m && m.x, m && m.y);
    }, { passive: false });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && selected) deselect();
    });
    window.addEventListener('resize', function () { positionToolbar(); positionHandle(); });
    bindMoveHandle();
    window.addEventListener('scroll', function () { if (desktopMQ.matches) positionToolbar(); }, { passive: true });
    if (desktopMQ.addEventListener) desktopMQ.addEventListener('change', function () { renderEditor(); });

    prev.addEventListener('dragover', function (e) {
      var h = e.target.closest && e.target.closest('.cm-hit');
      if (!h || !(hasFiles(e) || isSlotDrag(e))) return;
      e.preventDefault(); e.dataTransfer.dropEffect = isSlotDrag(e) ? 'move' : 'copy'; h.classList.add('dragover');
    });
    prev.addEventListener('dragleave', function (e) {
      var h = e.target.closest && e.target.closest('.cm-hit'); if (h) h.classList.remove('dragover');
    });
    prev.addEventListener('drop', function (e) {
      var h = e.target.closest && e.target.closest('.cm-hit');
      if (h && isSlotDrag(e)) {
        e.preventDefault();
        var from = dragFrom;
        dragFrom = null;
        h.classList.remove('dragover');
        movePhoto(from, h.getAttribute('data-slot'));
        return;
      }
      if (!h || !hasFiles(e)) return;
      e.preventDefault();
      var id = h.getAttribute('data-slot');
      selected = id;
      addFiles(e.dataTransfer.files, id);
    });
    /* stop the browser from navigating away when a file is dropped outside a slot */
    window.addEventListener('dragover', function (e) { if (hasFiles(e)) e.preventDefault(); });
    window.addEventListener('drop', function (e) { if (hasFiles(e)) e.preventDefault(); });

    $('dl-phone').addEventListener('click', function () { doPng(this, 'phone', 'phone-1080x1920'); });
    $('dl-print').addEventListener('click', function () { doPng(this, 'print', 'print-A3-2480x3508'); });
    $('dl-pdf').addEventListener('click', doPdf);

    /* Ctrl+P / browser print menu also prints the calendar instead of the app */
    window.addEventListener('beforeprint', function () {
      if (!document.documentElement.classList.contains('is-printing')) {
        prepPrint();
      }
    });
  }

  /* ---------- start ---------- */
  function injectFonts() {
    var st = document.createElement('style');
    st.id = 'cm-fonts';
    st.textContent = CM.render.fontFaceCss();
    document.head.appendChild(st);
  }

  function init() {
    injectFonts();
    initPanels();
    bindMini();
    $('foot-year').textContent = String(new Date().getFullYear());
    state = JSON.parse(JSON.stringify(DEFAULTS));
    CM.store.init().then(function (ok) {
      if (!ok) { var n = $('notice'); n.hidden = false; n.textContent = 'This browser does not allow saving here, so photos will be lost when you close the page. Downloads still work.'; }
      return CM.store.getAll();
    }).then(function (data) {
      if (data.settings) {
        var s = data.settings;
        if (s.templateId && CM.templates.get(s.templateId) && CM.templates.get(s.templateId).status !== 'soon') state.templateId = s.templateId;
        state.year = clampYear(s.year);
        state.weekStart = s.weekStart === 1 ? 1 : 0;
        state.format = s.format === 'print' ? 'print' : 'phone';
        state.paper = s.paper === 'A4' ? 'A4' : 'A3';
        state.placeholders = s.placeholders !== false;
        state.title = typeof s.title === 'string' ? s.title.slice(0, 28) : '';
        state.toolbarMin = s.toolbarMin === true;
        var okPos = function (v) { return v && typeof v.x === 'number' && typeof v.y === 'number' && isFinite(v.x) && isFinite(v.y) ? { x: v.x, y: v.y } : null; };
        state.toolbarPos = okPos(s.toolbarPos);
        state.pillPos = okPos(s.pillPos);
        state.exportPages = s.exportPages === 'one' ? 'one' : 'all';
        state.opts = {};
        if (s.opts && typeof s.opts === 'object') {
          Object.keys(s.opts).forEach(function (tid) {
            var t = CM.templates.get(tid), v = s.opts[tid];
            if (!t || !v || typeof v !== 'object') return;
            state.opts[tid] = {};
            (t.options || []).forEach(function (o) {
              o.choices.forEach(function (c) { if (v[o.id] === c.v) state.opts[tid][o.id] = c.v; });
            });
          });
        }
      }
      data.photos.forEach(function (rec) {
        var v = rec.value;
        if (!v || !v.blob) return;
        photos[rec.key] = { blob: v.blob, url: URL.createObjectURL(v.blob), w: v.w, h: v.h, zoom: v.zoom || 1, px: v.px || 0, py: v.py || 0, name: v.name || '' };
      });
      bind();
      applyViewZoom();
      renderAll();
      var fonts = document.fonts && document.fonts.ready;
      if (fonts) fonts.then(function () { renderNow(); });
      document.documentElement.setAttribute('data-ready', '1');
    });
  }

  CM.app = { state: function () { return state; }, photos: function () { return photos; }, page: function () { return curPage; }, prepPrint: function () { return prepPrint(); } };
  init();
})();
