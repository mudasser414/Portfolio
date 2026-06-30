/* ============================================================
   MG to ML Calculator — script.js
   Vanilla JS. Handles conversion, validation, history,
   dark mode, toasts, copy, and instant calculation.
   ============================================================ */

(function () {
  'use strict';

  /* ---------- Element references ---------- */
  const form = document.getElementById('calc-form');
  const amountInput = document.getElementById('amount');
  const concInput = document.getElementById('concentration');
  const precisionSelect = document.getElementById('precision');
  const instantToggle = document.getElementById('instant-toggle');

  const calcBtn = document.getElementById('calc-btn');
  const swapBtn = document.getElementById('swap-btn');
  const copyBtn = document.getElementById('copy-btn');

  const resultBox = document.getElementById('result');
  const resultValue = document.getElementById('result-value');
  const resultCalc = document.getElementById('result-calc');

  const amountError = document.getElementById('amount-error');
  const concError = document.getElementById('concentration-error');

  const historyList = document.getElementById('history-list');
  const clearHistoryBtn = document.getElementById('clear-history');

  const themeToggle = document.getElementById('theme-toggle');
  const themeIcon = themeToggle.querySelector('.theme-icon');
  const toast = document.getElementById('toast');
  const yearEl = document.getElementById('year');

  const HISTORY_KEY = 'mgml_history';
  const THEME_KEY = 'mgml_theme';
  const MAX_HISTORY = 8;

  let lastResultText = '';
  let toastTimer = null;

  /* ---------- Utilities ---------- */

  // Parse an input string into a finite, non-negative number, or null.
  function parseNumber(value) {
    if (value === null || value === undefined) return null;
    const trimmed = String(value).trim();
    if (trimmed === '') return null;
    const num = Number(trimmed);
    if (!Number.isFinite(num)) return null;
    return num;
  }

  // Format a number to the chosen precision, trimming trailing zeros.
  function formatResult(num, decimals) {
    const fixed = num.toFixed(decimals);
    // Trim trailing zeros but keep at least one decimal if there was a fraction.
    return parseFloat(fixed).toString();
  }

  function showToast(message, type) {
    toast.textContent = message;
    toast.hidden = false;
    toast.className = 'toast show' + (type ? ' toast-' + type : '');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove('show');
    }, 2600);
  }

  function setFieldError(field, errorEl, message) {
    if (message) {
      field.classList.add('invalid');
      errorEl.textContent = message;
      field.querySelector('input').setAttribute('aria-invalid', 'true');
    } else {
      field.classList.remove('invalid');
      errorEl.textContent = '';
      field.querySelector('input').removeAttribute('aria-invalid');
    }
  }

  /* ---------- Validation ---------- */
  // Returns { amount, concentration } if valid, otherwise null.
  function validateInputs(silent) {
    const amountField = amountInput.closest('.field');
    const concField = concInput.closest('.field');

    const amount = parseNumber(amountInput.value);
    const concentration = parseNumber(concInput.value);

    let ok = true;

    // Amount checks
    if (amount === null) {
      if (!silent) setFieldError(amountField, amountError, 'Please enter the amount in mg.');
      ok = false;
    } else if (amount < 0) {
      if (!silent) setFieldError(amountField, amountError, 'Amount cannot be negative.');
      ok = false;
    } else {
      setFieldError(amountField, amountError, '');
    }

    // Concentration checks
    if (concentration === null) {
      if (!silent) setFieldError(concField, concError, 'Please enter the concentration in mg/mL.');
      ok = false;
    } else if (concentration < 0) {
      if (!silent) setFieldError(concField, concError, 'Concentration cannot be negative.');
      ok = false;
    } else if (concentration === 0) {
      // Prevent division by zero.
      if (!silent) setFieldError(concField, concError, 'Concentration cannot be zero (cannot divide by zero).');
      ok = false;
    } else {
      setFieldError(concField, concError, '');
    }

    if (!ok) return null;
    return { amount: amount, concentration: concentration };
  }

  /* ---------- Core calculation ---------- */
  function compute(amount, concentration, decimals) {
    const ml = amount / concentration;
    return {
      ml: ml,
      display: formatResult(ml, decimals),
      calcText: amount + ' mg ÷ ' + concentration + ' mg/mL = ' + formatResult(ml, decimals) + ' mL'
    };
  }

  function renderResult(data) {
    resultValue.textContent = data.display;
    resultCalc.textContent = data.calcText;
    resultBox.hidden = false;
    lastResultText = data.calcText;
  }

  // Main entry — validate, (optionally) show loading, compute, render, store.
  function runCalculation(options) {
    options = options || {};
    const valid = validateInputs(false);
    if (!valid) {
      if (!options.silent) showToast('Please fix the errors above.', 'error');
      return;
    }

    const decimals = parseInt(precisionSelect.value, 10) || 4;

    const finish = function () {
      const data = compute(valid.amount, valid.concentration, decimals);
      renderResult(data);
      addHistory(valid.amount, valid.concentration, data.display);
      calcBtn.classList.remove('loading');
      calcBtn.disabled = false;
    };

    // Show a short loading animation for the explicit Calculate action only.
    if (options.withLoading) {
      calcBtn.classList.add('loading');
      calcBtn.disabled = true;
      setTimeout(finish, 350);
    } else {
      finish();
    }
  }

  /* ---------- History (Local Storage) ---------- */
  function loadHistory() {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveHistory(items) {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
    } catch (e) {
      /* storage may be unavailable (private mode) — fail silently */
    }
  }

  function addHistory(amount, concentration, mlDisplay) {
    const items = loadHistory();
    items.unshift({
      amount: amount,
      concentration: concentration,
      ml: mlDisplay
    });
    if (items.length > MAX_HISTORY) items.length = MAX_HISTORY;
    saveHistory(items);
    renderHistory();
  }

  function renderHistory() {
    const items = loadHistory();
    historyList.innerHTML = '';

    if (!items.length) {
      const li = document.createElement('li');
      li.className = 'history-empty';
      li.textContent = 'No calculations yet. Your recent conversions will appear here.';
      historyList.appendChild(li);
      return;
    }

    items.forEach(function (item) {
      const li = document.createElement('li');
      li.className = 'history-item';

      const calc = document.createElement('span');
      calc.className = 'hi-calc';
      calc.textContent = item.amount + ' mg ÷ ' + item.concentration + ' mg/mL';

      const res = document.createElement('span');
      res.className = 'hi-result';
      res.textContent = item.ml + ' mL';

      li.appendChild(calc);
      li.appendChild(res);
      historyList.appendChild(li);
    });
  }

  function clearHistory() {
    saveHistory([]);
    renderHistory();
    showToast('History cleared.', 'success');
  }

  /* ---------- Dark mode ---------- */
  function applyTheme(theme) {
    if (theme === 'dark') {
      document.documentElement.setAttribute('data-theme', 'dark');
      themeIcon.textContent = '☀️';
      themeToggle.setAttribute('aria-pressed', 'true');
    } else {
      document.documentElement.removeAttribute('data-theme');
      themeIcon.textContent = '🌙';
      themeToggle.setAttribute('aria-pressed', 'false');
    }
  }

  function initTheme() {
    let theme = null;
    try {
      theme = localStorage.getItem(THEME_KEY);
    } catch (e) { /* ignore */ }

    if (!theme) {
      const prefersDark = window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      theme = prefersDark ? 'dark' : 'light';
    }
    applyTheme(theme);
  }

  function toggleTheme() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const next = isDark ? 'light' : 'dark';
    applyTheme(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch (e) { /* ignore */ }
  }

  /* ---------- Copy result ---------- */
  function copyResult() {
    if (!lastResultText) {
      showToast('Nothing to copy yet.', 'error');
      return;
    }
    const text = lastResultText;

    const onSuccess = function () { showToast('Result copied to clipboard!', 'success'); };
    const onFail = function () { showToast('Could not copy result.', 'error'); };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(onSuccess, onFail);
    } else {
      // Fallback for older browsers.
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'absolute';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        onSuccess();
      } catch (e) {
        onFail();
      }
      document.body.removeChild(ta);
    }
  }

  /* ---------- Swap / reset ---------- */
  function swapInputs() {
    const a = amountInput.value;
    amountInput.value = concInput.value;
    concInput.value = a;
    if (instantToggle.checked) runCalculation({ silent: true });
    showToast('Inputs swapped.');
  }

  function resetAll() {
    // Let the native reset clear fields, then tidy UI state.
    setTimeout(function () {
      setFieldError(amountInput.closest('.field'), amountError, '');
      setFieldError(concInput.closest('.field'), concError, '');
      resultBox.hidden = true;
      lastResultText = '';
    }, 0);
  }

  /* ---------- Examples ---------- */
  function initExamples() {
    const cards = document.querySelectorAll('.example-card');
    cards.forEach(function (card) {
      card.addEventListener('click', function () {
        amountInput.value = card.getAttribute('data-mg');
        concInput.value = card.getAttribute('data-conc');
        document.getElementById('calculator').scrollIntoView({ behavior: 'smooth' });
        runCalculation({ withLoading: true });
      });
    });
  }

  /* ---------- Instant calculation ---------- */
  function onInstantInput() {
    if (!instantToggle.checked) return;
    // Validate silently; only render if everything is valid.
    const valid = validateInputs(false);
    if (valid) {
      runCalculation({ silent: true });
    } else {
      resultBox.hidden = true;
    }
  }

  /* ---------- Event wiring ---------- */
  function init() {
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    initTheme();
    renderHistory();
    initExamples();

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      runCalculation({ withLoading: true });
    });

    swapBtn.addEventListener('click', swapInputs);
    form.addEventListener('reset', resetAll);
    copyBtn.addEventListener('click', copyResult);
    clearHistoryBtn.addEventListener('click', clearHistory);
    themeToggle.addEventListener('click', toggleTheme);

    // Instant calculation listeners.
    [amountInput, concInput, precisionSelect].forEach(function (el) {
      el.addEventListener('input', onInstantInput);
    });
    precisionSelect.addEventListener('change', function () {
      // If a result is already shown, re-render with new precision.
      if (!resultBox.hidden) onInstantInput();
    });

    // Keyboard: Enter on either input triggers calculation.
    [amountInput, concInput].forEach(function (el) {
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          runCalculation({ withLoading: true });
        }
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
