/* =========================================================
   Panel — admin / manicurista / clienta
   ========================================================= */
var P = {
  token: getToken(),
  user: null,
  role: '',
  tab: '',
  today: '',
  settings: {},
  cache: {},
  filters: {}
};

function esLang(){ return window.I18N && I18N.getLang()==='es'; }
function tr(en, es){ return esLang() ? es : en; }
function getNAVS(){
  var es = esLang();
  return {
    admin: [
      { id: 'overview', label: es?'Resumen':'Overview', icon: '•' },
      { id: 'appointments', label: es?'Citas':'Appointments', icon: '•' },
      { id: 'services', label: es?'Servicios':'Services', icon: '•' },
      { id: 'plans', label: es?'Planes':'Plans', icon: '•' },
      { id: 'subscriptions', label: es?'Suscripciones':'Subscriptions', icon: '•' },
      { id: 'staff', label: es?'Manicuristas':'Nail artists', icon: '•' },
      { id: 'schedules', label: es?'Horarios':'Schedules', icon: '•' },
      { id: 'timeoff', label: es?'Bloqueos':'Time off', icon: '•' },
      { id: 'clients', label: es?'Clientas':'Clients', icon: '•' },
      { id: 'settings', label: es?'Configuración':'Settings', icon: '•' },
      { id: 'account', label: es?'Mi cuenta':'My account', icon: '•' }
    ],
    staff: [
      { id: 'overview', label: es?'Mis citas':'My appointments', icon: '•' },
      { id: 'clients', label: es?'Clientas / Membresías':'Clients / Memberships', icon: '•' },
      { id: 'myschedule', label: es?'Mi horario':'My schedule', icon: '•' },
      { id: 'mytimeoff', label: es?'Mis bloqueos':'My time off', icon: '•' },
      { id: 'account', label: es?'Mi cuenta':'My account', icon: '•' }
    ],
    client: [
      { id: 'overview', label: es?'Mis citas':'My appointments', icon: '•' },
      { id: 'new', label: es?'Reservar cita':'Book appointment', icon: '•' },
      { id: 'plans', label: es?'Planes y membresía':'Plans & membership', icon: '•' },
      { id: 'account', label: es?'Mi cuenta':'My account', icon: '•' }
    ]
  };
}
var NAVS = getNAVS();
var ROLE_LABEL = { admin: 'Administradora', staff: 'Manicurista', client: 'Client' };
var STATUS_LABEL = {
  PENDIENTE: 'Pendiente',
  CONFIRMADA: 'Confirmada',
  COMPLETADA: 'Completada',
  CANCELADA: 'Cancelada',
  NO_SHOW: 'No asistió'
};
var STATUS_CLASS = {
  PENDIENTE: 'pending',
  CONFIRMADA: 'confirmed',
  COMPLETADA: 'completed',
  CANCELADA: 'cancelled',
  NO_SHOW: 'noshow'
};
var CLIENT_STATUS = {
  PENDIENTE: 'Pending',
  CONFIRMADA: 'Confirmed',
  COMPLETADA: 'Completed',
  CANCELADA: 'Cancelled',
  NO_SHOW: 'No-show'
};
var DAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

/* ---------------- Helpers ---------------- */

function viewEl() { return document.getElementById('view'); }
function topActions() { return document.getElementById('topActions'); }

function toast(msg, type) {
  var root = document.getElementById('toastRoot');
  if (!root) return;
  var el = document.createElement('div');
  el.className = 'toast ' + (type || '');
  el.innerHTML = '<span class="toast-msg">' + esc(msg) + '</span><button class="toast-x" aria-label="Close" onclick="this.parentNode.remove()">×</button>';
  root.appendChild(el);
  setTimeout(function () { if (el && el.parentNode) el.remove(); }, 4200);
}

function askConfirm(message, opts) {
  opts = opts || {};
  return new Promise(function (resolve) {
    var root = document.getElementById('modalRoot');
    root.innerHTML =
      '<div class="modal-backdrop" id="confirmBackdrop">' +
        '<div class="modal" style="max-width:460px">' +
          '<div class="modal-head"><h3>' + esc(opts.title || 'Confirmar acción') + '</h3>' +
            '<button type="button" class="icon-btn" id="confirmX">×</button></div>' +
          '<div class="modal-body"><p style="margin:0;color:var(--ink-soft);line-height:1.6">' + esc(message) + '</p></div>' +
          '<div class="modal-foot">' +
            '<button type="button" class="btn btn-ghost" id="confirmNo">' + esc(opts.cancelText || 'Cancelar') + '</button>' +
            '<button type="button" class="btn ' + (opts.danger ? 'btn-danger' : 'btn-gold') + '" id="confirmYes">' + esc(opts.okText || 'Confirmar') + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.getElementById('confirmNo').onclick = function(){ root.innerHTML=''; resolve(false); };
    document.getElementById('confirmYes').onclick = function(){ root.innerHTML=''; resolve(true); };
    var x = document.getElementById('confirmX');
    if (x) x.onclick = function(){ root.innerHTML=''; resolve(false); };
    var bd = document.getElementById('confirmBackdrop');
    if (bd) bd.onclick = function(e){ if(e.target===bd){ root.innerHTML=''; resolve(false); } };
  });
}

function setBtnBusy(btn, busy, busyText) {
  if (!btn) return function(){};
  var original = btn.innerHTML;
  var originalDisabled = btn.disabled;
  if (busy) {
    btn.disabled = true;
    btn.dataset.originalHtml = original;
    btn.innerHTML = '<span class="spinner" style="width:14px;height:14px;border-width:2px;vertical-align:-2px"></span> ' + esc(busyText || 'Procesando...');
  } else {
    btn.disabled = originalDisabled;
    btn.innerHTML = btn.dataset.originalHtml || original;
  }
  return function(){
    btn.disabled = false;
    btn.innerHTML = btn.dataset.originalHtml || original;
  };
}

function showLoading() {
  var txt = tr('Loading…','Cargando…');
  viewEl().innerHTML = '<div class="panel section-loading"><div class="loading"><span class="spinner"></span> ' + txt + '</div></div>';
}

function showError(err) {
  var fallback = P.role === 'client' ? 'Could not load this section.' : 'Error al cargar.';
  viewEl().innerHTML = '<div class="panel"><div class="empty">' + esc(err.message || fallback) + '</div></div>';
  P_handleErr(err);
}

function P_handleErr(err) {
  var msg = (err && err.message) ? err.message : String(err || 'Error');
  toast(msg, 'error');
  if (/sesi[oó]n expir|session expired/i.test(msg)) {
    clearToken();
    setTimeout(function () { location.replace('login.html'); }, 1200);
  }
}

function pDate(dateStr, opts) {
  if (!dateStr) return '';
  var raw = String(dateStr);
  var m = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) {
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
    return d.toLocaleDateString('en-US', opts || { month: 'short', day: 'numeric', year: 'numeric' });
  }
  var d2 = new Date(raw);
  if (!isNaN(d2.getTime())) return d2.toLocaleDateString('en-US', opts || { month: 'short', day: 'numeric', year: 'numeric' });
  return raw;
}

function pDateTime(value) {
  if (!value) return '';
  var raw = String(value);
  var m = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  if (m) {
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4] || 12), Number(m[5] || 0), 0);
    return d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
  }
  var d2 = new Date(raw);
  if (isNaN(d2.getTime())) return raw;
  return d2.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function dateOnlyText(v) {
  if (!v) return '';
  var s = String(v);
  var m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  if (m) return m[1];
  var d = new Date(s);
  if (!isNaN(d.getTime())) {
    var y=d.getFullYear(), mo=('0'+(d.getMonth()+1)).slice(-2), da=('0'+d.getDate()).slice(-2);
    return y+'-'+mo+'-'+da;
  }
  return s;
}

function statusBadge(status, english) {
  var label = english ? (CLIENT_STATUS[status] || status) : (STATUS_LABEL[status] || status);
  return '<span class="badge ' + (STATUS_CLASS[status] || 'pending') + '">' + esc(label) + '</span>';
}

function statCard(label, value, note, accent) {
  return '<div class="stat ' + (accent ? 'accent' : '') + '">' +
    '<div class="lbl">' + esc(label) + '</div>' +
    '<div class="val">' + value + '</div>' +
    (note ? '<div class="note">' + note + '</div>' : '') +
  '</div>';
}

function formData(form) {
  var o = {};
  var fd = (typeof FormData !== 'undefined' && form instanceof FormData) ? form : new FormData(form);
  fd.forEach(function (v, k) { o[k] = v; });
  return o;
}

function opt(value, label, selected) {
  return '<option value="' + esc(value) + '"' + (String(value) === String(selected) ? ' selected' : '') + '>' + esc(label) + '</option>';
}

function P_closeModal() {
  document.getElementById('modalRoot').innerHTML = '';
}

async function P_modal(opts) {
  var root = document.getElementById('modalRoot');
  root.innerHTML =
    '<div class="modal-backdrop" onclick="if(event.target===this)P_closeModal()">' +
      '<div class="modal ' + (opts.wide ? 'wide' : '') + '">' +
        '<div class="modal-head"><h3>' + esc(opts.title) + '</h3>' +
          '<button type="button" class="icon-btn" id="modalCloseX">×</button></div>' +
        '<form id="modalForm" onsubmit="return false">' +
          '<div class="modal-body">' + (opts.body || '') + '</div>' +
          '<div class="modal-foot">' +
            '<button type="button" class="btn btn-ghost" id="modalCancel">Cancelar</button>' +
            '<button type="submit" class="btn btn-gold" id="modalSubmit">' + esc(opts.submit || opts.okText || 'Guardar') + '</button>' +
          '</div>' +
        '</form>' +
      '</div>' +
    '</div>';
  var closeX = document.getElementById('modalCloseX');
  var cancel = document.getElementById('modalCancel');
  if (closeX) closeX.onclick = P_closeModal;
  if (cancel) cancel.onclick = P_closeModal;

  document.getElementById('modalForm').addEventListener('submit', async function (e) {
    e.preventDefault();
    var btn = document.getElementById('modalSubmit');
    var original = btn.innerHTML;
    btn.disabled = true;
    btn.classList.add('is-loading');
    btn.innerHTML = '<span class="spinner" style="width:14px;height:14px;border-width:2px;vertical-align:-2px"></span> Guardando...';
    try {
      var formEl = e.target;
      if (opts.onSubmit) await opts.onSubmit(formEl, new FormData(formEl));
      else if (opts.onOk) await opts.onOk(formEl);
    } catch (err) {
      toast(err.message, 'error');
      btn.disabled = false;
      btn.classList.remove('is-loading');
      btn.innerHTML = original;
    }
  });
}
function P_info(title, html) {
  document.getElementById('modalRoot').innerHTML =
    '<div class="modal-backdrop" onclick="if(event.target===this)P_closeModal()">' +
      '<div class="modal">' +
        '<div class="modal-head"><h3>' + esc(title) + '</h3>' +
          '<button type="button" class="icon-btn" onclick="P_closeModal()">✕</button></div>' +
        '<div class="modal-body">' + html + '</div>' +
        '<div class="modal-foot"><button class="btn btn-gold" onclick="P_closeModal()">Entendido</button></div>' +
      '</div>' +
    '</div>';
}

function P_logout() {
  rpc('logout', P.token).catch(function () {});
  clearToken();
  location.replace('login.html');
}

/* ---------------- Datos cacheados ---------------- */

async function getStaffList() {
  if (!P.cache.staff) P.cache.staff = await rpc('listStaff', P.token);
  return P.cache.staff;
}

async function getServiceList() {
  if (!P.cache.services) P.cache.services = await rpc('listServicesAdmin', P.token);
  return P.cache.services;
}

/* ---------------- Shell ---------------- */

document.addEventListener('langchange', function(){
  try{
    NAVS = getNAVS();
    renderNav();
    var t=document.getElementById('logoutBtn'); if(t) t.textContent = tr('Sign out','Salir');
    var sl=document.getElementById('siteLink'); if(sl) sl.textContent = tr('Website','Sitio');
    go(P.tab || 'overview');
  }catch(e){}
});
async function bootPanel() {
  if (!P.token) { location.replace('login.html'); return; }
  try {
    var me = await rpc('getMe', P.token);
    if (!me) { clearToken(); location.replace('login.html'); return; }
    P.user = me;
    P.role = me.rol;

    try {
      var pub = await rpc('getPublicData');
      P.settings = pub.settings;
      P.today = pub.today;
      Array.prototype.forEach.call(document.querySelectorAll('.js-spa-name'), function (el) {
        el.textContent = P.settings.spa_name;
      });
    } catch (e) {
      P.today = new Date().toISOString().slice(0, 10);
    }

    NAVS = getNAVS(); var nav = NAVS[P.role] || NAVS.client;
    document.getElementById('sideNav').innerHTML = nav.map(function (item) {
      return '<button class="snav" data-tab="' + item.id + '" onclick="go(\'' + item.id + '\')">' +
        '<span class="ico">' + item.icon + '</span>' + esc(item.label) + '</button>';
    }).join('');

    document.getElementById('sideUser').innerHTML =
      '<span class="av">' + esc(initials(P.user.nombre)) + '</span>' +
      '<span><b>' + esc(P.user.nombre) + '</b><span>' + esc(ROLE_LABEL[P.role] || P.role) + '</span></span>';

    // La clienta ve el panel en inglés; admin y manicuristas en español.
    if (P.role === 'client') {
      var siteLink = document.getElementById('siteLink');
      var logoutBtn = document.getElementById('logoutBtn');
      if (siteLink) siteLink.textContent = 'Site';
      if (logoutBtn) logoutBtn.textContent = 'Sign out';
    }

    go(nav[0].id);
  } catch (err) {
    document.getElementById('pageTitle').textContent = 'Error';
    viewEl().innerHTML = '<div class="panel"><div class="empty">' + esc(err.message) + '</div></div>';
    P_handleErr(err);
  }
}

function go(tab) {
  P.tab = tab;
  var nav = NAVS[P.role] || [];
  var item = nav.filter(function (n) { return n.id === tab; })[0];
  document.getElementById('pageTitle').textContent = item ? item.label : tab;
  document.getElementById('pageSub').textContent = '';
  topActions().innerHTML = '';
  Array.prototype.forEach.call(document.querySelectorAll('.snav'), function (b) {
    b.classList.toggle('active', b.getAttribute('data-tab') === tab);
  });
  renderTab(tab);
}

function renderTab(tab) {
  if (P.role === 'admin') {
    if (tab === 'overview') return AdminOverview();
    if (tab === 'appointments') return AdminAppointments();
    if (tab === 'services') return AdminServices();
    if (tab === 'plans') return AdminPlans();
    if (tab === 'subscriptions') return AdminSubscriptions();
    if (tab === 'staff') return AdminStaff();
    if (tab === 'schedules') return AdminSchedules();
    if (tab === 'timeoff') return AdminTimeOff();
    if (tab === 'clients') return AdminClients();
    if (tab === 'settings') return AdminSettings();
    if (tab === 'account') return StaffAccount();
  }
  if (P.role === 'staff') {
    if (tab === 'overview') return StaffOverview();
    if (tab === 'clients') return AdminClients();
    if (tab === 'myschedule') return StaffSchedule();
    if (tab === 'mytimeoff') return StaffTimeOff();
    if (tab === 'account') return StaffAccount();
  }
  if (P.role === 'client') {
    if (tab === 'overview' || tab === 'mybookings') return ClientBookings();
    if (tab === 'new') { window.location.href = 'index.html#book'; return; }
    if (tab === 'plans') return ClientPlans();
    if (tab === 'account') return ClientAccount();
  }
}

/* =========================================================
   ADMIN — Resumen
   ========================================================= */
async function AdminOverview() {
  showLoading();
  try {
    var d = await rpc('getDashboard', P.token);
    P.cache.dashboard = d;
    var max = Math.max.apply(null, d.series.map(function (x) { return x.count; }).concat([1]));

    var bars = d.series.map(function (x) {
      var h = Math.round((x.count / max) * 100);
      var hot = x.count === max && max > 0;
      return '<div class="bar-col" title="' + esc(x.date + ': ' + x.count) + '">' +
        '<div class="bar ' + (hot ? 'hot' : '') + '" style="height:' + Math.max(3, h) + '%"></div>' +
        '<span>' + x.date.slice(8) + '</span></div>';
    }).join('');

    var todayRows = d.todayAppointments.length ? d.todayAppointments.map(function (a) {
      return '<div class="tl-row">' +
        '<span class="tl-time">' + fmtTime(a.hora_inicio) + '</span>' +
        '<div class="tl-body"><b>' + esc(a.cliente_nombre) + '</b>' +
          '<span>' + esc(a.service_nombre) + ' · ' + esc(a.staff_nombre) + '</span></div>' +
        statusBadge(a.estado) +
      '</div>';
    }).join('') : '<div class="empty">No hay citas agendadas hoy.</div>';

    var top = d.topServices.length ? d.topServices.map(function (s) {
      var pct = Math.round((s.count / Math.max(1, d.topServices[0].count)) * 100);
      return '<div class="rank-row">' +
        '<div class="top"><b>' + esc(s.name) + '</b><span>' + s.count + ' citas</span></div>' +
        '<div class="track"><i style="width:' + pct + '%"></i></div></div>';
    }).join('') : '<div class="empty">Aún no hay datos este mes.</div>';

    var load = d.staffLoad.length ? d.staffLoad.map(function (s) {
      var pct = Math.round((s.count / Math.max(1, d.staffLoad[0].count)) * 100);
      return '<div class="rank-row">' +
        '<div class="top"><b>' + esc(s.name) + '</b><span>' + s.count + ' citas · ' + money(s.revenue, P.settings.currency) + '</span></div>' +
        '<div class="track"><i style="width:' + pct + '%"></i></div></div>';
    }).join('') : '<div class="empty">Sin datos.</div>';

    viewEl().innerHTML =
      '<div class="cards">' +
        statCard('Citas hoy', d.todayCount, 'Agenda de hoy', true) +
        statCard('Próximos 7 días', d.upcomingCount, 'Citas confirmadas y pendientes') +
        statCard('Ingresos del mes', money(d.revenueCompleted, P.settings.currency), money(d.revenueScheduled, P.settings.currency) + ' programados') +
        statCard('Clientas', d.clientsCount, 'Registradas en el sistema') +
      '</div>' +
      '<div class="panel-grid">' +
        '<div class="panel"><div class="panel-head"><div>' +
          '<h3>Actividad reciente</h3><div class="sub">Citas por día · últimos 14 días</div>' +
        '</div></div><div class="bars">' + bars + '</div></div>' +
        '<div class="panel"><div class="panel-head"><div>' +
          '<h3>Hoy</h3><div class="sub">' + pDate(d.today, { weekday: 'long', month: 'long', day: 'numeric' }) + '</div>' +
        '</div></div><div class="timeline">' + todayRows + '</div></div>' +
      '</div>' +
      '<div class="panel-grid" style="margin-top:18px">' +
        '<div class="panel"><div class="panel-head"><div>' +
          '<h3>Servicios más pedidos</h3><div class="sub">' + pDate(d.monthLabel, { month: 'long', year: 'numeric' }) + '</div>' +
        '</div></div><div class="rank">' + top + '</div></div>' +
        '<div class="panel"><div class="panel-head"><div>' +
          '<h3>Carga por manicurista</h3><div class="sub">Citas este mes</div>' +
        '</div></div><div class="rank">' + load + '</div></div>' +
      '</div>';
  } catch (err) { showError(err); }
}

/* =========================================================
   ADMIN — Citas
   ========================================================= */
async function AdminAppointments() {
  var f = P.filters.appointments || (P.filters.appointments = {
    from: P.today, to: addDaysIso(P.today, 6), staffId: 'all', status: 'all', q: ''
  });
  try {
    var staff = await getStaffList();
    viewEl().innerHTML =
      '<div class="panel">' +
        '<div class="filters">' +
          '<div class="field"><label>Desde</label><input type="date" class="input" id="fFrom" value="' + f.from + '"></div>' +
          '<div class="field"><label>Hasta</label><input type="date" class="input" id="fTo" value="' + f.to + '"></div>' +
          '<div class="field"><label>Manicurista</label><select class="select" id="fStaff">' +
            opt('all', 'Todas', f.staffId) +
            staff.map(function (s) { return opt(s.id, s.nombre, f.staffId); }).join('') +
          '</select></div>' +
          '<div class="field"><label>Estado</label><select class="select" id="fStatus">' +
            opt('all', 'Todos', f.status) +
            Object.keys(STATUS_LABEL).map(function (k) { return opt(k, STATUS_LABEL[k], f.status); }).join('') +
          '</select></div>' +
          '<div class="field grow"><label>Buscar</label><input class="input" id="fQ" placeholder="Nombre, email, servicio…" value="' + esc(f.q) + '"></div>' +
          '<button class="btn btn-dark btn-sm" onclick="AdminLoadAppointments()">Aplicar</button>' +
          '<button class="btn btn-ghost btn-sm" onclick="P_filtersReset()">Hoy + 7</button>' +
        '</div>' +
        '<div id="apptTable"><div class="loading"><span class="spinner"></span> Cargando citas…</div></div>' +
      '</div>';

    topActions().innerHTML = '<button class="btn btn-gold" onclick="P_openAppointment()">+ Nueva cita</button>';
    AdminLoadAppointments();
  } catch (err) { showError(err); }
}

function P_filtersReset() {
  P.filters.appointments = { from: P.today, to: addDaysIso(P.today, 6), staffId: 'all', status: 'all', q: '' };
  AdminAppointments();
}

async function AdminLoadAppointments() {
  var f = P.filters.appointments;
  var from = document.getElementById('fFrom');
  if (from) {
    f.from = from.value;
    f.to = document.getElementById('fTo').value;
    f.staffId = document.getElementById('fStaff').value;
    f.status = document.getElementById('fStatus').value;
    f.q = document.getElementById('fQ').value;
  }
  var box = document.getElementById('apptTable');
  if (!box) return;
  box.innerHTML = '<div class="loading"><span class="spinner"></span> Cargando citas…</div>';
  try {
    var list = await rpc('listAppointments', P.token, f);
    P.cache.appts = list;
    if (!list.length) {
      box.innerHTML = '<div class="empty">No hay citas con esos filtros.</div>';
      return;
    }
    var rows = list.map(function (a) {
      return '<tr>' +
        '<td class="strong">' + pDate(a.fecha) + '<span class="sub">' + fmtTime(a.hora_inicio) + ' – ' + fmtTime(a.hora_fin) + '</span></td>' +
        '<td><div class="who-cell"><span class="av">' + esc(initials(a.cliente_nombre)) + '</span>' +
          '<div><span class="strong">' + esc(a.cliente_nombre) + '</span>' +
          '<span class="sub">' + esc(a.cliente_telefono || a.cliente_email || '') + '</span></div></div></td>' +
        '<td>' + esc(a.service_nombre) + '<span class="sub">' + money(a.precio, P.settings.currency) + '</span></td>' +
        '<td>' + esc(a.staff_nombre) + '</td>' +
        '<td>' + statusBadge(a.estado) + '</td>' +
        '<td><div style="display:flex;gap:6px;align-items:center">' +
          '<select class="select input-sm" style="width:122px" onchange="P_setStatus(\'' + a.id + '\', this.value)">' +
            Object.keys(STATUS_LABEL).map(function (k) { return opt(k, STATUS_LABEL[k], a.estado); }).join('') +
          '</select>' +
          '<button class="icon-btn" title="Editar" onclick="P_openAppointment(\'' + a.id + '\')">✎</button>' +
        '</div></td>' +
      '</tr>';
    }).join('');

    box.innerHTML =
      '<div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>Fecha</th><th>Clienta</th><th>Servicio</th><th>Manicurista</th><th>Estado</th><th></th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="tiny muted" style="margin-top:12px">' + list.length + ' cita(s) encontradas.</p>';
  } catch (err) {
    box.innerHTML = '<div class="empty">' + esc(err.message) + '</div>';
    P_handleErr(err);
  }
}

async function P_setStatus(id, status) {
  try {
    await rpc('updateAppointment', P.token, id, { estado: status });
    toast('Estado actualizado.', 'ok');
    if (P.tab === 'appointments') AdminLoadAppointments();
    if (P.tab === 'overview') AdminOverview();
  } catch (err) {
    P_handleErr(err);
    if (P.tab === 'appointments') AdminLoadAppointments();
  }
}

async function P_openAppointment(id) {
  try {
    var services = await getServiceList();
    var staff = await getStaffList();
    var appt = id ? (P.cache.appts || []).filter(function (a) { return a.id === id; })[0] : null;

    var defaultService = services.filter(function (s) { return s.activo; })[0] || services[0];
    var serviceOptions = services.map(function (s) {
      return opt(s.id, s.nombre + ' · ' + s.duracion + ' min · ' + money(s.precio, P.settings.currency), appt ? appt.service_id : (defaultService && defaultService.id));
    }).join('');
    var staffOptions = staff.filter(function (s) { return s.activo || (appt && appt.staff_id === s.id); })
      .map(function (s) { return opt(s.id, s.nombre, appt ? appt.staff_id : ''); }).join('');

    var body =
      '<div class="grid-2">' +
        '<div class="field"><label>Nombre de la clienta</label><input class="input" name="cliente_nombre" value="' + esc(appt ? appt.cliente_nombre : '') + '" placeholder="Jane Doe"></div>' +
        '<div class="field"><label>Teléfono</label><input class="input" name="cliente_telefono" value="' + esc(appt ? appt.cliente_telefono : '') + '" placeholder="(305) 555-0123"></div>' +
      '</div>' +
      '<div class="field"><label>Email</label><input class="input" type="email" name="cliente_email" value="' + esc(appt ? appt.cliente_email : '') + '" placeholder="clienta@email.com"></div>' +
      '<div class="grid-2">' +
        '<div class="field"><label>Servicio</label><select class="select" name="service_id">' + serviceOptions + '</select></div>' +
        '<div class="field"><label>Manicurista</label><select class="select" name="staff_id">' + staffOptions + '</select></div>' +
      '</div>' +
      '<div class="grid-3">' +
        '<div class="field"><label>Fecha</label><input class="input" type="date" name="fecha" value="' + esc(appt ? appt.fecha : P.today) + '"></div>' +
        '<div class="field"><label>Hora</label><input class="input" type="time" step="900" name="hora_inicio" value="' + esc(appt ? appt.hora_inicio : '10:00') + '"></div>' +
        '<div class="field"><label>Estado</label><select class="select" name="estado">' +
          Object.keys(STATUS_LABEL).map(function (k) { return opt(k, STATUS_LABEL[k], appt ? appt.estado : 'CONFIRMADA'); }).join('') +
        '</select></div>' +
      '</div>' +
      '<div class="field"><label>Notas</label><textarea class="textarea" name="notas">' + esc(appt ? appt.notas : '') + '</textarea></div>';

    P_modal({
      title: appt ? 'Editar cita' : 'Nueva cita',
      body: body,
      submit: appt ? 'Guardar cambios' : 'Crear cita',
      wide: true,
      onSubmit: async function (form) {
        var data = formData(form);
        if (!data.cliente_nombre || data.cliente_nombre.trim().length < 2) {
          throw new Error('Ingresa el nombre de la clienta.');
        }
        if (appt) {
          await rpc('updateAppointment', P.token, appt.id, data);
          toast('Cita actualizada.', 'ok');
        } else {
          await rpc('createAppointmentAdmin', P.token, data);
          toast('Cita creada.', 'ok');
        }
        P.cache.dashboard = null;
        if (P.tab === 'appointments') AdminLoadAppointments();
        else { go('appointments'); }
      }
    });
  } catch (err) { P_handleErr(err); }
}

/* =========================================================
   ADMIN — Servicios
   ========================================================= */
async function AdminPlans() {
  showLoading();
  try {
    var list = await rpc('listPlans', P.token);
    P.cache.plans = list;
    var rows = list.length ? list.map(function (p) {
      return '<tr>' +
        '<td><span class="strong">' + esc(p.nombre) + '</span><div class="sub">' + esc(p.descripcion || '') + '</div></td>' +
        '<td>' + money(p.precio, P.settings.currency) + '</td>' +
        '<td>' + esc(p.duracion_dias) + ' días</td>' +
        '<td>' + esc(String(p.beneficios || '').replace(/\n/g, ' · ')) + '</td>' +
        '<td>' + (p.activo ? '<span class="badge on">Activo</span>' : '<span class="badge off">Inactivo</span>') + '</td>' +
        '<td><button class="icon-btn" title="Editar" onclick="P_openPlan(\'' + p.id + '\')">✏️</button></td>' +
      '</tr>';
    }).join('') : '<tr><td colspan="6"><div class="empty">No hay planes todavía. Crea uno tipo gym (Básico, Premium, VIP...).</div></td></tr>';

    viewEl().innerHTML = '<div class="panel">' +
      '<div class="panel-head"><div><h3>Planes / Membresías</h3><div class="sub">Suscripciones tipo gym: precio, duración y beneficios</div></div>' +
      '<button class="btn btn-gold" onclick="P_openPlan()">+ Nuevo plan</button></div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr>' +
      '<th>Plan</th><th>Precio</th><th>Duración</th><th>Beneficios</th><th>Estado</th><th></th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div></div>';
  } catch (err) { showError(err); }
}

async function P_openPlan(id) {
  var p = id ? (P.cache.plans || []).find(function (x) { return x.id === id; }) : null;
  var body =
    '<div class="grid-2">' +
      '<div class="field"><label>Nombre</label><input class="input" id="planNombre" value="' + esc(p ? p.nombre : '') + '" placeholder="Premium"></div>' +
      '<div class="field"><label>Precio (' + esc(P.settings.currency || 'USD') + ')</label><input class="input" id="planPrecio" type="number" min="0" step="0.01" value="' + esc(p ? p.precio : 0) + '"></div>' +
    '</div>' +
    '<div class="grid-2">' +
      '<div class="field"><label>Duración (días)</label><input class="input" id="planDias" type="number" min="1" step="1" value="' + esc(p ? p.duracion_dias : 30) + '"></div>' +
      '<div class="field"><label>Orden</label><input class="input" id="planOrden" type="number" min="1" step="1" value="' + esc(p ? p.orden : 1) + '"></div>' +
    '</div>' +
    '<div class="field"><label>Descripción</label><textarea class="textarea" id="planDesc" placeholder="Para quién es este plan">' + esc(p ? p.descripcion : '') + '</textarea></div>' +
    '<div class="field"><label>Beneficios (una línea por beneficio)</label><textarea class="textarea" id="planBenef" placeholder="2 servicios incluidos\n10% descuento">' + esc(p ? p.beneficios : '') + '</textarea></div>' +
    '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="planActivo"' + (!p || p.activo ? ' checked' : '') + '> Plan activo</label>';
  P_modal({
    title: p ? 'Editar plan' : 'Nuevo plan',
    body: body,
    okText: 'Guardar plan',
    onOk: async function () {
      await rpc('savePlan', P.token, {
        id: p ? p.id : '',
        nombre: document.getElementById('planNombre').value,
        precio: document.getElementById('planPrecio').value,
        duracion_dias: document.getElementById('planDias').value,
        orden: document.getElementById('planOrden').value,
        descripcion: document.getElementById('planDesc').value,
        beneficios: document.getElementById('planBenef').value,
        activo: document.getElementById('planActivo').checked
      });
      toast('Plan guardado.', 'ok');
      P_closeModal();
      AdminPlans();
    }
  });
}

async function AdminSubscriptions() {
  showLoading();
  try {
    var reqs = [];
    var list = await rpc('listSubscriptions', P.token);
    var clients = [];
    var plans = [];
    if (P.role === 'admin') {
      reqs = await rpc('listMembershipRequests', P.token).catch(function(){ return []; });
      clients = await rpc('listClients', P.token);
      plans = (await rpc('listPlans', P.token)).filter(function (p) { return p.activo; });
      P.cache.clients = clients;
      P.cache.plans = plans;
      P.cache.membershipRequests = reqs;
    }
    var rows = list.length ? list.map(function (s) {
      var active = !!s.activa_hoy;
      var status = active ? '<span class="badge on">Activa</span>' : '<span class="badge off">' + esc((s.estado === 'ACTIVA') ? 'Vencida' : (s.estado || 'Inactiva')) + '</span>';
      return '<tr>' +
        '<td><span class="strong">' + esc(s.cliente_nombre || s.cliente_email) + '</span><div class="sub">' + esc(s.cliente_email || '') + '</div></td>' +
        '<td>' + esc(s.plan_nombre) + '</td>' +
        '<td>' + money(s.precio, P.settings.currency) + '</td>' +
        '<td>' + esc(pDate(dateOnlyText(s.fecha_inicio))) + '</td>' +
        '<td>' + esc(pDate(dateOnlyText(s.fecha_fin))) + '</td>' +
        '<td>' + status + '</td>' +
        '<td>' + (P.role === 'admin' && s.estado === 'ACTIVA' ? '<button class="btn btn-soft btn-sm" onclick="P_cancelSubscription(\'' + esc(s.id) + '\',\'' + esc(s.cliente_id) + '\')">Quitar/Cancelar</button>' : '-') + '</td>' +
      '</tr>';
    }).join('') : '<tr><td colspan="7"><div class="empty">No hay suscripciones todavía.</div></td></tr>';

    var reqHtml = '';
    if (P.role === 'admin') {
      var pending = (reqs || []).filter(function(r){ return r.estado === 'PENDIENTE'; });
      var reqRows = pending.length ? pending.map(function(r){
        return '<tr>' +
          '<td><span class="strong">' + esc(r.cliente_nombre || '') + '</span><div class="sub">' + esc(r.cliente_email || '') + '</div></td>' +
          '<td>' + esc(r.plan_nombre || 'Que el admin decida') + '</td>' +
          '<td>' + esc(r.solicitado_por_nombre || r.solicitado_por || '') + '<div class="sub">' + esc(pDateTime(r.creado)) + '</div></td>' +
          '<td>' + esc(r.mensaje || '-') + '</td>' +
          '<td><div style="display:flex;gap:6px;flex-wrap:wrap">' +
            '<button class="btn btn-gold btn-sm" onclick="P_resolveMembershipRequest(\'' + esc(r.id) + '\')">Cargar membresía</button>' +
            '<button class="btn btn-soft btn-sm" onclick="P_dismissMembershipRequest(\'' + esc(r.id) + '\')">Descartar</button>' +
          '</div></td>' +
        '</tr>';
      }).join('') : '<tr><td colspan="5"><div class="empty">No hay solicitudes pendientes.</div></td></tr>';
      reqHtml = '<div class="panel" style="margin-bottom:16px"><div class="panel-head"><div><h3>Solicitudes de manicuristas</h3><div class="sub">Las manicuristas pueden solicitar que cargues una membresía; solo el admin puede aprobarla.</div></div></div>' +
        '<div class="table-wrap"><table class="tbl"><thead><tr><th>Clienta</th><th>Plan solicitado</th><th>Solicitado por</th><th>Mensaje</th><th>Acción</th></tr></thead><tbody>' + reqRows + '</tbody></table></div></div>';
    }

    var form = '';
    if (P.role === 'admin') {
      form = '<div class="panel" style="margin-bottom:16px"><div class="panel-head"><div><h3>Nueva suscripción</h3><div class="sub">Asigna un plan a una clienta (solo admin).</div></div></div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px">' +
          '<div class="field"><label>Clienta</label><select class="select" id="subClient">' + clients.filter(function(c){return c.activo;}).map(function(c){ return '<option value="' + esc(c.id) + '">' + esc(c.nombre) + ' (' + esc(c.email) + ')</option>'; }).join('') + '</select></div>' +
          '<div class="field"><label>Plan</label><select class="select" id="subPlan">' + plans.map(function(p){ return '<option value="' + esc(p.id) + '">' + esc(p.nombre) + ' - ' + money(p.precio, P.settings.currency) + '</option>'; }).join('') + '</select></div>' +
          '<div class="field"><label>Notas</label><input class="input" id="subNotes" placeholder="Opcional"></div>' +
        '</div>' +
        '<button class="btn btn-gold" onclick="P_createSubscription()">Asignar membresía</button></div>';
    }

    viewEl().innerHTML = reqHtml + form +
      '<div class="panel"><div class="panel-head"><div><h3>Suscripciones</h3><div class="sub">Historial y estado de membresías. La clienta se considera activa solo si el plan está vigente.</div></div></div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr><th>Clienta</th><th>Plan</th><th>Precio</th><th>Inicio</th><th>Vence</th><th>Estado</th><th>Acción</th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
  } catch (err) { P_handleErr(err); }
}

async function P_resolveMembershipRequest(requestId) {
  var req = (P.cache.membershipRequests || []).filter(function(r){ return r.id === requestId; })[0];
  if (!req) { toast('Solicitud no encontrada.', 'error'); return; }
  try {
    var plans = P.cache.plans && P.cache.plans.length ? P.cache.plans : (await rpc('listPlans', P.token)).filter(function(p){ return p.activo; });
    var body = '<div class="field"><label>Clienta</label><input class="input" value="' + esc(req.cliente_nombre || '') + '" disabled></div>' +
      '<div class="field"><label>Plan a cargar</label><select class="select" id="resolveReqPlan">' +
      plans.map(function(p){ return '<option value="' + esc(p.id) + '"' + (req.plan_id===p.id?' selected':'') + '>' + esc(p.nombre) + ' - ' + money(p.precio, P.settings.currency) + '</option>'; }).join('') +
      '</select></div>' +
      '<div class="field"><label>Nota (opcional)</label><textarea class="textarea" id="resolveReqNote" placeholder="Opcional"></textarea></div>';
    P_modal({
      title: 'Cargar membresía solicitada',
      body: body,
      okText: 'Cargar membresía',
      onOk: async function(){
        await rpc('resolveMembershipRequest', P.token, {
          request_id: requestId,
          action: 'resolve',
          plan_id: document.getElementById('resolveReqPlan').value,
          nota_admin: document.getElementById('resolveReqNote').value
        });
        toast('Membresía cargada.', 'ok');
        P_closeModal();
        AdminSubscriptions();
      }
    });
  } catch (err) { P_handleErr(err); }
}

async function P_dismissMembershipRequest(requestId) {
  var ok = await askConfirm('La solicitud se marcará como descartada.', { title:'Descartar solicitud', okText:'Descartar', danger:true });
  if (!ok) return;
  try {
    await rpc('resolveMembershipRequest', P.token, { request_id: requestId, action: 'dismiss' });
    toast('Solicitud descartada.', 'ok');
    AdminSubscriptions();
  } catch (err) { P_handleErr(err); }
}

async function P_createSubscription() {
  var clienteId = (document.getElementById('subClient') || {}).value || '';
  var planId = (document.getElementById('subPlan') || {}).value || '';
  var notas = (document.getElementById('subNotes') || {}).value || '';
  if (!clienteId || !planId) { toast('Selecciona clienta y plan.', 'error'); return; }
  try {
    await rpc('createSubscription', P.token, { cliente_id: clienteId, plan_id: planId, notas: notas });
    toast('Membresía asignada.', 'ok');
    AdminSubscriptions();
  } catch (err) { P_handleErr(err); }
}

async function AdminServices() {
  showLoading();
  try {
    var list = await rpc('listServicesAdmin', P.token);
    P.cache.services = list;
    var rows = list.map(function (s) {
      return '<tr>' +
        '<td style="font-size:20px">' + esc(s.icono) + '</td>' +
        '<td><span class="strong">' + esc(s.nombre) + '</span><span class="sub">' + esc(s.descripcion) + '</span></td>' +
        '<td>' + esc(s.categoria) + '</td>' +
        '<td>' + s.duracion + ' min</td>' +
        '<td class="strong">' + money(s.precio, P.settings.currency) + '</td>' +
        '<td>' + (s.activo ? '<span class="badge on">Activo</span>' : '<span class="badge off">Inactivo</span>') + '</td>' +
        '<td><div style="display:flex;gap:6px">' +
          '<button class="btn btn-soft btn-sm" onclick="P_openService(\'' + s.id + '\')">Editar</button>' +
          '<button class="btn btn-soft btn-sm" onclick="P_toggleService(\'' + s.id + '\')">' + (s.activo ? 'Desactivar' : 'Activar') + '</button>' +
        '</div></td>' +
      '</tr>';
    }).join('');

    viewEl().innerHTML = '<div class="panel">' +
      '<div class="panel-head"><div><h3>Catálogo de servicios</h3>' +
        '<div class="sub">' + list.length + ' servicios — los inactivos no se muestran en el sitio</div></div></div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th></th><th>Servicio</th><th>Categoría</th><th>Duración</th><th>Precio</th><th>Estado</th><th></th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div></div>';

    topActions().innerHTML = '<button class="btn btn-gold" onclick="P_openService()">+ Nuevo servicio</button>';
  } catch (err) { showError(err); }
}

async function P_openService(id) {
  var s = id ? (P.cache.services || []).filter(function (x) { return x.id === id; })[0] : null;
  var body =
    '<div class="grid-2">' +
      '<div class="field"><label>Nombre</label><input class="input" name="nombre" value="' + esc(s ? s.nombre : '') + '" placeholder="Gel Manicure"></div>' +
      '<div class="field"><label>Icono (emoji)</label><input class="input" name="icono" value="' + esc(s ? s.icono : '💅') + '" maxlength="4"></div>' +
    '</div>' +
    '<div class="field"><label>Descripción</label><textarea class="textarea" name="descripcion" placeholder="Short description for the website.">' + esc(s ? s.descripcion : '') + '</textarea></div>' +
    '<div class="grid-3">' +
      '<div class="field"><label>Duración (min)</label><input class="input" type="number" min="5" step="5" name="duracion" value="' + esc(s ? s.duracion : 60) + '"></div>' +
      '<div class="field"><label>Precio (' + esc(P.settings.currency || 'USD') + ')</label><input class="input" type="number" min="0" step="0.01" name="precio" value="' + esc(s ? s.precio : 0) + '"></div>' +
      '<div class="field"><label>Orden</label><input class="input" type="number" min="1" step="1" name="orden" value="' + esc(s ? s.orden : 1) + '"></div>' +
    '</div>' +
    '<div class="grid-2">' +
      '<div class="field"><label>Categoría</label><input class="input" name="categoria" value="' + esc(s ? s.categoria : '') + '" placeholder="Manicure, Pedicure…"></div>' +
      '<div class="field"><label>Estado</label><select class="select" name="activo">' +
        opt('true', 'Activo (visible en el sitio)', s ? String(s.activo) : 'true') +
        opt('false', 'Inactivo (oculto)', s ? String(s.activo) : 'true') +
      '</select></div>' +
    '</div>';

  P_modal({
    title: s ? 'Editar servicio' : 'Nuevo servicio',
    body: '<form id="serviceForm">' + body + '</form>',
    okText: 'Guardar',
    onOk: async function () {
      var data = formData(document.getElementById('serviceForm'));
      data.duracion = Number(data.duracion);
      data.precio = Number(data.precio);
      data.orden = Number(data.orden);
      data.activo = data.activo === 'true';
      if (s) data.id = s.id;
      await rpc('saveService', P.token, data);
      toast('Servicio guardado.', 'ok');
      P_closeModal();
      P.cache.services = null;
      AdminServices();
    }
  });
}

async function P_toggleService(id) {
  var s = (P.cache.services || []).filter(function (x) { return x.id === id; })[0];
  if (!s) return;
  try {
    await rpc('saveService', P.token, {
      id: s.id, nombre: s.nombre, descripcion: s.descripcion, duracion: s.duracion,
      precio: s.precio, categoria: s.categoria, icono: s.icono, orden: s.orden, activo: !s.activo
    });
    toast(s.activo ? 'Servicio desactivado.' : 'Servicio activado.', 'ok');
    AdminServices();
  } catch (err) { P_handleErr(err); }
}

async function AdminAccount() {
  viewEl().innerHTML =
    '<div class="panel-grid">' +
      '<div class="panel">' +
        '<div class="panel-head"><div><h3>Mi perfil</h3></div></div>' +
        '<div style="display:flex;gap:14px;align-items:center;margin-bottom:18px">' +
          '<span class="av" style="width:54px;height:54px;border-radius:50%;background:var(--blush);display:grid;place-items:center;font-weight:800;color:var(--gold-dark);font-size:18px">' + esc(initials(P.user.nombre)) + '</span>' +
          '<div><b style="font-size:16px">' + esc(P.user.nombre) + '</b>' +
            '<div class="small muted">' + esc(P.user.email) + '</div>' +
            '<div class="small muted">Administradora</div></div>' +
        '</div>' +
        '<p class="small muted">Los datos del negocio se editan en Configuración.</p>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-head"><div><h3>Seguridad</h3></div></div>' +
        '<p class="small muted">Por seguridad, la contraseña del admin no se puede cambiar desde el panel ni por recuperación automática. Si hace falta, debe cambiarla la persona dueña desde Apps Script.</p>' +
      '</div>' +
    '</div>';
}

async function AdminStaff() {
  showLoading();
  try {
    var list = await getStaffList();
    var rows = list.map(function (s) {
      return '<tr>' +
        '<td><div class="who-cell"><span class="av">' + esc(initials(s.nombre)) + '</span>' +
          '<div><span class="strong">' + esc(s.nombre) + '</span><span class="sub">' + esc(s.email) + '</span></div></div></td>' +
        '<td>' + esc(s.especialidades) + '</td>' +
        '<td>' + (s.hasLogin ? (s.loginActive ? '<span class="badge on">Con acceso</span>' : '<span class="badge off">Acceso inactivo</span>') : '<span class="badge off">Sin acceso</span>') + '</td>' +
        '<td>' + (s.activo ? '<span class="badge on">Activa</span>' : '<span class="badge off">Inactiva</span>') + '</td>' +
        '<td><div style="display:flex;gap:6px">' +
          '<button class="icon-btn" title="Horario" onclick="P_goSchedule(\'' + s.id + '\')">🕘</button>' +
          '<button class="icon-btn" title="Editar" onclick="P_openStaff(\'' + s.id + '\')">✎</button>' +
          '<button class="icon-btn" title="' + (s.activo ? 'Desactivar' : 'Activar') + '" onclick="P_toggleStaff(\'' + s.id + '\')">' + (s.activo ? '⏸' : '▶') + '</button>' +
        '</div></td>' +
      '</tr>';
    }).join('');

    viewEl().innerHTML = '<div class="panel">' +
      '<div class="panel-head"><div><h3>Equipo</h3><div class="sub">Cada manicurista tiene su propio panel y horario</div></div></div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>Manicurista</th><th>Especialidades</th><th>Acceso</th><th>Estado</th><th></th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div></div>';

    topActions().innerHTML = '<button class="btn btn-gold" onclick="P_openStaff()">+ Nueva manicurista</button>';
  } catch (err) { showError(err); }
}

function P_goSchedule(staffId) {
  P.cache.scheduleStaff = staffId;
  go('schedules');
}

async function P_openStaff(id) {
  var s = id ? (P.cache.staff || []).filter(function (x) { return x.id === id; })[0] : null;
  var body =
    '<div class="grid-2">' +
      '<div class="field"><label>Nombre completo</label><input class="input" name="nombre" value="' + esc(s ? s.nombre : '') + '" placeholder="María González"></div>' +
      '<div class="field"><label>Email</label><input class="input" type="email" name="email" value="' + esc(s ? s.email : '') + '" placeholder="maria@spa.com"></div>' +
    '</div>' +
    '<div class="grid-2">' +
      '<div class="field"><label>Teléfono</label><input class="input" name="telefono" value="' + esc(s ? s.telefono : '') + '"></div>' +
      '<div class="field"><label>Orden</label><input class="input" type="number" name="orden" value="' + esc(s ? s.orden : 99) + '"></div>' +
    '</div>' +
    '<div class="field"><label>Especialidades</label><input class="input" name="especialidades" value="' + esc(s ? s.especialidades : '') + '" placeholder="Gel, Acrylic, Nail Art"></div>' +
    '<div class="field"><label>Bio corta</label><textarea class="textarea" name="bio" placeholder="A few words for the website.">' + esc(s ? s.bio : '') + '</textarea></div>' +
    '<div class="field"><label>Foto (URL, opcional)</label><input class="input" name="foto" value="' + esc(s ? s.foto : '') + '"></div>' +
    (s ? '' :
      '<div class="field"><label>Contraseña de acceso</label><input class="input" name="password" placeholder="Si se deja vacío: Staff123!">' +
      '<span class="hint">Se crea una cuenta con rol de manicurista para que entre al panel.</span></div>') +
    '<div class="field"><label class="check"><input type="checkbox" name="activo" ' + (!s || s.activo ? 'checked' : '') + '> Activa</label></div>';

  P_modal({
    title: s ? 'Editar manicurista' : 'Nueva manicurista',
    body: body,
    submit: s ? 'Guardar cambios' : 'Crear manicurista',
    onSubmit: async function (form) {
      var d = formData(form);
      d.id = s ? s.id : '';
      d.activo = form.querySelector('[name="activo"]').checked;
      var res = await rpc('saveStaff', P.token, d);
      P.cache.staff = null;
      toast(s ? 'Manicurista actualizada.' : 'Manicurista creada.', 'ok');
      if (!s) {
        setTimeout(function () {
          P_info('Cuenta creada',
            '<p class="small">Correo: <b>' + esc(d.email) + '</b></p>' +
            (res.tempPassword
              ? '<p class="small" style="margin-top:6px">Contraseña temporal: <b>' + esc(res.tempPassword) + '</b></p>' +
                '<p class="tiny muted" style="margin-top:10px">Compártela con ella y pídele cambiarla al entrar.</p>'
              : '<p class="tiny muted" style="margin-top:10px">Se vinculó a la cuenta existente con ese correo.</p>'));
        }, 250);
      }
      AdminStaff();
    }
  });
}

async function P_toggleStaff(id) {
  var s = (P.cache.staff || []).filter(function (x) { return x.id === id; })[0];
  if (!s) return;
  var ok = await askConfirm(s.activo ? (s.nombre + ' no podrá recibir citas nuevas mientras esté inactiva.') : ('¿Activar de nuevo a ' + s.nombre + '?'), { title: s.activo ? 'Desactivar manicurista' : 'Activar manicurista', okText: s.activo ? 'Desactivar' : 'Activar', danger: s.activo });
  if (!ok) return;
  try {
    await rpc('toggleStaff', P.token, id, !s.activo);
    P.cache.staff = null;
    toast(s.activo ? 'Manicurista desactivada.' : 'Manicurista activada.', 'ok');
    AdminStaff();
  } catch (err) { P_handleErr(err); }
}

/* =========================================================
   ADMIN — Horarios
   ========================================================= */
async function AdminSchedules() {
  showLoading();
  try {
    var staff = await getStaffList();
    if (!staff.length) {
      viewEl().innerHTML = '<div class="panel"><div class="empty">Primero crea una manicurista.</div></div>';
      return;
    }
    var selected = P.cache.scheduleStaff || staff[0].id;
    P.cache.scheduleStaff = selected;
    var data = await rpc('getSchedules', P.token, selected);

    var rows = data.rows.map(function (r) {
      return '<div class="week-row ' + (r.activo ? '' : 'off') + '" id="wk' + r.weekday + '">' +
        '<span class="day">' + DAYS[r.weekday] + '</span>' +
        '<label class="check"><input type="checkbox" id="wd' + r.weekday + 'a" ' + (r.activo ? 'checked' : '') + ' onchange="document.getElementById(\'wk' + r.weekday + '\').classList.toggle(\'off\', !this.checked)"> Activo</label>' +
        '<input type="time" step="900" class="input" id="wd' + r.weekday + 's" value="' + r.start + '">' +
        '<input type="time" step="900" class="input" id="wd' + r.weekday + 'e" value="' + r.end + '">' +
      '</div>';
    }).join('');

    viewEl().innerHTML = '<div class="panel">' +
      '<div class="panel-head"><div><h3>Horario semanal</h3><div class="sub">Define la disponibilidad de cada manicurista</div></div>' +
        '<div class="filters" style="margin:0"><div class="field"><label>Manicurista</label>' +
        '<select class="select" id="schedStaff" onchange="P_scheduleSelect(this.value)">' +
          staff.map(function (s) { return opt(s.id, s.nombre, selected); }).join('') +
        '</select></div></div>' +
      '</div>' +
      '<div class="week-row" style="border-bottom:1px solid var(--line);font-size:10.5px;letter-spacing:.09em;text-transform:uppercase;color:var(--muted);font-weight:800">' +
        '<span>Día</span><span>Disponible</span><span>Desde</span><span>Hasta</span></div>' +
      rows +
      '<div style="display:flex;justify-content:flex-end;margin-top:18px">' +
        '<button class="btn btn-gold" onclick="P_saveSchedule()">Guardar horario</button>' +
      '</div>' +
    '</div>';
  } catch (err) { showError(err); }
}

function P_scheduleSelect(id) {
  P.cache.scheduleStaff = id;
  AdminSchedules();
}

async function P_saveSchedule() {
  var staffId = document.getElementById('schedStaff').value;
  var rows = [];
  for (var d = 0; d < 7; d++) {
    rows.push({
      weekday: d,
      activo: document.getElementById('wd' + d + 'a').checked,
      start: document.getElementById('wd' + d + 's').value,
      end: document.getElementById('wd' + d + 'e').value
    });
  }
  try {
    await rpc('saveSchedules', P.token, staffId, rows);
    toast('Horario guardado.', 'ok');
    AdminSchedules();
  } catch (err) { P_handleErr(err); }
}

/* =========================================================
   ADMIN — Bloqueos
   ========================================================= */
async function AdminTimeOff() {
  showLoading();
  try {
    var staff = await getStaffList();
    var selected = P.cache.timeoffStaff || (staff[0] && staff[0].id);
    P.cache.timeoffStaff = selected;
    var list = await rpc('listTimeOff', P.token, selected);
    renderTimeOffView(staff, selected, list, true);
  } catch (err) { showError(err); }
}

function renderTimeOffView(staff, selected, list, isAdmin) {
  var staffFilter = '';
  if (isAdmin) {
    staffFilter = '<div class="field"><label>Manicurista</label>' +
      '<select class="select" id="toStaff" onchange="P_timeoffSelect(this.value)">' +
        staff.map(function (s) { return opt(s.id, s.nombre, selected); }).join('') +
      '</select></div>';
  }

  var rows = list.length ? list.map(function (o) {
    var when = pDate(o.fecha, { weekday: 'short', month: 'short', day: 'numeric' }) +
      (o.todo_el_dia ? ' · Todo el día' : ' · ' + fmtTime(o.hora_inicio) + ' – ' + fmtTime(o.hora_fin));
    return '<tr>' +
      '<td>' + (isAdmin ? esc(o.staff_nombre) : '') + '</td>' +
      '<td class="strong">' + when + '<span class="sub">' + esc(o.motivo || 'Sin motivo') + '</span></td>' +
      '<td><button class="icon-btn" title="Eliminar" onclick="P_deleteTimeOff(\'' + o.id + '\')">✕</button></td>' +
    '</tr>';
  }).join('') : '<tr><td colspan="3"><div class="empty">No hay bloqueos próximos.</div></td></tr>';

  viewEl().innerHTML = '<div class="panel">' +
    '<div class="panel-head"><div><h3>Bloqueos de agenda</h3>' +
      '<div class="sub">Días completos o rangos de horas no disponibles</div></div></div>' +
    '<div class="filters">' +
      staffFilter +
      '<div class="field"><label>Fecha</label><input type="date" class="input" id="toDate" value="' + P.today + '"></div>' +
      '<div class="field"><label class="check" style="height:100%"><input type="checkbox" id="toAllDay" checked onchange="P_toggleAllDay(this.checked)"> Todo el día</label></div>' +
      '<div class="field" id="toFromWrap" style="display:none"><label>Desde</label><input type="time" class="input" id="toFrom" value="09:00"></div>' +
      '<div class="field" id="toToWrap" style="display:none"><label>Hasta</label><input type="time" class="input" id="toTo" value="12:00"></div>' +
      '<div class="field grow"><label>Motivo</label><input class="input" id="toNote" placeholder="Vacaciones, cita médica…"></div>' +
      '<button class="btn btn-gold btn-sm" onclick="P_saveTimeOff(' + isAdmin + ')">+ Bloquear</button>' +
    '</div>' +
    '<div class="table-wrap"><table class="tbl"><thead><tr>' +
      (isAdmin ? '<th>Manicurista</th>' : '<th></th>') + '<th>Fecha y hora</th><th></th>' +
    '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
  '</div>';
}

function P_timeoffSelect(id) {
  P.cache.timeoffStaff = id;
  AdminTimeOff();
}

function P_toggleAllDay(checked) {
  document.getElementById('toFromWrap').style.display = checked ? 'none' : 'flex';
  document.getElementById('toToWrap').style.display = checked ? 'none' : 'flex';
}

async function P_saveTimeOff(isAdmin) {
  var payload = {
    fecha: document.getElementById('toDate').value,
    todoElDia: document.getElementById('toAllDay').checked,
    motivo: document.getElementById('toNote').value
  };
  if (isAdmin) {
    var sel = document.getElementById('toStaff');
    payload.staffId = sel ? sel.value : P.cache.timeoffStaff;
  }
  if (!payload.todoElDia) {
    payload.horaInicio = document.getElementById('toFrom').value;
    payload.horaFin = document.getElementById('toTo').value;
  }
  try {
    var res = await rpc('saveTimeOff', P.token, payload);
    toast('Bloqueo guardado.', 'ok');
    if (res && res.conflicts > 0) {
      toast('Ojo: hay ' + res.conflicts + ' cita(s) en ese rango. Reprograma o cancela esas citas.', 'error');
    }
    if (isAdmin) AdminTimeOff(); else StaffTimeOff();
  } catch (err) { P_handleErr(err); }
}

async function P_deleteTimeOff(id) {
  var ok = await askConfirm('El bloqueo se eliminará y el horario volverá a estar disponible.', { title: 'Eliminar bloqueo', okText: 'Eliminar', danger: true });
  if (!ok) return;
  try {
    await rpc('deleteTimeOff', P.token, id);
    toast('Bloqueo eliminado.', 'ok');
    if (P.tab === 'timeoff') AdminTimeOff(); else StaffTimeOff();
  } catch (err) { P_handleErr(err); }
}

/* =========================================================
   ADMIN — Clientas
   ========================================================= */
async function AdminClients() {
  showLoading();
  try {
    var list = await rpc('listClients', P.token);
    P.cache.clients = list;
    var rows = list.length ? list.map(function (c) {
      var active = !!c.membership_active;
      var plan = c.plan_nombre
        ? ('<span class="badge ' + (active ? 'on' : 'off') + '">' + esc(c.plan_nombre) + '</span>' +
          '<div class="small muted">' + (active ? ('Activa · vence ' + esc(pDate(dateOnlyText(c.subscription_fin)))) : ('Vencida/inactiva' + (c.subscription_fin ? (' · venció ' + esc(pDate(dateOnlyText(c.subscription_fin)))) : ''))) + '</div>')
        : '<span class="badge off">Sin plan</span>';
      var actions = '';
      if (P.role === 'admin') {
        actions = '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
          '<button class="btn btn-soft btn-sm" onclick="P_assignPlan(\'' + c.id + '\')">Asignar plan</button>' +
          (c.plan_nombre ? '<button class="btn btn-soft btn-sm" onclick="P_removePlan(\'' + c.id + '\')">Quitar plan</button>' : '') +
          '<button class="btn btn-soft btn-sm" onclick="P_resetClient(\'' + c.id + '\')">Reset clave</button>' +
          '<button class="btn btn-soft btn-sm" onclick="P_toggleClient(\'' + c.id + '\')">' + (c.activo ? 'Desactivar' : 'Activar') + '</button>' +
        '</div>';
      } else {
        actions = '<button class="btn btn-soft btn-sm" onclick="P_requestMembership(\'' + c.id + '\')">Solicitar al admin</button>';
      }
      return '<tr>' +
        '<td><div class="who-cell"><span class="av">' + esc(initials(c.nombre)) + '</span>' +
          '<div><span class="strong">' + esc(c.nombre) + '</span><span class="sub">' + esc(c.email) + '</span></div></div></td>' +
        '<td>' + esc(c.telefono) + '</td>' +
        '<td>' + plan + '</td>' +
        '<td class="strong">' + c.totalCitas + '</td>' +
        '<td>' + (c.ultima ? pDate(c.ultima) : '-') + '</td>' +
        '<td>' + (c.activo ? '<span class="badge on">Activa</span>' : '<span class="badge off">Inactiva</span>') + '</td>' +
        '<td>' + actions + '</td>' +
      '</tr>';
    }).join('') : '<tr><td colspan="7"><div class="empty">Aún no hay clientas registradas.</div></td></tr>';

    viewEl().innerHTML = '<div class="panel">' +
      '<div class="panel-head"><div><h3>Clientas / Membresías</h3>' +
        '<div class="sub">' + list.length + ' clientas. ' + (P.role === 'admin' ? 'Puedes agregar clientas y asignar o quitar membresías.' : 'Solo puedes verificar membresía y solicitar cambios al admin.') + '</div></div>' +
        (P.role === 'admin' ? '<button class="btn btn-gold" onclick="P_openClient()">+ Add client</button>' : '') +
      '</div>' +
      '<div class="table-wrap"><table class="tbl"><thead><tr>' +
        '<th>Clienta</th><th>Teléfono</th><th>Membresía</th><th>Citas</th><th>Última</th><th>Cuenta</th><th>Acciones</th>' +
      '</tr></thead><tbody>' + rows + '</tbody></table></div></div>';
  } catch (err) { showError(err); }
}

async function P_toggleClient(id) {
  var c = (P.cache.clients || []).filter(function (x) { return x.id === id; })[0];
  if (!c) return;
  var ok = await askConfirm(c.activo ? ('La cuenta de ' + c.nombre + ' quedará inactiva.') : ('¿Activar la cuenta de ' + c.nombre + '?'), { title: c.activo ? 'Desactivar cuenta' : 'Activar cuenta', okText: c.activo ? 'Desactivar' : 'Activar', danger: c.activo });
  if (!ok) return;
  try {
    await rpc('toggleClient', P.token, id, !c.activo);
    toast(c.activo ? 'Clienta desactivada.' : 'Clienta activada.', 'ok');
    AdminClients();
  } catch (err) { P_handleErr(err); }
}

async function P_resetClient(id) {
  var c = (P.cache.clients || []).filter(function (x) { return x.id === id; })[0];
  var email = c ? c.email : '';
  var ok = await askConfirm('Se generará una contraseña temporal para ' + email + '.', { title: 'Resetear contraseña', okText: 'Generar contraseña', danger: false });
  if (!ok) return;
  try {
    var res = await rpc('resetUserPassword', P.token, id);
    P_info('Contraseña temporal',
      '<p class="small muted" style="margin-bottom:10px">Comparte esta contraseña con la clienta. Se le pedirá cambiarla al iniciar sesión.</p>' +
      '<div class="codebox">' + esc(res.tempPassword) + '</div>');
  } catch (err) { P_handleErr(err); }
}

async function P_openClient() {
  try {
    var plans = [];
    try { plans = await rpc('listPlans', P.token); } catch(e) { plans = []; }
    var activePlans = (plans || []).filter(function(p){ return p.activo; });
    var body =
      '<div class="grid-2">' +
        '<div class="field"><label>Full name / Nombre</label><input class="input" name="nombre" placeholder="Client name"></div>' +
        '<div class="field"><label>Email</label><input class="input" type="email" name="email" placeholder="client@email.com"></div>' +
      '</div>' +
      '<div class="grid-2">' +
        '<div class="field"><label>US phone</label><input class="input" name="telefono" placeholder="(305) 555-0199"></div>' +
        '<div class="field"><label>Date of birth (optional)</label><input class="input" type="date" name="fecha_nacimiento"></div>' +
      '</div>' +
      '<div class="grid-2">' +
        '<div class="field"><label>Temporary password</label><input class="input" name="password" placeholder="Min 6 characters"></div>' +
        '<div class="field"><label>Plan (optional)</label><select class="select" name="plan_id"><option value="">No plan</option>' +
          activePlans.map(function(p){ return '<option value="'+esc(p.id)+'">'+esc(p.nombre)+' - '+money(p.precio, P.settings.currency)+' / '+esc(p.duracion_dias)+' days</option>'; }).join('') +
        '</select></div>' +
      '</div>' +
      '<p class="small muted">The client can sign in with this email and password. Phone must be a valid US number.</p>';

    P_modal({
      title: 'Add client',
      body: body,
      submit: 'Create client',
      wide: true,
      onSubmit: async function(formEl){
        var d = formData(formEl);
        if (!d.nombre || d.nombre.trim().length < 2) throw new Error('Name is required.');
        if (!d.email) throw new Error('Email is required.');
        if (!d.password || d.password.length < 6) throw new Error('Password must be at least 6 characters.');
        await rpc('createClient', P.token, d);
        P.cache.clients = null;
        P_closeModal();
        toast('Client created.', 'ok');
        AdminClients();
      }
    });
  } catch(err){ P_handleErr(err); }
}

async function P_assignPlan(clientId) {
  var c = (P.cache.clients || []).filter(function (x) { return x.id === clientId; })[0];
  if (!c) return;
  try {
    var plans = await rpc('listPlans', P.token);
    var active = plans.filter(function (p) { return p.activo; });
    var body = '<div class="field"><label>Clienta</label><input class="input" value="' + esc(c.nombre) + ' (' + esc(c.email) + ')" disabled></div>' +
      '<div class="field"><label>Plan</label><select class="select" id="assignPlanId"><option value="">Sin plan (quitar membresía)</option>' +
      active.map(function (p) { return '<option value="' + esc(p.id) + '"' + (c.plan_id===p.id?' selected':'') + '>' + esc(p.nombre) + ' — ' + money(p.precio, P.settings.currency) + ' / ' + esc(p.duracion_dias) + ' días</option>'; }).join('') +
      '</select></div>' +
      '<div class="field"><label>Notas</label><textarea class="textarea" id="assignPlanNotes" placeholder="Opcional"></textarea></div>' +
      '<p class="small muted">Si eliges "Sin plan", se quita la membresía activa (útil por error o falta de pago).</p>';
    P_modal({
      title: 'Asignar / quitar plan',
      body: body,
      okText: 'Guardar',
      onOk: async function () {
        await rpc('setClientPlan', P.token, {
          cliente_id: clientId,
          plan_id: document.getElementById('assignPlanId').value,
          notas: document.getElementById('assignPlanNotes').value
        });
        toast('Membresía actualizada.', 'ok');
        P_closeModal();
        AdminClients();
      }
    });
  } catch (err) { P_handleErr(err); }
}

async function P_removePlan(clientId) {
  var c = (P.cache.clients || []).filter(function (x) { return x.id === clientId; })[0];
  if (!c) return;
  var ok = await askConfirm((c.nombre || c.email) + ' quedará sin plan activo.', { title: 'Quitar membresía', okText: 'Sí, quitar', cancelText: 'Volver', danger: true });
  if (!ok) return;
  try {
    await rpc('cancelSubscription', P.token, { cliente_id: clientId, motivo: 'Membresía removida desde panel' });
    toast('Membresía removida.', 'ok');
    AdminClients();
  } catch (err) { P_handleErr(err); }
}

async function P_requestMembership(clientId) {
  var c = (P.cache.clients || []).filter(function (x) { return x.id === clientId; })[0];
  if (!c) return;
  try {
    var plans = await rpc('listPlans', P.token);
    var active = plans.filter(function (p) { return p.activo; });
    var body = '<div class="field"><label>Clienta</label><input class="input" value="' + esc(c.nombre) + ' (' + esc(c.email) + ')" disabled></div>' +
      '<div class="field"><label>Plan solicitado (opcional)</label><select class="select" id="reqPlanId"><option value="">Que el admin decida</option>' +
      active.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.nombre) + ' - ' + money(p.precio, P.settings.currency) + '</option>'; }).join('') +
      '</select></div>' +
      '<div class="field"><label>Mensaje para el admin</label><textarea class="textarea" id="reqMsg" placeholder="Ej: Ya pagó en efectivo, cargar plan mensual."></textarea></div>' +
      '<p class="small muted">La manicurista no puede cargar membresías. Esta acción solo envía una solicitud al admin.</p>';
    P_modal({
      title: 'Solicitar carga de membresía',
      body: body,
      okText: 'Enviar solicitud',
      onOk: async function () {
        await rpc('requestMembershipLoad', P.token, {
          cliente_id: clientId,
          plan_id: document.getElementById('reqPlanId').value,
          mensaje: document.getElementById('reqMsg').value
        });
        toast('Solicitud enviada al admin.', 'ok');
        P_closeModal();
      }
    });
  } catch (err) { P_handleErr(err); }
}

async function AdminSettings() {
  showLoading();
  try {
    var s = await rpc('getAdminSettings', P.token);
    P.cache.settings = s;

    function field(key, label, type, hint) {
      return '<div class="field"><label>' + esc(label) + '</label>' +
        '<input class="input" name="' + key + '" type="' + (type || 'text') + '" value="' + esc(s[key] || '') + '">' +
        (hint ? '<span class="hint">' + hint + '</span>' : '') + '</div>';
    }

    function flag(key, label) {
      return '<div class="field"><label>' + esc(label) + '</label>' +
        '<select class="select" name="' + key + '">' +
          opt('SÍ', 'Sí', s[key]) + opt('NO', 'No', s[key]) +
        '</select></div>';
    }

    var currencies = ['USD', 'EUR', 'MXN', 'COP', 'BRL', 'GBP'].map(function (c) {
      return opt(c, c, s.currency);
    }).join('');

    viewEl().innerHTML = '<form id="settingsForm" onsubmit="return false">' +
      '<div class="panel">' +
        '<div class="panel-head"><div><h3>Identidad del spa</h3><div class="sub">Lo que se muestra en el sitio público</div></div></div>' +
        '<div class="grid-2">' + field('spa_name', 'Nombre del spa') + field('tagline', 'Tagline') + '</div>' +
        field('hero_title', 'Título principal (hero)') +
        '<div class="field"><label>Subtítulo del hero</label><textarea class="textarea" name="hero_subtitle">' + esc(s.hero_subtitle) + '</textarea></div>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-head"><div><h3>Contacto y ubicación</h3></div></div>' +
        '<div class="grid-2">' + field('phone', 'Teléfono') + field('email', 'Email') + '</div>' +
        field('address', 'Dirección') +
        '<div class="grid-2">' + field('instagram', 'Instagram') + field('hours_text', 'Horario visible') + '</div>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-head"><div><h3>Reservas</h3><div class="sub">Reglas del sistema de citas</div></div></div>' +
        '<div class="grid-3">' +
          '<div class="field"><label>Zona horaria</label><input class="input" name="timezone" value="' + esc(s.timezone) + '"><span class="hint">Ej: America/New_York</span></div>' +
          '<div class="field"><label>Moneda</label><select class="select" name="currency">' + currencies + '</select></div>' +
          field('slot_minutes', 'Intervalo de turnos (min)', 'number') +
        '</div>' +
        '<div class="grid-3">' +
          field('lead_time_minutes', 'Anticipación mínima (min)', 'number') +
          field('max_advance_days', 'Máx. días por adelantado', 'number') +
          field('cancel_hours', 'Horas mínimas para cancelar', 'number') +
        '</div>' +
        '<div class="field"><label>Nota de reserva</label><textarea class="textarea" name="booking_note">' + esc(s.booking_note) + '</textarea></div>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-head"><div><h3>Notificaciones por correo</h3><div class="sub">Avisos automáticos de citas nuevas, cambios y cancelaciones</div></div></div>' +
        '<div class="grid-3">' +
          flag('notify_emails', 'Enviar correos') +
          flag('notify_client', 'Avisar a la clienta') +
          flag('notify_staff', 'Avisar a la manicurista') +
        '</div>' +
        '<div class="grid-3">' +
          flag('notify_admin', 'Avisar a la administradora') +
          flag('notify_on_cancel', 'Avisar cancelaciones') +
          flag('notify_on_update', 'Avisar reprogramaciones') +
        '</div>' +
        '<div class="field"><label>Email para avisos del equipo</label>' +
          '<input class="input" name="notify_admin_email" value="' + esc(s.notify_admin_email || '') + '" placeholder="' + esc(s.email || '') + '">' +
          '<span class="hint">Puedes separar varios con comas. Si lo dejas vacío se usa el email del spa.</span></div>' +
        '<p class="small muted" style="margin:2px 0 14px">Se envían desde la cuenta de Google que publicó la Web App. La clienta recibe los correos en inglés; el equipo en español.</p>' +
        '<button type="button" class="btn btn-ghost btn-sm" onclick="P_testNotification()">Enviar correo de prueba</button>' +
      '</div>' +
      '<div style="display:flex;justify-content:flex-end"><button class="btn btn-gold" onclick="P_saveSettings()">Guardar ajustes</button></div>' +
    '</form>';
  } catch (err) { showError(err); }
}

async function P_saveSettings() {
  var form = document.getElementById('settingsForm');
  if (!form) return;
  var data = formData(form);
  try {
    await rpc('saveAdminSettings', P.token, data);
    P.cache.settings = null;
    P.settings = Object.assign({}, P.settings, data);
    toast('Ajustes guardados.', 'ok');
    AdminSettings();
  } catch (err) { P_handleErr(err); }
}

async function P_testNotification() {
  try {
    var msg = await rpc('sendTestNotification', P.token);
    toast(msg || 'Correo de prueba enviado.', 'ok');
  } catch (err) { P_handleErr(err); }
}

/* =========================================================
   MANICURISTA
   ========================================================= */
async function StaffOverview() {
  var f = P.filters.staff || (P.filters.staff = { from: P.today, to: P.today });
  showLoading();
  try {
    var list = await rpc('listAppointments', P.token, f);
    P.cache.staffAppts = list;

    var total = list.length;
    var confirmed = list.filter(function (a) { return a.estado === 'CONFIRMADA' || a.estado === 'PENDIENTE'; }).length;
    var done = list.filter(function (a) { return a.estado === 'COMPLETADA'; }).length;

    var rows = list.length ? list.map(function (a) {
      return '<tr>' +
        '<td class="strong">' + fmtTime(a.hora_inicio) + '<span class="sub">' + pDate(a.fecha) + '</span></td>' +
        '<td><div class="who-cell"><span class="av">' + esc(initials(a.cliente_nombre)) + '</span>' +
          '<div><span class="strong">' + esc(a.cliente_nombre) + '</span>' +
          '<span class="sub">' + esc(a.cliente_telefono || '') + '</span></div></div></td>' +
        '<td>' + esc(a.service_nombre) + '</td>' +
        '<td>' + statusBadge(a.estado) + '</td>' +
        '<td><div style="display:flex;gap:6px">' +
          (a.estado === 'CONFIRMADA' || a.estado === 'PENDIENTE'
            ? '<button class="btn btn-soft btn-sm" onclick="P_staffStatus(\'' + a.id + '\',\'COMPLETADA\')">Completar</button>' +
              '<button class="btn btn-danger btn-sm" onclick="P_staffStatus(\'' + a.id + '\',\'NO_SHOW\')">No asistió</button>'
            : '') +
        '</div></td>' +
      '</tr>';
    }).join('') : '<tr><td colspan="5"><div class="empty">No tienes citas en estas fechas.</div></td></tr>';

    viewEl().innerHTML =
      '<div class="cards">' +
        statCard('Citas en el rango', total, 'Selecciona fechas abajo', true) +
        statCard('Por atender', confirmed, 'Confirmadas o pendientes') +
        statCard('Completadas', done, 'En el rango elegido') +
        statCard('Hoy', P.today === f.from && P.today === f.to ? total : '—', pDate(P.today)) +
      '</div>' +
      '<div class="panel">' +
        '<div class="filters">' +
          '<div class="field"><label>Desde</label><input type="date" class="input" id="sFrom" value="' + f.from + '"></div>' +
          '<div class="field"><label>Hasta</label><input type="date" class="input" id="sTo" value="' + f.to + '"></div>' +
          '<button class="btn btn-dark btn-sm" onclick="P_staffApply()">Aplicar</button>' +
          '<button class="btn btn-ghost btn-sm" onclick="P_staffToday()">Hoy</button>' +
          '<button class="btn btn-ghost btn-sm" onclick="P_staffWeek()">Esta semana</button>' +
        '</div>' +
        '<div class="table-wrap"><table class="tbl"><thead><tr>' +
          '<th>Hora</th><th>Clienta</th><th>Servicio</th><th>Estado</th><th></th>' +
        '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '</div>';
  } catch (err) { showError(err); }
}

function P_staffApply() {
  P.filters.staff = {
    from: document.getElementById('sFrom').value,
    to: document.getElementById('sTo').value
  };
  StaffOverview();
}

function P_staffToday() {
  P.filters.staff = { from: P.today, to: P.today };
  StaffOverview();
}

function P_staffWeek() {
  P.filters.staff = { from: P.today, to: addDaysIso(P.today, 6) };
  StaffOverview();
}

async function P_staffStatus(id, status) {
  try {
    await rpc('updateAppointment', P.token, id, { estado: status });
    toast('Cita actualizada.', 'ok');
    StaffOverview();
  } catch (err) { P_handleErr(err); }
}

async function StaffSchedule() {
  showLoading();
  try {
    var data = await rpc('getSchedules', P.token, P.user.staffId);
    var rows = data.rows.map(function (r) {
      return '<div class="week-row ' + (r.activo ? '' : 'off') + '">' +
        '<span class="day">' + DAYS[r.weekday] + '</span>' +
        '<span>' + (r.activo ? '<span class="badge on">Activo</span>' : '<span class="badge off">Libre</span>') + '</span>' +
        '<span class="small">' + (r.activo ? r.start : '—') + '</span>' +
        '<span class="small">' + (r.activo ? r.end : '—') + '</span>' +
      '</div>';
    }).join('');

    viewEl().innerHTML = '<div class="panel">' +
      '<div class="panel-head"><div><h3>Mi horario</h3>' +
        '<div class="sub">Para cambios de horario, contacta a la administradora</div></div></div>' +
      '<div class="week-row" style="border-bottom:1px solid var(--line);font-size:10.5px;letter-spacing:.09em;text-transform:uppercase;color:var(--muted);font-weight:800">' +
        '<span>Día</span><span>Disponible</span><span>Desde</span><span>Hasta</span></div>' +
      rows +
    '</div>';
  } catch (err) { showError(err); }
}

async function StaffTimeOff() {
  showLoading();
  try {
    var list = await rpc('listTimeOff', P.token, P.user.staffId);
    renderTimeOffView([], P.user.staffId, list, false);
  } catch (err) { showError(err); }
}

async function StaffAccount() {
  viewEl().innerHTML =
    '<div class="panel-grid">' +
      '<div class="panel">' +
        '<div class="panel-head"><div><h3>Mi perfil</h3></div></div>' +
        '<div style="display:flex;gap:14px;align-items:center;margin-bottom:18px">' +
          '<span class="av" style="width:54px;height:54px;border-radius:50%;background:var(--blush);display:grid;place-items:center;font-weight:800;color:var(--gold-dark);font-size:18px">' + esc(initials(P.user.nombre)) + '</span>' +
          '<div><b style="font-size:16px">' + esc(P.user.nombre) + '</b>' +
            '<div class="small muted">' + esc(P.user.email) + '</div>' +
            '<div class="small muted">' + esc(ROLE_LABEL[P.role] || P.role) + '</div></div>' +
        '</div>' +
        '<p class="small muted">Para cambiar tus datos de contacto, avisa a la administradora.</p>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-head"><div><h3>Seguridad</h3></div></div>' +
        '<p class="small muted">Por seguridad, las manicuristas no pueden cambiar ni restablecer su contraseña desde aquí. Si necesitas acceso, pide ayuda a la administradora.</p>' +
      '</div>' +
    '</div>';
}

async function P_assignPlan(clientId) {
  var c = (P.cache.clients || []).filter(function (x) { return x.id === clientId; })[0];
  if (!c) return;
  try {
    var plans = await rpc('listPlans', P.token);
    var active = plans.filter(function (p) { return p.activo; });
    var body = '<div class="field"><label>Clienta</label><input class="input" value="' + esc(c.nombre) + ' (' + esc(c.email) + ')" disabled></div>' +
      '<div class="field"><label>Plan</label><select class="select" id="assignPlanId"><option value="">Sin plan (quitar membresía)</option>' +
      active.map(function (p) { return '<option value="' + esc(p.id) + '"' + (c.plan_id===p.id?' selected':'') + '>' + esc(p.nombre) + ' — ' + money(p.precio, P.settings.currency) + ' / ' + esc(p.duracion_dias) + ' días</option>'; }).join('') +
      '</select></div>' +
      '<div class="field"><label>Notas</label><textarea class="textarea" id="assignPlanNotes" placeholder="Opcional"></textarea></div>' +
      '<p class="small muted">Si eliges "Sin plan", se quita la membresía activa (útil por error o falta de pago).</p>';
    P_modal({
      title: 'Asignar / quitar plan',
      body: body,
      okText: 'Guardar',
      onOk: async function () {
        await rpc('setClientPlan', P.token, {
          cliente_id: clientId,
          plan_id: document.getElementById('assignPlanId').value,
          notas: document.getElementById('assignPlanNotes').value
        });
        toast('Membresía actualizada.', 'ok');
        P_closeModal();
        AdminClients();
      }
    });
  } catch (err) { P_handleErr(err); }
}

async function P_removePlan(clientId) {
  var c = (P.cache.clients || []).filter(function (x) { return x.id === clientId; })[0];
  if (!c) return;
  var ok = await askConfirm((c.nombre || c.email) + ' quedará sin plan activo.', { title: 'Quitar membresía', okText: 'Sí, quitar', cancelText: 'Volver', danger: true });
  if (!ok) return;
  try {
    await rpc('cancelSubscription', P.token, { cliente_id: clientId, motivo: 'Membresía removida desde panel' });
    toast('Membresía removida.', 'ok');
    AdminClients();
  } catch (err) { P_handleErr(err); }
}

async function AdminSettings() {
  showLoading();
  try {
    var s = await rpc('getAdminSettings', P.token);
    P.cache.settings = s;

    function field(key, label, type, hint) {
      return '<div class="field"><label>' + esc(label) + '</label>' +
        '<input class="input" name="' + key + '" type="' + (type || 'text') + '" value="' + esc(s[key] || '') + '">' +
        (hint ? '<span class="hint">' + hint + '</span>' : '') + '</div>';
    }

    function flag(key, label) {
      return '<div class="field"><label>' + esc(label) + '</label>' +
        '<select class="select" name="' + key + '">' +
          opt('SÍ', 'Sí', s[key]) + opt('NO', 'No', s[key]) +
        '</select></div>';
    }

    var currencies = ['USD', 'EUR', 'MXN', 'COP', 'BRL', 'GBP'].map(function (c) {
      return opt(c, c, s.currency);
    }).join('');

    viewEl().innerHTML = '<form id="settingsForm" onsubmit="return false">' +
      '<div class="panel">' +
        '<div class="panel-head"><div><h3>Identidad del spa</h3><div class="sub">Lo que se muestra en el sitio público</div></div></div>' +
        '<div class="grid-2">' + field('spa_name', 'Nombre del spa') + field('tagline', 'Tagline') + '</div>' +
        field('hero_title', 'Título principal (hero)') +
        '<div class="field"><label>Subtítulo del hero</label><textarea class="textarea" name="hero_subtitle">' + esc(s.hero_subtitle) + '</textarea></div>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-head"><div><h3>Contacto y ubicación</h3></div></div>' +
        '<div class="grid-2">' + field('phone', 'Teléfono') + field('email', 'Email') + '</div>' +
        field('address', 'Dirección') +
        '<div class="grid-2">' + field('instagram', 'Instagram') + field('hours_text', 'Horario visible') + '</div>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-head"><div><h3>Reservas</h3><div class="sub">Reglas del sistema de citas</div></div></div>' +
        '<div class="grid-3">' +
          '<div class="field"><label>Zona horaria</label><input class="input" name="timezone" value="' + esc(s.timezone) + '"><span class="hint">Ej: America/New_York</span></div>' +
          '<div class="field"><label>Moneda</label><select class="select" name="currency">' + currencies + '</select></div>' +
          field('slot_minutes', 'Intervalo de turnos (min)', 'number') +
        '</div>' +
        '<div class="grid-3">' +
          field('lead_time_minutes', 'Anticipación mínima (min)', 'number') +
          field('max_advance_days', 'Máx. días por adelantado', 'number') +
          field('cancel_hours', 'Horas mínimas para cancelar', 'number') +
        '</div>' +
        '<div class="field"><label>Nota de reserva</label><textarea class="textarea" name="booking_note">' + esc(s.booking_note) + '</textarea></div>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-head"><div><h3>Notificaciones por correo</h3><div class="sub">Avisos automáticos de citas nuevas, cambios y cancelaciones</div></div></div>' +
        '<div class="grid-3">' +
          flag('notify_emails', 'Enviar correos') +
          flag('notify_client', 'Avisar a la clienta') +
          flag('notify_staff', 'Avisar a la manicurista') +
        '</div>' +
        '<div class="grid-3">' +
          flag('notify_admin', 'Avisar a la administradora') +
          flag('notify_on_cancel', 'Avisar cancelaciones') +
          flag('notify_on_update', 'Avisar reprogramaciones') +
        '</div>' +
        '<div class="field"><label>Email para avisos del equipo</label>' +
          '<input class="input" name="notify_admin_email" value="' + esc(s.notify_admin_email || '') + '" placeholder="' + esc(s.email || '') + '">' +
          '<span class="hint">Puedes separar varios con comas. Si lo dejas vacío se usa el email del spa.</span></div>' +
        '<p class="small muted" style="margin:2px 0 14px">Se envían desde la cuenta de Google que publicó la Web App. La clienta recibe los correos en inglés; el equipo en español.</p>' +
        '<button type="button" class="btn btn-ghost btn-sm" onclick="P_testNotification()">Enviar correo de prueba</button>' +
      '</div>' +
      '<div style="display:flex;justify-content:flex-end"><button class="btn btn-gold" onclick="P_saveSettings()">Guardar ajustes</button></div>' +
    '</form>';
  } catch (err) { showError(err); }
}

async function P_saveSettings() {
  var form = document.getElementById('settingsForm');
  if (!form) return;
  var data = formData(form);
  try {
    await rpc('saveAdminSettings', P.token, data);
    P.cache.settings = null;
    P.settings = Object.assign({}, P.settings, data);
    toast('Ajustes guardados.', 'ok');
    AdminSettings();
  } catch (err) { P_handleErr(err); }
}

async function P_testNotification() {
  try {
    var msg = await rpc('sendTestNotification', P.token);
    toast(msg || 'Correo de prueba enviado.', 'ok');
  } catch (err) { P_handleErr(err); }
}

/* =========================================================
   MANICURISTA
   ========================================================= */
async function StaffOverview() {
  var f = P.filters.staff || (P.filters.staff = { from: P.today, to: P.today });
  showLoading();
  try {
    var list = await rpc('listAppointments', P.token, f);
    P.cache.staffAppts = list;

    var total = list.length;
    var confirmed = list.filter(function (a) { return a.estado === 'CONFIRMADA' || a.estado === 'PENDIENTE'; }).length;
    var done = list.filter(function (a) { return a.estado === 'COMPLETADA'; }).length;

    var rows = list.length ? list.map(function (a) {
      return '<tr>' +
        '<td class="strong">' + fmtTime(a.hora_inicio) + '<span class="sub">' + pDate(a.fecha) + '</span></td>' +
        '<td><div class="who-cell"><span class="av">' + esc(initials(a.cliente_nombre)) + '</span>' +
          '<div><span class="strong">' + esc(a.cliente_nombre) + '</span>' +
          '<span class="sub">' + esc(a.cliente_telefono || '') + '</span></div></div></td>' +
        '<td>' + esc(a.service_nombre) + '</td>' +
        '<td>' + statusBadge(a.estado) + '</td>' +
        '<td><div style="display:flex;gap:6px">' +
          (a.estado === 'CONFIRMADA' || a.estado === 'PENDIENTE'
            ? '<button class="btn btn-soft btn-sm" onclick="P_staffStatus(\'' + a.id + '\',\'COMPLETADA\')">Completar</button>' +
              '<button class="btn btn-danger btn-sm" onclick="P_staffStatus(\'' + a.id + '\',\'NO_SHOW\')">No asistió</button>'
            : '') +
        '</div></td>' +
      '</tr>';
    }).join('') : '<tr><td colspan="5"><div class="empty">No tienes citas en estas fechas.</div></td></tr>';

    viewEl().innerHTML =
      '<div class="cards">' +
        statCard('Citas en el rango', total, 'Selecciona fechas abajo', true) +
        statCard('Por atender', confirmed, 'Confirmadas o pendientes') +
        statCard('Completadas', done, 'En el rango elegido') +
        statCard('Hoy', P.today === f.from && P.today === f.to ? total : '—', pDate(P.today)) +
      '</div>' +
      '<div class="panel">' +
        '<div class="filters">' +
          '<div class="field"><label>Desde</label><input type="date" class="input" id="sFrom" value="' + f.from + '"></div>' +
          '<div class="field"><label>Hasta</label><input type="date" class="input" id="sTo" value="' + f.to + '"></div>' +
          '<button class="btn btn-dark btn-sm" onclick="P_staffApply()">Aplicar</button>' +
          '<button class="btn btn-ghost btn-sm" onclick="P_staffToday()">Hoy</button>' +
          '<button class="btn btn-ghost btn-sm" onclick="P_staffWeek()">Esta semana</button>' +
        '</div>' +
        '<div class="table-wrap"><table class="tbl"><thead><tr>' +
          '<th>Hora</th><th>Clienta</th><th>Servicio</th><th>Estado</th><th></th>' +
        '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '</div>';
  } catch (err) { showError(err); }
}

function P_staffApply() {
  P.filters.staff = {
    from: document.getElementById('sFrom').value,
    to: document.getElementById('sTo').value
  };
  StaffOverview();
}

function P_staffToday() {
  P.filters.staff = { from: P.today, to: P.today };
  StaffOverview();
}

function P_staffWeek() {
  P.filters.staff = { from: P.today, to: addDaysIso(P.today, 6) };
  StaffOverview();
}

async function P_staffStatus(id, status) {
  try {
    await rpc('updateAppointment', P.token, id, { estado: status });
    toast('Cita actualizada.', 'ok');
    StaffOverview();
  } catch (err) { P_handleErr(err); }
}

async function StaffSchedule() {
  showLoading();
  try {
    var data = await rpc('getSchedules', P.token, P.user.staffId);
    var rows = data.rows.map(function (r) {
      return '<div class="week-row ' + (r.activo ? '' : 'off') + '">' +
        '<span class="day">' + DAYS[r.weekday] + '</span>' +
        '<span>' + (r.activo ? '<span class="badge on">Activo</span>' : '<span class="badge off">Libre</span>') + '</span>' +
        '<span class="small">' + (r.activo ? r.start : '—') + '</span>' +
        '<span class="small">' + (r.activo ? r.end : '—') + '</span>' +
      '</div>';
    }).join('');

    viewEl().innerHTML = '<div class="panel">' +
      '<div class="panel-head"><div><h3>Mi horario</h3>' +
        '<div class="sub">Para cambios de horario, contacta a la administradora</div></div></div>' +
      '<div class="week-row" style="border-bottom:1px solid var(--line);font-size:10.5px;letter-spacing:.09em;text-transform:uppercase;color:var(--muted);font-weight:800">' +
        '<span>Día</span><span>Disponible</span><span>Desde</span><span>Hasta</span></div>' +
      rows +
    '</div>';
  } catch (err) { showError(err); }
}

async function StaffTimeOff() {
  showLoading();
  try {
    var list = await rpc('listTimeOff', P.token, P.user.staffId);
    renderTimeOffView([], P.user.staffId, list, false);
  } catch (err) { showError(err); }
}

async function StaffAccount() {
  viewEl().innerHTML =
    '<div class="panel-grid">' +
      '<div class="panel">' +
        '<div class="panel-head"><div><h3>Mi perfil</h3></div></div>' +
        '<div style="display:flex;gap:14px;align-items:center;margin-bottom:18px">' +
          '<span class="av" style="width:54px;height:54px;border-radius:50%;background:var(--blush);display:grid;place-items:center;font-weight:800;color:var(--gold-dark);font-size:18px">' + esc(initials(P.user.nombre)) + '</span>' +
          '<div><b style="font-size:16px">' + esc(P.user.nombre) + '</b>' +
            '<div class="small muted">' + esc(P.user.email) + '</div>' +
            '<div class="small muted">' + esc(ROLE_LABEL[P.role] || P.role) + '</div></div>' +
        '</div>' +
        '<p class="small muted">Para cambiar tus datos de contacto, avisa a la administradora.</p>' +
      '</div>' +
      
        '<div class="field"><label>Contraseña actual</label><input class="input" type="password" id="curPass" autocomplete="current-password"></div>' +
        '<div class="field"><label>Contraseña nueva</label><input class="input" type="password" id="newPass" autocomplete="new-password"></div>' +
        '<button class="btn btn-gold" onclick="P_changeStaffPassword()">Actualizar contraseña</button>' +
      '</div>' +
    '</div>';
}

async function P_changeStaffPassword() {
  var cur = document.getElementById('curPass').value;
  var next = document.getElementById('newPass').value;
  if (!cur || !next) { toast('Ingresa ambas contraseñas.', 'error'); return; }
  try {
    await rpc('changePassword', P.token, cur, next);
    toast('Contraseña actualizada.', 'ok');
    document.getElementById('curPass').value = '';
    document.getElementById('newPass').value = '';
  } catch (err) { P_handleErr(err); }
}

/* =========================================================
   CLIENTA
   ========================================================= */
async function P_syncMyAppointments() {
  var body =
    '<p class="small muted" style="margin-bottom:12px">' + tr('If an appointment was created for you at the studio, enter the same email and US phone number used on the appointment to link it to your account.', 'Si te crearon una cita en el estudio, ingresa el mismo correo y número de teléfono de EE.UU. usados en la cita para vincularla a tu cuenta.') + '</p>' +
    '<div class="field"><label>' + tr('Email','Correo') + '</label><input class="input" id="syncEmail" type="email" value="' + esc(P.user.email || '') + '"></div>' +
    '<div class="field"><label>' + tr('US phone number','Número de teléfono (EE.UU.)') + '</label><input class="input" id="syncPhone" placeholder="(305) 555-0199" value="' + esc(P.user.telefono || '') + '"></div>';
  P_modal({
    title: tr("I don't see my appointments", 'No veo mis citas'),
    body: body,
    submit: tr('Sync appointments','Sincronizar citas'),
    onSubmit: async function(formEl){
      var email = (formEl.querySelector('#syncEmail') || {}).value || '';
      var telefono = (formEl.querySelector('#syncPhone') || {}).value || '';
      var res = await rpc('syncMyAppointments', P.token, { email: email.trim(), telefono: telefono.trim() });
      P_closeModal();
      toast(tr('Appointments synced. Updated: ' + (res.updated||0), 'Citas sincronizadas. Actualizadas: ' + (res.updated||0)), 'ok');
      go('overview');
    }
  });
}

async function ClientPlans() {
  showLoading();
  try {
    var plans = await rpc('listPlans', P.token);
    var active = (plans || []).filter(function(p){ return p.activo; });
    viewEl().innerHTML = '<div class="panel"><div class="panel-head"><div><h3>' + tr('Plans & membership','Planes y membresía') + '</h3><div class="sub">' + tr('Your current plan and available options.','Tu plan actual y opciones disponibles.') + '</div></div></div>' +
      (P.user.plan_nombre ? '<div style="padding:0 0 16px"><span class="badge on">' + tr('Current plan: ','Plan actual: ') + esc(P.user.plan_nombre) + '</span></div>' : '') +
      '<div class="cards">' + (active.length ? active.map(function(p){
        return '<div class="plan-card">' +
          '<div class="name">' + esc(p.nombre) + '</div>' +
          '<div class="price">' + money(p.precio, P.settings.currency) + '<small> / ' + esc(p.duracion_dias) + ' ' + tr('days','días') + '</small></div>' +
          '<div class="small muted" style="margin-bottom:10px">' + esc(p.descripcion || '') + '</div>' +
          '<ul class="plan-list">' + String(p.beneficios||'').split(/\n+/).filter(Boolean).map(function(b){ return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>' +
        '</div>';
      }).join('') : '<div class="empty">' + tr('No plans available right now.','No hay planes disponibles por ahora.') + '</div>') + '</div></div>';
    topActions().innerHTML = '<a class="btn btn-gold" href="index.html#book">' + tr('Book appointment','Reservar cita') + '</a>';
  } catch (err) { showError(err); }
}

async function ClientBookings() {
  showLoading();
  try {
    var d = await rpc('getMyAppointments', P.token);
    P.cache.myAppointments = d;
    topActions().innerHTML = '<button class="btn btn-ghost" onclick="P_syncMyAppointments()">' + tr("I don't see my appointments","No veo mis citas") + '</button><a class="btn btn-gold" href="index.html#book">+ ' + tr('Book appointment','Reservar cita') + '</a>';

    var upcoming = d.upcoming.length ? d.upcoming.map(function (a) {
      return '<div class="panel" style="margin-bottom:12px">' +
        '<div style="display:flex;justify-content:space-between;gap:14px;flex-wrap:wrap;align-items:center">' +
          '<div style="display:flex;gap:14px;align-items:center">' +
            '<div style="text-align:center;background:var(--gold-soft);border-radius:12px;padding:8px 14px;min-width:74px">' +
              '<div style="font-size:10px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--gold-dark)">' + fmtDate(a.fecha, { month: 'short' }).toUpperCase() + '</div>' +
              '<div style="font-family:Cormorant Garamond,serif;font-size:28px;font-weight:700;line-height:1">' + Number(a.fecha.slice(8)) + '</div>' +
            '</div>' +
            '<div><b style="font-size:15px">' + esc(a.service_nombre) + '</b>' +
              '<div class="small muted">' + fmtTime(a.hora_inicio) + ' – ' + fmtTime(a.hora_fin) + ' · ' + esc(a.staff_nombre) + '</div>' +
              '<div style="margin-top:6px">' + statusBadge(a.estado, true) + '</div></div>' +
          '</div>' +
          '<button class="btn btn-danger btn-sm" onclick="P_cancelMine(\'' + a.id + '\')">Cancel appointment</button>' +
        '</div>' +
      '</div>';
    }).join('') : '<div class="empty">No upcoming appointments. <a class="btn-link" href="index.html#book">Book one now →</a></div>';

    var past = d.past.length ? d.past.map(function (a) {
      return '<tr>' +
        '<td class="strong">' + fmtDate(a.fecha) + '<span class="sub">' + fmtTime(a.hora_inicio) + '</span></td>' +
        '<td>' + esc(a.service_nombre) + '</td>' +
        '<td>' + esc(a.staff_nombre) + '</td>' +
        '<td>' + money(a.precio, P.settings.currency) + '</td>' +
        '<td>' + statusBadge(a.estado, true) + '</td>' +
      '</tr>';
    }).join('') : '<tr><td colspan="5"><div class="empty">No past visits yet.</div></td></tr>';

    viewEl().innerHTML =
      '<div class="panel">' +
        '<div class="panel-head"><div><h3>Upcoming appointments</h3>' +
          '<div class="sub">Cancel up to ' + d.cancelHours + ' hours in advance.</div></div>' +
          '<a class="btn btn-gold btn-sm" href="index.html#book">+ Book new</a>' +
        '</div>' + upcoming +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-head"><div><h3>Past visits</h3></div></div>' +
        '<div class="table-wrap"><table class="tbl"><thead><tr>' +
          '<th>Date</th><th>Service</th><th>Artist</th><th>Price</th><th>Status</th>' +
        '</tr></thead><tbody>' + past + '</tbody></table></div>' +
      '</div>';
  } catch (err) { showError(err); }
}

async function P_cancelMine(id) {
  var ok = await askConfirm('This appointment will be cancelled.', { title: 'Cancel appointment', okText: 'Yes, cancel', cancelText: 'Keep appointment', danger: true });
  if (!ok) return;
  try {
    await rpc('cancelMyAppointment', P.token, id);
    toast('Appointment cancelled.', 'ok');
    ClientBookings();
  } catch (err) { P_handleErr(err); }
}

async function ClientAccount() {
  var planHtml = P.user.plan_nombre
    ? '<div style="margin-top:14px;padding:14px;border:1px solid var(--line);border-radius:14px;background:var(--cream)">' +
        '<div class="small muted" style="margin-bottom:4px">Mi plan / suscripción</div>' +
        '<div style="font-weight:800;font-size:16px">' + esc(P.user.plan_nombre) + '</div>' +
        '<div class="small muted">Activa' + (P.user.subscription_fin ? ' · vence ' + esc(pDate(dateOnlyText(P.user.subscription_fin))) : '') + '</div>' +
      '</div>'
    : '<div style="margin-top:14px;padding:14px;border:1px dashed var(--line);border-radius:14px"><div class="small muted">No tienes un plan activo. Puedes pedir uno en el estudio.</div></div>';
  viewEl().innerHTML =
    '<div class="panel-grid">' +
      '<div class="panel">' +
        '<div class="panel-head"><div><h3>My profile</h3></div></div>' +
        '<div style="display:flex;gap:14px;align-items:center;margin-bottom:18px">' +
          '<span class="av" style="width:54px;height:54px;border-radius:50%;background:var(--blush);display:grid;place-items:center;font-weight:800;color:var(--gold-dark);font-size:18px">' + esc(initials(P.user.nombre)) + '</span>' +
          '<div><b style="font-size:16px">' + esc(P.user.nombre) + '</b>' +
            '<div class="small muted">' + esc(P.user.email) + '</div>' +
            '<div class="small muted">' + esc(P.user.telefono || '') + '</div></div>' +
        '</div>' +
        planHtml +
        '<p class="small muted" style="margin-top:14px">Need to update your details? Call us at ' + esc(P.settings.phone || '') + ' or email ' + esc(P.settings.email || '') + '.</p>' +
      '</div>' +
      '<div class="panel">' +
        '<div class="panel-head"><div><h3>Change password</h3></div></div>' +
        '<div class="field"><label>Current password</label><input class="input" type="password" id="curPass"></div>' +
        '<div class="field"><label>New password</label><input class="input" type="password" id="newPass"></div>' +
        '<button class="btn btn-gold" onclick="P_changePassword()">Update password</button>' +
      '</div>' +
    '</div>';
}

async function P_changePassword() {
  var cur = document.getElementById('curPass').value;
  var next = document.getElementById('newPass').value;
  if (!cur || !next) { toast('Enter both passwords.', 'error'); return; }
  try {
    await rpc('changePassword', P.token, cur, next);
    toast('Password updated.', 'ok');
    document.getElementById('curPass').value = '';
    document.getElementById('newPass').value = '';
  } catch (err) { P_handleErr(err); }
}

/* ---------------- Arranque ---------------- */
bootPanel();
