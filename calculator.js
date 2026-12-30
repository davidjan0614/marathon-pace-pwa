(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.PaceCalc = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const PRESET_DISTANCES = [
    { key: '5', label: '5K', km: 5 },
    { key: '10', label: '10K', km: 10 },
    { key: '21.0975', label: '半馬', km: 21.0975 },
    { key: '42.195', label: '全馬', km: 42.195 },
  ];

  function parseNonNegativeNumber(raw, fallbackZero) {
    if (raw === '' || raw === null || raw === undefined) {
      return fallbackZero ? 0 : NaN;
    }
    const num = Number(String(raw).trim());
    if (!Number.isFinite(num)) {
      return NaN;
    }
    return num;
  }

  function validateDistance(rawDistance) {
    const km = parseNonNegativeNumber(rawDistance, false);
    if (!Number.isFinite(km)) {
      return { ok: false, error: '請輸入有效的距離數值（公里）。' };
    }
    if (km <= 0) {
      return { ok: false, error: '距離必須大於 0 公里，請重新輸入。' };
    }
    if (km > 1000) {
      return { ok: false, error: '距離上限為 1000 公里，請確認輸入是否正確。' };
    }
    return { ok: true, km: km };
  }

  function formatDistance(km) {
    if (!Number.isFinite(km)) return '--';
    return Number(km.toFixed(4)).toString();
  }

  function getDistanceLabel(km) {
    const match = PRESET_DISTANCES.find(function (item) {
      return Math.abs(item.km - km) < 0.0001;
    });
    if (match) {
      return match.label + ' ' + formatDistance(match.km) + ' km';
    }
    return '自訂 ' + formatDistance(km) + ' km';
  }

  function formatPace(secondsPerKm) {
    if (!Number.isFinite(secondsPerKm) || secondsPerKm <= 0) {
      return '--:--';
    }
    const rounded = Math.round(secondsPerKm);
    const minutes = Math.floor(rounded / 60);
    const seconds = rounded % 60;
    return minutes + ':' + String(seconds).padStart(2, '0');
  }

  function formatSpeed(speedKmh) {
    if (!Number.isFinite(speedKmh) || speedKmh <= 0) {
      return '--';
    }
    const rounded = Math.round(speedKmh * 100) / 100;
    if (Number.isInteger(rounded)) {
      return String(rounded);
    }
    return rounded.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
  }

  function formatDuration(totalSeconds) {
    if (!Number.isFinite(totalSeconds) || totalSeconds < 0) {
      return '--:--';
    }
    const rounded = Math.round(totalSeconds);
    const hours = Math.floor(rounded / 3600);
    const minutes = Math.floor((rounded % 3600) / 60);
    const seconds = rounded % 60;

    if (hours > 0) {
      return (
        hours +
        ':' +
        String(minutes).padStart(2, '0') +
        ':' +
        String(seconds).padStart(2, '0')
      );
    }
    return minutes + ':' + String(seconds).padStart(2, '0');
  }

  function formatDurationZh(totalSeconds) {
    if (!Number.isFinite(totalSeconds) || totalSeconds < 0) {
      return '';
    }
    const rounded = Math.round(totalSeconds);
    const hours = Math.floor(rounded / 3600);
    const minutes = Math.floor((rounded % 3600) / 60);
    const seconds = rounded % 60;
    const parts = [];

    if (hours > 0) parts.push(hours + ' 小時');
    if (minutes > 0) parts.push(minutes + ' 分鐘');
    if (seconds > 0) parts.push(seconds + ' 秒');

    if (parts.length === 0) return '0 秒';
    return parts.join(' ');
  }

  function calculateFromFinishTime(rawDistance, rawHours, rawMinutes, rawSeconds) {
    const dist = validateDistance(rawDistance);
    if (!dist.ok) return dist;

    const hours = parseNonNegativeNumber(rawHours, true);
    const minutes = parseNonNegativeNumber(rawMinutes, true);
    const seconds = parseNonNegativeNumber(rawSeconds, true);

    if (!Number.isFinite(hours) || !Number.isFinite(minutes) || !Number.isFinite(seconds)) {
      return { ok: false, error: '完賽時間請輸入有效的數字。' };
    }
    if (hours < 0 || minutes < 0 || seconds < 0) {
      return { ok: false, error: '完賽時間不可為負數。' };
    }

    const totalSeconds = hours * 3600 + minutes * 60 + seconds;
    if (totalSeconds <= 0) {
      return { ok: false, error: '完賽時間必須大於 0 秒。' };
    }

    const paceSecPerKm = totalSeconds / dist.km;
    const speedKmh = (dist.km / totalSeconds) * 3600;

    return {
      ok: true,
      mode: 'time-to-pace',
      distanceKm: dist.km,
      distanceLabel: getDistanceLabel(dist.km),
      totalSeconds: totalSeconds,
      paceSecPerKm: paceSecPerKm,
      speedKmh: speedKmh,
      paceFormatted: formatPace(paceSecPerKm),
      paceDisplay: formatPace(paceSecPerKm) + '/km',
      speedFormatted: formatSpeed(speedKmh),
      speedDisplay: formatSpeed(speedKmh) + ' km/h',
      timeFormatted: formatDuration(totalSeconds),
      timeZh: formatDurationZh(totalSeconds),
      splits: buildSplits(dist.km, paceSecPerKm),
    };
  }

  function calculateFromTargetPace(rawDistance, rawPaceMinutes, rawPaceSeconds) {
    const dist = validateDistance(rawDistance);
    if (!dist.ok) return dist;

    const paceMin = parseNonNegativeNumber(rawPaceMinutes, true);
    const paceSec = parseNonNegativeNumber(rawPaceSeconds, true);

    if (!Number.isFinite(paceMin) || !Number.isFinite(paceSec)) {
      return { ok: false, error: '目標配速請輸入有效的數字。' };
    }
    if (paceMin < 0 || paceSec < 0) {
      return { ok: false, error: '目標配速不可為負數。' };
    }
    if (paceSec >= 60) {
      return { ok: false, error: '配速秒數請輸入 0 到 59 之間。' };
    }

    const paceSecPerKm = paceMin * 60 + paceSec;
    if (paceSecPerKm <= 0) {
      return { ok: false, error: '目標配速必須大於 0 秒／公里。' };
    }

    const totalSeconds = dist.km * paceSecPerKm;
    const speedKmh = 3600 / paceSecPerKm;

    return {
      ok: true,
      mode: 'pace-to-time',
      distanceKm: dist.km,
      distanceLabel: getDistanceLabel(dist.km),
      totalSeconds: totalSeconds,
      paceSecPerKm: paceSecPerKm,
      speedKmh: speedKmh,
      paceFormatted: formatPace(paceSecPerKm),
      paceDisplay: formatPace(paceSecPerKm) + '/km',
      speedFormatted: formatSpeed(speedKmh),
      speedDisplay: formatSpeed(speedKmh) + ' km/h',
      timeFormatted: formatDuration(totalSeconds),
      timeZh: formatDurationZh(totalSeconds),
      splits: buildSplits(dist.km, paceSecPerKm),
    };
  }

  function buildSplits(targetKm, paceSecPerKm) {
    const candidates = [
      { label: '1K', km: 1 },
      { label: '5K', km: 5 },
      { label: '10K', km: 10 },
      { label: '15K', km: 15 },
      { label: '半馬', km: 21.0975 },
      { label: '30K', km: 30 },
      { label: '全馬', km: 42.195 },
    ];

    const rows = [];
    for (let i = 0; i < candidates.length; i += 1) {
      const point = candidates[i];
      if (point.km < targetKm - 0.05) {
        rows.push({
          label: point.label,
          km: point.km,
          kmText: formatDistance(point.km) + ' km',
          timeText: formatDuration(point.km * paceSecPerKm),
          isFinish: false,
        });
      }
    }

    rows.push({
      label: '終點',
      km: targetKm,
      kmText: formatDistance(targetKm) + ' km',
      timeText: formatDuration(targetKm * paceSecPerKm),
      isFinish: true,
    });

    return rows;
  }

  return {
    PRESET_DISTANCES: PRESET_DISTANCES,
    validateDistance: validateDistance,
    formatDistance: formatDistance,
    getDistanceLabel: getDistanceLabel,
    formatPace: formatPace,
    formatSpeed: formatSpeed,
    formatDuration: formatDuration,
    formatDurationZh: formatDurationZh,
    calculateFromFinishTime: calculateFromFinishTime,
    calculateFromTargetPace: calculateFromTargetPace,
    buildSplits: buildSplits,
  };
});
