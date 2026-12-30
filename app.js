(function () {
  'use strict';

  const STORAGE_KEY = 'marathon_pace_pwa_state_v1';
  const INSTALL_DISMISS_KEY = 'marathon_pace_pwa_install_dismissed_v1';

  const calc = window.PaceCalc;

  const els = {
    statusBadge: document.getElementById('status-badge'),
    swStatus: document.getElementById('sw-status'),
    installBanner: document.getElementById('install-banner'),
    installHintText: document.getElementById('install-hint-text'),
    installBtn: document.getElementById('install-btn'),
    installDismissBtn: document.getElementById('install-dismiss-btn'),
    presetButtons: Array.from(document.querySelectorAll('[data-preset]')),
    customDistanceWrap: document.getElementById('custom-distance-wrap'),
    customDistanceInput: document.getElementById('custom-distance'),
    distanceDisplay: document.getElementById('distance-display'),
    tabTimeToPace: document.getElementById('tab-time-to-pace'),
    tabPaceToTime: document.getElementById('tab-pace-to-time'),
    panelTimeToPace: document.getElementById('panel-time-to-pace'),
    panelPaceToTime: document.getElementById('panel-pace-to-time'),
    calcForm: document.getElementById('calc-form'),
    finishHours: document.getElementById('finish-hours'),
    finishMinutes: document.getElementById('finish-minutes'),
    finishSeconds: document.getElementById('finish-seconds'),
    paceMinutes: document.getElementById('pace-minutes'),
    paceSeconds: document.getElementById('pace-seconds'),
    resetBtn: document.getElementById('reset-btn'),
    errorBox: document.getElementById('error-box'),
    errorText: document.getElementById('error-text'),
    resultSection: document.getElementById('result-section'),
    resultSummaryTag: document.getElementById('result-summary-tag'),
    primaryLabel: document.getElementById('primary-label'),
    primaryValue: document.getElementById('primary-value'),
    primaryUnit: document.getElementById('primary-unit'),
    primarySub: document.getElementById('primary-sub'),
    speedValue: document.getElementById('speed-value'),
    speedSub: document.getElementById('speed-sub'),
    splitsTbody: document.getElementById('splits-tbody'),
  };

  const DEFAULT_STATE = {
    preset: '42.195',
    customDistance: '1',
    mode: 'time-to-pace',
    finishHours: '4',
    finishMinutes: '0',
    finishSeconds: '0',
    paceMinutes: '5',
    paceSeconds: '30',
  };

  let state = loadState();
  let deferredPrompt = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return Object.assign({}, DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      return Object.assign({}, DEFAULT_STATE, parsed);
    } catch (_) {
      return Object.assign({}, DEFAULT_STATE);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // Ignore storage errors (e.g., private browsing quota)
    }
  }

  function syncInputsFromState() {
    els.customDistanceInput.value = state.customDistance;
    els.finishHours.value = state.finishHours;
    els.finishMinutes.value = state.finishMinutes;
    els.finishSeconds.value = state.finishSeconds;
    els.paceMinutes.value = state.paceMinutes;
    els.paceSeconds.value = state.paceSeconds;

    els.presetButtons.forEach(function (btn) {
      const active = btn.dataset.preset === state.preset;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });

    const isCustom = state.preset === 'custom';
    els.customDistanceWrap.hidden = !isCustom;

    const isTimeMode = state.mode === 'time-to-pace';
    els.tabTimeToPace.classList.toggle('is-active', isTimeMode);
    els.tabTimeToPace.setAttribute('aria-selected', isTimeMode ? 'true' : 'false');
    els.panelTimeToPace.hidden = !isTimeMode;

    els.tabPaceToTime.classList.toggle('is-active', !isTimeMode);
    els.tabPaceToTime.setAttribute('aria-selected', !isTimeMode ? 'true' : 'false');
    els.panelPaceToTime.hidden = isTimeMode;
  }

  function getActiveDistanceRaw() {
    return state.preset === 'custom' ? els.customDistanceInput.value : state.preset;
  }

  function updateDistancePill(rawDistance) {
    const num = Number(String(rawDistance).trim());
    if (String(rawDistance).trim() === '' || !Number.isFinite(num)) {
      els.distanceDisplay.textContent = '-- km';
      return;
    }
    els.distanceDisplay.textContent = calc.formatDistance(num) + ' km';
  }

  function renderError(message) {
    els.errorBox.hidden = false;
    els.errorText.textContent = message;
    els.resultSection.classList.add('is-invalid');
    els.resultSummaryTag.textContent = '輸入錯誤';
    els.primaryLabel.textContent = state.mode === 'time-to-pace' ? '每公里配速' : '預估完賽時間';
    els.primaryValue.textContent = '--';
    els.primaryUnit.textContent = '';
    els.primarySub.textContent = '請修正輸入後再計算';
    els.speedValue.textContent = '--';
    els.speedSub.textContent = '等待有效輸入';
    els.splitsTbody.innerHTML =
      '<tr><td colspan="3" style="text-align:center;color:#94a3b8;">目前無法產生分段時間</td></tr>';
  }

  function renderResult(result) {
    els.errorBox.hidden = true;
    els.errorText.textContent = '';
    els.resultSection.classList.remove('is-invalid');
    els.resultSummaryTag.textContent = result.distanceLabel;

    if (result.mode === 'time-to-pace') {
      els.primaryLabel.textContent = '每公里配速';
      els.primaryValue.textContent = result.paceFormatted;
      els.primaryUnit.textContent = '/km';
      els.primarySub.textContent =
        '完賽時間 ' + result.timeFormatted + '（' + result.timeZh + '）';
      els.speedSub.textContent = '均速換算（每小時公里數）';
    } else {
      els.primaryLabel.textContent = '預估完賽時間';
      els.primaryValue.textContent = result.timeFormatted;
      els.primaryUnit.textContent = '';
      els.primarySub.textContent =
        '約 ' + result.timeZh + '・配速 ' + result.paceDisplay;
      els.speedSub.textContent = '對應跑步機設定時速';
    }

    els.speedValue.textContent = result.speedFormatted;

    const fragment = document.createDocumentFragment();
    result.splits.forEach(function (row) {
      const tr = document.createElement('tr');
      if (row.isFinish) tr.className = 'is-finish';

      const tdLabel = document.createElement('td');
      tdLabel.textContent = row.label;

      const tdKm = document.createElement('td');
      tdKm.textContent = row.kmText;

      const tdTime = document.createElement('td');
      tdTime.className = 'time-cell';
      tdTime.textContent = row.timeText;

      tr.appendChild(tdLabel);
      tr.appendChild(tdKm);
      tr.appendChild(tdTime);
      fragment.appendChild(tr);
    });

    els.splitsTbody.innerHTML = '';
    els.splitsTbody.appendChild(fragment);
  }

  function runCalculation() {
    const rawDistance = getActiveDistanceRaw();
    updateDistancePill(rawDistance);

    let result;
    if (state.mode === 'time-to-pace') {
      result = calc.calculateFromFinishTime(
        rawDistance,
        els.finishHours.value,
        els.finishMinutes.value,
        els.finishSeconds.value
      );
    } else {
      result = calc.calculateFromTargetPace(
        rawDistance,
        els.paceMinutes.value,
        els.paceSeconds.value
      );
    }

    if (!result.ok) {
      renderError(result.error);
      return;
    }

    renderResult(result);
  }

  function handlePresetClick(event) {
    const preset = event.currentTarget.dataset.preset;
    state.preset = preset;
    syncInputsFromState();
    saveState();
    if (preset === 'custom') {
      els.customDistanceInput.focus();
      els.customDistanceInput.select();
    }
    runCalculation();
  }

  function switchMode(newMode) {
    if (state.mode === newMode) return;
    state.mode = newMode;
    syncInputsFromState();
    saveState();
    runCalculation();
  }

  function captureInputsToState() {
    state.customDistance = els.customDistanceInput.value;
    state.finishHours = els.finishHours.value;
    state.finishMinutes = els.finishMinutes.value;
    state.finishSeconds = els.finishSeconds.value;
    state.paceMinutes = els.paceMinutes.value;
    state.paceSeconds = els.paceSeconds.value;
    saveState();
  }

  function handleReset() {
    state = Object.assign({}, DEFAULT_STATE);
    syncInputsFromState();
    saveState();
    runCalculation();
  }

  function updateNetworkBadge() {
    if (navigator.onLine) {
      els.statusBadge.textContent = '離線可用';
      els.statusBadge.classList.remove('is-offline');
    } else {
      els.statusBadge.textContent = '離線模式';
      els.statusBadge.classList.add('is-offline');
    }
  }

  function setupInstallHints() {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;
    if (isStandalone) return;

    let dismissed = false;
    try {
      dismissed = localStorage.getItem(INSTALL_DISMISS_KEY) === '1';
    } catch (_) {
      dismissed = false;
    }

    const ua = navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;

    if (isIOS && !dismissed) {
      els.installHintText.textContent =
        'iPhone 請點 Safari 下方「分享」→「加入主畫面」。';
      els.installBtn.hidden = true;
      els.installBanner.hidden = false;
    }

    window.addEventListener('beforeinstallprompt', function (event) {
      event.preventDefault();
      deferredPrompt = event;
      if (dismissed) return;
      els.installHintText.textContent =
        '點「安裝」即可加入主畫面，離線也能開啟。';
      els.installBtn.hidden = false;
      els.installBanner.hidden = false;
    });

    els.installBtn.addEventListener('click', function () {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      deferredPrompt.userChoice.finally(function () {
        deferredPrompt = null;
        els.installBanner.hidden = true;
      });
    });

    els.installDismissBtn.addEventListener('click', function () {
      els.installBanner.hidden = true;
      try {
        localStorage.setItem(INSTALL_DISMISS_KEY, '1');
      } catch (_) {
        // Ignore storage errors
      }
    });

    window.addEventListener('appinstalled', function () {
      els.installBanner.hidden = true;
      els.swStatus.textContent = '已安裝至主畫面，支援離線使用';
    });
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) {
      els.swStatus.textContent = '此瀏覽器不支援 Service Worker 離線快取';
      return;
    }

    window.addEventListener('load', function () {
      navigator.serviceWorker
        .register('./sw.js', { scope: './' })
        .then(function (registration) {
          if (registration.active) {
            els.swStatus.textContent = '離線快取已啟用，可斷網使用';
          } else {
            els.swStatus.textContent = '離線快取已安裝，準備就緒';
          }

          registration.addEventListener('updatefound', function () {
            const installing = registration.installing;
            if (!installing) return;
            installing.addEventListener('statechange', function () {
              if (installing.state === 'activated') {
                els.swStatus.textContent = '離線快取已更新完成';
              }
            });
          });
        })
        .catch(function (err) {
          els.swStatus.textContent = '離線快取註冊失敗：' + (err && err.message ? err.message : '未知錯誤');
        });
    });
  }

  function bindEvents() {
    els.presetButtons.forEach(function (btn) {
      btn.addEventListener('click', handlePresetClick);
    });

    els.tabTimeToPace.addEventListener('click', function () {
      switchMode('time-to-pace');
    });

    els.tabPaceToTime.addEventListener('click', function () {
      switchMode('pace-to-time');
    });

    [
      els.customDistanceInput,
      els.finishHours,
      els.finishMinutes,
      els.finishSeconds,
      els.paceMinutes,
      els.paceSeconds,
    ].forEach(function (input) {
      input.addEventListener('input', function () {
        captureInputsToState();
        runCalculation();
      });
    });

    els.calcForm.addEventListener('submit', function (event) {
      event.preventDefault();
      captureInputsToState();
      runCalculation();
    });

    els.resetBtn.addEventListener('click', handleReset);

    window.addEventListener('online', updateNetworkBadge);
    window.addEventListener('offline', updateNetworkBadge);
  }

  function init() {
    syncInputsFromState();
    bindEvents();
    updateNetworkBadge();
    setupInstallHints();
    registerServiceWorker();
    runCalculation();
  }

  init();
})();
