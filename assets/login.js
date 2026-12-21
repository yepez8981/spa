var MODE = 'login';
  var PLANS = [];

  function setMode(mode) {
    MODE = mode;
    var reset = document.getElementById('resetFields');
    var form = document.getElementById('authForm');
    var tabs = document.querySelector('.auth-tabs');
    document.getElementById('tabLogin').classList.toggle('active', mode === 'login');
    document.getElementById('tabRegister').classList.toggle('active', mode === 'register');
    document.getElementById('registerFields').style.display = mode === 'register' ? 'block' : 'none';
    if (reset) reset.style.display = mode === 'reset' ? 'block' : 'none';
    if (form) form.style.display = mode === 'reset' ? 'none' : 'block';
    if (tabs) tabs.style.display = mode === 'reset' ? 'none' : '';
    document.getElementById('subtitle').textContent =
      mode === 'register' ? 'Create your account to book and manage appointments.'
      : mode === 'reset' ? 'Reset your password with a code sent to your email.'
      : 'Sign in to your account.';
    document.getElementById('submitBtn').textContent =
      mode === 'register' ? 'Create account' : 'Sign in';
    document.getElementById('switchHint').innerHTML = mode === 'register'
      ? 'Already have an account? <button class="btn-link" onclick="setMode(\'login\')">Sign in</button>'
      : 'New here? <button class="btn-link" onclick="setMode(\'register\')">Create an account</button>';
    showMsg('', '');
    if (mode === 'register') loadPlans();
  }

  async function loadPlans() {
    if (PLANS.length) { renderPlans(); return; }
    try {
      PLANS = await rpc('listPublicPlans');
      renderPlans();
    } catch (err) {
      var hint = document.getElementById('planHint');
      if (hint) hint.textContent = 'Los planes se pueden elegir después desde el panel.';
    }
  }

  function renderPlans() {
    var sel = document.getElementById('planId');
    if (!sel) return;
    var current = sel.value;
    sel.innerHTML = '<option value="">Sin plan por ahora</option>' + (PLANS || []).map(function (p) {
      var price = typeof money === 'function' ? money(p.precio, 'USD') : ('$' + Number(p.precio || 0).toFixed(2));
      return '<option value="' + esc(p.id) + '">' + esc(p.nombre) + ' — ' + price + ' / ' + esc(p.duracion_dias) + ' días</option>';
    }).join('');
    if (current) sel.value = current;
    var hint = document.getElementById('planHint');
    if (hint) {
      hint.textContent = PLANS.length ? 'Elige un plan tipo membresía (opcional). Se activa al registrarte.' : 'No hay planes activos por ahora; puedes registrarte sin plan.';
    }
  }

  function showMsg(text, type) {
    var el = document.getElementById('msg');
    el.className = 'auth-msg ' + (type || '');
    el.textContent = text || '';
  }

  async function submitAuth() {
    var email = document.getElementById('email').value.trim();
    var password = document.getElementById('password').value;
    var btn = document.getElementById('submitBtn');
    showMsg('', '');

    if (!email || !password) {
      showMsg('Please enter your email and password.', 'error');
      return;
    }

    btn.disabled = true;
    var original = btn.textContent;
    btn.textContent = 'Please wait…';

    try {
      var res;
      if (MODE === 'register') {
        res = await rpc('register', {
          nombre: document.getElementById('nombre').value,
          telefono: document.getElementById('telefono').value,
          email: email,
          password: password,
          planId: document.getElementById('planId') ? document.getElementById('planId').value : ''
        });
      } else {
        res = await rpc('login', email, password);
      }
      setToken(res.token);
      showMsg('Success! Redirecting…', 'ok');
      setTimeout(function () { location.href = 'panel.html'; }, 350);
    } catch (err) {
      showMsg(err.message, 'error');
      btn.disabled = false;
      btn.textContent = original;
    }
  }

  async function sendResetCode() {
    var email = (document.getElementById('resetEmail').value || '').trim();
    var btn = document.getElementById('sendCodeBtn');
    if (!email) { showMsg('Enter your email first.', 'error'); return; }
    btn.disabled = true;
    btn.textContent = 'Sending...';
    try {
      await rpc('requestPasswordReset', email);
      showMsg('If the account exists, a code was sent to your email. Check inbox/spam.', 'ok');
    } catch (err) {
      showMsg(err.message, 'error');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Send code';
    }
  }

  async function submitReset() {
    var email = (document.getElementById('resetEmail').value || '').trim();
    var code = (document.getElementById('resetCode').value || '').trim();
    var pass = document.getElementById('resetNewPass').value || '';
    if (!email || !code || !pass) { showMsg('Email, code and new password are required.', 'error'); return; }
    try {
      await rpc('resetPasswordWithCode', email, code, pass);
      showMsg('Password updated. You can sign in now.', 'ok');
      setTimeout(function(){ setMode('login'); document.getElementById('email').value = email; }, 800);
    } catch (err) {
      showMsg(err.message, 'error');
    }
  }

  (async function () {
    var token = getToken();
    if (token) {
      try {
        var me = await rpc('getMe', token);
        if (me) { location.replace('panel.html'); return; }
      } catch (e) { /* seguir */ }
      clearToken();
    }
  })();
