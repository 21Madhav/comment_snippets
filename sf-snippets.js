(function () {
  'use strict';

  /* ── Guard: clicking bookmark again toggles the manager ── */
  if (window.__sfsnip_loaded) {
    var existing = document.getElementById('sfsnip-mgr');
    if (existing) existing.style.display = existing.style.display === 'none' ? 'flex' : 'none';
    return;
  }
  window.__sfsnip_loaded = true;

  /* ────────────────────────────────────────────────────────────
     CONSTANTS
  ──────────────────────────────────────────────────────────── */
  var STORAGE_KEY    = 'sf_snippets_v1';
  var PLACEHOLDER_RE = /\[([A-Z][A-Z0-9 _]*)\]/g;

  var DEFAULT_SNIPPETS = {
    '/fix':
      'Thank you for your patience. We\'ve identified the root cause and a fix has been deployed. ' +
      'Please clear your cache and try again within [TIMEFRAME]. Let us know if the issue persists.',
    '/escalate':
      'I\'m escalating this case to our Tier 2 specialist team who have deeper expertise in this area. ' +
      'You can expect to hear from them within [SLA e.g. 4 business hours].',
    '/info':
      'To investigate further, could you please share the following:\n' +
      '- Account ID / Username\n' +
      '- Steps to reproduce the issue\n' +
      '- Browser and OS version\n' +
      '- Any error messages or screenshots',
    '/wait':
      'We\'re currently awaiting a response from our engineering team regarding this issue. ' +
      'I\'ll update you as soon as I have more information — thank you for your patience.',
    '/close':
      'I\'m marking this case as resolved. Please don\'t hesitate to reopen it or raise a new case ' +
      'if the issue persists. Hope you have a great day!',
    '/chase':
      'Just following up on my previous message — could you let us know if the issue has been ' +
      'resolved on your end? I\'ll keep this case open until I hear back.'
  };

  /* ────────────────────────────────────────────────────────────
     STATE
  ──────────────────────────────────────────────────────────── */
  var snippets      = {};
  var popupEl       = null;
  var activeField   = null;
  var triggerStart  = -1;
  var filteredKeys  = [];
  var selectedIndex = 0;

  /* ────────────────────────────────────────────────────────────
     STORAGE
  ──────────────────────────────────────────────────────────── */
  function loadSnippets() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      snippets = raw ? JSON.parse(raw) : Object.assign({}, DEFAULT_SNIPPETS);
      if (!raw) localStorage.setItem(STORAGE_KEY, JSON.stringify(snippets));
    } catch (e) {
      snippets = Object.assign({}, DEFAULT_SNIPPETS);
    }
  }

  function saveSnippets() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snippets));
  }

  /* ────────────────────────────────────────────────────────────
     CSS INJECTION
  ──────────────────────────────────────────────────────────── */
  function injectCSS() {
    if (document.getElementById('sfsnip-css')) return;
    var s = document.createElement('style');
    s.id = 'sfsnip-css';
    s.textContent = [
      /* Autocomplete popup */
      '#sfsnip-popup{position:absolute;z-index:2147483647;background:#fff;border:1px solid #d1d5db;border-radius:10px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,.15);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;min-width:340px;max-height:300px;overflow-y:auto;display:none}',
      '.sfsnip-hdr{display:flex;align-items:center;gap:8px;padding:7px 12px;background:#f9fafb;border-bottom:1px solid #e5e7eb;position:sticky;top:0;z-index:1}',
      '.sfsnip-hdr-label{font-size:11px;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.4px}',
      '.sfsnip-hdr-q{font-family:monospace;font-size:11px;background:#eff6ff;color:#1d4ed8;padding:1px 7px;border-radius:4px;border:1px solid #bfdbfe}',
      '.sfsnip-hdr-hint{font-size:10px;color:#9ca3af;margin-left:auto}',
      '.sfsnip-row{display:flex;align-items:flex-start;padding:9px 12px;gap:10px;cursor:pointer;border-bottom:1px solid #f3f4f6;transition:background .08s}',
      '.sfsnip-row:last-child{border-bottom:none}',
      '.sfsnip-row:hover,.sfsnip-row-active{background:#eff6ff}',
      '.sfsnip-key{font-family:monospace;font-size:11px;background:#eff6ff;color:#1b5faa;padding:2px 8px;border-radius:4px;border:1px solid #bfdbfe;flex-shrink:0;min-width:72px;text-align:center;margin-top:1px}',
      '.sfsnip-prev{flex:1;min-width:0}',
      '.sfsnip-prev-t{display:block;font-size:12px;font-weight:600;color:#111827;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:2px}',
      '.sfsnip-prev-b{display:block;font-size:11px;color:#6b7280;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.sfsnip-enter{font-size:10px;color:#9ca3af;background:#f3f4f6;border:1px solid #e5e7eb;border-radius:4px;padding:1px 5px;flex-shrink:0;font-family:monospace;align-self:center}',
      '.sfsnip-empty{padding:14px 12px;font-size:12px;color:#9ca3af;text-align:center}',
      /* Toast */
      '#sfsnip-toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#111827;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;font-size:12px;font-weight:500;padding:9px 20px;border-radius:8px;z-index:2147483647;opacity:0;transition:opacity .2s;pointer-events:none;white-space:nowrap}',
      '#sfsnip-toast.on{opacity:1}',
      /* Manager panel */
      '#sfsnip-mgr{position:fixed;bottom:20px;right:20px;z-index:2147483646;width:400px;max-height:580px;background:#fff;border:1px solid #d1d5db;border-radius:14px;box-shadow:0 8px 40px rgba(0,0,0,.18);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;font-size:13px;color:#111827;display:flex;flex-direction:column;overflow:hidden}',
      '#sfsnip-mgr-hdr{display:flex;align-items:center;gap:10px;padding:13px 14px;border-bottom:1px solid #e5e7eb;background:#f9fafb;flex-shrink:0}',
      '.sfsnip-logo{width:28px;height:28px;background:#1b5faa;border-radius:7px;display:flex;align-items:center;justify-content:center;flex-shrink:0}',
      '.sfsnip-logo-i{width:13px;height:13px;border-radius:50%;border:2.5px solid rgba(255,255,255,.9)}',
      '#sfsnip-mgr-title{font-size:13px;font-weight:700;color:#111827}',
      '#sfsnip-mgr-sub{font-size:10px;color:#9ca3af;margin-top:1px}',
      '#sfsnip-mgr-close{width:28px;height:28px;border:1px solid #e5e7eb;border-radius:7px;background:transparent;cursor:pointer;font-size:16px;color:#6b7280;display:flex;align-items:center;justify-content:center;flex-shrink:0;margin-left:auto;line-height:1}',
      '#sfsnip-mgr-close:hover{background:#f3f4f6;color:#111827}',
      '#sfsnip-search{padding:9px 14px;border-bottom:1px solid #f3f4f6;flex-shrink:0}',
      '#sfsnip-search input{width:100%;padding:7px 10px;border:1px solid #e5e7eb;border-radius:7px;font-size:12px;outline:none;background:#f9fafb;color:#111827;font-family:inherit}',
      '#sfsnip-search input:focus{border-color:#1b5faa;background:#fff;box-shadow:0 0 0 2px rgba(27,95,170,.1)}',
      '#sfsnip-list{flex:1;overflow-y:auto;padding:4px 0;min-height:60px}',
      '.sfsnip-item{display:flex;align-items:flex-start;gap:10px;padding:9px 14px;border-bottom:1px solid #f9fafb;transition:background .08s}',
      '.sfsnip-item:hover{background:#f9fafb}',
      '.sfsnip-item:last-child{border-bottom:none}',
      '.sfsnip-item-key{font-family:monospace;font-size:11px;background:#eff6ff;color:#1b5faa;padding:2px 8px;border-radius:4px;border:1px solid #bfdbfe;flex-shrink:0;min-width:80px;text-align:center;margin-top:2px}',
      '.sfsnip-item-body{flex:1;min-width:0}',
      '.sfsnip-item-text{font-size:12px;color:#374151;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.sfsnip-item-chars{font-size:10px;color:#d1d5db;margin-top:2px}',
      '.sfsnip-item-acts{display:flex;gap:4px;flex-shrink:0}',
      '.sfsnip-ibtn{width:26px;height:26px;border:1px solid #e5e7eb;border-radius:6px;background:transparent;cursor:pointer;display:flex;align-items:center;justify-content:center;color:#6b7280;font-size:13px}',
      '.sfsnip-ibtn:hover{background:#f3f4f6;color:#111827}',
      '.sfsnip-ibtn.del:hover{background:#fef2f2;color:#dc2626;border-color:#fca5a5}',
      '#sfsnip-empty{padding:28px 14px;text-align:center;color:#9ca3af;font-size:12px;line-height:1.6}',
      /* Add / Edit form */
      '#sfsnip-form{padding:12px 14px;border-top:1px solid #e5e7eb;background:#f9fafb;flex-shrink:0}',
      '#sfsnip-form.editing{background:#fffbeb;border-top-color:#fcd34d}',
      '#sfsnip-form-label{font-size:10px;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.4px;margin-bottom:6px}',
      '#sfsnip-form-hint{font-size:11px;color:#9ca3af;margin-bottom:7px;line-height:1.5}',
      '#sfsnip-form-hint code{font-family:monospace;background:#f3f4f6;padding:0 3px;border-radius:3px;font-size:10px}',
      '.sfsnip-form-row{display:flex;gap:7px;margin-bottom:7px}',
      '#sfsnip-f-trigger{font-family:monospace;font-size:12px;width:108px;flex-shrink:0;padding:6px 9px;border:1px solid #e5e7eb;border-radius:6px;background:#fff;color:#1b5faa;outline:none}',
      '#sfsnip-f-trigger:focus{border-color:#1b5faa;box-shadow:0 0 0 2px rgba(27,95,170,.1)}',
      '#sfsnip-f-trigger:disabled{background:#f9fafb;color:#9ca3af}',
      '#sfsnip-f-text{flex:1;padding:6px 9px;border:1px solid #e5e7eb;border-radius:6px;background:#fff;font-size:12px;font-family:inherit;resize:vertical;min-height:58px;outline:none;color:#111827;line-height:1.5}',
      '#sfsnip-f-text:focus{border-color:#1b5faa;box-shadow:0 0 0 2px rgba(27,95,170,.1)}',
      '#sfsnip-form-err{font-size:11px;color:#dc2626;min-height:14px;margin-bottom:5px}',
      '.sfsnip-form-acts{display:flex;gap:6px;justify-content:flex-end}',
      '.sfsnip-btn{padding:6px 14px;border-radius:6px;font-size:12px;font-weight:500;cursor:pointer;border:1px solid transparent;font-family:inherit}',
      '.sfsnip-btn-primary{background:#1b5faa;color:#fff;border-color:#1b5faa}',
      '.sfsnip-btn-primary:hover{background:#1a4f91}',
      '.sfsnip-btn-secondary{background:transparent;color:#6b7280;border-color:#e5e7eb}',
      '.sfsnip-btn-secondary:hover{background:#f3f4f6}',
      /* Footer */
      '#sfsnip-mgr-footer{display:flex;justify-content:space-between;align-items:center;padding:7px 14px;border-top:1px solid #f3f4f6;flex-shrink:0;background:#f9fafb}',
      '#sfsnip-footer-count{font-size:10px;color:#9ca3af}',
      '#sfsnip-export-btn{font-size:11px;color:#1b5faa;background:none;border:none;cursor:pointer;text-decoration:underline;font-family:inherit}'
    ].join('');
    document.head.appendChild(s);
  }

  /* ────────────────────────────────────────────────────────────
     UTILITIES
  ──────────────────────────────────────────────────────────── */
  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function previewTitle(text) {
    var line = text.split('\n')[0].trim();
    return line.length > 46 ? line.slice(0, 46) + '…' : line;
  }

  function previewBody(text) {
    var rest = text.split('\n').slice(1).join(' ').trim() || text;
    return rest.length > 60 ? rest.slice(0, 60) + '…' : rest;
  }

  /* ────────────────────────────────────────────────────────────
     TOAST
  ──────────────────────────────────────────────────────────── */
  function toast(msg) {
    var t = document.getElementById('sfsnip-toast');
    if (!t) { t = document.createElement('div'); t.id = 'sfsnip-toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.classList.remove('on'); }, 3000);
  }

  /* ────────────────────────────────────────────────────────────
     AUTOCOMPLETE POPUP
  ──────────────────────────────────────────────────────────── */
  function ensurePopup() {
    popupEl = document.getElementById('sfsnip-popup');
    if (!popupEl) {
      popupEl = document.createElement('div');
      popupEl.id = 'sfsnip-popup';
      document.body.appendChild(popupEl);
    }
  }

  function renderPopup(trigger) {
    popupEl.innerHTML =
      '<div class="sfsnip-hdr">' +
        '<span class="sfsnip-hdr-label">Snippets</span>' +
        '<span class="sfsnip-hdr-q">' + esc(trigger) + '</span>' +
        '<span class="sfsnip-hdr-hint">↑↓ navigate &nbsp;↵ insert &nbsp;Esc dismiss</span>' +
      '</div>' +
      (filteredKeys.length === 0
        ? '<div class="sfsnip-empty">No snippets match</div>'
        : filteredKeys.map(function (k, i) {
            return (
              '<div class="sfsnip-row' + (i === selectedIndex ? ' sfsnip-row-active' : '') +
              '" data-k="' + esc(k) + '">' +
                '<span class="sfsnip-key">' + esc(k) + '</span>' +
                '<span class="sfsnip-prev">' +
                  '<span class="sfsnip-prev-t">' + esc(previewTitle(snippets[k])) + '</span>' +
                  '<span class="sfsnip-prev-b">' + esc(previewBody(snippets[k])) + '</span>' +
                '</span>' +
                (i === selectedIndex ? '<span class="sfsnip-enter">↵</span>' : '') +
              '</div>'
            );
          }).join(''));

    popupEl.querySelectorAll('.sfsnip-row').forEach(function (row) {
      row.addEventListener('mousedown', function (e) {
        e.preventDefault();
        insertSnippet(row.dataset.k);
      });
    });
  }

  function positionPopup(field) {
    var rect  = field.getBoundingClientRect();
    var sy    = window.scrollY;
    var ph    = Math.min(filteredKeys.length * 58 + 40, 290);
    var above = rect.top > ph + 12;
    popupEl.style.left  = (rect.left + window.scrollX) + 'px';
    popupEl.style.width = Math.max(rect.width, 340) + 'px';
    popupEl.style.top   = above
      ? (rect.top    + sy - ph - 4) + 'px'
      : (rect.bottom + sy + 4)      + 'px';
  }

  function showPopup(field, trigger) {
    activeField   = field;
    selectedIndex = 0;
    filteredKeys  = Object.keys(snippets)
      .filter(function (k) { return k.startsWith(trigger); })
      .sort();
    if (!filteredKeys.length && trigger.length > 1) { hidePopup(); return; }
    renderPopup(trigger);
    positionPopup(field);
    popupEl.style.display = 'block';
  }

  function hidePopup() {
    if (popupEl) popupEl.style.display = 'none';
    filteredKeys  = [];
    selectedIndex = 0;
  }

  function moveSelection(dir) {
    if (!filteredKeys.length) return;
    selectedIndex = (selectedIndex + dir + filteredKeys.length) % filteredKeys.length;
    var q = popupEl.querySelector('.sfsnip-hdr-q');
    renderPopup(q ? q.textContent : '/');
  }

  /* ────────────────────────────────────────────────────────────
     FIELD HELPERS
  ──────────────────────────────────────────────────────────── */
  function isEditable(el) {
    if (!el) return false;
    if (el.tagName === 'TEXTAREA') return true;
    if (el.tagName === 'INPUT' && /^(text|search|email|)$/i.test(el.type || '')) return true;
    if (el.contentEditable === 'true') return true;
    return false;
  }

  function getVal(el) {
    return (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') ? el.value : el.innerText;
  }

  function getCaretPos(el) {
    if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') return el.selectionStart;
    var sel = window.getSelection();
    if (!sel || !sel.rangeCount) return 0;
    var r = sel.getRangeAt(0).cloneRange();
    r.selectNodeContents(el);
    r.setEnd(sel.getRangeAt(0).endContainer, sel.getRangeAt(0).endOffset);
    return r.toString().length;
  }

  function detectTrigger(el) {
    var val    = getVal(el);
    var pos    = getCaretPos(el);
    var before = val.slice(0, pos);
    var match  = before.match(/(^|\s)(\/\S*)$/);
    if (!match) return null;
    triggerStart = before.lastIndexOf(match[2]);
    return match[2];
  }

  /* ────────────────────────────────────────────────────────────
     SNIPPET INSERTION
  ──────────────────────────────────────────────────────────── */
  function insertSnippet(key) {
    if (!activeField || !snippets[key]) return;
    var text  = snippets[key];
    var field = activeField;
    var ts    = triggerStart;
    hidePopup();

    if (field.tagName === 'TEXTAREA' || field.tagName === 'INPUT') {
      insertIntoInput(field, text, ts);
    } else {
      insertIntoContentEditable(field, text, ts);
    }
    field.focus();
  }

  function insertIntoInput(field, text, ts) {
    var pos    = field.selectionStart;
    var before = field.value.slice(0, ts);
    var after  = field.value.slice(pos);

    /* Native setter keeps React / LWC controlled inputs in sync */
    var proto = field.tagName === 'TEXTAREA'
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
    var desc = Object.getOwnPropertyDescriptor(proto, 'value');
    if (desc && desc.set) desc.set.call(field, before + text + after);
    else field.value = before + text + after;

    var newPos = before.length + text.length;
    field.setSelectionRange(newPos, newPos);
    field.dispatchEvent(new Event('input',  { bubbles: true }));
    field.dispatchEvent(new Event('change', { bubbles: true }));

    /* Auto-select first placeholder so engineer can type straight away */
    PLACEHOLDER_RE.lastIndex = 0;
    var pm = PLACEHOLDER_RE.exec(text);
    if (pm) {
      var ps = before.length + pm.index;
      var pe = ps + pm[0].length;
      setTimeout(function () {
        field.focus();
        field.setSelectionRange(ps, pe);
        toast('Placeholder selected: ' + pm[0] + ' — type to replace');
      }, 30);
    }
  }

  function insertIntoContentEditable(field, text, ts) {
    var full = field.innerText;
    var pos  = getCaretPos(field);
    field.innerText = full.slice(0, ts) + text + full.slice(pos);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }

  /* ────────────────────────────────────────────────────────────
     GLOBAL EVENT LISTENERS
  ──────────────────────────────────────────────────────────── */
  document.addEventListener('keydown', function (e) {
    if (!popupEl || popupEl.style.display !== 'block') return;
    if (e.key === 'ArrowDown') { e.preventDefault(); moveSelection(1);  return; }
    if (e.key === 'ArrowUp')   { e.preventDefault(); moveSelection(-1); return; }
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      if (filteredKeys[selectedIndex]) insertSnippet(filteredKeys[selectedIndex]);
      return;
    }
    if (e.key === 'Escape') { hidePopup(); return; }
  }, true);

  document.addEventListener('input', function (e) {
    if (!isEditable(e.target)) return;
    var trigger = detectTrigger(e.target);
    if (trigger && trigger.length >= 1) showPopup(e.target, trigger);
    else hidePopup();
  }, true);

  document.addEventListener('focusout', function () {
    setTimeout(function () {
      if (!isEditable(document.activeElement)) hidePopup();
    }, 160);
  });

  document.addEventListener('mousedown', function (e) {
    if (popupEl && !popupEl.contains(e.target)) hidePopup();
  });

  document.addEventListener('scroll', function () {
    if (popupEl && popupEl.style.display === 'block' && activeField) positionPopup(activeField);
  }, true);

  /* ────────────────────────────────────────────────────────────
     MANAGER PANEL
  ──────────────────────────────────────────────────────────── */
  function buildManager() {
    if (document.getElementById('sfsnip-mgr')) return;

    var mgr = document.createElement('div');
    mgr.id  = 'sfsnip-mgr';
    mgr.innerHTML =
      '<div id="sfsnip-mgr-hdr">' +
        '<div class="sfsnip-logo"><div class="sfsnip-logo-i"></div></div>' +
        '<div><div id="sfsnip-mgr-title">SF Snippets</div>' +
        '<div id="sfsnip-mgr-sub">Your personal reply shortcuts</div></div>' +
        '<button id="sfsnip-mgr-close" title="Close">✕</button>' +
      '</div>' +
      '<div id="sfsnip-search">' +
        '<input type="text" id="sfsnip-s-input" placeholder="Search snippets..." autocomplete="off" />' +
      '</div>' +
      '<div id="sfsnip-list"></div>' +
      '<div id="sfsnip-form">' +
        '<div id="sfsnip-form-label">Add new snippet</div>' +
        '<div id="sfsnip-form-hint">Use <code>[PLACEHOLDER]</code> for parts to fill in — e.g. <code>[TIMEFRAME]</code>, <code>[NAME]</code></div>' +
        '<div class="sfsnip-form-row">' +
          '<input id="sfsnip-f-trigger" type="text" placeholder="/trigger" maxlength="30" autocomplete="off" spellcheck="false" />' +
          '<textarea id="sfsnip-f-text" placeholder="Full reply text..." rows="3"></textarea>' +
        '</div>' +
        '<div id="sfsnip-form-err"></div>' +
        '<div class="sfsnip-form-acts">' +
          '<button class="sfsnip-btn sfsnip-btn-secondary" id="sfsnip-f-cancel" style="display:none">Cancel</button>' +
          '<button class="sfsnip-btn sfsnip-btn-primary" id="sfsnip-f-save">Add snippet</button>' +
        '</div>' +
      '</div>' +
      '<div id="sfsnip-mgr-footer">' +
        '<span id="sfsnip-footer-count"></span>' +
        '<button id="sfsnip-export-btn">Export JSON backup</button>' +
      '</div>';

    document.body.appendChild(mgr);

    var editingKey = null;

    function renderList() {
      var q    = (document.getElementById('sfsnip-s-input').value || '').toLowerCase().trim();
      var keys = Object.keys(snippets)
        .filter(function (k) { return !q || k.includes(q) || snippets[k].toLowerCase().includes(q); })
        .sort();

      var count = Object.keys(snippets).length;
      document.getElementById('sfsnip-footer-count').textContent =
        count + ' snippet' + (count !== 1 ? 's' : '') + ' · browser-only';

      var list = document.getElementById('sfsnip-list');
      if (!keys.length) {
        list.innerHTML = '<div id="sfsnip-empty">' +
          (q ? 'No snippets match that search.' : 'No snippets yet.<br>Add your first one below.') +
          '</div>';
        return;
      }

      list.innerHTML = keys.map(function (k) {
        return (
          '<div class="sfsnip-item">' +
            '<span class="sfsnip-item-key">' + esc(k) + '</span>' +
            '<div class="sfsnip-item-body">' +
              '<div class="sfsnip-item-text">' + esc(snippets[k]) + '</div>' +
              '<div class="sfsnip-item-chars">' + snippets[k].length + ' chars</div>' +
            '</div>' +
            '<div class="sfsnip-item-acts">' +
              '<button class="sfsnip-ibtn edit-btn" data-k="' + esc(k) + '" title="Edit">✎</button>' +
              '<button class="sfsnip-ibtn del del-btn" data-k="' + esc(k) + '" title="Delete">✕</button>' +
            '</div>' +
          '</div>'
        );
      }).join('');

      list.querySelectorAll('.edit-btn').forEach(function (btn) {
        btn.addEventListener('click', function () { startEdit(btn.dataset.k); });
      });
      list.querySelectorAll('.del-btn').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (!confirm('Delete snippet "' + btn.dataset.k + '"?')) return;
          delete snippets[btn.dataset.k];
          saveSnippets();
          if (editingKey === btn.dataset.k) cancelEdit();
          renderList();
        });
      });
    }

    function startEdit(key) {
      editingKey = key;
      document.getElementById('sfsnip-form').classList.add('editing');
      document.getElementById('sfsnip-form-label').textContent    = 'Edit snippet';
      document.getElementById('sfsnip-f-trigger').value           = key;
      document.getElementById('sfsnip-f-trigger').disabled        = true;
      document.getElementById('sfsnip-f-text').value              = snippets[key];
      document.getElementById('sfsnip-f-save').textContent        = 'Save changes';
      document.getElementById('sfsnip-f-cancel').style.display    = '';
      document.getElementById('sfsnip-f-text').focus();
    }

    function cancelEdit() {
      editingKey = null;
      document.getElementById('sfsnip-form').classList.remove('editing');
      document.getElementById('sfsnip-form-label').textContent    = 'Add new snippet';
      document.getElementById('sfsnip-f-trigger').value           = '';
      document.getElementById('sfsnip-f-trigger').disabled        = false;
      document.getElementById('sfsnip-f-text').value              = '';
      document.getElementById('sfsnip-f-save').textContent        = 'Add snippet';
      document.getElementById('sfsnip-f-cancel').style.display    = 'none';
      document.getElementById('sfsnip-form-err').textContent      = '';
    }

    function saveForm() {
      var trigger = document.getElementById('sfsnip-f-trigger').value.trim();
      var text    = document.getElementById('sfsnip-f-text').value.trim();
      var err     = document.getElementById('sfsnip-form-err');
      if (!trigger)                         { err.textContent = 'Trigger is required.';            return; }
      if (!trigger.startsWith('/'))         { err.textContent = 'Trigger must start with /';       return; }
      if (/\s/.test(trigger))               { err.textContent = 'Trigger cannot contain spaces.';  return; }
      if (trigger.length < 2)              { err.textContent = 'Trigger needs at least 2 chars.'; return; }
      if (!text)                            { err.textContent = 'Reply text cannot be empty.';     return; }
      if (!editingKey && snippets[trigger]) { err.textContent = 'That trigger already exists.';    return; }
      err.textContent = '';
      snippets[editingKey || trigger] = text;
      saveSnippets();
      cancelEdit();
      renderList();
      toast('Snippet saved!');
    }

    function exportJSON() {
      var blob = new Blob([JSON.stringify(snippets, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'sf-snippets-backup.json';
      a.click();
      URL.revokeObjectURL(a.href);
    }

    document.getElementById('sfsnip-s-input').addEventListener('input', renderList);
    document.getElementById('sfsnip-f-save').addEventListener('click', saveForm);
    document.getElementById('sfsnip-f-cancel').addEventListener('click', cancelEdit);
    document.getElementById('sfsnip-mgr-close').addEventListener('click', function () {
      mgr.style.display = 'none';
    });
    document.getElementById('sfsnip-export-btn').addEventListener('click', exportJSON);
    document.getElementById('sfsnip-f-trigger').addEventListener('input', function () {
      if (this.value && !this.value.startsWith('/')) this.value = '/' + this.value;
    });
    document.getElementById('sfsnip-f-text').addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') saveForm();
    });

    renderList();
  }

  /* ────────────────────────────────────────────────────────────
     INIT
  ──────────────────────────────────────────────────────────── */
  injectCSS();
  loadSnippets();
  ensurePopup();
  buildManager();
  toast('SF Snippets active — type /trigger in any comment box');

})();
