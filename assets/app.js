/* =========================================================
   app.js — Configuración, sesión, RPC (JSONP) y helpers.
   Se carga en todas las páginas del sitio.
   ========================================================= */

var SPA_TOKEN_KEY = 'spa_token_v1';
var SPA_API_URL = (window.SPA_API_URL || '').trim();

function getToken() {
  try { return localStorage.getItem(SPA_TOKEN_KEY) || ''; } catch (e) { return ''; }
}
function setToken(t) {
  try { localStorage.setItem(SPA_TOKEN_KEY, t || ''); } catch (e) { /* ignorar */ }
}
function clearToken() {
  try { localStorage.removeItem(SPA_TOKEN_KEY); } catch (e) { /* ignorar */ }
}

/* ---------------------------------------------------------
   rpc(nombreFuncion, ...args)
   Llama la Web App de Apps Script por JSONP (GET).
   Devuelve una Promesa con data o lanza un Error.
   --------------------------------------------------------- */
var __spaJsonpSeq = 0;

function rpc(fn) {
  var args = Array.prototype.slice.call(arguments, 1);
  return new Promise(function (resolve, reject) {
    if (!SPA_API_URL ||
        SPA_API_URL.indexOf('script.google.com') === -1 ||
        SPA_API_URL.indexOf('REEMPLAZA') >= 0) {
      reject(new Error('The booking server is not configured yet. Set your Apps Script URL in assets/config.js.'));
      return;
    }

    var cb = '__spaJsonp' + (++__spaJsonpSeq) + '_' + Math.random().toString(36).slice(2);
    var script = document.createElement('script');
    var timer = setTimeout(function () {
      cleanup();
      reject(new Error('The booking server is taking too long. Please try again.'));
    }, 45000);

    function cleanup() {
      clearTimeout(timer);
      window[cb] = undefined;
      try { delete window[cb]; } catch (e) { /* ignorar */ }
      if (script.parentNode) script.parentNode.removeChild(script);
    }

    window[cb] = function (res) {
      cleanup();
      if (!res || res.ok !== true) {
        reject(new Error((res && res.error) || 'Something went wrong. Please try again.'));
      } else {
        resolve(res.data);
      }
    };

    script.onerror = function () {
      cleanup();
      reject(new Error('Could not reach the booking server. Check your connection and try again.'));
    };

    var url = SPA_API_URL +
      (SPA_API_URL.indexOf('?') >= 0 ? '&' : '?') +
      'action=' + encodeURIComponent(fn) +
      '&payload=' + encodeURIComponent(JSON.stringify(args)) +
      '&callback=' + encodeURIComponent(cb) +
      '&_=' + Date.now();

    script.src = url;
    document.head.appendChild(script);
  });
}

/* ---------------- Formato ---------------- */

function money(v, currency) {
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'USD'
    }).format(Number(v) || 0);
  } catch (e) {
    return '$' + (Number(v) || 0).toFixed(2);
  }
}

function fmtDate(dateStr, opts) {
  if (!dateStr) return '';
  var p = String(dateStr).split('-');
  var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]), 12);
  return d.toLocaleDateString('en-US', opts || { weekday: 'short', month: 'short', day: 'numeric' });
}

function fmtTime(t) {
  if (!t) return '';
  var p = String(t).split(':');
  var h = Number(p[0]);
  var m = p[1] || '00';
  var ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12;
  if (h === 0) h = 12;
  return h + ':' + m + ' ' + ampm;
}

function esc(s) {
  return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function initials(name) {
  return String(name || '')
    .split(/\s+/).filter(Boolean).slice(0, 2)
    .map(function (w) { return w.charAt(0).toUpperCase(); }).join('');
}

function addDaysIso(iso, n) {
  var p = String(iso).split('-');
  var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]), 12);
  d.setDate(d.getDate() + Number(n));
  var m = ('0' + (d.getMonth() + 1)).slice(-2);
  var day = ('0' + d.getDate()).slice(-2);
  return d.getFullYear() + '-' + m + '-' + day;
}
