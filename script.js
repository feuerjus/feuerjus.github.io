const contentCache = {};
let currentTab = null;

async function loadTab(tabName) {
  if (tabName === currentTab) return;

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });

  const container = document.getElementById('tab-content');
  currentTab = tabName;

  if (contentCache[tabName]) {
    container.innerHTML = contentCache[tabName];
    setupTab(tabName);
    return;
  }

  container.innerHTML = '<p class="loading">loading...</p>';

  try {
    const res = await fetch(tabName + '.html');
    if (!res.ok) throw new Error('Not found');
    const html = await res.text();
    contentCache[tabName] = html;
    container.innerHTML = html;
    setupTab(tabName);
  } catch {
    container.innerHTML = '<p class="loading" style="color:var(--amber-dim)">error: could not load ' + tabName + '</p>';
  }
}

let currentTag = 'all';

function setupTab(tabName) {
  if (tabName === 'tools') {
    setupCalculator();
    setupSubnetCalculator();
    setupToolSearch();
    setupToolFilters();
    setupFileHasher();
    setupCompass();
    setupHikingCalculator();
    setupSunriseSunset();
    setupSunGpsButton();
    setupTripFuelCalculator();
    setupFuelConsumptionModal();
  }
}

function filterTools() {
  const term = document.getElementById('tool-search').value.toLowerCase().trim();
  const tiles = document.querySelectorAll('#tab-tools .tile');

  tiles.forEach(function (tile) {
    const tag = tile.dataset.tag || '';
    const matchesTag = currentTag === 'all' || tag === currentTag;
    const matchesSearch = !term || tile.textContent.toLowerCase().includes(term);
    tile.style.display = matchesTag && matchesSearch ? '' : 'none';
  });
}

function setupToolSearch() {
  const searchInput = document.getElementById('tool-search');
  if (!searchInput) return;
  searchInput.addEventListener('input', filterTools);
}

function setupToolFilters() {
  const buttons = document.querySelectorAll('.tag-btn');
  if (!buttons.length) return;

  buttons.forEach(function (btn) {
    btn.addEventListener('click', function () {
      buttons.forEach(function (b) { b.classList.remove('active'); });
      this.classList.add('active');
      currentTag = this.dataset.tag;
      filterTools();
    });
  });
}

function setupCalculator() {
  const btn = document.getElementById('calc-btn');
  if (btn) {
    btn.addEventListener('click', calculateTransferTime);
  }
}

function calculateTransferTime() {
  const sizeInput = document.getElementById('data-size');
  const sizeUnit = document.getElementById('data-unit');
  const speedInput = document.getElementById('transfer-speed');
  const speedUnit = document.getElementById('speed-unit');
  const resultEl = document.getElementById('calc-result');

  const size = parseFloat(sizeInput.value);
  const speed = parseFloat(speedInput.value);

  if (isNaN(size) || isNaN(speed) || size <= 0 || speed <= 0) {
    resultEl.innerHTML = '<span class="result-value">invalid input</span>';
    return;
  }

  const sizeUnits = {
    'B': 1,
    'kB': 1e3,
    'MB': 1e6,
    'GB': 1e9,
    'TB': 1e12
  };

  const speedUnits = {
    'bit/s': 1 / 8,
    'kbit/s': 1e3 / 8,
    'Mbit/s': 1e6 / 8,
    'Gbit/s': 1e9 / 8,
    'B/s': 1,
    'kB/s': 1e3,
    'MB/s': 1e6,
    'GB/s': 1e9
  };

  const sizeBytes = size * (sizeUnits[sizeUnit.value] || 1);
  const speedBps = speed * (speedUnits[speedUnit.value] || 1);

  const totalSeconds = sizeBytes / speedBps;

  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const secs = Math.floor(totalSeconds % 60);

  resultEl.innerHTML = '<span class="result-value">' + hours + ' h ' + minutes + ' min ' + secs + ' sec</span>';
}

function setupSubnetCalculator() {
  const ids = ['subnet-ip', 'subnet-cidr', 'subnet-mask', 'subnet-hosts'];
  ids.forEach(function (id) {
    var el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', function () {
        calculateSubnet(this.id);
      });
    }
  });
  calculateSubnet('subnet-cidr');
}

var subnetRecalculating = false;

function calculateSubnet(sourceId) {
  if (subnetRecalculating) return;
  subnetRecalculating = true;

  try {
    var ipStr = document.getElementById('subnet-ip').value.trim();
    var ipInt = ipToInt(ipStr);
    if (ipInt === null) return;

    var cidr;
    var sourceEl = document.getElementById(sourceId);

    if (sourceId === 'subnet-cidr') {
      cidr = parseInt(sourceEl.value, 10);
    } else if (sourceId === 'subnet-mask') {
      var maskInt = maskToInt(sourceEl.value);
      if (maskInt === null) return;
      cidr = intToCidr(maskInt);
    } else if (sourceId === 'subnet-hosts') {
      var hosts = parseInt(sourceEl.value, 10);
      if (isNaN(hosts) || hosts < 0) return;
      cidr = hostsToCidr(hosts);
    } else {
      cidr = parseInt(document.getElementById('subnet-cidr').value, 10);
    }

    if (isNaN(cidr) || cidr < 0 || cidr > 32) return;

    var maskInt = cidrToMaskInt(cidr);
    var networkInt = ipInt & maskInt;
    var broadcastInt = (ipInt | (~maskInt >>> 0)) >>> 0;

    var maxHosts = cidrToMaxHosts(cidr);

    if (sourceId !== 'subnet-cidr') {
      document.getElementById('subnet-cidr').value = cidr;
    }
    if (sourceId !== 'subnet-mask') {
      document.getElementById('subnet-mask').value = intToIp(maskInt);
    }
    if (sourceId !== 'subnet-hosts') {
      document.getElementById('subnet-hosts').value = maxHosts;
    }

    document.getElementById('subnet-network').textContent = intToIp(networkInt);
    document.getElementById('subnet-broadcast').textContent = intToIp(broadcastInt);
    document.getElementById('subnet-maxhosts').textContent = maxHosts;
    document.getElementById('subnet-class').textContent = getIpClass(ipInt);

    if (cidr === 32) {
      document.getElementById('subnet-range').textContent = intToIp(networkInt) + ' (single host)';
    } else if (cidr === 31) {
      document.getElementById('subnet-range').textContent = intToIp(networkInt) + ' - ' + intToIp(broadcastInt);
    } else if (maxHosts === 0) {
      document.getElementById('subnet-range').textContent = 'none';
    } else {
      var firstHost = (networkInt + 1) >>> 0;
      var lastHost = (broadcastInt - 1) >>> 0;
      document.getElementById('subnet-range').textContent = intToIp(firstHost) + ' - ' + intToIp(lastHost);
    }
  } finally {
    subnetRecalculating = false;
  }
}

function ipToInt(ip) {
  var parts = ip.split('.');
  if (parts.length !== 4) return null;
  var result = 0;
  for (var i = 0; i < 4; i++) {
    var octet = parseInt(parts[i], 10);
    if (isNaN(octet) || octet < 0 || octet > 255) return null;
    result = ((result << 8) | octet) >>> 0;
  }
  return result;
}

function intToIp(n) {
  return ((n >>> 24) & 0xFF) + '.' + ((n >>> 16) & 0xFF) + '.' + ((n >>> 8) & 0xFF) + '.' + (n & 0xFF);
}

function maskToInt(mask) {
  var parts = mask.split('.');
  if (parts.length !== 4) return null;
  var result = 0;
  for (var i = 0; i < 4; i++) {
    var octet = parseInt(parts[i], 10);
    if (isNaN(octet) || octet < 0 || octet > 255) return null;
    result = ((result << 8) | octet) >>> 0;
  }
  return result;
}

function cidrToMaskInt(cidr) {
  if (cidr === 0) return 0;
  if (cidr === 32) return 0xFFFFFFFF;
  return (~((1 << (32 - cidr)) - 1)) >>> 0;
}

function intToCidr(mask) {
  var count = 0;
  for (var i = 31; i >= 0; i--) {
    if ((mask >>> i) & 1) count++;
    else break;
  }
  return count;
}

function hostsToCidr(hosts) {
  if (isNaN(hosts) || hosts < 0) return 32;
  if (hosts <= 1) return 32;
  if (hosts === 2) return 31;
  var total = hosts + 2;
  var bits = 0;
  while ((1 << bits) < total) bits++;
  return Math.max(0, Math.min(32, 32 - bits));
}

function cidrToMaxHosts(cidr) {
  if (cidr === 32) return 1;
  if (cidr === 31) return 2;
  return Math.pow(2, 32 - cidr) - 2;
}

function getIpClass(ipInt) {
  var first = (ipInt >>> 24) & 0xFF;
  if (first <= 127) return 'A';
  if (first <= 191) return 'B';
  if (first <= 223) return 'C';
  if (first <= 239) return 'D';
  return 'E';
}

/* ---- Theme ---- */
function getPreferredTheme() {
  const saved = localStorage.getItem('theme');
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('theme', theme);
}

document.addEventListener('DOMContentLoaded', function () {
  setTheme(getPreferredTheme());

  const toggle = document.getElementById('theme-toggle');
  if (toggle) {
    toggle.addEventListener('click', function () {
      const current = document.documentElement.getAttribute('data-theme');
      setTheme(current === 'dark' ? 'light' : 'dark');
    });
  }

  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', function (e) {
    if (!localStorage.getItem('theme')) {
      setTheme(e.matches ? 'light' : 'dark');
    }
  });

  loadTab('tools');

  document.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
      if (currentTab === 'tools') {
        e.preventDefault();
        const searchInput = document.getElementById('tool-search');
        if (searchInput) searchInput.focus();
      }
    }
  });

  document.querySelectorAll('.tab-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      loadTab(btn.dataset.tab);
    });
  });

  /* ---- PWA ---- */
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then(function (registration) {
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') {
          registration.update().catch(function () {});
        }
      });
    }).catch(function () {});
  }

  var deferredPrompt = null;

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferredPrompt = e;
  });

  window.addEventListener('appinstalled', function () {
    deferredPrompt = null;
    hideInstallBtn();
  });

  var installBtn = document.getElementById('install-btn');
  var pwaModal = document.getElementById('pwa-modal');
  var pwaModalClose = document.getElementById('pwa-modal-close');
  var pwaModalBody = document.getElementById('pwa-modal-body');
  var pwaModalIos = document.getElementById('pwa-modal-ios');
  var pwaModalAndroid = document.getElementById('pwa-modal-android');

  if (installBtn) {
    installBtn.addEventListener('click', function () {
      if (isStandalone()) return;
      if (deferredPrompt) {
        deferredPrompt.prompt();
        deferredPrompt.userChoice.then(function (choice) {
          if (choice.outcome === 'accepted') {
            hideInstallBtn();
          }
          deferredPrompt = null;
        });
      } else if (isiOS()) {
        showIosModal();
      } else if (isAndroid()) {
        showAndroidModal();
      } else {
        showMessageModal('Open this site in Chrome or a mobile browser to install the app.');
      }
    });
  }

  if (pwaModalClose) {
    pwaModalClose.addEventListener('click', hidePwaModal);
  }

  if (pwaModal) {
    pwaModal.addEventListener('click', function (e) {
      if (e.target === pwaModal) hidePwaModal();
    });
  }
});

function hideInstallBtn() {
  var btn = document.getElementById('install-btn');
  if (btn) btn.style.display = 'none';
}

function isiOS() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

function isAndroid() {
  return /android/i.test(navigator.userAgent);
}

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
}

function showPwaModal() {
  var modal = document.getElementById('pwa-modal');
  if (modal) modal.hidden = false;
}

function hidePwaModal() {
  var modal = document.getElementById('pwa-modal');
  if (modal) modal.hidden = true;
  var ios = document.getElementById('pwa-modal-ios');
  var android = document.getElementById('pwa-modal-android');
  if (ios) ios.hidden = true;
  if (android) android.hidden = true;
}

function showIosModal() {
  var body = document.getElementById('pwa-modal-body');
  var ios = document.getElementById('pwa-modal-ios');
  var android = document.getElementById('pwa-modal-android');
  if (body) body.innerHTML = '';
  if (ios) ios.hidden = false;
  if (android) android.hidden = true;
  showPwaModal();
}

function showAndroidModal() {
  var body = document.getElementById('pwa-modal-body');
  var ios = document.getElementById('pwa-modal-ios');
  var android = document.getElementById('pwa-modal-android');
  if (body) body.innerHTML = '';
  if (ios) ios.hidden = true;
  if (android) android.hidden = false;
  showPwaModal();
}

function showMessageModal(msg) {
  var body = document.getElementById('pwa-modal-body');
  var ios = document.getElementById('pwa-modal-ios');
  var android = document.getElementById('pwa-modal-android');
  if (body) body.innerHTML = '<p>' + msg + '</p>';
  if (ios) ios.hidden = true;
  if (android) android.hidden = true;
  showPwaModal();
}

/* ---- File Hash Calculator ---- */
function setupFileHasher() {
  const dropZone = document.getElementById('drop-zone');
  const fileInput = document.getElementById('file-input');
  const clearBtn = document.getElementById('clear-btn');
  if (!dropZone || !fileInput || !clearBtn) return;

  dropZone.addEventListener('click', function () {
    fileInput.click();
  });

  dropZone.addEventListener('dragover', function (e) {
    e.preventDefault();
    dropZone.classList.add('drag-over');
  });

  dropZone.addEventListener('dragleave', function () {
    dropZone.classList.remove('drag-over');
  });

  dropZone.addEventListener('drop', function (e) {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    const files = e.dataTransfer.files;
    if (files.length > 0) handleFile(files[0]);
  });

  fileInput.addEventListener('change', function () {
    if (this.files.length > 0) handleFile(this.files[0]);
    this.value = '';
  });

  clearBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    clearFile();
  });
}

function clearFile() {
  const fileInput = document.getElementById('file-input');
  const fileInfo = document.getElementById('file-info');
  const resultDiv = document.getElementById('hash-results');
  const sha256El = document.getElementById('hash-sha256');
  const sha1El = document.getElementById('hash-sha1');

  fileInput.value = '';
  fileInfo.hidden = true;
  resultDiv.hidden = true;
  sha256El.textContent = '_';
  sha1El.textContent = '_';
}

function handleFile(file) {
  const fileInfo = document.getElementById('file-info');
  const fileName = document.getElementById('file-name');
  const resultDiv = document.getElementById('hash-results');
  const sha256El = document.getElementById('hash-sha256');
  const sha1El = document.getElementById('hash-sha1');

  fileName.textContent = file.name;
  fileInfo.hidden = false;
  resultDiv.hidden = false;
  sha256El.textContent = 'computing...';
  sha1El.textContent = 'computing...';

  const reader = new FileReader();
  reader.onload = async function (e) {
    const arrayBuffer = e.target.result;

    try {
      const [sha256, sha1] = await Promise.all([
        computeHash('SHA-256', arrayBuffer),
        computeHash('SHA-1', arrayBuffer)
      ]);
      sha256El.textContent = sha256;
      sha1El.textContent = sha1;
    } catch {
      sha256El.textContent = 'error';
      sha1El.textContent = 'error';
    }
  };
  reader.onerror = function () {
    sha256El.textContent = 'error reading file';
    sha1El.textContent = 'error reading file';
  };
  reader.readAsArrayBuffer(file);
}

/* ---- Compass ---- */
function setupCompass() {
  var startBtn = document.getElementById('compass-start-btn');
  var modal = document.getElementById('compass-modal');
  var closeBtn = document.getElementById('compass-modal-close');
  var ring = document.getElementById('compass-ring');
  var headingEl = document.getElementById('compass-heading');
  var errorEl = document.getElementById('compass-error');

  if (!startBtn || !modal || !ring) return;

  var listeners = [];
  var sensor = null;
  var timeoutId = null;
  var running = false;

  var directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  var currentAngle = 0;
  var lastHeading = null;

  function getDirection(deg) {
    return directions[Math.round(deg / 45) % 8];
  }

  function processHeading(raw) {
    if (!running) return;

    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }

    var h = Math.round(raw);

    if (lastHeading === null) {
      currentAngle = h;
    } else {
      var delta = h - lastHeading;
      if (delta > 180) delta -= 360;
      if (delta < -180) delta += 360;
      currentAngle += delta;
    }
    lastHeading = h;

    var dir = getDirection(h);
    errorEl.hidden = true;
    ring.style.transform = 'rotate(' + (-currentAngle) + 'deg)';
    headingEl.textContent = h + '\u00B0 ' + dir;
  }

  function onOrientation(event) {
    if (!running) return;

    var heading = null;

    if (event.webkitCompassHeading != null) {
      heading = event.webkitCompassHeading;
    } else if (event.absolute && event.alpha != null) {
      heading = (360 - event.alpha) % 360;
    }

    if (heading == null) return;
    processHeading(heading);
  }

  function startCompass() {
    modal.hidden = false;
    errorEl.hidden = true;
    headingEl.textContent = '--\u00B0 ---';
    lastHeading = null;
    currentAngle = 0;
    ring.style.transform = 'rotate(0deg)';
    running = true;

    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      DeviceOrientationEvent.requestPermission().then(function (state) {
        if (state === 'granted') {
          addOrientationListeners();
        } else {
          errorEl.hidden = false;
          errorEl.textContent = 'permission denied. allow sensor access and try again.';
        }
      }).catch(function () {
        errorEl.hidden = false;
        errorEl.textContent = 'permission request failed.';
      });
    } else {
      addOrientationListeners();
    }

    timeoutId = setTimeout(function () {
      if (running && headingEl.textContent === '--\u00B0 ---') {
        errorEl.hidden = false;
        errorEl.textContent = 'no compass sensor detected on this device.';
      }
    }, 5000);
  }

  function addOrientationListeners() {
    listeners = [];
    var f = onOrientation;
    window.addEventListener('deviceorientation', f);
    listeners.push({ target: window, type: 'deviceorientation', fn: f });

    window.addEventListener('deviceorientationabsolute', f);
    listeners.push({ target: window, type: 'deviceorientationabsolute', fn: f });
  }

  function stopCompass() {
    running = false;

    for (var i = 0; i < listeners.length; i++) {
      var l = listeners[i];
      l.target.removeEventListener(l.type, l.fn);
    }
    listeners = [];

    if (sensor) {
      try { sensor.stop(); } catch (e) {}
      sensor = null;
    }

    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }

    ring.style.transform = 'rotate(0deg)';
    headingEl.textContent = '--\u00B0 ---';
    errorEl.hidden = true;
    modal.hidden = true;
  }

  startBtn.addEventListener('click', startCompass);
  closeBtn.addEventListener('click', stopCompass);
  modal.addEventListener('click', function (e) {
    if (e.target === modal) stopCompass();
  });
}

/* ---- Hiking Time Calculator ---- */
function setupHikingCalculator() {
  const ids = ['hike-distance', 'hike-ascent', 'hike-descent'];
  ids.forEach(function (id) {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', calculateHikingTime);
      el.addEventListener('input', calculateSunriseSunset);
    }
  });
  calculateHikingTime();
  calculateSunriseSunset();
}

function calculateHikingTime() {
  const dist = parseFloat(document.getElementById('hike-distance').value);
  const ascent = parseFloat(document.getElementById('hike-ascent').value);
  const descent = parseFloat(document.getElementById('hike-descent').value);
  const netEl = document.getElementById('hike-result-net');
  const realisticEl = document.getElementById('hike-result-realistic');

  if (isNaN(dist) || isNaN(ascent) || isNaN(descent) || dist < 0 || ascent < 0 || descent < 0) {
    netEl.textContent = 'invalid input';
    realisticEl.textContent = '';
    return;
  }

  if (dist === 0 && ascent === 0 && descent === 0) {
    netEl.textContent = '\u2014';
    realisticEl.textContent = '';
    return;
  }

  const timeH = dist / 4;
  const timeV = ascent / 300 + descent / 500;
  const netHours = Math.max(timeH, timeV) + Math.min(timeH, timeV) / 2;
  const realisticHours = netHours * 1.2;

  function formatTime(hours) {
    const h = Math.floor(hours);
    const min = Math.round((hours - h) * 60);
    if (h === 0) return min + ' min';
    if (min === 0) return h + ' h';
    return h + ' h ' + min + ' min';
  }

  netEl.textContent = formatTime(netHours);
  realisticEl.textContent = formatTime(realisticHours) + ' (+20 % for breaks)';
}

/* ---- Sunrise/Sunset Calculator ---- */
var dpSelectedDate = null;
var dpViewYear = null;
var dpViewMonth = null;

function setupSunriseSunset() {
  var ids = ['sun-lat', 'sun-lon', 'sun-date'];
  ids.forEach(function (id) {
    var el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', calculateSunriseSunset);
    }
  });

  var today = new Date();
  var dd = String(today.getDate()).padStart(2, '0');
  var mm = String(today.getMonth() + 1).padStart(2, '0');
  var yyyy = today.getFullYear();
  var dateInput = document.getElementById('sun-date');
  if (dateInput) {
    dateInput.value = dd + '.' + mm + '.' + yyyy;
  }

  dpViewYear = yyyy;
  dpViewMonth = today.getMonth();

  var dateBtn = document.getElementById('sun-date-btn');
  if (dateBtn) {
    dateBtn.addEventListener('click', openDatepicker);
  }

  setupDatepickerNav();
  calculateSunriseSunset();
}

function calculateSunriseSunset() {
  var lat = parseFloat(document.getElementById('sun-lat').value);
  var lon = parseFloat(document.getElementById('sun-lon').value);
  var dateStr = document.getElementById('sun-date').value.trim();

  var sunriseEl = document.getElementById('sun-sunrise');
  var sunsetEl = document.getElementById('sun-sunset');
  var sunriseStartEl = document.getElementById('sun-sunrise-start');
  var sunsetStartEl = document.getElementById('sun-sunset-start');

  var parts = dateStr.split('.');
  if (parts.length !== 3 || isNaN(lat) || isNaN(lon)) {
    sunriseEl.textContent = 'invalid input';
    sunsetEl.textContent = '';
    sunriseStartEl.textContent = '';
    sunsetStartEl.textContent = '';
    return;
  }

  var day = parseInt(parts[0], 10);
  var month = parseInt(parts[1], 10) - 1;
  var year = parseInt(parts[2], 10);

  if (isNaN(day) || isNaN(month) || isNaN(year) || month < 0 || month > 11 || day < 1 || day > 31) {
    sunriseEl.textContent = 'invalid date';
    sunsetEl.textContent = '';
    sunriseStartEl.textContent = '';
    sunsetStartEl.textContent = '';
    return;
  }

  var date = new Date(year, month, day);
  var tzOffset = date.getTimezoneOffset();

  var startOfYear = new Date(year, 0, 0);
  var dayOfYear = Math.floor((date - startOfYear) / (1000 * 60 * 60 * 24));

  var latRad = lat * Math.PI / 180;
  var gamma = (2 * Math.PI / 365) * (dayOfYear - 1);

  var eqtime = 229.18 * (0.000075
    + 0.001868 * Math.cos(gamma)
    - 0.032077 * Math.sin(gamma)
    - 0.014615 * Math.cos(2 * gamma)
    - 0.04089 * Math.sin(2 * gamma));

  var decl = 0.006918
    - 0.399912 * Math.cos(gamma)
    + 0.070257 * Math.sin(gamma)
    - 0.006758 * Math.cos(2 * gamma)
    + 0.000907 * Math.sin(2 * gamma)
    - 0.002697 * Math.cos(3 * gamma)
    + 0.00148 * Math.sin(3 * gamma);

  var zenith = 90.833 * Math.PI / 180;
  var cosHA = (Math.cos(zenith) - Math.sin(latRad) * Math.sin(decl))
    / (Math.cos(latRad) * Math.cos(decl));

  if (cosHA > 1 || cosHA < -1) {
    var msg = (cosHA > 1) ? 'sun never rises' : 'sun never sets';
    sunriseEl.textContent = msg;
    sunsetEl.textContent = msg;
    sunriseStartEl.textContent = '';
    sunsetStartEl.textContent = '';
    return;
  }

  var ha = Math.acos(cosHA);
  var haDeg = ha * 180 / Math.PI;
  var solarNoon = 720 - 4 * lon - eqtime;
  var sunriseUTC = solarNoon - haDeg * 4;
  var sunsetUTC = solarNoon + haDeg * 4;

  var sunriseLocal = sunriseUTC - tzOffset;
  var sunsetLocal = sunsetUTC - tzOffset;

  function clampMinutes(m) {
    return ((m % 1440) + 1440) % 1440;
  }

  sunriseLocal = clampMinutes(sunriseLocal);
  sunsetLocal = clampMinutes(sunsetLocal);

  function formatHHMM(minutes) {
    var totalMin = Math.round(minutes);
    var h = Math.floor(totalMin / 60) % 24;
    var m = totalMin % 60;
    return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  }

  sunriseEl.textContent = formatHHMM(sunriseLocal);
  sunsetEl.textContent = formatHHMM(sunsetLocal);

  var hikeDist = parseFloat(document.getElementById('hike-distance').value);
  var hikeAsc = parseFloat(document.getElementById('hike-ascent').value);
  var hikeDesc = parseFloat(document.getElementById('hike-descent').value);

  function getHikingMinutes(dist, ascent, descent) {
    if (isNaN(dist) || isNaN(ascent) || isNaN(descent) || dist < 0 || ascent < 0 || descent < 0) return null;
    if (dist === 0 && ascent === 0 && descent === 0) return null;
    var timeH = dist / 4;
    var timeV = ascent / 300 + descent / 500;
    var netHours = Math.max(timeH, timeV) + Math.min(timeH, timeV) / 2;
    var realisticHours = netHours * 1.2;
    return { net: netHours * 60, realistic: realisticHours * 60 };
  }

  var hike = getHikingMinutes(hikeDist, hikeAsc, hikeDesc);

  function formatStartInfo(sunMinutes, label) {
    if (hike === null) return '';
    var netStart = ((sunMinutes - hike.net) % 1440 + 1440) % 1440;
    var realisticStart = ((sunMinutes - hike.realistic) % 1440 + 1440) % 1440;
    return 'start ' + formatHHMM(netStart) + ' to reach ' + label + ' (or ' + formatHHMM(realisticStart) + ' with breaks)';
  }

  sunriseStartEl.textContent = formatStartInfo(sunriseLocal, 'sunrise');
  sunsetStartEl.textContent = formatStartInfo(sunsetLocal, 'sunset');
}

/* ---- GPS Location ---- */
function setupSunGpsButton() {
  var btn = document.getElementById('sun-gps-btn');
  var accEl = document.getElementById('sun-gps-accuracy');
  if (!btn) return;

  ['sun-lat', 'sun-lon'].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', function () {
        if (accEl) accEl.textContent = '';
      });
    }
  });

  btn.addEventListener('click', function () {
    if (!navigator.geolocation) {
      if (accEl) accEl.textContent = '';
      showMessageModal('geolocation is not supported by your browser');
      return;
    }

    if (accEl) accEl.textContent = '';
    btn.textContent = 'getting location...';
    btn.disabled = true;

    navigator.geolocation.getCurrentPosition(
      function (pos) {
        var lat = pos.coords.latitude.toFixed(4);
        var lon = pos.coords.longitude.toFixed(4);
        var acc = pos.coords.accuracy;
        document.getElementById('sun-lat').value = lat;
        document.getElementById('sun-lon').value = lon;
        if (accEl) accEl.textContent = 'accuracy: ±' + Math.round(acc) + ' m';
        calculateSunriseSunset();
        btn.textContent = 'get location';
        btn.disabled = false;
      },
      function (err) {
        var msg = 'unable to get location';
        switch (err.code) {
          case err.PERMISSION_DENIED:
            msg = 'location permission denied';
            break;
          case err.POSITION_UNAVAILABLE:
            msg = 'location unavailable';
            break;
          case err.TIMEOUT:
            msg = 'location request timed out';
            break;
        }
        if (accEl) accEl.textContent = '';
        showMessageModal(msg);
        btn.textContent = 'get location';
        btn.disabled = false;
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000
      }
    );
  });
}

/* ---- Datepicker with Week Numbers ---- */
function openDatepicker() {
  var modal = document.getElementById('datepicker-modal');
  if (modal) modal.hidden = false;

  var dateStr = document.getElementById('sun-date').value.trim();
  var parts = dateStr.split('.');
  if (parts.length === 3) {
    var y = parseInt(parts[2], 10);
    var m = parseInt(parts[1], 10) - 1;
    if (!isNaN(y) && !isNaN(m) && m >= 0 && m <= 11) {
      dpViewYear = y;
      dpViewMonth = m;
    }
  }

  buildDatepickerGrid();
}

function buildDatepickerGrid() {
  var grid = document.getElementById('datepicker-grid');
  var titleEl = document.getElementById('datepicker-title');
  if (!grid || !titleEl) return;

  var year = dpViewYear;
  var month = dpViewMonth;

  var months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  titleEl.textContent = months[month] + ' ' + year;

  var firstDay = new Date(year, month, 1).getDay();
  firstDay = (firstDay === 0) ? 6 : firstDay - 1;

  var daysInMonth = new Date(year, month + 1, 0).getDate();
  var daysInPrevMonth = new Date(year, month, 0).getDate();

  var today = new Date();

  var dayNames = ['mo', 'tu', 'we', 'th', 'fr', 'sa', 'su'];
  var html = '<div class="dp-header-cell"></div>';
  for (var i = 0; i < 7; i++) {
    html += '<div class="dp-header-cell">' + dayNames[i] + '</div>';
  }

  var nextMonthDay = 1;
  var nextMonth = month === 11 ? 0 : month + 1;
  var nextYear = month === 11 ? year + 1 : year;
  var prevMonth = month === 0 ? 11 : month - 1;
  var prevYear = month === 0 ? year - 1 : year;

  for (var row = 0; row < 6; row++) {
    var mondayDate = new Date(year, month, row * 7 - firstDay + 1);
    var weekNum = getISOWeekNumber(mondayDate);
    html += '<div class="dp-weeknum">' + weekNum + '</div>';

    for (var col = 0; col < 7; col++) {
      var cellDay = row * 7 + col - firstDay + 1;

      var cellYear, cellMonth, cellDayOfMonth;

      if (cellDay < 1) {
        cellYear = prevYear;
        cellMonth = prevMonth;
        cellDayOfMonth = daysInPrevMonth + cellDay;
        html += '<div class="dp-day dp-other" data-year="' + cellYear + '" data-month="' + cellMonth + '" data-day="' + cellDayOfMonth + '">' + cellDayOfMonth + '</div>';
      } else if (cellDay > daysInMonth) {
        cellYear = nextYear;
        cellMonth = nextMonth;
        cellDayOfMonth = nextMonthDay;
        html += '<div class="dp-day dp-other" data-year="' + cellYear + '" data-month="' + cellMonth + '" data-day="' + cellDayOfMonth + '">' + cellDayOfMonth + '</div>';
        nextMonthDay++;
      } else {
        cellYear = year;
        cellMonth = month;
        cellDayOfMonth = cellDay;
        var classes = 'dp-day';
        if (cellYear === today.getFullYear() && cellMonth === today.getMonth() && cellDayOfMonth === today.getDate()) {
          classes += ' dp-today';
        }
        if (dpSelectedDate && cellYear === dpSelectedDate.getFullYear() && cellMonth === dpSelectedDate.getMonth() && cellDayOfMonth === dpSelectedDate.getDate()) {
          classes += ' dp-selected';
        }
        html += '<div class="' + classes + '" data-year="' + cellYear + '" data-month="' + cellMonth + '" data-day="' + cellDayOfMonth + '">' + cellDayOfMonth + '</div>';
      }
    }
  }

  grid.innerHTML = html;

  grid.querySelectorAll('.dp-day').forEach(function (el) {
    el.addEventListener('click', function () {
      var y = parseInt(this.dataset.year, 10);
      var m = parseInt(this.dataset.month, 10);
      var d = parseInt(this.dataset.day, 10);
      dpSelectedDate = new Date(y, m, d);
      var dd = String(d).padStart(2, '0');
      var mm = String(m + 1).padStart(2, '0');
      document.getElementById('sun-date').value = dd + '.' + mm + '.' + y;
      document.getElementById('datepicker-modal').hidden = true;
      calculateSunriseSunset();
    });
  });
}

function getISOWeekNumber(date) {
  var d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  var dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  var yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
}

function setupDatepickerNav() {
  var prev = document.getElementById('datepicker-prev');
  var next = document.getElementById('datepicker-next');
  var close = document.getElementById('datepicker-close');
  var modal = document.getElementById('datepicker-modal');

  if (prev) {
    prev.addEventListener('click', function () {
      dpViewMonth--;
      if (dpViewMonth < 0) { dpViewMonth = 11; dpViewYear--; }
      buildDatepickerGrid();
    });
  }

  if (next) {
    next.addEventListener('click', function () {
      dpViewMonth++;
      if (dpViewMonth > 11) { dpViewMonth = 0; dpViewYear++; }
      buildDatepickerGrid();
    });
  }

  if (close && modal) {
    close.addEventListener('click', function () { modal.hidden = true; });
    modal.addEventListener('click', function (e) {
      if (e.target === modal) modal.hidden = true;
    });
  }
}

async function computeHash(algorithm, buffer) {
  const hashBuffer = await crypto.subtle.digest(algorithm, buffer);
  return arrayBufferToHex(hashBuffer);
}

function arrayBufferToHex(buffer) {
  const bytes = new Uint8Array(buffer);
  var hex = '';
  for (var i = 0; i < bytes.length; i++) {
    var b = bytes[i];
    hex += (b >>> 4).toString(16) + (b & 0x0F).toString(16);
  }
  return hex;
}

/* ---- Trip Fuel Calculator ---- */
function setupTripFuelCalculator() {
  const ids = ['fuel-distance', 'fuel-price', 'fuel-consumption', 'fuel-persons'];
  ids.forEach(function (id) {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', calculateTripFuel);
    }
  });
  calculateTripFuel();
}

function calculateTripFuel() {
  const distance = parseFloat(document.getElementById('fuel-distance').value);
  const price = parseFloat(document.getElementById('fuel-price').value);
  const consumption = parseFloat(document.getElementById('fuel-consumption').value);
  const persons = parseInt(document.getElementById('fuel-persons').value, 10) || 1;

  const totalEl = document.getElementById('fuel-total');
  const perPersonEl = document.getElementById('fuel-per-person');
  const wearTotalEl = document.getElementById('fuel-wear-total');
  const wearPerPersonEl = document.getElementById('fuel-wear-per-person');

  if (isNaN(distance) || isNaN(price) || isNaN(consumption) || distance < 0 || price < 0 || consumption < 0 || persons < 1) {
    totalEl.textContent = 'invalid input';
    perPersonEl.textContent = '';
    perPersonEl.hidden = true;
    wearTotalEl.textContent = '';
    wearPerPersonEl.textContent = '';
    wearPerPersonEl.hidden = true;
    return;
  }

  if (distance === 0 && price === 0 && consumption === 0) {
    totalEl.textContent = '\u2014';
    perPersonEl.textContent = '';
    perPersonEl.hidden = true;
    wearTotalEl.textContent = '';
    wearPerPersonEl.textContent = '';
    wearPerPersonEl.hidden = true;
    return;
  }

  const fuelTotal = (distance / 100) * consumption * price;
  const wearRate = 0.15;
  const wearTotal = distance * wearRate;
  const grandTotal = fuelTotal + wearTotal;
  const grandPerPerson = grandTotal / persons;
  function fmt(v) {
    return v.toFixed(2).replace('.', ',') + ' \u20AC';
  }

  totalEl.textContent = fmt(fuelTotal);
  wearTotalEl.textContent = fmt(grandTotal);

  if (persons > 1) {
    perPersonEl.textContent = fmt(fuelTotal / persons) + ' per person';
    perPersonEl.hidden = false;
    wearPerPersonEl.textContent = fmt(grandTotal / persons) + ' per person';
    wearPerPersonEl.hidden = false;
  } else {
    perPersonEl.textContent = '';
    perPersonEl.hidden = true;
    wearPerPersonEl.textContent = '';
    wearPerPersonEl.hidden = true;
  }
}

function setupFuelConsumptionModal() {
  const infoBtn = document.getElementById('fuel-info-btn');
  const modal = document.getElementById('fuel-modal');
  const closeBtn = document.getElementById('fuel-modal-close');
  if (!infoBtn || !modal || !closeBtn) return;

  infoBtn.addEventListener('click', function () {
    modal.hidden = false;
  });

  closeBtn.addEventListener('click', function () {
    modal.hidden = true;
  });

  modal.addEventListener('click', function (e) {
    if (e.target === modal) modal.hidden = true;
  });
}
