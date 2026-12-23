/* =========================================================
     Public site + booking wizard
     ========================================================= */
  var B = {
    settings: {},
    services: [],
    staff: [],
    step: 1,
    serviceId: '',
    staffId: 'any',
    date: '',
    time: '',
    slotStaffId: '',
    slots: [],
    notes: '',
    user: null,
    token: getToken(),
    submitting: false,
    result: null,
    authMode: 'login'
  };

  function siteToast(msg, type) {
    var root = document.getElementById('toastRoot');
    var el = document.createElement('div');
    el.className = 'toast ' + (type || '');
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(function () { el.remove(); }, 4200);
  }

  document.addEventListener('langchange', function(){ try{ applyBranding(); renderServices(); renderPlans && renderPlans(); B_renderStep(); updateAuthLinks(); }catch(e){} });
  async function bootSite() {
    document.getElementById('year').textContent = new Date().getFullYear();
    try {
      var d = await rpc('getPublicData');
      B.settings = d.settings;
      B.services = d.services;
      B.staff = d.staff;
      B.minDate = d.today;
      B.maxDate = d.maxDate;
      applyBranding();
      renderServices();
      updateAuthLinks();

      if (B.token) {
        try {
          B.user = await rpc('getMe', B.token);
        } catch (e) { B.user = null; }
        if (!B.user) { clearToken(); B.token = ''; }
        updateAuthLinks();
      }

      B_renderStep();
    } catch (err) {
      document.getElementById('servicesGrid').innerHTML =
        '<div class="empty">We could not load the menu. Please refresh the page.</div>';
      siteToast(err.message, 'error');
    }
  }

  function applyBranding() {
    var s = B.settings;
    document.title = s.spa_name + ' — Book your appointment';
    Array.prototype.forEach.call(document.querySelectorAll('.js-spa-name'), function (el) {
      el.textContent = s.spa_name;
    });
    Array.prototype.forEach.call(document.querySelectorAll('.js-tagline'), function (el) {
      el.textContent = s.tagline || 'Beauty Studio';
    });
    var ht = document.getElementById('heroTitle');
    if (ht && s.hero_title) {
      var title = String(s.hero_title);
      var comma = title.lastIndexOf(',');
      if (comma > 0) {
        ht.innerHTML = esc(title.slice(0, comma + 1)) + '<br><em>' + esc(title.slice(comma + 1).trim()) + '</em>';
      } else {
        ht.textContent = title;
      }
    }
    var hs = document.getElementById('heroSub');
    if (hs && s.hero_subtitle) hs.textContent = s.hero_subtitle;
    if (s.booking_note) document.getElementById('bookingNote').textContent = s.booking_note;

    var address = document.getElementById('infoAddress');
    if (address) address.textContent = s.address;
    var hours = document.getElementById('infoHours');
    if (hours) hours.textContent = s.hours_text;
    var phone = document.getElementById('infoPhone');
    if (phone) { phone.textContent = s.phone; phone.href = 'tel:' + String(s.phone).replace(/[^\d+]/g, ''); }
    var email = document.getElementById('infoEmail');
    if (email) { email.textContent = s.email; email.href = 'mailto:' + s.email; }
    var insta = document.getElementById('infoInstagram');
    if (insta) insta.textContent = s.instagram;

    var fp = document.getElementById('footPhone');
    if (fp) fp.textContent = s.phone;
    var fe = document.getElementById('footEmail');
    if (fe) fe.textContent = s.email;
    var fa = document.getElementById('footAddress');
    if (fa) fa.textContent = s.address;

    var map = document.getElementById('mapFrame');
    if (map && s.address) {
      map.src = 'https://www.google.com/maps?q=' + encodeURIComponent(s.address) + '&output=embed';
    }
  }

  function updateAuthLinks() {
    var navSign = document.getElementById('navSign');
    var footSign = document.getElementById('footSign');
    if (B.user) {
      var label = B.user.rol === 'client' ? 'My appointments' : 'Dashboard';
      if (navSign) { navSign.textContent = label; navSign.href = 'panel.html'; }
      if (footSign) { footSign.textContent = label; footSign.href = 'panel.html'; }
    } else {
      if (navSign) { navSign.textContent = 'Sign in'; navSign.href = 'login.html'; }
      if (footSign) { footSign.textContent = 'Sign in'; footSign.href = 'login.html'; }
    }
  }

  function renderServices() {
    var el = document.getElementById('servicesGrid');
    if (!B.services.length) {
      el.innerHTML = '<div class="empty">Our menu is being updated. Please call us to book.</div>';
      return;
    }
    el.innerHTML = B.services.map(function (s) {
      return '<article class="service-card">' +
        '<div class="service-top">' +
          '<span class="service-icon">' + esc(s.icono) + '</span>' +
          (s.categoria ? '<span class="service-tag">' + esc(s.categoria) + '</span>' : '') +
        '</div>' +
        '<h3>' + esc(s.nombre) + '</h3>' +
        '<p>' + esc(s.descripcion) + '</p>' +
        '<div class="service-meta">' +
          '<span class="dur">⏱ ' + s.duracion + ' min</span>' +
          '<span class="price">' + money(s.precio, B.settings.currency) + '</span>' +
        '</div>' +
        '<button class="btn btn-soft btn-sm" onclick="startBooking(\'' + s.id + '\')">Book this service</button>' +
      '</article>';
    }).join('');
  }

  function startBooking(serviceId) {
    B.serviceId = serviceId || B.serviceId;
    B.step = 2;
    B.time = '';
    B.slots = [];
    B.result = null;
    B_renderStep();
    var target = document.getElementById('book');
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ---------------- Wizard ---------------- */

  function B_service() {
    return B.services.filter(function (s) { return s.id === B.serviceId; })[0] || null;
  }
  function B_staff() {
    var id = B.staffId === 'any' ? B.slotStaffId : B.staffId;
    return B.staff.filter(function (s) { return s.id === id; })[0] || null;
  }
  function B_staffName() {
    var s = B_staff();
    if (s) return s.nombre;
    var chosen = B.staff.filter(function (x) { return x.id === B.staffId; })[0];
    return chosen ? chosen.nombre : 'Any available artist';
  }

  function setStepper() {
    Array.prototype.forEach.call(document.querySelectorAll('#stepper .step'), function (el) {
      var n = Number(el.getAttribute('data-step'));
      el.classList.toggle('active', n === B.step);
      el.classList.toggle('done', n < B.step);
    });
  }

  function B_renderStep() {
    setStepper();
    var body = document.getElementById('bookBody');
    if (!body) return;

    if (B.step === 5 && B.result) { body.innerHTML = successHtml(); return; }
    if (B.step === 1) { body.innerHTML = step1Html(); return; }
    if (B.step === 2) { body.innerHTML = step2Html(); return; }
    if (B.step === 3) {
      body.innerHTML = step3Html();
      if (B.date) B_renderSlots();
      return;
    }
    body.innerHTML = step4Html();
  }

  function step1Html() {
    var choices = B.services.map(function (s) {
      var selected = s.id === B.serviceId;
      return '<button type="button" class="choice ' + (selected ? 'selected' : '') + '" onclick="B_pickService(\'' + s.id + '\')">' +
        '<span class="row"><b>' + esc(s.nombre) + '</b><span class="p">' + money(s.precio, B.settings.currency) + '</span></span>' +
        '<span>' + s.duracion + ' min · ' + esc(s.categoria) + '</span>' +
      '</button>';
    }).join('');

    var es = window.I18N && I18N.getLang()==='es';
    return '<h3 class="book-title">' + (es?'Elige tu servicio':'Choose your service') + '</h3>' +
      '<p class="book-desc">' + (es?'Selecciona lo que deseas reservar hoy.':'Select what you’d like to book today.') + '</p>' +
      '<div class="choices">' + choices + '</div>' +
      '<div class="book-actions"><span class="small muted">' + B.services.length + (es?' servicios disponibles':' services available') + '</span>' +
      '<button class="btn btn-gold" onclick="B_next()" ' + (B.serviceId ? '' : 'disabled') + '>' + (es?'Continuar':'Continue') + '</button></div>';
  }

  function step2Html() {
    var es = window.I18N && I18N.getLang()==='es';
    var anySelected = B.staffId === 'any';
    var cards = '<button type="button" class="choice staff ' + (anySelected ? 'selected' : '') + '" onclick="B_pickStaff(\'any\')">' +
      '<span class="av">★</span><span><b>' + (es?'Cualquier artista disponible':'Any available artist') + '</b><span>' + (es?'Te asignaremos la mejor opción disponible.':'We’ll match you with the best fit.') + '</span></span></button>';

    B.staff.forEach(function (s) {
      var selected = s.id === B.staffId;
      cards += '<button type="button" class="choice staff ' + (selected ? 'selected' : '') + '" onclick="B_pickStaff(\'' + s.id + '\')">' +
        '<span class="av">' + esc(initials(s.nombre)) + '</span>' +
        '<span><b>' + esc(s.nombre) + '</b><span>' + esc(s.especialidades || (es?'Manicurista':'Nail artist')) + '</span></span></button>';
    });

    return '<h3 class="book-title">' + (es?'Elige tu manicurista':'Choose your nail artist') + '</h3>' +
      '<p class="book-desc">' + (es?'Elige una especialista o deja que asignemos la primera disponible.':'Request a specialist or let us pick the first available.') + '</p>' +
      '<div class="choices">' + cards + '</div>' +
      '<div class="book-actions"><button class="btn btn-ghost" onclick="B_back()">' + (es?'Atrás':'Back') + '</button>' +
      '<button class="btn btn-gold" onclick="B_next()">' + (es?'Continuar':'Continue') + '</button></div>';
  }

  function step3Html() {
    var es = window.I18N && I18N.getLang()==='es';
    var svc = B_service();
    return '<h3 class="book-title">' + (es?'Elige fecha y hora':'Pick a date &amp; time') + '</h3>' +
      '<p class="book-desc">' + esc(svc ? svc.nombre : '') + ' · ' + (svc ? svc.duracion : '') + ' ' + (es?'min. Horarios en hora local del estudio.':'min. Times shown in studio local time.') + '</p>' +
      '<div class="field"><label for="bookDate">' + (es?'Fecha':'Date') + '</label>' +
      '<input type="date" class="input" id="bookDate" min="' + B.minDate + '" max="' + B.maxDate + '" value="' + B.date + '" onchange="B_onDate(this.value)"></div>' +
      '<div id="slotsBox"><div class="empty">' + (es?'Selecciona una fecha para ver horarios disponibles.':'Select a date to see available times.') + '</div></div>' +
      '<div class="book-actions"><button class="btn btn-ghost" onclick="B_back()">' + (es?'Atrás':'Back') + '</button>' +
      '<button class="btn btn-gold" id="step3Next" onclick="B_next()" ' + (B.time ? '' : 'disabled') + '>' + (es?'Continuar':'Continue') + '</button></div>';
  }

  function B_renderSlots() {
    var box = document.getElementById('slotsBox');
    if (!box) return;
    if (!B.date) {
      box.innerHTML = '<div class="empty">Select a date to see available times.</div>';
      return;
    }
    box.innerHTML = '<div class="loading" style="padding:26px 0"><span class="spinner"></span> Checking availability…</div>';
    loadSlots();
  }

  async function loadSlots() {
    var box = document.getElementById('slotsBox');
    try {
      var res = await rpc('getAvailability', B.serviceId, B.staffId, B.date);
      B.slots = (res && res.slots) || [];
    } catch (err) {
      B.slots = [];
      siteToast(err.message, 'error');
    }
    if (!box || B.step !== 3) return;
    renderSlotsBox();
  }

  function renderSlotsBox() {
    var box = document.getElementById('slotsBox');
    if (!box) return;
    if (!B.slots.length) {
      box.innerHTML = '<div class="empty">No times available on this date. Try another day.</div>';
      updateStep3Next();
      return;
    }
    box.innerHTML = '<p class="small muted" style="margin-bottom:8px">' + B.slots.length + ' times available</p>' +
      '<div class="slots">' + B.slots.map(function (s) {
        var selected = s.time === B.time && s.staffId === B.slotStaffId;
        var firstName = String(s.staffName || '').split(' ')[0];
        return '<button type="button" class="slot ' + (selected ? 'selected' : '') + '" onclick="B_pickSlot(\'' + s.time + '\',\'' + s.staffId + '\')">' +
          fmtTime(s.time) + (B.staffId === 'any' ? '<small>' + esc(firstName) + '</small>' : '') +
        '</button>';
      }).join('') + '</div>';
    updateStep3Next();
  }

  function updateStep3Next() {
    var btn = document.getElementById('step3Next');
    if (btn) btn.disabled = !B.time;
  }

  function step4Html() {
    var es = window.I18N && I18N.getLang()==='es';
    var svc = B_service();
    var staffName = (B.staffId === 'any')
      ? (B.staffResolved ? B.staffResolved.name : (es?'Cualquier artista disponible':'Any available artist'))
      : ((B.staff.filter(function (s) { return s.id === B.staffId; })[0] || {}).nombre || (es?'Cualquier artista disponible':'Any available artist'));

    var summary = '<div class="summary">' +
      '<div class="srow"><span>' + (es?'Servicio':'Service') + '</span><b>' + esc(svc ? svc.nombre : '') + '</b></div>' +
      '<div class="srow"><span>' + (es?'Fecha':'Date') + '</span><b>' + esc(fmtDate(B.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })) + '</b></div>' +
      '<div class="srow"><span>' + (es?'Hora':'Time') + '</span><b>' + esc(fmtTime(B.time)) + '</b></div>' +
      '<div class="srow"><span>' + (es?'Artista':'Artist') + '</span><b>' + esc(staffName) + '</b></div>' +
      '<div class="srow"><span>' + (es?'Duración':'Duration') + '</span><b>' + (svc ? svc.duracion : '') + ' min</b></div>' +
      '<div class="srow total"><span>Total</span><b>' + money(svc ? svc.precio : 0, B.settings.currency) + '</b></div>' +
    '</div>';

    var authBlock = '';
    if (!B.user) {
      authBlock = '<div class="auth-inline">' +
        '<p class="small" style="margin-bottom:12px"><b>' + (es?'Ya casi.':'Almost there.') + '</b> ' + (es?'Inicia sesión o crea una cuenta para confirmar tu cita.':'Sign in or create an account to confirm your appointment.') + '</p>' +
        '<div class="auth-tabs">' +
          '<button type="button" class="auth-tab ' + (B.authMode === 'login' ? 'active' : '') + '" onclick="B_setAuth(\'login\')">' + (es?'Iniciar sesión':'Sign in') + '</button>' +
          '<button type="button" class="auth-tab ' + (B.authMode === 'register' ? 'active' : '') + '" onclick="B_setAuth(\'register\')">' + (es?'Crear cuenta':'Create account') + '</button>' +
        '</div>' +
        '<div id="authForm">' + authFormHtml() + '</div>' +
        '<div class="auth-msg" id="authMsg"></div>' +
      '</div>';
    } else {
      authBlock = '<p class="small muted" style="margin-bottom:12px">' + (es?'Sesión iniciada como ':'Signed in as ') + '<b>' + esc(B.user.nombre) + '</b>.</p>';
    }

    return '<h3 class="book-title">'+(es?'Confirma tu cita':'Confirm your appointment')+'</h3>' +
      '<p class="book-desc">' + (es?'Revisa los detalles y agrega notas para tu artista.':'Review the details and add any notes for your artist.') + '</p>' +
      summary + authBlock +
      '<div class="field"><label for="bookNotes">' + (es?'Notas (opcional)':'Notes (optional)') + '</label>' +
      '<textarea class="textarea" id="bookNotes" placeholder="' + (es?'Inspiración, alergias o algo que debamos saber...':'Inspiration, allergies, or anything we should know...') + '">' + esc(B.notes) + '</textarea></div>' +
      '<div class="book-actions"><button class="btn btn-ghost" onclick="B_back()">' + (es?'Atrás':'Back') + '</button>' +
      '<button class="btn btn-gold" id="confirmBtn" onclick="B_confirm()">' +
        (B.submitting ? (es?'Reservando...':'Booking...') : (B.user ? (es?'Confirmar cita':'Confirm appointment') : (es?'Confirmar y crear cuenta':'Confirm & create account'))) +
      '</button></div>';
  }

  function authFormHtml() {
    var es = window.I18N && I18N.getLang()==='es';
    if (B.authMode === 'register') {
      return '<div class="field"><label>' + (es?'Nombre completo':'Full name') + '</label><input class="input" id="authName" autocomplete="name" placeholder="' + (es?'Tu nombre':'Jane Doe') + '"></div>' +
        '<div class="field"><label>' + (es?'Teléfono (EE.UU.)':'US phone') + '</label><input class="input" id="authPhone" autocomplete="tel" placeholder="(305) 555-0123"></div>' +
        '<div class="field"><label>' + (es?'Correo':'Email') + '</label><input class="input" id="authEmail" type="email" autocomplete="email" placeholder="you@email.com"></div>' +
        '<div class="field"><label>' + (es?'Contraseña':'Password') + '</label><input class="input" id="authPassword" type="password" autocomplete="new-password" placeholder="' + (es?'Mínimo 6 caracteres':'At least 6 characters') + '"></div>' +
        '<p class="small muted" style="margin:8px 0 10px">' + (es?'Al crear la cuenta aceptas los <a href="terms.html" target="_blank">Términos</a> y la <a href="privacy.html" target="_blank">Política de Privacidad</a>.':'By creating an account you agree to the <a href="terms.html" target="_blank">Terms</a> and <a href="privacy.html" target="_blank">Privacy Policy</a>.') + '</p>' +
        '<button type="button" class="btn btn-dark btn-block" onclick="B_auth()">' + (es?'Crear cuenta y reservar':'Create account &amp; book') + '</button>';
    }
    return '<div class="field"><label>' + (es?'Correo':'Email') + '</label><input class="input" id="authEmail" type="email" autocomplete="email" placeholder="you@email.com"></div>' +
      '<div class="field"><label>' + (es?'Contraseña':'Password') + '</label><input class="input" id="authPassword" type="password" autocomplete="current-password" placeholder="' + (es?'Tu contraseña':'Your password') + '"></div>' +
      '<button type="button" class="btn btn-dark btn-block" onclick="B_auth()">' + (es?'Iniciar sesión y reservar':'Sign in &amp; book') + '</button>';
  }

  function successHtml() {
    var a = B.result;
    return '<div class="success-box">' +
      '<div class="success-icon">✓</div>' +
      '<h3>You’re booked!</h3>' +
      '<p>We can’t wait to see you. A confirmation is ready below.</p>' +
      '<div class="summary-list" style="text-align:left;margin-top:22px">' +
        '<div class="summary-row"><span>Service</span><b>' + esc(a.service_nombre) + '</b></div>' +
        '<div class="summary-row"><span>Artist</span><b>' + esc(a.staff_nombre) + '</b></div>' +
        '<div class="summary-row"><span>Date</span><b>' + fmtDate(a.fecha, { weekday: 'long', month: 'long', day: 'numeric' }) + '</b></div>' +
        '<div class="summary-row"><span>Time</span><b>' + fmtTime(a.hora_inicio) + ' – ' + fmtTime(a.hora_fin) + '</b></div>' +
      '</div>' +
      '<div class="success-actions">' +
        '<a class="btn btn-ghost" href="' + calendarUrl(a) + '" target="_blank" rel="noopener">Add to calendar</a>' +
        '<a class="btn btn-gold" href="panel.html">View my appointments</a>' +
      '</div>' +
      '<button type="button" class="btn-link" style="margin-top:18px" onclick="B_reset()">Book another appointment</button>' +
    '</div>';
  }

  function calendarUrl(a) {
    var d = String(a.fecha).replace(/-/g, '');
    var s = String(a.hora_inicio).replace(':', '') + '00';
    var e = String(a.hora_fin).replace(':', '') + '00';
    var text = encodeURIComponent(a.service_nombre + ' — ' + B.settings.spa_name);
    var details = encodeURIComponent('Appointment with ' + a.staff_nombre + '. ' + (B.settings.phone || ''));
    var loc = encodeURIComponent(B.settings.address || '');
    return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + text +
      '&dates=' + d + 'T' + s + '/' + d + 'T' + e +
      '&details=' + details + '&location=' + loc +
      '&ctz=' + encodeURIComponent(B.settings.timezone || 'America/New_York');
  }

  /* ---------------- Wizard actions ---------------- */

  function B_pickService(id) {
    if (id !== B.serviceId) {
      B.time = '';
      B.slotStaffId = '';
      B.slots = [];
    }
    B.serviceId = id;
    B_renderStep();
  }
  function B_pickStaff(id) { B.staffId = id; B.time = ''; B_renderStep(); }
  function B_setAuth(mode) { B.authMode = mode; B_renderStep(); }

  function B_onDate(v) {
    B.date = v;
    B.time = '';
    B.slotStaffId = '';
    B.slots = [];
    var box = document.getElementById('slotsBox');
    if (!box) return;
    updateStep3Next();
    if (!v) {
      box.innerHTML = '<div class="empty">Select a date to see available times.</div>';
      return;
    }
    box.innerHTML = '<div class="loading" style="padding:26px 0"><span class="spinner"></span> Checking availability…</div>';
    loadSlots();
  }

  function B_pickSlot(time, staffId) {
    B.time = time;
    B.slotStaffId = staffId;
    renderSlotsBox();
  }

  function B_next() {
    if (B.step === 1 && !B.serviceId) return;
    if (B.step === 3 && !B.time) return;
    if (B.step === 4) { B_confirm(); return; }
    B.step = Math.min(4, B.step + 1);
    B_renderStep();
  }

  function B_back() {
    if (B.step > 1) B.step -= 1;
    B_renderStep();
  }

  function B_reset() {
    B.step = 1;
    B.serviceId = '';
    B.staffId = 'any';
    B.date = '';
    B.time = '';
    B.slotStaffId = '';
    B.slots = [];
    B.notes = '';
    B.result = null;
    B_renderStep();
  }

  async function B_auth() {
    var email = document.getElementById('authEmail');
    var pass = document.getElementById('authPassword');
    var msg = document.getElementById('authMsg');
    if (msg) { msg.className = 'auth-msg'; msg.textContent = ''; }
    try {
      if (!email || !pass) return;
      var res;
      if (B.authMode === 'register') {
        var name = document.getElementById('authName');
        var phone = document.getElementById('authPhone');
        res = await rpc('register', {
          nombre: name ? name.value : '',
          telefono: phone ? phone.value : '',
          email: email.value,
          password: pass.value
        });
      } else {
        res = await rpc('login', email.value, pass.value);
      }
      B.token = res.token;
      B.user = res.user;
      setToken(B.token);
      updateAuthLinks();
      siteToast('Welcome, ' + B.user.nombre + '!', 'ok');
      B_confirm();
    } catch (err) {
      if (msg) { msg.className = 'auth-msg error'; msg.textContent = err.message; }
      else siteToast(err.message, 'error');
    }
  }

  async function B_confirm() {
    if (B.submitting) return;
    var notesEl = document.getElementById('bookNotes');
    B.notes = notesEl ? notesEl.value : B.notes;
    if (!B.user) { B_auth(); return; }
    if (!B.serviceId || !B.date || !B.time) { siteToast('Please complete all steps first.', 'error'); return; }

    B.submitting = true;
    var btn = document.getElementById('confirmBtn');
    if (btn) { btn.disabled = true; btn.textContent = 'Booking…'; }
    try {
      var res = await rpc('createBooking', B.token, {
        serviceId: B.serviceId,
        staffId: B.staffId === 'any' ? (B.slotStaffId || 'any') : B.staffId,
        date: B.date,
        time: B.time,
        notes: B.notes
      });
      B.result = res.appointment;
      B.step = 5;
      B_renderStep();
      siteToast('Appointment confirmed. See you soon!', 'ok');
    } catch (err) {
      siteToast(err.message, 'error');
      // Si alguien tomó el horario, regresamos a elegir otro.
      if (B.step === 4) {
        B.time = '';
        B.slotStaffId = '';
        B.step = 3;
        B_renderStep();
      }
    } finally {
      B.submitting = false;
    }
  }

  B.minDate = '';
  B.maxDate = '';

  bootSite();
