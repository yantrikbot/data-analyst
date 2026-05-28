/* ───────────────────────────────────────────────────────────
   Data Analyst Big-Picture · shared interactivity
   - custom tooltips for [data-tip]
   - localStorage progress (checklists + stage completion)
   - interactive cycle diagram (click-to-scroll)
   - smooth-scroll anchors
   ─────────────────────────────────────────────────────────── */

(function () {
  'use strict';

  // ── tooltip system ─────────────────────────────
  let tipEl = null;
  let tipTarget = null;

  function ensureTip() {
    if (!tipEl) {
      tipEl = document.createElement('div');
      tipEl.className = 'tip';
      document.body.appendChild(tipEl);
    }
    return tipEl;
  }

  function showTip(el) {
    const text = el.getAttribute('data-tip');
    if (!text) return;
    const tip = ensureTip();
    tip.textContent = text;
    tip.classList.remove('below');
    tip.classList.add('show');

    // position
    const r = el.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    let top = r.top + window.scrollY - tipRect.height - 10;
    let left = r.left + r.width / 2 - tipRect.width / 2;

    // flip below if no room above
    if (top < window.scrollY + 8) {
      top = r.bottom + window.scrollY + 10;
      tip.classList.add('below');
    }
    // clamp horizontally
    const minLeft = 8;
    const maxLeft = window.innerWidth - tipRect.width - 8;
    if (left < minLeft) left = minLeft;
    if (left > maxLeft) left = maxLeft;

    tip.style.top = top + 'px';
    tip.style.left = left + 'px';
    tipTarget = el;
  }

  function hideTip() {
    if (tipEl) tipEl.classList.remove('show');
    tipTarget = null;
  }

  // pointer events with type filter so touch doesn't fire phantom hover-then-hide
  document.addEventListener('pointerover', e => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    const el = e.target.closest('[data-tip]');
    if (el && el !== tipTarget) showTip(el);
  });
  document.addEventListener('pointerout', e => {
    if (e.pointerType && e.pointerType !== 'mouse') return;
    const el = e.target.closest('[data-tip]');
    if (el && !el.contains(e.relatedTarget)) hideTip();
  });
  document.addEventListener('focusin', e => {
    const el = e.target.closest('[data-tip]');
    if (el) showTip(el);
  });
  document.addEventListener('focusout', e => {
    const el = e.target.closest('[data-tip]');
    if (el) hideTip();
  });
  window.addEventListener('scroll', hideTip, { passive: true });
  window.addEventListener('resize', hideTip);

  // tap-to-show on touch
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-tip]');
    if (!el) {
      hideTip();
      return;
    }
    if (tipTarget === el) {
      hideTip();
    } else {
      showTip(el);
    }
  });

  // ── localStorage helpers ───────────────────────
  function loadJSON(key) {
    try { return JSON.parse(localStorage.getItem(key) || '{}'); }
    catch (_) { return {}; }
  }
  function saveJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch (_) { /* quota exceeded — ignore */ }
  }

  // ── checklist on stage pages ───────────────────
  const CHECK_KEY = 'da-checklist-v1';
  function bindChecklists() {
    const checks = document.querySelectorAll('.checklist input[type=checkbox][data-cid]');
    if (!checks.length) return;
    const state = loadJSON(CHECK_KEY);
    checks.forEach(cb => {
      const id = cb.dataset.cid;
      cb.checked = !!state[id];
      const li = cb.closest('li');
      li.classList.toggle('done', cb.checked);
      cb.addEventListener('change', () => {
        const s = loadJSON(CHECK_KEY);
        s[id] = cb.checked;
        saveJSON(CHECK_KEY, s);
        li.classList.toggle('done', cb.checked);
        updateChecklistBars();
      });
      // make the whole row clickable, not just the small box
      li.style.cursor = 'pointer';
      li.addEventListener('click', e => {
        if (e.target === cb) return; // native handling
        cb.checked = !cb.checked;
        cb.dispatchEvent(new Event('change'));
      });
    });
    updateChecklistBars();
  }
  function updateChecklistBars() {
    document.querySelectorAll('.checklist').forEach(list => {
      const cbs = list.querySelectorAll('input[type=checkbox][data-cid]');
      if (!cbs.length) return;
      const done = Array.from(cbs).filter(c => c.checked).length;
      const pct = Math.round(done / cbs.length * 100);
      const bar = list.querySelector('.bar i');
      const txt = list.querySelector('.progress-row .txt');
      if (bar) bar.style.width = pct + '%';
      if (txt) txt.textContent = done + ' / ' + cbs.length + ' mastered · ' + pct + '%';
    });
  }

  // ── stage completion on hub page ───────────────
  const STAGE_KEY = 'da-stages-v1';

  function bindStageToggles() {
    document.querySelectorAll('[data-stage-toggle]').forEach(btn => {
      const id = btn.dataset.stageToggle;
      const state = loadJSON(STAGE_KEY);
      applyStageState(id, !!state[id]);
      btn.addEventListener('click', e => {
        e.preventDefault();
        const s = loadJSON(STAGE_KEY);
        s[id] = !s[id];
        saveJSON(STAGE_KEY, s);
        applyStageState(id, s[id]);
        updateOverallProgress();
        updateDockState();
      });
    });
    updateOverallProgress();
    updateDockState();
  }
  function applyStageState(id, done) {
    document.querySelectorAll('.stage[data-stage="' + id + '"]').forEach(s => {
      s.classList.toggle('done', done);
    });
    document.querySelectorAll('[data-stage-toggle="' + id + '"]').forEach(btn => {
      btn.textContent = done ? '✓ mastered' : 'mark as mastered';
      btn.classList.toggle('ghost', !done);
    });
  }
  function updateOverallProgress() {
    const allBtns = document.querySelectorAll('[data-stage-toggle]');
    if (!allBtns.length) return;
    const state = loadJSON(STAGE_KEY);
    const total = allBtns.length;
    const done = Array.from(allBtns).filter(b => state[b.dataset.stageToggle]).length;
    const pct = Math.round(done / total * 100);
    document.querySelectorAll('[data-overall-fill]').forEach(el => {
      el.style.width = pct + '%';
    });
    document.querySelectorAll('[data-overall-text]').forEach(el => {
      el.textContent = done + ' / ' + total + ' stages · ' + pct + '%';
    });
  }
  function updateDockState() {
    const state = loadJSON(STAGE_KEY);
    document.querySelectorAll('.dock a[data-dock-stage]').forEach(a => {
      a.classList.toggle('done', !!state[a.dataset.dockStage]);
    });
  }

  // ── cycle diagram click-to-scroll ──────────────
  function bindCycle() {
    document.querySelectorAll('.cycle-svg [data-petal]').forEach(g => {
      g.addEventListener('click', () => {
        const target = g.getAttribute('data-petal');
        const el = document.getElementById(target);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  // ── smooth scroll for in-page anchors ──────────
  function bindAnchors() {
    document.querySelectorAll('a[href^="#"]').forEach(a => {
      const id = a.getAttribute('href').slice(1);
      if (!id) return;
      a.addEventListener('click', e => {
        const el = document.getElementById(id);
        if (!el) return;
        e.preventDefault();
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
  }

  // ── topnav progress mirror ─────────────────────
  function bindTopnavProgress() {
    // mirror overall progress into topnav if present
    const obs = new MutationObserver(() => {
      const stagesFill = document.querySelector('[data-overall-fill]');
      const navFill = document.querySelector('[data-topnav-fill]');
      const navTxt = document.querySelector('[data-topnav-text]');
      const overallTxt = document.querySelector('[data-overall-text]');
      if (stagesFill && navFill) navFill.style.width = stagesFill.style.width;
      if (overallTxt && navTxt) navTxt.textContent = overallTxt.textContent;
    });
    document.querySelectorAll('[data-overall-fill],[data-overall-text]').forEach(el => {
      obs.observe(el, { attributes: true, characterData: true, childList: true, subtree: true });
    });

    // initial paint from localStorage when only topnav is present (stage pages)
    const navFill = document.querySelector('[data-topnav-fill]');
    const navTxt  = document.querySelector('[data-topnav-text]');
    if (navFill && navTxt && !document.querySelector('[data-overall-fill]')) {
      const state = loadJSON(STAGE_KEY);
      const done = Object.values(state).filter(Boolean).length;
      const total = 10;
      const pct = Math.round(done / total * 100);
      navFill.style.width = pct + '%';
      navTxt.textContent = done + ' / ' + total + ' stages · ' + pct + '%';
    }
  }

  // ── export / import progress ───────────────────
  const STATE_VERSION = 1;

  function exportState() {
    const payload = {
      version: STATE_VERSION,
      exportedAt: new Date().toISOString(),
      stages: loadJSON(STAGE_KEY),
      checklist: loadJSON(CHECK_KEY)
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const today = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = 'data-analyst-progress-' + today + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function openImportPicker() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.style.display = 'none';
    input.addEventListener('change', () => {
      const file = input.files && input.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(String(reader.result));
          if (!data || typeof data !== 'object') throw new Error('file is not a JSON object');
          const hasStages = data.stages && typeof data.stages === 'object';
          const hasChecks = data.checklist && typeof data.checklist === 'object';
          if (!hasStages && !hasChecks) throw new Error('no "stages" or "checklist" keys found');
          const ok = window.confirm(
            'Import will overwrite your current progress on this device.\n' +
            'Stages found: ' + (hasStages ? Object.keys(data.stages).length : 0) + '\n' +
            'Checklist items found: ' + (hasChecks ? Object.keys(data.checklist).length : 0) + '\n\n' +
            'Continue?'
          );
          if (!ok) return;
          if (hasStages) saveJSON(STAGE_KEY, data.stages);
          if (hasChecks) saveJSON(CHECK_KEY, data.checklist);
          location.reload();
        } catch (err) {
          window.alert('Could not import that file:\n' + (err && err.message ? err.message : err));
        }
      };
      reader.readAsText(file);
    });
    document.body.appendChild(input);
    input.click();
    setTimeout(() => input.remove(), 0);
  }

  function injectIOLinks() {
    document.querySelectorAll('.topnav .nav-links').forEach(nav => {
      if (nav.querySelector('[data-io]')) return;
      const exp = document.createElement('a');
      exp.href = '#'; exp.dataset.io = 'export';
      exp.textContent = '↓ export';
      exp.setAttribute('data-tip', 'Download all your progress (stage mastery + checklists) as a JSON file.');
      nav.appendChild(exp);
      const imp = document.createElement('a');
      imp.href = '#'; imp.dataset.io = 'import';
      imp.textContent = '↑ import';
      imp.setAttribute('data-tip', 'Restore progress from a previously exported JSON file. Overwrites current state on this device.');
      nav.appendChild(imp);
    });
    document.addEventListener('click', e => {
      const exp = e.target.closest('[data-io="export"]');
      if (exp) { e.preventDefault(); exportState(); return; }
      const imp = e.target.closest('[data-io="import"]');
      if (imp) { e.preventDefault(); openImportPicker(); return; }
    });
  }

  // ── boot ───────────────────────────────────────
  document.addEventListener('DOMContentLoaded', () => {
    bindChecklists();
    bindStageToggles();
    bindCycle();
    bindAnchors();
    bindTopnavProgress();
    updateDockState();
    injectIOLinks();
  });
})();
