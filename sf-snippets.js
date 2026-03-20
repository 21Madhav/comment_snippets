(function () {
  'use strict';

  if (window.__sfsnip_loaded) {
    var existing = document.getElementById('sfsnip-mgr');
    if (existing) existing.style.display = existing.style.display === 'none' ? 'flex' : 'none';
    return;
  }
  window.__sfsnip_loaded = true;

  /* ── Constants ── */
  var STORAGE_KEY = 'sf_snippets_v1';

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

  /* ── Storage ── */
  var snippets = {};

  function loadSnippets() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      snippets = raw ? JSON.parse(raw) : Object.assign({}, DEFAULT_SNIPPETS);
      if (!raw) localStorage.setItem(STORAGE_KEY, JSON.stringify(snippets));
    } catch (e) { snippets = Object.assign({}, DEFAULT_SNIPPETS); }
  }

  function saveSnippets() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snippets));
  }

  /* ── CSS ── */
  function injectCSS() {
    if (document.getElementById('sfsnip-css')) return;
    var s = document.createElement('style');
    s.id = 'sfsnip-css';
    s.textContent = [
      /* Panel */
      '#sfsnip-mgr{position:fixed;bottom:20px;right:20px;z-index:2147483647;width:420px;background:#fff;border:1px solid #d1d5db;border-radius:14px;box-shadow:0 8px 40px rgba(0,0,0,.18);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;font-size:13px;color:#111827;display:flex;flex-direction:column;overflow:hidden}',
      /* Header */
      '#sfsnip-hdr{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid #e5e7eb;background:#f9fafb;flex-shrink:0}',
      '#sfsnip-logo{width:28px;height:28px;background:#1b5faa;border-radius:7px;display:flex;align-items:center;justify-content:center;flex-shrink:0}',
      '#sfsnip-logo-i{width:13px;height:13px;border-radius:50%;border:2.5px solid rgba(255,255,255,.9)}',
      '#sfsnip-title{font-size:13px;font-weight:700;color:#111827;flex:1}',
      '#sfsnip-close{width:26px;height:26px;border:1px solid #e5e7eb;border-radius:6px;background:transparent;cursor:pointer;font-size:15px;color:#6b7280;display:flex;align-items:center;justify-content:center;line-height:1}',
      '#sfsnip-close:hover{background:#f3f4f6;color:#111827}',
      /* Tabs */
      '#sfsnip-tabs{display:flex;border-bottom:1px solid #e5e7eb;flex-shrink:0}',
      '.sfsnip-tab{flex:1;padding:9px 0;font-size:12px;font-weight:500;color:#6b7280;background:transparent;border:none;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px;font-family:inherit}',
      '.sfsnip-tab:hover{color:#111827}',
      '.sfsnip-tab.active{color:#1b5faa;border-bottom-color:#1b5faa}',
      /* Use tab */
      '#sfsnip-use{padding:14px;display:flex;flex-direction:column;gap:10px}',
      '#sfsnip-use label{font-size:11px;font-weight:600;color:#6b7280;text-transform:uppercase;letter-spacing:.4px;display:block;margin-bottom:4px}',
      '#sfsnip-trigger-wrap{position:relative}',
      '#sfsnip-trigger{width:100%;padding:8px 10px;border:1px solid #e5e7eb;border-radius:7px;font-size:13px;font-family:monospace;color:#1b5faa;outline:none;background:#fff}',
      '#sfsnip-trigger:focus{border-color:#1b5faa;box-shadow:0 0 0 2px rgba(27,95,170,.1)}',
      '#sfsnip-match-badge{position:absolute;right:8px;top:50%;transform:translateY(-50%);font-size:10px;font-weight:600;padding:2px 7px;border-radius:10px;pointer-events:none}',
      '#sfsnip-match-badge.found{background:#dcfce7;color:#15803d}',
      '#sfsnip-match-badge.notfound{background:#fef2f2;color:#dc2626}',
      '#sfsnip-preview{width:100%;min-height:120px;padding:9px 10px;border:1px solid #e5e7eb;border-radius:7px;font-size:13px;font-family:inherit;color:#111827;outline:none;resize:vertical;line-height:1.6;background:#fff}',
      '#sfsnip-preview:focus{border-color:#1b5faa;box-shadow:0 0 0 2px rgba(27,95,170,.1)}',
      '#sfsnip-preview.empty{background:#f9fafb;color:#9ca3af}',
      '#sfsnip-copy-btn{width:100%;padding:10px;background:#1b5faa;color:#fff;border:none;border-radius:8px;font-size:13px;font-weight:600;cursor:pointer;font-family:inherit;transition:background .1s}',
      '#sfsnip-copy-btn:hover{background:#1a4f91}',
      '#sfsnip-copy-btn:disabled{background:#93c5fd;cursor:default}',
      '#sfsnip-copy-hint{font-size:11px;color:#9ca3af;text-align:center}',
      '#sfsnip-suggestions{display:flex;flex-wrap:wrap;gap:6px}',
      '.sfsnip-sug{font-family:monospace;font-size:11px;background:#eff6ff;color:#1b5faa;border:1px solid #bfdbfe;border-radius:4px;padding:3px 9px;cursor:pointer}',
      '.sfsnip-sug:hover{background:#dbeafe}',
      /* Manage tab */
      '#sfsnip-manage{display:flex;flex-direction:column}',
      '#sfsnip-search-wrap{padding:10px 14px;border-bottom:1px solid #f3f4f6;flex-shrink:0}',
      '#sfsnip-search{width:100%;padding:7px 10px;border:1px solid #e5e7eb;border-radius:7px;font-size:12px;outline:none;background:#f9fafb;color:#111827;font-family:inherit}',
      '#sfsnip-search:focus{border-color:#1b5faa;background:#fff;box-shadow:0 0 0 2px rgba(27,95,170,.1)}',
      '#sfsnip-list{max-height:200px;overflow-y:auto;padding:4px 0}',
      '.sfsnip-item{display:flex;align-items:flex-start;gap:10px;padding:8px 14px;border-bottom:1px solid #f9fafb}',
      '.sfsnip-item:hover{background:#f9fafb}',
      '.sfsnip-item:last-child{border-bottom:none}',
      '.sfsnip-item-key{font-family:monospace;font-size:11px;background:#eff6ff;color:#1b5faa;padding:2px 8px;border-radius:4px;border:1px solid #bfdbfe;flex-shrink:0;min-width:78px;text-align:center;margin-top:2px}',
      '.sfsnip-item-body{flex:1;min-width:0}',
      '.sfsnip-item-text{font-size:12px;color:#374151;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.sfsnip-item-acts{display:flex;gap:4px;flex-shrink:0}',
      '.sfsnip-ibtn{width:26px;height:26px;border:1px solid #e5e7eb;border-radius:6px;background:transparent;cursor:pointer;display:flex;align-items:center;justify-content:center;color:#6b7280;font-size:13px}',
      '.sfsnip-ibtn:hover{background:#f3f4f6}',
      '.sfsnip-ibtn.del:hover{background:#fef2f2;color:#dc2626;border-color:#fca5a5}',
      '#sfsnip-empty{padding:20px 14px;text-align:center;color:#9ca3af;font-size:12px}',
      /* Form */
      '#sfsnip-form{padding:12px 14px;border-top:1px solid #e5e7eb;background:#f9fafb;flex-shrink:0}',
      '#sfsnip-form.editing{background:#fffbeb;border-top-color:#fcd34d}',
      '#sfsnip-form-title{font-size:10px;font-weight:700;color:#6b7280;text-transform:uppercase;letter-spacing:.4px;margin-bottom:7px}',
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
      '.sfsnip-btn-primary{background:#1b5faa;color:#fff}',
      '.sfsnip-btn-primary:hover{background:#1a4f91}',
      '.sfsnip-btn-secondary{background:transparent;color:#6b7280;border-color:#e5e7eb}',
      '.sfsnip-btn-secondary:hover{background:#f3f4f6}',
      /* Footer */
      '#sfsnip-footer{display:flex;justify-content:space-between;align-items:center;padding:7px 14px;border-top:1px solid #f3f4f6;background:#f9fafb;flex-shrink:0}',
      '#sfsnip-count{font-size:10px;color:#9ca3af}',
      '#sfsnip-export{font-size:11px;color:#1b5faa;background:none;border:none;cursor:pointer;text-decoration:underline;font-family:inherit}',
      /* Toast */
      '#sfsnip-toast{position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#111827;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;font-size:12px;font-weight:500;padding:9px 20px;border-radius:8px;z-index:2147483647;opacity:0;transition:opacity .2s;pointer-events:none;white-space:nowrap}',
      '#sfsnip-toast.on{opacity:1}'
    ].join('');
    document.head.appendChild(s);
  }

  /* ── Toast ── */
  function toast(msg) {
    var t = document.getElementById('sfsnip-toast');
    if (!t) { t = document.createElement('div'); t.id = 'sfsnip-toast'; document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.classList.remove('on'); }, 3000);
  }

  /* ── Escape HTML ── */
  function esc(s) {
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  /* ── Build panel ── */
  function buildPanel() {
    if (document.getElementById('sfsnip-mgr')) return;

    var mgr = document.createElement('div');
    mgr.id = 'sfsnip-mgr';
    mgr.innerHTML =
      /* Header */
      '<div id="sfsnip-hdr">' +
        '<div id="sfsnip-logo"><div id="sfsnip-logo-i"></div></div>' +
        '<div id="sfsnip-title">SF Snippets</div>' +
        '<button id="sfsnip-close" title="Close">✕</button>' +
      '</div>' +

      /* Tabs */
      '<div id="sfsnip-tabs">' +
        '<button class="sfsnip-tab active" data-tab="use">Use snippet</button>' +
        '<button class="sfsnip-tab" data-tab="manage">Manage snippets</button>' +
      '</div>' +

      /* ── USE TAB ── */
      '<div id="sfsnip-use">' +
        '<div>' +
          '<label>Trigger</label>' +
          '<div id="sfsnip-trigger-wrap">' +
            '<input id="sfsnip-trigger" type="text" placeholder="/chase" autocomplete="off" spellcheck="false" />' +
            '<span id="sfsnip-match-badge" style="display:none"></span>' +
          '</div>' +
        '</div>' +
        '<div id="sfsnip-suggestions"></div>' +
        '<div>' +
          '<label>Reply text — edit before copying</label>' +
          '<textarea id="sfsnip-preview" placeholder="Type a trigger above to load a snippet..."></textarea>' +
        '</div>' +
        '<button id="sfsnip-copy-btn" disabled>Copy to clipboard</button>' +
        '<div id="sfsnip-copy-hint">Then click the Salesforce comment box and press Ctrl+V</div>' +
      '</div>' +

      /* ── MANAGE TAB ── */
      '<div id="sfsnip-manage" style="display:none">' +
        '<div id="sfsnip-search-wrap">' +
          '<input id="sfsnip-search" type="text" placeholder="Search snippets..." autocomplete="off" />' +
        '</div>' +
        '<div id="sfsnip-list"></div>' +
        '<div id="sfsnip-form">' +
          '<div id="sfsnip-form-title">Add new snippet</div>' +
          '<div id="sfsnip-form-hint">Use <code>[PLACEHOLDER]</code> for parts to fill in — e.g. <code>[TIMEFRAME]</code></div>' +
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
        '<div id="sfsnip-footer">' +
          '<span id="sfsnip-count"></span>' +
          '<button id="sfsnip-export">Export JSON backup</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(mgr);

    /* ── Tab switching ── */
    mgr.querySelectorAll('.sfsnip-tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        mgr.querySelectorAll('.sfsnip-tab').forEach(function (t) { t.classList.remove('active'); });
        tab.classList.add('active');
        document.getElementById('sfsnip-use').style.display    = tab.dataset.tab === 'use'    ? 'flex' : 'none';
        document.getElementById('sfsnip-manage').style.display = tab.dataset.tab === 'manage' ? 'flex' : 'none';
      });
    });

    /* ── Close ── */
    document.getElementById('sfsnip-close').addEventListener('click', function () {
      mgr.style.display = 'none';
    });

    /* ════════════════════════════════
       USE TAB LOGIC
    ════════════════════════════════ */
    var triggerInput  = document.getElementById('sfsnip-trigger');
    var previewArea   = document.getElementById('sfsnip-preview');
    var copyBtn       = document.getElementById('sfsnip-copy-btn');
    var matchBadge    = document.getElementById('sfsnip-match-badge');
    var suggestionsEl = document.getElementById('sfsnip-suggestions');

    function renderSuggestions(query) {
      var keys = Object.keys(snippets).sort();
      var matching = query
        ? keys.filter(function (k) { return k.startsWith(query); })
        : keys;

      suggestionsEl.innerHTML = matching.map(function (k) {
        return '<span class="sfsnip-sug" data-k="' + esc(k) + '">' + esc(k) + '</span>';
      }).join('');

      suggestionsEl.querySelectorAll('.sfsnip-sug').forEach(function (pill) {
        pill.addEventListener('click', function () {
          triggerInput.value = pill.dataset.k;
          loadSnippetPreview(pill.dataset.k);
        });
      });
    }

    function loadSnippetPreview(trigger) {
      var key = trigger.trim();
      if (snippets[key]) {
        previewArea.value = snippets[key];
        previewArea.classList.remove('empty');
        copyBtn.disabled = false;
        matchBadge.textContent = 'found';
        matchBadge.className = 'found';
        matchBadge.style.display = '';
      } else {
        previewArea.value = '';
        previewArea.placeholder = key.length > 1
          ? 'No snippet found for "' + key + '"'
          : 'Type a trigger above to load a snippet...';
        previewArea.classList.add('empty');
        copyBtn.disabled = true;
        if (key.length > 1) {
          matchBadge.textContent = 'not found';
          matchBadge.className = 'notfound';
          matchBadge.style.display = '';
        } else {
          matchBadge.style.display = 'none';
        }
      }
    }

    triggerInput.addEventListener('input', function () {
      var val = this.value.trim();
      /* Auto-prepend / */
      if (val && !val.startsWith('/')) { this.value = '/' + val; val = this.value.trim(); }
      loadSnippetPreview(val);
      renderSuggestions(val);
    });

    copyBtn.addEventListener('click', function () {
      var text = previewArea.value;
      if (!text) return;
      navigator.clipboard.writeText(text).then(function () {
        toast('Copied! Now click the comment box and press Ctrl+V');
        copyBtn.textContent = 'Copied!';
        setTimeout(function () { copyBtn.textContent = 'Copy to clipboard'; }, 2000);
      }).catch(function () {
        /* Fallback for older browsers */
        previewArea.select();
        document.execCommand('copy');
        toast('Copied! Now click the comment box and press Ctrl+V');
      });
    });

    /* Show all suggestions on load */
    renderSuggestions('');

    /* ════════════════════════════════
       MANAGE TAB LOGIC
    ════════════════════════════════ */
    var editingKey = null;

    function renderList() {
      var q    = (document.getElementById('sfsnip-search').value || '').toLowerCase().trim();
      var keys = Object.keys(snippets)
        .filter(function (k) { return !q || k.includes(q) || snippets[k].toLowerCase().includes(q); })
        .sort();

      var count = Object.keys(snippets).length;
      document.getElementById('sfsnip-count').textContent = count + ' snippet' + (count !== 1 ? 's' : '');

      var list = document.getElementById('sfsnip-list');
      if (!keys.length) {
        list.innerHTML = '<div id="sfsnip-empty">' + (q ? 'No snippets match.' : 'No snippets yet.') + '</div>';
        return;
      }
      list.innerHTML = keys.map(function (k) {
        return (
          '<div class="sfsnip-item">' +
            '<span class="sfsnip-item-key">' + esc(k) + '</span>' +
            '<div class="sfsnip-item-body">' +
              '<div class="sfsnip-item-text">' + esc(snippets[k]) + '</div>' +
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
          if (!confirm('Delete "' + btn.dataset.k + '"?')) return;
          delete snippets[btn.dataset.k];
          saveSnippets();
          if (editingKey === btn.dataset.k) cancelEdit();
          renderList();
          renderSuggestions(triggerInput.value.trim());
        });
      });
    }

    function startEdit(key) {
      editingKey = key;
      document.getElementById('sfsnip-form').classList.add('editing');
      document.getElementById('sfsnip-form-title').textContent      = 'Edit snippet';
      document.getElementById('sfsnip-f-trigger').value             = key;
      document.getElementById('sfsnip-f-trigger').disabled          = true;
      document.getElementById('sfsnip-f-text').value                = snippets[key];
      document.getElementById('sfsnip-f-save').textContent          = 'Save changes';
      document.getElementById('sfsnip-f-cancel').style.display      = '';
      document.getElementById('sfsnip-f-text').focus();
    }

    function cancelEdit() {
      editingKey = null;
      document.getElementById('sfsnip-form').classList.remove('editing');
      document.getElementById('sfsnip-form-title').textContent      = 'Add new snippet';
      document.getElementById('sfsnip-f-trigger').value             = '';
      document.getElementById('sfsnip-f-trigger').disabled          = false;
      document.getElementById('sfsnip-f-text').value                = '';
      document.getElementById('sfsnip-f-save').textContent          = 'Add snippet';
      document.getElementById('sfsnip-f-cancel').style.display      = 'none';
      document.getElementById('sfsnip-form-err').textContent        = '';
    }

    function saveForm() {
      var trigger = document.getElementById('sfsnip-f-trigger').value.trim();
      var text    = document.getElementById('sfsnip-f-text').value.trim();
      var err     = document.getElementById('sfsnip-form-err');
      if (!trigger)                         { err.textContent = 'Trigger is required.';           return; }
      if (!trigger.startsWith('/'))         { err.textContent = 'Trigger must start with /';      return; }
      if (/\s/.test(trigger))               { err.textContent = 'No spaces allowed in trigger.';  return; }
      if (trigger.length < 2)              { err.textContent = 'Trigger needs at least 2 chars.';return; }
      if (!text)                            { err.textContent = 'Reply text cannot be empty.';    return; }
      if (!editingKey && snippets[trigger]) { err.textContent = 'That trigger already exists.';   return; }
      err.textContent = '';
      snippets[editingKey || trigger] = text;
      saveSnippets();
      cancelEdit();
      renderList();
      renderSuggestions(triggerInput.value.trim());
      toast('Snippet saved!');
    }

    document.getElementById('sfsnip-search').addEventListener('input', renderList);
    document.getElementById('sfsnip-f-save').addEventListener('click', saveForm);
    document.getElementById('sfsnip-f-cancel').addEventListener('click', cancelEdit);
    document.getElementById('sfsnip-export').addEventListener('click', function () {
      var blob = new Blob([JSON.stringify(snippets, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'sf-snippets-backup.json';
      a.click();
      URL.revokeObjectURL(a.href);
    });
    document.getElementById('sfsnip-f-trigger').addEventListener('input', function () {
      if (this.value && !this.value.startsWith('/')) this.value = '/' + this.value;
    });
    document.getElementById('sfsnip-f-text').addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') saveForm();
    });

    renderList();
  }

  /* ── Init ── */
  injectCSS();
  loadSnippets();
  buildPanel();
  toast('SF Snippets ready — use the panel to load and copy replies');

})();
