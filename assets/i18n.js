/* Simple i18n (EN default, ES optional) */
(function(){
  var KEY='mk_lang';
  var lang = (localStorage.getItem(KEY)==='es') ? 'es' : 'en';
  var dict = {
    es: {
      'nav.services':'Servicios','nav.about':'Nosotros','nav.gallery':'Galería','nav.reviews':'Reseñas','nav.visit':'Visítanos','nav.signin':'Iniciar sesión','nav.myaccount':'Mi cuenta','nav.book':'Reservar',
      'hero.eyebrow':'Beauty Studio · Reservas en línea','hero.title':'Uñas hermosas,<br><em>naturalmente tú.</em>','hero.sub':'Un estudio moderno y tranquilo donde la precisión se encuentra con el cuidado. Reserva tu cita en menos de un minuto.',
      'hero.cta1':'Reservar cita','hero.cta2':'Ver servicios','hero.trust':'Amadas por 600+ clientas','hero.float':'<b>Reserva en línea fácil</b><span>Elige tu hora. Listo.</span>','hero.badge':'años de cuidado',
      'strip.1':'Gel y acrílico premium','strip.2':'Herramientas sanitizadas siempre','strip.3':'Citas a tiempo','strip.4':'Walk-ins bienvenidos',
      'services.eyebrow':'Nuestro menú','services.title':'Servicios para ti','services.desc':'Desde un retoque rápido hasta sets completos — cada servicio incluye preparación cuidadosa, productos premium y un acabado relajante.','services.loading':'Cargando servicios…',
      'plans.eyebrow':'Membresías','plans.title':'Planes para consentirte','plans.desc':'Elige un plan mensual tipo membresía y disfruta beneficios en cada visita.','plans.loading':'Cargando planes…','plans.empty':'No hay planes disponibles por ahora.','plans.cta':'Quiero este plan','plans.per':'/','plans.days':'días',
      'gallery.eyebrow':'Galería','gallery.title':'Trabajo reciente','gallery.desc':'Un poco de inspiración para tu próximo set.','gallery.1':'Nude suave','gallery.2':'Gel brillante','gallery.3':'Arte personalizado','gallery.4':'Pedicure spa',
      'about.eyebrow':'Nosotros','about.title':'Más que un salón de uñas.<br><em>Tu momento de calma.</em>','about.desc':'En mkdeluxebeautystudio creemos que cada detalle importa. Combinamos técnica experta, productos premium y un ambiente tranquilo para que salgas sintiéndote renovada.','about.b1':'<b>Productos premium</b><span>Solo marcas profesionales en las que confiamos.</span>','about.b2':'<b>Limpio y seguro</b><span>Herramientas sanitizadas y protocolos estrictos.</span>','about.b3':'<b>Hecho a tu medida</b><span>Nos tomamos el tiempo para entender tu estilo.</span>','about.note':'“Creé este estudio para que cada clienta se sienta cuidada, segura y hermosa.”','about.role':'Fundadora y Nail Artist',
      'reviews.eyebrow':'Reseñas','reviews.title':'Amadas por nuestras clientas','reviews.1':'“El mejor manicure que he tenido. La atención al detalle es increíble y el estudio es hermoso.”','reviews.2':'“Reservar en línea fue súper fácil. Llegué y todo estaba listo. Mi gel duró 3 semanas.”','reviews.3':'“Un pedicure spa tan relajante. Muy limpio, personal amable y quedé encantada.”',
      'book.eyebrow':'Reserva','book.title':'Tu cita,<br>en cuatro pasos fáciles.','book.desc':'Elige un servicio y la hora que mejor te funcione. Nosotras nos encargamos del resto.','book.p1':'<b>Elige tu servicio</b><span>Manicure, pedicure, extensiones, depilación y más.</span>','book.p2':'<b>Elige tu artista</b><span>Solicita una especialista o deja que te asignemos.</span>','book.p3':'<b>Selecciona fecha y hora</b><span>Disponibilidad real según nuestro horario.</span>','book.p4':'<b>Confirma</b><span>Inicia sesión o crea una cuenta en segundos.</span>',
      'step.1':'Servicio','step.2':'Artista','step.3':'Fecha y hora','step.4':'Confirmar','booking.loading':'Cargando disponibilidad…',
      'visit.eyebrow':'Visítanos','visit.title':'Ven a conocernos.','visit.desc':'Los walk-ins son bienvenidos, pero reservar garantiza tu espacio.','visit.address':'Dirección','visit.hours':'Horario','visit.phone':'Teléfono','visit.email':'Correo','visit.instagram':'Instagram',
      'cta.title':'¿Lista para tus mejores uñas?','cta.desc':'Reserva en línea hoy — solo toma un minuto.','cta.btn':'Reservar una cita',
      'footer.desc':'Reserva tu cita en línea en pocos pasos.','footer.explore':'Explorar','footer.book':'Reservar','footer.contact':'Contacto','footer.services':'Servicios','footer.gallery':'Galería','footer.about':'Nosotros','footer.reviews':'Reseñas','footer.bookappt':'Reservar cita','footer.signin':'Iniciar sesión','footer.myappts':'Mis citas',
      'auth.welcome':'Bienvenida de nuevo','auth.create':'Crear cuenta','auth.signin':'Iniciar sesión','auth.subtitle.login':'Inicia sesión en tu cuenta.','auth.subtitle.register':'Crea tu cuenta para reservar y administrar tus citas.','auth.subtitle.reset':'Restablece tu contraseña con un código enviado a tu correo.','auth.fullname':'Nombre completo','auth.phone':'Número de teléfono (EE.UU.)','auth.phonehint':'Solo números de EE.UU. (10 dígitos).','auth.dob':'Fecha de nacimiento (opcional)','auth.email':'Correo electrónico','auth.password':'Contraseña','auth.plan':'Plan de membresía (opcional)','auth.planhint':'Puedes elegir un plan ahora o después.','auth.terms':'Acepto los <a href="terms.html" target="_blank" rel="noopener" class="btn-link">Términos y Condiciones</a> y la <a href="privacy.html" target="_blank" rel="noopener" class="btn-link">Política de Privacidad</a>.','auth.sendcode':'Enviar código de verificación','auth.verify':'Verificar y crear cuenta','auth.resend':'Reenviar código','auth.code':'Código de verificación','auth.newhere':'¿Eres nueva? <button class="btn-link" onclick="setMode(\'register\')">Crear una cuenta</button>','auth.already':'¿Ya tienes cuenta? <button class="btn-link" onclick="setMode(\'login\')">Iniciar sesión</button>','auth.forgot':'¿Olvidaste tu contraseña? Restablecer con código por correo','auth.resetonly':'El restablecimiento por correo está disponible solo para cuentas de clientas.','auth.sendreset':'Enviar código','auth.backlogin':'Volver a iniciar sesión','auth.backsite':'← Volver al sitio','auth.resettitle':'Restablecer contraseña','auth.updatepw':'Actualizar contraseña','auth.newpw':'Nueva contraseña','auth.resetcode':'Código de 6 dígitos'
    }
  };

  function t(key){ return (lang==='es' && dict.es[key]) || null; }
  function getLang(){ return lang; }
  function setLang(next){
    lang = (next==='es') ? 'es' : 'en';
    localStorage.setItem(KEY, lang);
    apply();
    document.dispatchEvent(new CustomEvent('langchange',{detail:{lang:lang}}));
  }
  function toggle(){ setLang(lang==='en'?'es':'en'); }

  function apply(root){
    root = root || document;
    document.documentElement.lang = lang;
    root.querySelectorAll('[data-i18n]').forEach(function(el){
      var k = el.getAttribute('data-i18n');
      var v = t(k);
      if(v===null){
        // store original EN on first pass
        if(!el.getAttribute('data-en')) el.setAttribute('data-en', el.innerHTML);
        if(lang==='en') el.innerHTML = el.getAttribute('data-en');
      } else {
        if(!el.getAttribute('data-en')) el.setAttribute('data-en', el.innerHTML);
        el.innerHTML = v;
      }
    });
    root.querySelectorAll('[data-i18n-placeholder]').forEach(function(el){
      var k = el.getAttribute('data-i18n-placeholder');
      var v = t(k);
      if(!el.getAttribute('data-en-placeholder')) el.setAttribute('data-en-placeholder', el.getAttribute('placeholder')||'');
      if(v!==null) el.setAttribute('placeholder', v);
      else el.setAttribute('placeholder', el.getAttribute('data-en-placeholder'));
    });
    // update toggle buttons
    root.querySelectorAll('[data-lang-toggle]').forEach(function(btn){
      btn.textContent = (lang==='en') ? 'ES' : 'EN';
      btn.setAttribute('aria-label', lang==='en' ? 'Cambiar a Español' : 'Switch to English');
      btn.title = lang==='en' ? 'Ver en Español' : 'View in English';
    });
    document.body && document.body.setAttribute('data-lang', lang);
  }

  window.I18N = { t:t, getLang:getLang, setLang:setLang, toggle:toggle, apply:apply, dict:dict };
})();
