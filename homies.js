(function () {
  'use strict';

  const REGLAS = {
    MAX_EDICIONES: 2,             // ediciones sin mandar solicitud, si la API no manda maxEdiciones

    PAGO_UNICO_VARIAS: true,

    VER_MESAS_EN_REVISION: true

  };

  const api = window.okoApi;
  const $app = document.getElementById('app');

  const S = {
    view: 'inicio', pass: '', pwVisible: false, err: '', busy: '',
    eds: [], reglamentos: {}, h: null,
    sel: [],                 // ediciones nuevas, en el orden en que las tocó (la primera lleva el 50%)
    acepta: {},              // reglamentos aceptados
    datos: { nombre: '', marca: '', email: '', celular: '', instagram: '' }, errores: {}, emailRevisado: '', emailSug: null,
    li: 0, lug: {},          // lugar por edición
    pagoItems: [], pagoFlujo: 'registro', archivos: {}, montos: {}, montoErr: {}, pagoMsg: '',
    mapaEd: null             // edición que ve en modo consulta
  };

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => '$' + Number(n || 0).toLocaleString('es-MX', Number.isInteger(Number(n || 0)) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  const getEd = id => S.eds.find(e => e.id === id);
  const ordenEd = id => S.eds.findIndex(e => e.id === id);
  const porOrden = ids => ids.slice().sort((a, b) => ordenEd(a) - ordenEd(b));
  const nuevoUid = () => (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now() + '_' + Math.random().toString(36).slice(2);
  const registradas = () => (S.h && S.h.registros || []).map(r => r.edicion);
  const solicitudDe = id => (S.h && S.h.solicitudes || []).find(s => s.edicion === id);
  const aprobadas = () => (S.h && S.h.solicitudes || []).filter(s => s.estado === 'aprobada').length;
  const maxBase = () => Number(S.h && S.h.maxEdiciones) || REGLAS.MAX_EDICIONES;
  const maxEdiciones = () => Math.min(S.eds.length, maxBase() + aprobadas());
  const diasTxt = (d, ed) => d === 'ambos' ? `Sábado ${ed.diaSab} y domingo ${ed.diaDom} (ambos días)`
    : d === 'sabado' ? `Solo sábado ${ed.diaSab}` : `Solo domingo ${ed.diaDom}`;
  const porZonas = ed => !!ed && ed.formato === 'zonas';
  const tipoMesaTxt = (tam, comp, zona) => zona ? `Mesa completa · ${esc(zona)}` : tam === 'chico' ? 'Mesa chica' : comp ? 'Media mesa (compartida)' : 'Mesa completa';
  const detalleMesa = (tam, comp, zona) => zona ? `${esc(zona)} · mesa completa` : tam === 'chico' ? 'Mesa chica · sin compartir' : comp ? 'Mesa grande · media mesa, compartida' : 'Mesa grande · sin compartir';
  const mesReal = (ed, d) => String(ed[d] || '').split(' de ')[1] || ed.mes.toLowerCase();
  const fechasCorto = ed => { const s = mesReal(ed, 'sabado'), d = mesReal(ed, 'domingo');
    return s === d ? `${ed.diaSab} y ${ed.diaDom} de ${d}` : `${ed.diaSab} de ${s} y ${ed.diaDom} de ${d}`; };
  const fechasSede = ed => fechasCorto(ed) + (ed.sede ? ` · ${esc(ed.sede)}` : '');
  const lista = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1] : (a[0] || '');

  const ICONS = {
    check: '<path d="M20 6 9 17l-5-5"/>',
    eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="m3 3 18 18"/><path d="M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 4.2A10 10 0 0 1 12 4c7 0 10 8 10 8a17 17 0 0 1-3.2 4.2"/><path d="M6.6 6.6A17 17 0 0 0 2 12s3 8 10 8a9.7 9.7 0 0 0 5.4-1.6"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5"/><path d="M12 3v12"/>',
    alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    instagram: '<rect x="2" y="2" width="20" height="20" rx="5"/><path d="M16 11.4A4 4 0 1 1 12.6 8 4 4 0 0 1 16 11.4z"/><path d="M17.5 6.5h.01"/>',
    back: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
    send: '<path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
    file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>'
  };
  const ic = (n, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;
  const spin = '<span class="spin" aria-hidden="true"></span>';
  const btnBusy = (key, label, cls, attrs = '') => S.busy === key
    ? `<button class="btn ${cls}" type="button" disabled aria-busy="true">${spin}<span>${label}…</span></button>`
    : `<button class="btn ${cls}" type="button" ${attrs}>${label}</button>`;

  let toastT;
  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 3800);
  }
  let esperando = false;
  async function conEspera(texto, fn) {
    if (esperando) return fn();
    const el = document.getElementById('espera');
    esperando = true;
    el.innerHTML = `<div class="espera-box"><span class="spin" aria-hidden="true"></span><b>${texto}…</b><span class="small">Puede tardar unos segundos. No cierres ni recargues esta página.</span></div>`;
    el.hidden = false;
    try { return await fn(); } finally { esperando = false; el.hidden = true; el.innerHTML = ''; }
  }
  function go(view) { S.view = view; S.err = ''; render(); window.scrollTo({ top: 0 }); }

  const pctA = () => (S.h && S.h.anticipos) || {};
  function anticiposPara(nuevas) {
    const out = {}, A = pctA();
    ((S.h && S.h.registros) || []).forEach(r => { out[r.edicion] = r.anticipoPct; });
    let sig = S.h ? S.h.siguienteAnticipo : undefined;
    nuevas.forEach(id => {
      const L = S.lug[id];
      if (L && L.guardado) { out[id] = L.pct; if (L.pct === A.primera) sig = A.siguientes; return; }
      out[id] = sig;
      if (sig != null && sig === A.primera) sig = A.siguientes;
    });
    return out;
  }
  const sinReembolso = p => p != null && p === pctA().siguientes && p !== pctA().primera;
  const pctChip = p => p == null ? ''
    : sinReembolso(p) ? `<span class="chip ink">Anticipo ${p}% · <span class="sin-r">sin reembolso</span></span>` : `<span class="chip ink">Anticipo ${p}%</span>`;

  const TYPOS = { 'gmial.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gnail.com': 'gmail.com',
    'gmail.con': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.cm': 'gmail.com', 'gmaill.com': 'gmail.com', 'gmail.om': 'gmail.com',
    'hotmial.com': 'hotmail.com', 'hotmal.com': 'hotmail.com', 'hotmai.com': 'hotmail.com', 'hotmil.com': 'hotmail.com', 'hotmail.con': 'hotmail.com', 'hotmail.co': 'hotmail.com',
    'outlok.com': 'outlook.com', 'outloo.com': 'outlook.com', 'outlook.con': 'outlook.com', 'yaho.com': 'yahoo.com', 'yahooo.com': 'yahoo.com',
    'yahoo.con': 'yahoo.com', 'yahoo.com.mx.com': 'yahoo.com.mx', 'icloud.con': 'icloud.com', 'iclod.com': 'icloud.com', 'icoud.com': 'icloud.com' };
  const DOMINIOS = ['gmail.com', 'hotmail.com', 'outlook.com', 'icloud.com', 'yahoo.com'];
  function sugerirCorreo(e) {
    const [u, d] = String(e).trim().toLowerCase().split('@');
    if (!u || !d) return null;
    const fix = TYPOS[d] || (d.endsWith('.con') ? d.slice(0, -4) + '.com' : null);
    return fix ? `${u}@${fix}` : null;
  }

  const PASOS = ['Contraseña', 'Ediciones', 'Reglamento', 'Tus datos', 'Tu lugar', 'Pago', 'Listo'];
  const PASO_DE = { inicio: 0, ediciones: 1, reglamento: 2, datos: 3, lugar: 4, pago: 5, listo: 6 };

  const hayApartadas = () => S.sel.some(id => S.lug[id] && S.lug[id].guardado);
  const VISTA_DE = ['', 'ediciones', 'reglamento', 'datos'];
  function stepper() {
    const i = PASO_DE[S.view];
    if (i == null || i === 0 || (S.view === 'pago' && S.pagoFlujo !== 'registro')) return '';
    return `<nav class="stepper" aria-label="Avance del registro">
      <div class="stepper-txt"><span>Paso ${i + 1} de ${PASOS.length} · ${PASOS[i]}</span>${S.h && S.h.categoria ? `<span>${esc(S.h.categoria)}</span>` : ''}</div>
      <div class="stepper-bars" aria-hidden="true">${PASOS.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'now' : ''}"></i>`).join('')}</div>
      <div class="stepper-names">${PASOS.map((p, k) => k > 0 && k < i && VISTA_DE[k] && S.view !== 'listo' && !hayApartadas()
        ? `<button type="button" data-act="irPaso" data-arg="${VISTA_DE[k]}" aria-label="Regresar a ${p}">${p}</button>`
        : `<span class="${k === i ? 'now' : ''}" aria-hidden="true">${p}</span>`).join('')}</div>
      ${S.view === 'lugar' || S.view === 'pago' ? '<button class="btn link regl-link" type="button" data-act="verRegl">Ver reglamento</button>' : ''}
      <span class="sr-only">Paso ${i + 1} de ${PASOS.length}: ${PASOS[i]}</span>
    </nav>`;
  }

  function render() {
    document.getElementById('btnSalir').hidden = S.view === 'inicio';
    const V = { inicio: vInicio, ediciones: vEdiciones, reglamento: vReglamento, datos: vDatos, lugar: vLugar,
                pago: vPago, listo: vListo, registro: vRegistro, mapa: vMapaConsulta }[S.view] || vInicio;
    $app.innerHTML = stepper() + V();
    if (S.view === 'inicio') { const pw = document.getElementById('pw'); if (pw && !S.pass) pw.focus({ preventScroll: true }); }
  }

  function vInicio() {
    return `<section class="card hero">
      <img src="img/casa-oko-logo.png" alt="Casa ÖKO" width="132" height="87">
      <div class="kicker">BAZAR CASA ÖKO</div>
      <h1>¡Hola, homie!</h1>
      <p class="muted">Registro de ediciones</p>
      <div class="ed-strip">${S.eds.map(e => `<span class="ed-chip" style="--c:${e.color}"><i></i>${esc(e.mes)} ${e.diaSab}–${e.diaDom}${e.sede ? ` · ${esc(e.sede)}` : ''}</span>`).join('')}</div>

      <div class="text-left">
        <label class="f" for="pw">Tu contraseña</label>
        <div class="pw-wrap">
          <input class="inp" id="pw" type="${S.pwVisible ? 'text' : 'password'}" autocomplete="off" autocapitalize="characters" spellcheck="false"
            value="${esc(S.pass)}" data-field="pass" ${S.err ? 'aria-describedby="pwErr" aria-invalid="true"' : ''}>
          <button type="button" data-act="verPw" aria-label="${S.pwVisible ? 'Ocultar' : 'Mostrar'} contraseña">${ic(S.pwVisible ? 'eyeOff' : 'eye')}</button>
        </div>
        ${S.err ? `<p class="err" id="pwErr">${ic('alert')}<span>${S.err}</span></p>` : ''}
        <div style="margin-top:16px">${btnBusy('entrar', 'Entrar', 'y block', 'data-act="entrar"')}</div>
      </div>
    </section>
    `;
  }

  function vEdiciones() {
    const regIds = registradas(), max = maxEdiciones();
    const total = regIds.length + S.sel.length, lleno = total >= max;
    const ant = anticiposPara(S.sel);
    const regDe = id => S.h.registros.find(r => r.edicion === id);
    const cards = S.eds.map(e => {
      const r = regDe(e.id), on = S.sel.includes(e.id), sol = solicitudDe(e.id);
      if (r) return `<div class="ed-card locked" style="--c:${e.color}"><span class="ok-ico">${ic('check', 'sm')}</span><div class="box">
          <div class="ttl">${esc(e.mes)}</div><div class="sub">${fechasSede(e)}</div>
          <div class="status"><span class="chip ok">Ya estás registrado · Mesa ${esc(r.mesa)}</span>${pctChip(r.anticipoPct)}</div></div></div>`;
      if (e.estado === 'cerrada') {
        return `<div class="ed-card off" style="--c:${e.color}"><span class="ok-ico" style="background:#cfc6b8">${ic('lock', 'sm')}</span><div class="box">
          <div class="ttl">${esc(e.mes)}</div><div class="sub">${fechasSede(e)}</div><div class="status"><span class="chip">Inscripciones cerradas</span></div></div></div>`;
      }
      if (!on && lleno) {
        return `<div class="ed-card off" style="--c:${e.color}"><span class="ok-ico" style="background:#cfc6b8">${ic('lock', 'sm')}</span><div class="box">
          <div class="ttl">${esc(e.mes)}</div><div class="sub">${fechasSede(e)}</div>
          ${sol ? `<div class="status">${chipSolicitud(sol)}</div>`
                : `<button class="btn link" type="button" data-act="pedirTercera" data-arg="${e.id}" style="padding-left:0;text-align:left">Si quieres participar en una tercera edición, da clic aquí</button>`}
          </div></div>`;
      }
      const pct = on ? ant[e.id] : anticiposPara([...S.sel, e.id])[e.id];
      return `<label class="ed-card pick ${on ? 'on' : ''}" style="--c:${e.color}">
          <input type="checkbox" data-act="toggleEd" data-arg="${e.id}" ${on ? 'checked' : ''}>
          <div class="box"><div class="ttl">${esc(e.mes)}</div><div class="sub">${fechasSede(e)}</div>
          <div class="status">${pctChip(pct)}</div></div></label>`;
    }).join('');

    const quedan = max - regIds.length;
    const intro = regIds.length
      ? `<p>Ya tienes ${regIds.length === 1 ? '1 edición' : regIds.length + ' ediciones'}. Elige las fechas en las que quieres participar. Puedes sumar ${quedan === 1 ? 'una más' : 'hasta ' + quedan}.</p>`
      : S.eds.length === 1 ? '<p>Selecciona la edición para continuar.</p>'
      : `<p>Elige las fechas en las que quieres participar. Puedes elegir hasta ${max} ediciones.</p>`;

    return `<section class="card">
      <h2>¿En cuáles ediciones quieres participar?</h2>
      ${S.eds.some(e => e.estado !== 'cerrada' && !regIds.includes(e.id)) ? intro : `<div class="msg info">${ic('info')}<div>Por ahora no hay ediciones con inscripciones abiertas para ti.</div></div>`}
      ${cards}
      <div class="sticky-actions"><div class="actions" style="margin-top:0">
        <button class="btn ghost" type="button" data-act="${regIds.length ? 'irRegistro' : 'inicio'}">${ic('back')} Regresar</button>
        <button class="btn y" type="button" data-act="continuarEdiciones" ${S.sel.length ? '' : 'disabled'}>Continuar${S.sel.length ? ` con ${S.sel.length === 1 ? '1 edición' : S.sel.length + ' ediciones'}` : ''}</button>
      </div></div>
    </section>`;
  }
  const chipSolicitud = s => s.estado === 'aprobada' ? '<span class="chip ok">Solicitud aprobada</span>'
    : s.estado === 'rechazada' ? '<span class="chip bad">Por ahora no hay lugar</span>'
    : `<span class="chip warn">${ic('clock', 'sm')} En lista de espera</span>`;
  const TXT_ESPERA = 'Gracias por tu solicitud. Estás en la lista de espera. En cuanto veamos disponibilidad, te notificaremos por correo el estatus de tu solicitud. Si no ves el correo, revisa tu carpeta de Spam.';

  function gruposReglamento() {
    const out = [];
    porOrden(S.sel).forEach(id => {
      const e = getEd(id), items = S.reglamentos[id], firma = (e.sede || '') + JSON.stringify(items || id);
      const g = out.find(x => x.firma === firma);
      if (g) g.eds.push(id); else out.push({ firma, eds: [id], sede: e.sede || '', items });
    });
    out.forEach(g => { g.key = g.eds.join('-'); });
    return out;
  }
  const reglListo = () => gruposReglamento().every(g => g.items && g.items.length && S.acepta[g.key]);
  function vReglamento() {
    const grupos = gruposReglamento(), max = maxEdiciones();
    return `<section class="card">
      <h2>${grupos.length > 1 ? 'Reglamentos' : 'Reglamento'}</h2>
      <p class="muted">${grupos.length > 1 ? 'Cada sede tiene su reglamento. Lee y acepta cada uno antes de continuar.' : 'Lee el reglamento completo antes de continuar.'}</p>
      <div class="rules-box small"><b>Reglas de participación</b><ul>
        <li>Una sola contraseña para todas las ediciones.</li>
        <li>Puedes participar en hasta ${maxBase() + aprobadas()} ediciones.${max < S.eds.length ? ` Para participar en ${max === 2 ? 'una tercera' : 'otra más'}, es necesario enviar una solicitud.` : ''}</li>
        ${pctA().primera != null && pctA().siguientes != null ? `<li>Anticipo de ${pctA().primera}% en la primera edición que elijas y de ${pctA().siguientes}% <b>sin reembolso</b> en las demás.</li>` : ''}</ul></div>
      ${grupos.map((g, k) => {
        const meses = lista(g.eds.map(id => esc(getEd(id).mes))), on = !!S.acepta[g.key];
        const cuerpo = !g.items ? `<div class="empty">${spin} Cargando reglamento…</div>`
          : !g.items.length ? `<div class="empty"><b>No pudimos cargar este reglamento.</b><br><button class="btn ghost sm" type="button" style="margin-top:8px" data-act="recargarRegl">Intentar de nuevo</button></div>`
          : g.items.map(it => `<h3>${esc(it.seccion)}</h3><p>${esc(it.texto).replace(/\n/g, '<br>')}</p>`).join('');
        return `<h3 class="regl-ttl" id="regl_${k}">${g.sede ? `${esc(g.sede)} · ` : ''}${meses}</h3>
      <div class="regl" tabindex="0" role="region" aria-labelledby="regl_${k}">${cuerpo}</div>
      <label class="check ${on ? 'on' : ''}"><input type="checkbox" data-act="aceptar" data-arg="${g.key}" ${on ? 'checked' : ''} ${g.items && g.items.length ? '' : 'disabled'}> He leído y acepto el reglamento${grupos.length > 1 ? ` de ${g.sede && grupos.filter(x => x.sede === g.sede).length === 1 ? esc(g.sede) : meses}` : ''}</label>`;
      }).join('')}
      <div class="sticky-actions"><div class="actions" style="margin-top:0">
        <button class="btn ghost" type="button" data-act="go" data-arg="ediciones">${ic('back')} Regresar</button>
        <button class="btn y" type="button" data-act="continuarRegl" ${reglListo() ? '' : 'disabled'}>Continuar</button>
      </div></div>
    </section>`;
  }

  function vDatos() {
    const d = S.datos, E = S.errores;
    const f = (id, label, type, ph, extra = '', help = '') => `
      <label class="f" for="d_${id}">${label}</label>
      <input class="inp" id="d_${id}" type="${type}" data-field="datos.${id}" value="${esc(d[id])}" placeholder="${ph}" ${extra}
        ${E[id] ? `aria-invalid="true" aria-describedby="e_${id}"` : help ? `aria-describedby="h_${id}"` : ''}>
      ${E[id] ? `<p class="err" id="e_${id}">${ic('alert')}<span>${E[id]}</span></p>` : help ? `<p class="help" id="h_${id}">${help}</p>` : ''}`;
    return `<section class="card">
      <h2>Datos de registro</h2>
      ${S.h && S.h.datos ? `<div class="msg ok"><div>Contamos con tus datos registrados. Verifica que estén actualizados.</div></div>` : '<p class="muted">Con estos datos te confirmamos tu lugar.</p>'}
      ${S.datosMsg ? `<div class="msg bad" role="alert">${ic('alert')}<div>${esc(S.datosMsg)}</div></div>` : ''}
      ${f('nombre', 'Tu nombre', 'text', 'Nombre y apellido', 'autocomplete="name"')}
      ${f('marca', 'Nombre de tu marca', 'text', 'Como aparece en tu Instagram', 'autocomplete="organization"')}
      ${f('email', 'Correo electrónico', 'email', 'ejemplo@correo.com', 'autocomplete="email" inputmode="email" autocapitalize="off"', 'Enviaremos la información de tu registro a este correo. Revisa también tu carpeta de Spam.')}
      <div class="dominios" role="group" aria-label="Completar tu correo">${DOMINIOS.map(x => `<button type="button" data-act="dominio" data-arg="${x}">@${x}</button>`).join('')}</div>
      <div id="emailSug">${emailSugHtml()}</div>
      ${f('celular', 'Celular (WhatsApp)', 'tel', '10 dígitos', 'autocomplete="tel-national" inputmode="numeric" maxlength="14"')}
      ${f('instagram', 'Instagram de tu marca', 'text', '@tumarca', 'autocapitalize="off" spellcheck="false"')}
      <div class="sticky-actions"><div class="actions" style="margin-top:0">
        ${hayApartadas() ? '' : `<button class="btn ghost" type="button" data-act="go" data-arg="reglamento">${ic('back')} Regresar</button>`}
        <button class="btn y" type="button" data-act="continuarDatos">Elegir mi lugar</button>
      </div></div>
    </section>`;
  }
  function emailSugHtml() {
    if (!S.emailSug) return '';
    return `<div class="msg warn" role="alert">${ic('alert')}<div>
      <b>¿Tu correo está bien escrito?</b><br>Escribiste <b>${esc(S.datos.email)}</b>. ¿Quisiste decir <b>${esc(S.emailSug)}</b>?
      <div class="row-btns"><button class="btn y sm" type="button" data-act="usarSug">Sí, usar ${esc(S.emailSug)}</button>
      <button class="btn ghost sm" type="button" data-act="ignorarSug">No, está bien así</button></div></div></div>`;
  }
  function revisarCorreo() {
    const e = S.datos.email.trim();
    S.emailSug = (e && S.emailRevisado !== e) ? sugerirCorreo(e) : null;
    const box = document.getElementById('emailSug');
    if (box) box.innerHTML = emailSugHtml();
    return !S.emailSug;
  }

  function lugarDe(ed) {
    if (!S.lug[ed]) S.lug[ed] = { dia: 'ambos', tam: 'grande', comp: false, zona: null, zonas: null, todas: null, mesa: null, precio: null, disp: null, cupos: null, mapa: null,
                                  cargando: true, uid: nuevoUid(), guardado: false, msg: '' };
    return S.lug[ed];
  }
  const cnt = (L, d, t, k) => Number(L.disp && L.disp[d] && L.disp[d][t] && L.disp[d][t][k] || 0);
  function opcionesValidas(L) {
    const c = L.cupos || {};
    const unDiaLleno = c.maxUnDia != null && Number(c.usadasUnDia) >= Number(c.maxUnDia);
    const compLleno = Number(c.usadasCompartir) >= Number(c.maxCompartir) && Number(c.openSharedSlots) <= 0;
    const dia = {
      ambos: cnt(L, 'ambos', 'chico', 'solo') + cnt(L, 'ambos', 'grande', 'solo') + cnt(L, 'ambos', 'grande', 'comp') > 0,
      sabado: !unDiaLleno && cnt(L, 'sabado', 'chico', 'solo') + cnt(L, 'sabado', 'grande', 'solo') > 0,
      domingo: !unDiaLleno && cnt(L, 'domingo', 'chico', 'solo') + cnt(L, 'domingo', 'grande', 'solo') > 0
    };
    const d = L.dia;
    const tam = d === 'ambos'
      ? { grande: cnt(L, 'ambos', 'grande', 'solo') + cnt(L, 'ambos', 'grande', 'comp') > 0, chico: cnt(L, 'ambos', 'chico', 'solo') > 0 }
      : { grande: cnt(L, d, 'grande', 'solo') > 0, chico: cnt(L, d, 'chico', 'solo') > 0 };
    const comp = d === 'ambos' && L.tam === 'grande' && cnt(L, 'ambos', 'grande', 'comp') > 0 && !compLleno;
    const solo = d === 'ambos' ? cnt(L, 'ambos', L.tam, 'solo') > 0 : true;
    return { dia, tam, comp, solo, unDiaLleno, compLleno };
  }
  function corregirOpciones(L) {
    let o = opcionesValidas(L);
    if (!o.dia[L.dia]) { const d = ['ambos', 'sabado', 'domingo'].find(k => o.dia[k]); if (d) L.dia = d; o = opcionesValidas(L); }
    if (!o.tam[L.tam]) { const t = ['grande', 'chico'].find(k => o.tam[k]); if (t) L.tam = t; o = opcionesValidas(L); }
    if (L.comp && !o.comp) L.comp = false;
    if (!L.comp && !o.solo && o.comp) L.comp = true;
  }

  const cfgs = {};
  function configDe(ed) {
    if (!cfgs[ed]) { cfgs[ed] = api.getConfig(ed); cfgs[ed].catch(() => { delete cfgs[ed]; }); }
    return cfgs[ed];
  }
  const PRECARGA_MS = 90000;
  function verZona(L, nombre) {
    const z = (L.zonas || []).find(x => x.nombre === nombre && x.libres > 0);
    L.zona = z ? z.nombre : null; L.precio = z ? Number(z.precio) : null;
    L.mapa = z ? L.todas.filter(m => m.zona === z.nombre) : null;
    if (L.mesa && !(L.mapa || []).some(m => String(m.num) === String(L.mesa) && m.estado === 'libre')) L.mesa = null;
  }
  function ponerZonas(L, r) { L.zonas = r.zonas; L.todas = r.mapa; verZona(L, L.zona); }
  function pedirLugar(ed) {
    const L = lugarDe(ed), cat = S.h.grupo, op = { dia: L.dia, tam: L.tam, comp: L.comp };
    if (porZonas(getEd(ed))) { const p = api.getZonas(ed, cat); p.catch(() => {}); return { t: Date.now(), op, p }; }
    const p = Promise.all([api.getDisponibles(ed, cat), api.getCupos(ed), configDe(ed),
      api.getMapa(ed, cat, op.tam, op.comp, op.dia), api.getPrecio(ed, op.dia, op.tam, op.comp)]);
    p.catch(() => {});
    return { t: Date.now(), op, p };
  }
  function precargarLugar(ed) {
    if (!ed) return;
    const L = lugarDe(ed);
    if (!L.guardado && !(L.pre && Date.now() - L.pre.t < PRECARGA_MS)) L.pre = pedirLugar(ed);
  }
  const ponerPrecio = (L, precio) => { L.precio = (precio && typeof precio === 'object' && precio.error) ? null : Number(precio); };
  async function cargarLugar(ed) {
    const L = lugarDe(ed);
    const pre = L.pre && Date.now() - L.pre.t < PRECARGA_MS ? L.pre : pedirLugar(ed);
    L.pre = null; L.cargando = true; render();
    try {
      if (porZonas(getEd(ed))) { ponerZonas(L, await pre.p); L.cargando = false; return render(); }
      const [disp, cupos, cfg, mapa, precio] = await pre.p;
      L.disp = disp; L.cupos = cupos; L.sizes = (cfg && cfg.sizes) || [];
      corregirOpciones(L);
      if (L.dia === pre.op.dia && L.tam === pre.op.tam && L.comp === pre.op.comp) {
        L.mapa = mapa; ponerPrecio(L, precio); L.cargandoMapa = false;
        if (L.mesa && !mapa.some(m => String(m.num) === String(L.mesa) && m.estado === 'libre')) L.mesa = null;
      } else await cargarMapa(ed, false);
    } catch (e) { console.error('[cargarLugar]', e); L.msg = 'No pudimos cargar los lugares. Intenta de nuevo.'; }
    L.cargando = false; render();
  }
  let mapaReq = 0;
  async function cargarMapa(ed, pintar = true) {
    const L = lugarDe(ed), cat = S.h.grupo, req = ++mapaReq;
    L.cargandoMapa = true; if (pintar) render();
    try {
      const [mapa, precio] = await Promise.all([
        api.getMapa(ed, cat, L.tam, L.comp, L.dia),
        api.getPrecio(ed, L.dia, L.tam, L.comp)
      ]);
      if (req !== mapaReq) return;
      L.mapa = mapa;
      ponerPrecio(L, precio);
      if (L.mesa && !mapa.some(m => String(m.num) === String(L.mesa) && m.estado === 'libre')) L.mesa = null;
    } catch (e) { console.error('[cargarMapa]', e); L.msg = 'No pudimos cargar los lugares. Intenta de nuevo.'; }
    L.cargandoMapa = false; if (pintar) render();
  }

  function controlesZona(e, L) {
    return `
      <label class="f" id="lblZona">Zona</label>
      <div class="opt-row" role="group" aria-labelledby="lblZona">
        ${(L.zonas || []).map((z, i) => `<button type="button" data-act="opt" data-arg="zona:${i}" aria-pressed="${L.zona === z.nombre}" ${z.libres ? '' : 'disabled'}>${esc(z.nombre)}<small>${z.libres ? money(z.precio) : 'Sin lugares'}</small></button>`).join('')}
      </div>
      <p class="help">El costo incluye una mesa grande completa, sábado ${e.diaSab} y domingo ${e.diaDom}.</p>`;
  }
  function controlesLugar(ed, L) {
    if (porZonas(getEd(ed))) return controlesZona(getEd(ed), L);
    const e = getEd(ed), o = opcionesValidas(L);
    const b = (grupo, val, txt, sub, ok, on) => `<button type="button" data-act="opt" data-arg="${grupo}:${val}" aria-pressed="${on}" ${ok ? '' : 'disabled'}>${txt}${sub ? `<small>${sub}</small>` : ''}</button>`;
    const sizes = {}; (L.sizes || []).forEach(s => { sizes[s.value] = s; });
    const dimG = sizes.grande ? sizes.grande.dimension : '', dimC = sizes.chico ? sizes.chico.dimension : '';
    return `
      <label class="f" id="lblDia">Días</label>
      <div class="opt-row" role="group" aria-labelledby="lblDia">
        ${b('dia', 'ambos', 'Ambos días', `${e.diaSab} y ${e.diaDom}`, o.dia.ambos, L.dia === 'ambos')}
        ${b('dia', 'sabado', 'Solo sábado', `${e.diaSab} de ${mesReal(e, 'sabado')}`, o.dia.sabado, L.dia === 'sabado')}
        ${b('dia', 'domingo', 'Solo domingo', `${e.diaDom} de ${mesReal(e, 'domingo')}`, o.dia.domingo, L.dia === 'domingo')}
      </div>
      ${o.unDiaLleno ? `<p class="help">${Number(L.cupos.maxUnDia) ? 'Ya no hay lugares para venir solo un día.' : 'En esta edición se participa ambos días.'}</p>` : ''}
      <label class="f" id="lblTam">Tamaño de mesa</label>
      <div class="opt-row" role="group" aria-labelledby="lblTam">
        ${b('tam', 'grande', 'Grande', dimG, o.tam.grande, L.tam === 'grande')}
        ${b('tam', 'chico', 'Chica', dimC, o.tam.chico, L.tam === 'chico')}
      </div>
      <label class="f" id="lblComp">¿Compartes mesa con otro homie?</label>
      <div class="opt-row" role="group" aria-labelledby="lblComp">
        ${b('comp', 'no', 'No', '', o.solo || !o.comp, !L.comp)}
        ${b('comp', 'si', 'Sí, media mesa', '', o.comp, L.comp)}
      </div>
      ${L.tam === 'chico' ? '<p class="help">Las mesas chicas no se pueden compartir.</p>'
        : L.dia !== 'ambos' ? '<p class="help">Solo se comparte mesa si vienes ambos días.</p>'
        : o.compLleno ? '<p class="help">Ya no hay cupo para mesas compartidas en esta edición.</p>' : ''}`;
  }

  function mapaHtml(ed, L, soloConsulta) {
    const zonas = porZonas(getEd(ed));
    if (zonas && !L.zona) return `<div class="map-wrap"><div class="empty">${(L.zonas || []).some(z => z.libres) ? 'Elige una zona para ver sus mesas.' : `<b>No quedan mesas libres${S.h.categoria ? ' de ' + esc(S.h.categoria) : ''} en esta edición.</b>`}</div></div>`;
    if (!L.mapa) return `<div class="map-wrap"><div class="empty">${spin} Cargando lugares…</div></div>`;
    const e = getEd(ed);
    const libres = L.mapa.filter(m => m.estado === 'libre');
    const seats = L.mapa.map(m => {
      const sel = String(L.mesa) === String(m.num);
      const st = sel ? 'sel' : m.estado;
      const tag = m.tam === 'chico' ? 'CH' : m.comp && L.comp ? '½' : '';
      const lbl = `Mesa ${m.num}, ${m.tam === 'chico' ? 'chica' : 'grande'}${m.comp && L.comp && m.tam !== 'chico' ? ', se puede compartir' : ''}: ${
        sel ? 'tu selección' : { libre: 'disponible', ocupada: 'ocupada', otra: 'de otra categoría', nofit: 'no aplica para lo que elegiste' }[m.estado]}`;
      const act = m.estado === 'libre' ? (soloConsulta ? '' : `data-act="mesa" data-arg="${m.num}"`)
        : m.estado === 'ocupada' || (m.estado === 'otra' && m.cat) ? `data-act="verMesa" data-arg="${m.num}"` : '';
      const dis = !act && !(soloConsulta && m.estado === 'libre') ? 'aria-disabled="true"' : '';
      return `<button type="button" class="seat ${st} ${m.tam === 'chico' ? 'chico' : ''}" ${act} ${dis} aria-label="${lbl}" ${sel ? 'aria-pressed="true"' : ''}>${m.num}${tag ? `<span class="tag">${tag}</span>` : ''}</button>`;
    }).join('');
    return `<div class="map-wrap" style="--edc:${e.color}">
      <div class="map-top"><span>Lugares · ${esc(zonas ? L.zona : e.mes)}</span><span>${L.cargandoMapa ? 'Actualizando lugares…' : `${libres.length} disponible${libres.length === 1 ? '' : 's'}`}</span></div>
      <div class="map ${L.cargandoMapa ? 'loading' : ''}">${seats}</div>
      ${libres.length ? '' : `<div class="empty"><b>No quedan mesas libres${S.h.categoria ? ' de ' + esc(S.h.categoria) : ''} con esta combinación.</b><br>Prueba con otro día o tamaño.</div>`}
    </div>
    <div class="legend">
      <span><i style="background:#fff;border:2px solid ${e.color}"></i>Disponible</span>
      <span><i style="background:var(--y);border:2px solid var(--ink)"></i>Tu selección</span>
      <span><i style="background:#9c958a"></i>Ocupada</span>
      <span><i style="background:repeating-linear-gradient(135deg,#ece6da 0 4px,#d9d1c3 4px 8px)"></i>Otra categoría</span>
      ${zonas ? '' : `<span><i style="background:#ece6da"></i>No aplica</span>
      <span><b>CH</b> chica${L.comp ? ' · <b>½</b> compartible' : ''}</span>`}
    </div>`;
  }

  function vLugar() {
    const ed = S.sel[S.li], e = getEd(ed), L = lugarDe(ed);
    const ant = anticiposPara(S.sel), pct = ant[ed];
    const varias = S.sel.length > 1;
    const anticipo = L.precio ? Math.ceil(L.precio * pct / 100) : null;
    return `<section class="card" style="--edc:${e.color}">
      <div class="ed-head"><span class="ed-dot"></span><span class="small"><b>${varias ? `Edición ${S.li + 1} de ${S.sel.length} · ` : ''}${esc(e.mes)}</b> · ${fechasSede(e)}</span></div>
      <h2>Elige tu lugar</h2>
      <p class="muted" style="margin:0">Elige una de las mesas disponibles${S.h.categoria ? ` de <b>${esc(S.h.categoria)}</b>` : ''}, las que tienen borde de color.</p>
      ${L.msg ? `<div class="msg bad">${ic('alert')}<div>${esc(L.msg)}</div></div>` : ''}
      ${L.cargando ? `<div class="empty" style="padding:30px">${spin} Buscando lugares disponibles…</div>` : `
        ${controlesLugar(ed, L)}
        ${mapaHtml(ed, L, false)}
        <div class="total-card" aria-live="polite">
          <div class="line"><span>${L.mesa ? `<b>Mesa ${esc(L.mesa)}</b>` : '<span class="muted">Elige una mesa</span>'}</span><span class="small muted">${porZonas(e) ? (L.zona ? esc(L.zona) : 'Mesa completa') : tipoMesaTxt(L.tam, L.comp)} · ${L.dia === 'ambos' ? 'ambos días' : L.dia === 'sabado' ? 'solo sábado' : 'solo domingo'}</span></div>
          <div class="line"><span>${pct == null ? 'Anticipo' : `Anticipo ${pct}%${sinReembolso(pct) ? ' · <span class="sin-r">sin reembolso</span>' : ''}`}</span><span class="num">${anticipo != null ? money(anticipo) : '—'}</span></div>
          <div class="line big"><span>Costo total de la mesa</span><span class="num">${L.precio != null ? money(L.precio) : porZonas(e) ? '—' : 'Sin precio'}</span></div>
        </div>`}
      <div class="sticky-actions"><div class="actions" style="margin-top:0">
        ${hayApartadas() ? '' : `<button class="btn ghost" type="button" data-act="go" data-arg="datos" ${S.busy ? 'disabled' : ''}>${ic('back')} Regresar</button>`}
        ${btnBusy('apartar', L.mesa ? 'Apartar mesa y continuar' : porZonas(e) && !L.zona ? 'Elige una zona' : 'Elige una mesa', 'y',
          `data-act="apartar" ${L.mesa && L.precio != null && !L.cargandoMapa ? '' : 'disabled'}`)}
      </div></div>
    </section>`;
  }

  function vMapaConsulta() {
    const ed = S.mapaEd, e = getEd(ed), L = lugarDe('consulta_' + ed);
    return `<section class="card" style="--edc:${e.color}">
      <div class="ed-head"><span class="ed-dot"></span><span class="small"><b>${esc(e.mes)}</b> · ${fechasSede(e)}</span></div>
      <h2>Mesas de ${esc(e.mes)}</h2>
      <div class="msg warn">${ic('clock')}<div><b>Solo consulta.</b> Estás en la lista de espera. Si tu solicitud se aprueba, entras con tu misma contraseña y apartas tu mesa.</div></div>
      ${L.cargando ? `<div class="empty" style="padding:30px">${spin} Cargando lugares…</div>` : controlesLugar(ed, L) + mapaHtml(ed, L, true)}
      <div class="actions"><button class="btn ghost block" type="button" data-act="irRegistro">${ic('back')} Volver a mi registro</button></div>
    </section>`;
  }

  function slotsPago() {
    const it = S.pagoItems;
    return REGLAS.PAGO_UNICO_VARIAS || it.length < 2 ? [it] : it.map(i => [i]);
  }
  const leerMonto = t => { const x = String(t || '').replace(/[$\s,]/g, ''); return /^\d+(\.\d{1,2})?$/.test(x) ? Number(x) : 0; };
  const porPagar = i => Math.max(0, i.total - (i.yaPagado || 0));
  function repartir(items, monto) {
    const cent = n => Math.round(n * 100), out = {}; let queda = cent(monto);
    items.forEach(i => { const x = Math.min(queda, cent(i.monto)); out[i.uid] = x; queda -= x; });
    items.forEach(i => { const x = Math.min(queda, cent(porPagar(i)) - out[i.uid]); out[i.uid] += x; queda -= x; });
    Object.keys(out).forEach(k => { out[k] /= 100; });
    return out;
  }
  function errorMonto(k) {
    const n = leerMonto(S.montos[k]), max = slotsPago()[k].reduce((a, i) => a + porPagar(i), 0);
    if (!n) return 'Ingresa el monto transferido, solo con números.';
    return n > max ? `El monto es mayor a lo que falta por pagar (${money(max)}).` : '';
  }
  function concepto(items) {
    const marca = (S.datos.marca || (S.h.datos && S.h.datos.marca) || '').trim();
    const varias = S.pagoItems.length > 1;
    const partes = items.map(i => varias ? `${i.mesa} ${getEd(i.ed).corto}` : i.mesa);
    return `${marca} ${lista(partes)}`.trim();
  }
  function vPago() {
    const it = S.pagoItems, cfg = S.cfgPago || {}, bank = cfg.bank || {};
    const total = it.reduce((a, i) => a + i.monto, 0);
    const slots = slotsPago();
    const listo = slots.every((s, k) => S.archivos[k]);
    const bankRow = (k, label, v) => `<div class="bank-row"><div class="grow"><div class="k">${label}</div><div class="v" id="b_${k}">${esc(v || '—')}</div></div>
      <button class="btn-copy" type="button" data-act="copiar" data-arg="${k}" aria-label="Copiar ${label}">${ic('copy', 'sm')}<span>Copiar</span></button></div>`;
    return `<section class="card">
      <h2>${S.pagoFlujo === 'registro' ? 'Aparta tu lugar con tu pago' : 'Sube tu comprobante'}</h2>
      ${S.pagoFlujo === 'registro' ? `<div class="msg ok"><div>${it.length > 1 ? '<b>Mesas reservadas.</b> Se confirmarán al momento de validar tu pago.' : '<b>Mesa reservada.</b> Se confirmará al momento de validar tu pago.'}</div></div>` : ''}
      <table class="sum-table" style="margin-top:12px"><tbody>
        ${it.map(i => { const e = getEd(i.ed); return `<tr><td><b>${esc(e.mes)}</b> · Mesa ${esc(i.mesa)}<br><span class="small">${detalleMesa(i.tam, i.comp, i.zona)}<br>${diasTxt(i.dia, e)}</span><br><span class="small muted">${i.tipo === 'anticipo' ? `Anticipo ${i.pct}% de ${money(i.total)}` : `Liquidación · total ${money(i.total)}`}</span>
          ${i.pagado ? `<br><span class="small muted">Se descuentan ${money(i.pagado)} que ya tenías pagados</span>` : ''}
          ${i.tipo === 'anticipo' && sinReembolso(i.pct) ? '<br><span class="chip sin-r">Sin reembolso</span>' : ''}</td><td class="num">${money(i.monto)}</td></tr>`; }).join('')}
        <tr class="total"><td>A pagar ahora</td><td class="num">${money(total)}</td></tr>
      </tbody></table>

      <h3 style="margin-top:20px">Datos para tu transferencia</h3>
      <div class="bank">${bankRow('titular', 'Titular', bank.titular)}${bankRow('banco', 'Banco', bank.banco)}${bankRow('clabe', 'CLABE', bank.clabe)}
        ${bankRow('cuenta', 'Cuenta', bank.cuenta)}${bankRow('tarjeta', 'Tarjeta', bank.tarjeta)}</div>

      ${slots.map((items, k) => {
        const f = S.archivos[k], monto = items.reduce((a, i) => a + i.monto, 0);
        return `<div class="concepto"><div class="small"><b>${slots.length > 1 ? `Transferencia ${k + 1} · ${money(monto)} · ` : ''}Escribe en el concepto:</b></div>
          <div class="row-btns" style="display:flex;gap:8px;align-items:center;justify-content:space-between;margin-top:4px"><span class="v" id="b_concepto${k}">${esc(concepto(items))}</span>
          <button class="btn-copy" type="button" data-act="copiar" data-arg="concepto${k}" aria-label="Copiar concepto">${ic('copy', 'sm')}<span>Copiar</span></button></div>
          <p class="concepto-ojo">${ic('alert')}<span><b>Muy importante:</b> Recuerda añadir el concepto; de lo contrario no podemos confirmar tu anticipo o tu pago.</span></p></div>
        <label class="upload ${f ? 'has' : ''}">
          <input type="file" accept="image/*,.pdf" data-act="archivo" data-arg="${k}">
          ${f ? `<span class="big-ico" style="color:var(--ink)">${ic('file')}</span><b>${esc(f.file.name)}</b><br><span class="small">${f.file.size < 1024 * 1024 ? Math.max(1, Math.round(f.file.size / 1024)) + ' KB' : (f.file.size / 1024 / 1024).toFixed(1) + ' MB'} · toca para cambiarlo</span>
                 ${f.preview ? `<br><img src="${f.preview}" alt="Vista previa del comprobante">` : ''}`
              : `<span class="big-ico">${ic('upload')}</span><b>Sube tu comprobante${slots.length > 1 ? ' ' + (k + 1) : ''}</b><br><span class="small muted">Foto o captura (JPG, PNG) o PDF, máx. 10 MB</span>`}
        </label>
        <label class="f" for="monto_${k}">Monto transferido</label>
        <div class="monto-wrap"><span aria-hidden="true">$</span><input class="inp" id="monto_${k}" type="text" inputmode="decimal" autocomplete="off" maxlength="12" data-field="monto.${k}" value="${esc(S.montos[k] || '')}" ${S.montoErr[k] ? `aria-invalid="true" aria-describedby="e_monto_${k}"` : ''}></div>
        ${S.montoErr[k] ? `<p class="err" id="e_monto_${k}">${ic('alert')}<span>${S.montoErr[k]}</span></p>` : ''}`;
      }).join('')}
      ${S.pagoMsg ? `<div class="msg bad">${ic('alert')}<div>${esc(S.pagoMsg)}</div></div>` : ''}
      <div class="actions" style="flex-direction:column">
        ${btnBusy('enviarPago', 'Enviar comprobante', 'y block', `data-act="enviarPago" ${listo ? '' : 'disabled'}`)}
        ${S.pagoFlujo === 'registro' ? '' : '<button class="btn link" type="button" data-act="irRegistro">Cancelar</button>'}
      </div>
    </section>`;
  }

  function vListo() {
    const nuevos = S.pagoItems, d = S.datos;
    const conPago = S.pagoEnviado;
    const mias = new Set([...registradas(), ...nuevos.map(i => i.ed)]);
    const restantes = S.eds.filter(e => e.estado !== 'cerrada' && !mias.has(e.id)).length;
    const sug = sugerirCorreo(d.email);
    return `<section class="card">
      <div class="done-hero">
        <h2>${conPago ? 'Recibimos tu comprobante' : (nuevos.length > 1 ? '¡Tus mesas quedaron reservadas!' : '¡Tu mesa quedó reservada!')}</h2>
        <p class="muted" style="margin:0">${esc(d.marca)}${S.h.categoria ? ' · ' + esc(S.h.categoria) : ''}</p></div>
      ${conPago
        ? `<div class="msg ok"><div>Tu lugar se confirmará al momento de validar tu pago.</div></div>`
        : '<div class="msg ok"><div>Tu anticipo ya quedó cubierto con lo que tenías pagado.</div></div>'}
      ${nuevos.map(i => { const e = getEd(i.ed), L = S.lug[i.ed]; return `<div class="reg-card" style="--c:${e.color}"><div class="reg-head">
        <div><b class="fun" style="font-size:1.2rem">${esc(e.mes)}</b>${e.sede ? `<span class="small muted"> · ${esc(e.sede)}</span>` : ''}<br><span class="small"><b>${tipoMesaTxt(L.tam, L.comp, L.zona)}</b><br>${diasTxt(L.dia, e)}</span>
        <div style="margin-top:6px">${pctChip(i.pct)}</div></div>
        <div class="mesa-big"><span>Mesa</span><b>${esc(i.mesa)}</b></div></div>
        <div class="small" style="margin-top:8px">Total ${money(i.total)}${conPago && i.enviado ? ` · comprobante enviado por ${money(i.enviado)}` : ''}</div></div>`; }).join('')}
      <p class="small" style="margin-top:14px">Enviaremos la información de tu registro a <b>${esc(d.email)}</b>. Revisa también tu carpeta de Spam.</p>
      ${sug ? `<div class="msg warn">${ic('alert')}<div>Verifica tu correo electrónico (¿${esc(sug)}?). Si no recibes la información, comunícate con Casa ÖKO por WhatsApp.</div></div>` : ''}
      <div class="actions" style="flex-direction:column">
        <button class="btn y block" type="button" data-act="irRegistro">Ver mi registro</button>
        ${restantes > 0 && mias.size < maxEdiciones() ? `<button class="btn ghost block" type="button" data-act="otraEdicion">${ic('plus')} Quiero participar en otra edición</button>` : ''}
      </div>
    </section>`;
  }

  const sumaPagos = (r, estado) => r.pagos.filter(p => p.estado === estado).reduce((a, p) => a + p.monto, 0);
  const anticipoPend = r => Math.max(0, Math.ceil(r.total * r.anticipoPct / 100) - sumaPagos(r, 'validado') - sumaPagos(r, 'en_revision'));
  function cobertura(r) {
    const val = sumaPagos(r, 'validado'), rev = sumaPagos(r, 'en_revision'), anticipo = Math.ceil(r.total * r.anticipoPct / 100);
    if (val >= r.total) return '<span class="chip ok">Cubierta</span>';
    if (val >= anticipo) return '<span class="chip info">Anticipo cubierto</span>';
    return rev ? '<span class="chip warn">En revisión</span>' : ''; // el anticipo pendiente ya se lee con su monto
  }
  function estadoCuenta(regs) {
    const suma = f => regs.reduce((a, r) => a + f(r), 0);
    const total = suma(r => r.total), val = suma(r => sumaPagos(r, 'validado')), rev = suma(r => sumaPagos(r, 'en_revision'));
    const falta = Math.max(0, total - val - rev);
    return `<section class="card cuenta" aria-labelledby="cuentaTtl">
      <h2 id="cuentaTtl">Estado de cuenta</h2>
      <table class="sum-table" style="margin-top:10px"><tbody>
        <tr><td>Total de tus ediciones</td><td class="num">${money(total)}</td></tr>
        <tr><td>Transferido y validado</td><td class="num">${money(val)}</td></tr>
        <tr><td>En revisión</td><td class="num">${money(rev)}</td></tr>
        <tr class="total"><td>Faltante</td><td class="num${falta ? ' falta' : ''}">${money(falta)}</td></tr>
      </tbody></table>
      <ul class="pay-list">${regs.map(r => { const e = getEd(r.edicion), a = anticipoPend(r), f = Math.max(0, r.total - sumaPagos(r, 'validado') - sumaPagos(r, 'en_revision'));
        return `<li><span><b>${esc(e.mes)}</b><br><span class="small muted">${a ? `Anticipo pendiente: <span class="falta">${money(a)}</span><br>` : f ? `Por liquidar: <span class="falta">${money(f)}</span><br>` : ''}Total: ${money(r.total)}</span></span>${cobertura(r)}</li>`; }).join('')}</ul>
    </section>`;
  }
  function tarjetaRegistro(r) {
    const e = getEd(r.edicion);
    const val = r.pagos.filter(p => p.estado === 'validado').reduce((a, p) => a + p.monto, 0);
    const rev = r.pagos.filter(p => p.estado === 'en_revision').reduce((a, p) => a + p.monto, 0);
    const falta = Math.max(0, r.total - val - rev);
    const pend = anticipoPend(r);
    const pv = r.total ? Math.round(val / r.total * 100) : 0, pr = r.total ? Math.round(rev / r.total * 100) : 0;
    const faltante = `<span class="owe">Faltante por liquidar: <span class="falta">${money(falta)}</span></span><br><span class="small muted">Fecha límite de pago: antes del ${esc(e.sabado.toLowerCase())}</span>`;
    let estado;
    if (!falta && !rev) estado = `<span class="owe ok">Pago completo validado</span>`;
    else if (!falta) estado = `<span class="owe">Comprobante de ${money(rev)} en revisión</span>`;
    else if (rev) estado = `<span class="owe">Comprobante de ${money(rev)} en revisión</span><br>${faltante}`;
    else if (pend) estado = `<span class="owe">Anticipo pendiente: <span class="falta">${money(pend)}</span></span>`;
    else estado = `${faltante}`;
    return `<article class="reg-card" style="--c:${e.color}">
      <div class="reg-head"><div><b class="fun" style="font-size:1.25rem">${esc(e.mes)}</b><br>
        <span class="small"><b>${tipoMesaTxt(r.tamano, r.compartida === 'si', r.zona)}</b>${e.sede ? ` · ${esc(e.sede)}` : ''}<br>${diasTxt(r.dias, e)}</span>
        <div style="margin-top:6px">${pctChip(r.anticipoPct)}</div></div>
        <div class="mesa-big"><span>Mesa</span><b>${esc(r.mesa)}</b></div></div>
      <ul class="pay-list">
        <li><span>Total de tu lugar</span><span class="num">${money(r.total)}</span></li>
        ${r.pagos.map(p => `<li><span>${esc(p.concepto)}<br>${p.fecha ? `<span class="small muted">${esc(p.fecha)}</span>` : ''}</span>
          <span style="text-align:right"><span class="num">${money(p.monto)}</span><br>${p.estado === 'validado' ? '<span class="chip ok">Validado</span>' : '<span class="chip warn">En revisión</span>'}</span></li>`).join('')}
      </ul>
      <div class="progress" role="img" aria-label="Pagado ${pv}%, en revisión ${pr}%"><div class="p-ok" style="width:${pv}%"></div><div class="p-rev" style="width:${pr}%"></div></div>
      <div class="small">${estado}</div>
      ${falta && !rev ? `<button class="btn y sm" style="margin-top:10px" type="button" data-act="pagarRegistro" data-arg="${esc(r.uid)}">${ic('upload', 'sm')} ${pend ? 'Subir comprobante de anticipo' : 'Subir comprobante de liquidación'}</button>` : ''}
    </article>`;
  }

  function vRegistro() {
    const h = S.h, d = h.datos || {}, regs = porOrden(h.registros.map(r => r.edicion)).map(id => h.registros.find(r => r.edicion === id));
    const restantes = S.eds.filter(e => !h.registros.some(r => r.edicion === e.id));
    const abiertas = restantes.filter(e => e.estado !== 'cerrada');
    let otras = '';
    if (restantes.length && regs.length) {
      if (regs.length < maxEdiciones() && abiertas.length) {
        otras = `<div class="card flat" style="margin-top:14px"><h3>¿Quieres participar en otra edición?</h3>
          ${h.siguienteAnticipo != null ? `<p class="small muted">Se aparta con un anticipo de ${h.siguienteAnticipo}%${sinReembolso(h.siguienteAnticipo) ? ', sin reembolso' : ''}.</p>` : ''}
          <button class="btn y block" type="button" data-act="otraEdicion">${ic('plus')} Quiero participar en otra edición</button></div>`;
      } else if (regs.length >= maxEdiciones()) {
        otras = `<h3 class="section-title">¿Una tercera edición?</h3>` + restantes.map(e => {
          const s = solicitudDe(e.id);
          return `<div class="reg-card" style="--c:${e.color}"><b class="fun" style="font-size:1.15rem">${esc(e.mes)}</b> <span class="small muted">· ${fechasSede(e)}</span>
            ${s ? `<div class="status" style="margin-top:8px">${chipSolicitud(s)}</div>
                   ${s.estado === 'en_revision' ? `<p class="small" style="margin:6px 0 0">${TXT_ESPERA}</p>` : ''}
                   ${REGLAS.VER_MESAS_EN_REVISION && s.estado === 'en_revision' ? `<button class="btn ghost sm" style="margin-top:8px" type="button" data-act="verMapa" data-arg="${e.id}">${ic('eye', 'sm')} Ver mesas de ${esc(e.mes)}</button>` : ''}`
                : e.estado === 'cerrada' ? '<div class="status" style="margin-top:8px"><span class="chip">Inscripciones cerradas</span></div>'
                : `<br><button class="btn link" type="button" data-act="pedirTercera" data-arg="${e.id}" style="padding-left:0;text-align:left">Si quieres participar en una tercera edición, da clic aquí</button>`}
          </div>`;
        }).join('');
      }
    }
    return `<section class="card">
      <div class="who"><div class="avatar" aria-hidden="true">${esc((d.marca || h.categoria || '?').charAt(0).toUpperCase())}</div>
        <div class="grow" style="min-width:0"><h2 style="margin:0">${esc(d.marca || 'Hola, homie')}</h2>
          <div class="small">${d.nombre ? esc(d.nombre) + (h.categoria ? ' · ' : '') : ''}${h.categoria ? `<span class="chip">${esc(h.categoria)}</span>` : ''}</div>
          ${d.instagram ? `<a class="ig small" href="https://instagram.com/${encodeURIComponent(d.instagram.replace(/^@/, ''))}" target="_blank" rel="noopener">${ic('instagram', 'sm')}${esc(d.instagram)}</a>` : ''}
        </div></div>
    </section>
    ${regs.length ? `${estadoCuenta(regs)}<h3 class="section-title">Detalle por edición</h3>${regs.map(tarjetaRegistro).join('')}` : `
      <div class="card" style="text-align:center"><h3>Aún no tienes ediciones registradas</h3>
        <p class="muted">${maxEdiciones() > 1 ? `Elige hasta ${maxEdiciones()} ediciones.` : 'Hay una edición disponible.'}</p>
        <button class="btn y block" type="button" data-act="otraEdicion">Empezar mi registro</button></div>`}
    ${otras}
    <p class="small muted" style="text-align:center;margin-top:16px">Puedes consultar tu registro en cualquier momento con tu contraseña.</p>`;
  }

  function modal(html) {
    const root = document.getElementById('modalRoot');
    if (!html) { root.innerHTML = ''; document.body.style.overflow = ''; if (modal.ret) modal.ret.focus({ preventScroll: true }); return; }
    modal.ret = document.activeElement;
    root.innerHTML = `<div class="modal-bg" data-act="cerrarModal"><div class="modal" role="dialog" aria-modal="true" aria-labelledby="mTitle">
      <button class="x" type="button" data-act="cerrarModal" aria-label="Cerrar">${ic('x')}</button>${html}</div></div>`;
    document.body.style.overflow = 'hidden';
    const first = root.querySelector('.modal .btn, .modal a');
    (first || root.querySelector('.x')).focus();
  }
  function modalMesa(num) {
    const view = S.view === 'mapa' ? 'consulta_' + S.mapaEd : S.sel[S.li];
    const L = S.lug[view], m = L && L.mapa && L.mapa.find(x => String(x.num) === String(num));
    if (!m) return;
    modal(`<div class="modal-seat"><div class="mesa-big"><span>Mesa</span><b>${m.num}</b></div>
      <div><h3 id="mTitle" style="margin:0">${m.estado === 'otra' ? 'Mesa de otra categoría' : 'Mesa ocupada'}</h3>${m.cat ? `<span class="small muted">${esc(m.cat)}</span>` : ''}</div></div>
      <p class="small muted" style="margin:12px 0 0">Elige una de las mesas con borde de color.</p>`);
  }
  function modalReglamento() {
    const grupos = gruposReglamento();
    modal(`<h3 id="mTitle">${grupos.length > 1 ? 'Reglamentos' : 'Reglamento'}</h3>
      ${grupos.map(g => `<h3 class="regl-ttl">${g.sede ? `${esc(g.sede)} · ` : ''}${lista(g.eds.map(id => esc(getEd(id).mes)))}</h3>
        ${(g.items || []).map(it => `<p class="small"><b>${esc(it.seccion)}</b><br>${esc(it.texto).replace(/\n/g, '<br>')}</p>`).join('')}`).join('')}
      <div class="actions"><button class="btn y block" type="button" data-act="cerrarModal">Cerrar</button></div>`);
    const m = document.querySelector('.modal'); m.scrollTop = 0;
  }
  function modalTercera(ed) {
    const e = getEd(ed);
    modal(`<h3 id="mTitle">¿Quieres participar también en ${esc(e.mes)}?</h3>
      <p>Ya elegiste ${maxEdiciones()} ediciones. Para participar en una tercera, es necesario enviar una solicitud a Casa ÖKO. Si se aprueba, entras con tu misma contraseña y apartas tu mesa.</p>
      <div class="msg info">${ic('info')}<div>${esc(e.mes)} · ${fechasSede(e)}</div></div>
      <div class="actions" style="flex-direction:column">
        ${btnBusy('tercera', 'Enviar solicitud a Casa ÖKO', 'y block', `data-act="enviarTercera" data-arg="${ed}"`)}
        <button class="btn ghost block" type="button" data-act="cerrarModal">Ahora no</button></div>`);
  }

  async function entrar() {
    const pass = S.pass.trim().toUpperCase();
    if (!pass) { S.err = 'Escribe tu contraseña.'; return render(); }
    S.busy = 'entrar'; S.err = ''; render();
    try {
      const [res] = await Promise.all([api.verificarContrasena(pass), S.eds.length ? null : cargarEdiciones()]);
      S.busy = '';
      if (!res || !res.ok) { S.err = passMala(res) ? 'Contraseña incorrecta.' : (res && res.mensaje) || 'No pudimos revisar tu contraseña. Intenta de nuevo.'; return render(); }
      if (S.edsFalla) { S.err = 'No pudimos cargar las ediciones. Revisa tu internet e intenta de nuevo.'; return render(); }
      S.pass = pass; S.h = res; S.sel = []; S.lug = {}; S.acepta = {}; S.emailRevisado = ''; S.emailSug = null; S.errores = {};
      S.datos = Object.assign({ nombre: '', marca: '', email: '', celular: '', instagram: '' }, res.datos || {});
      if (res.registros.length) { go('registro'); toast(`Bienvenido de nuevo. Tienes ${res.registros.length === 1 ? '1 edición registrada' : res.registros.length + ' ediciones registradas'}.`); return; }
      iniciarEdiciones();
      toast(`¡Hola, homie!${res.categoria ? ' · ' + res.categoria : ''}`);
    } catch (e) {
      console.error('[entrar]', e); S.busy = ''; S.err = 'No pudimos revisar tu contraseña. Intenta de nuevo.'; render();
    }
  }
  async function cargarEdiciones() {
    try { S.eds = await api.getEdiciones(); S.edsFalla = false; }
    catch (e) { console.error('[getEdiciones]', e); S.eds = []; S.edsFalla = true; }
  }
  const passMala = r => !!r && r.ok === false && r.categoria === null && !r.error;
  function iniciarEdiciones() {
    S.sel = []; S.acepta = {}; S.lug = {}; S.pagoItems = []; S.datosMsg = ''; S.archivos = {}; S.pagoMsg = ''; S.pagoEnviado = false;
    go('ediciones');
  }
  async function irRegistro() {
    S.busy = 'registro';
    const res = await (S.refresco || refrescarHomie());
    S.busy = '';
    if (passMala(res)) { salir(); S.err = 'Tu contraseña ya no es válida. Contacta a Casa ÖKO.'; render(); return; }
    go('registro');
    if (res && !res.ok) toast(res.mensaje || 'No pudimos actualizar tu registro. Intenta de nuevo.');
  }
  const sinEmojis = t => String(t || '').replace(/(?:(?![©®™])[\p{Extended_Pictographic}\p{Emoji_Modifier}\p{Regional_Indicator}\u200D\uFE0F\u20E3])+[ \t]*/gu, '').trim();
  async function asegurarReglamentos() {
    await Promise.all(S.sel.filter(id => !S.reglamentos[id]).map(async id => {
      try { const r = await api.getReglamento(id); S.reglamentos[id] = (Array.isArray(r) ? r : []).map(x => ({ seccion: sinEmojis(x.seccion), texto: sinEmojis(x.texto) })).filter(x => x.seccion || x.texto); }
      catch (e) { console.error('[getReglamento]', e); S.reglamentos[id] = []; }
    }));
    if (S.view === 'reglamento') render();
  }
  function renderReglamento() {
    const pos = [...document.querySelectorAll('.regl')].map(x => x.scrollTop);
    render();
    document.querySelectorAll('.regl').forEach((x, k) => { x.scrollTop = pos[k] || 0; });
  }
  function validarDatos() {
    const d = S.datos, E = {};
    d.celular = d.celular.replace(/\D/g, '');
    d.email = d.email.trim().replace(/[.,;:]+$/, '');
    d.instagram = d.instagram.trim();
    if (d.instagram && !d.instagram.startsWith('@')) d.instagram = '@' + d.instagram;
    if (!/^[A-Za-zÁÉÍÓÚÜáéíóúüÑñ ]{3,100}$/.test(d.nombre.trim())) E.nombre = 'Escribe tu nombre (solo letras, mínimo 3).';
    if (d.marca.trim().length < 2) E.marca = 'Escribe el nombre de tu marca.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) E.email = 'Revisa tu correo, por ejemplo: nombre@gmail.com';
    if (!/^\d{10}$/.test(d.celular)) E.celular = 'Tu celular debe tener 10 dígitos.';
    if (!/^@[A-Za-z0-9._]{1,30}$/.test(d.instagram)) E.instagram = 'Empieza con @ y usa solo letras, números, puntos o guiones bajos.';
    S.errores = E;
    return !Object.keys(E).length;
  }

  async function prepararPago(items, flujo) {
    S.pagoItems = items; S.pagoFlujo = flujo; S.archivos = {}; S.montos = {}; S.montoErr = {}; S.pagoMsg = ''; S.pagoEnviado = false;
    try { S.cfgPago = await configDe(items[0].ed); } catch (e) { console.error('[getConfig]', e); S.cfgPago = {}; }
    go('pago');
  }

  async function apartar() {
    const ed = S.sel[S.li], L = lugarDe(ed), d = S.datos;
    if (!L.mesa) return toast('Elige una mesa.');
    S.busy = 'apartar'; L.msg = ''; render();
    if (S.sel[S.li + 1]) precargarLugar(S.sel[S.li + 1]); else configDe(S.sel[0]).catch(() => {});
    const form = {
      'UID': L.uid, 'Categoría': S.h.grupo, 'Contraseña': S.pass,
      'Nombre': d.nombre.trim(), 'Marca': d.marca.trim(), 'Email': d.email.trim(), 'Num celular': d.celular, 'Instagram': d.instagram,
      'Días': L.dia, 'Tipo Mesa': L.tam, 'Mesa compartida': L.comp ? 'si' : 'no', 'Num mesa': String(L.mesa)
    };
    if (porZonas(getEd(ed))) form['Zona'] = L.zona;
    let resp;
    try { resp = await api.guardarRegistro(ed, form); }
    catch (e) { console.error('[apartar]', e); resp = { ok: false, error: 'RED' }; }
    if (!resp || !resp.ok) { S.busy = ''; return errorRegistro(ed, L, resp || {}); }
    if (resp.deduped || resp.total == null || resp.anticipoPct == null) {
      await refrescarHomie();
      const r = S.h.registros.find(x => x.uid === L.uid);
      S.busy = '';
      if (!r) { L.msg = 'No pudimos confirmar tu registro. Intenta de nuevo.'; return render(); }
      L.total = Number(r.total); L.pct = Number(r.anticipoPct);
      L.pagado = r.pagos.reduce((a, p) => a + Number(p.monto || 0), 0);
    } else {
      S.busy = '';
      L.total = Number(resp.total); L.pct = Number(resp.anticipoPct); L.pagado = Number(resp.pagado) || 0;
    }
    L.guardado = true; L.precio = L.total;
    toast(`Mesa ${L.mesa} reservada en ${getEd(ed).mes}`);
    await siguienteEdicion();
  }
  async function siguienteEdicion() {
    if (S.li < S.sel.length - 1) { S.li++; go('lugar'); cargarLugar(S.sel[S.li]); return; }
    const items = S.sel.filter(id => S.lug[id] && S.lug[id].guardado).map(id => {
      const x = S.lug[id], anticipo = Math.ceil(x.total * x.pct / 100);
      return { ed: id, uid: x.uid, mesa: String(x.mesa), total: x.total, pct: x.pct, pagado: Math.min(x.pagado || 0, anticipo), yaPagado: x.pagado || 0,
               monto: Math.max(0, anticipo - (x.pagado || 0)), tipo: 'anticipo', tam: x.tam, comp: x.comp, dia: x.dia, zona: x.zona };
    });
    if (!items.length) return irRegistro();
    if (!items.some(i => i.monto > 0)) {
      for (const i of items) { try { await api.enviarConfirmacion(i.ed, i.uid); } catch (e) { console.error(e); } }
      S.pagoItems = items; S.pagoEnviado = false; await refrescarHomie(); return go('listo');
    }
    await prepararPago(items, 'registro');
  }
  async function errorRegistro(ed, L, r) {
    const msg = r.mensaje || (r.error === 'RED' ? 'No pudimos conectarnos. Revisa tu internet e intenta de nuevo.' : 'No pudimos apartar tu mesa. Intenta de nuevo.');
    const mes = getEd(ed).mes;
    switch (r.error) {
      case 'MESA_OCUPADA': case 'SIN_PRECIO':
        L.msg = msg; L.mesa = null; window.scrollTo({ top: 0 }); return cargarLugar(ed);
      case 'DATOS':
        S.datosMsg = msg; return go('datos');
      case 'CONTRASENA':
        salir(); S.err = msg; return render();
      case 'YA_REGISTRADO': case 'REQUIERE_SOLICITUD': case 'EDICION_CERRADA': {
        S.sel = S.sel.filter(x => x !== ed); delete S.lug[ed]; S.li--;
        if (r.error === 'EDICION_CERRADA') { try { S.eds = await api.getEdiciones(); } catch (e) { console.error('[getEdiciones]', e); } }
        await refrescarHomie();
        await siguienteEdicion();
        modal(`<h3 id="mTitle">${esc(mes)}</h3><p>${esc(msg)}</p>
          <div class="actions"><button class="btn y block" type="button" data-act="cerrarModal">Entendido</button></div>`);
        return;
      }
      default: // TEMPORAL, OCUPADO, CONFIG, RED…: se queda la mesa elegida y el mismo UID para reintentar
        L.msg = msg; window.scrollTo({ top: 0 }); return render();
    }
  }

  const leerBase64 = file => new Promise((ok, mal) => { const r = new FileReader(); r.onload = e => ok(String(e.target.result).split(',')[1]); r.onerror = mal; r.readAsDataURL(file); });
  async function enviarPago() {
    const slots = slotsPago();
    S.busy = 'enviarPago'; S.pagoMsg = ''; render();
    try {
      const marca = (S.datos.marca || '').trim();
      for (let k = 0; k < slots.length; k++) {
        const f = S.archivos[k].file, b64 = await leerBase64(f);
        const total = leerMonto(S.montos[k]);
        if (S.archivos[k].total !== total) { S.archivos[k].total = total; S.archivos[k].subidos = {}; } // si corrige el monto, se manda todo de nuevo
        const subidos = S.archivos[k].subidos, parte = repartir(slots[k], total);
        slots[k].forEach(i => { i.enviado = parte[i.uid]; });
        await Promise.all(slots[k].filter(i => i.enviado > 0 && !subidos[i.uid]).map(async i => { // cada edición es un servidor distinto
          const res = await api.guardarComprobante(i.ed, i.uid, b64, f.name, f.type || 'application/octet-stream', marca, i.mesa, i.enviado, total);
          if (!res || !res.ok) throw new Error((res && (res.mensaje || res.error)) || 'No se pudo subir');
          subidos[i.uid] = true;
        }));
      }
      if (S.pagoFlujo === 'registro') {
        await Promise.all(S.pagoItems.filter(i => i.enviado > 0).map(i => api.enviarConfirmacion(i.ed, i.uid)));
      }
      S.busy = ''; S.pagoEnviado = true;
      if (S.pagoFlujo === 'registro') {
        go('listo'); // el comprobante ya llegó: el registro se actualiza por atrás, sin hacer esperar
        const p = S.refresco = refrescarHomie().then(r => { if (S.refresco === p) { S.refresco = null; if (S.view === 'listo') render(); } return r; });
      }
      else { await irRegistro(); toast('Recibimos tu comprobante. Se confirmará al momento de validar tu pago.'); }
    } catch (e) {
      console.error('[enviarPago]', e); S.busy = ''; S.pagoMsg = 'No pudimos subir tu comprobante: ' + (e.message || 'intenta de nuevo') + '.'; render();
    }
  }
  async function refrescarHomie() {
    const pass = S.pass;
    try { const r = await api.consultarRegistro(pass); if (r && r.ok && S.pass === pass) S.h = r; return r; } catch (e) { console.error('[refrescarHomie]', e); return null; }
  }

  function copiar(key, btn) {
    const el = document.getElementById('b_' + key), txt = el ? el.textContent.trim() : '';
    const listo = () => { btn.classList.add('done'); btn.querySelector('span').textContent = 'Copiado'; setTimeout(() => { btn.classList.remove('done'); btn.querySelector('span').textContent = 'Copiar'; }, 1600); };
    const viejo = () => { const ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) { /* nada */ } ta.remove(); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(listo).catch(() => { viejo(); listo(); });
    else { viejo(); listo(); }
  }

  function salir() {
    Object.assign(S, { view: 'inicio', pass: '', h: null, sel: [], lug: {}, err: '', busy: '', acepta: {}, pagoItems: [], archivos: {}, errores: {},
      datos: { nombre: '', marca: '', email: '', celular: '', instagram: '' }, emailSug: null, emailRevisado: '', refresco: null });
    modal(null); go('inicio');
  }

  const ACT = {
    inicio: () => { if (S.view !== 'inicio' && S.h) salir(); else go('inicio'); },
    salir,
    go: v => go(v),
    irPaso: v => { if (!S.busy && !hayApartadas()) go(v); },
    verRegl: () => modalReglamento(),
    verPw: () => { S.pwVisible = !S.pwVisible; render(); const pw = document.getElementById('pw'); pw.focus(); pw.setSelectionRange(pw.value.length, pw.value.length); },
    entrar: () => conEspera('Revisando tu contraseña', entrar),
    irRegistro: () => conEspera('Cargando tu registro', irRegistro),
    otraEdicion: () => conEspera('Cargando tu registro', async () => {
      if (S.refresco) await S.refresco;
      if (S.pagoItems.some(i => !registradas().includes(i.ed))) await refrescarHomie();
      iniciarEdiciones();
    }),
    toggleEd: (id, el) => {
      if (el.checked && (getEd(id) || {}).estado === 'cerrada') { el.checked = false; return; }
      if (el.checked) {
        if (registradas().length + S.sel.length >= maxEdiciones()) { el.checked = false; return toast(`Puedes elegir hasta ${maxEdiciones()} ediciones.`); }
        S.sel = [...S.sel, id]; // en el orden en que las toca
      } else S.sel = S.sel.filter(x => x !== id);
      render();
    },
    continuarEdiciones: () => { if (!S.sel.length) return; go('reglamento'); asegurarReglamentos(); },
    aceptar: (key, el) => { S.acepta[key] = el.checked; renderReglamento(); },
    recargarRegl: () => { S.sel.forEach(id => { if (!(S.reglamentos[id] || []).length) delete S.reglamentos[id]; }); render(); asegurarReglamentos(); },
    continuarRegl: () => { if (!reglListo()) return toast('Acepta el reglamento para continuar.'); go('datos'); precargarLugar(S.sel.find(id => !(S.lug[id] && S.lug[id].guardado))); },
    continuarDatos: () => {
      S.datosMsg = '';
      const ok = validarDatos();
      if (!ok) { render(); const first = document.querySelector('[aria-invalid="true"]'); if (first) first.focus(); return; }
      if (!revisarCorreo()) { render(); const b = document.querySelector('#emailSug .btn'); if (b) b.focus(); return; }
      S.li = Math.max(0, S.sel.findIndex(id => !(S.lug[id] && S.lug[id].guardado)));
      go('lugar'); cargarLugar(S.sel[S.li]);
    },
    dominio: dom => {
      const inp = document.getElementById('d_email'), usuario = S.datos.email.trim().split('@')[0];
      if (!usuario) { inp.focus(); return toast('Primero escribe la parte de tu correo que va antes de la @.'); }
      S.datos.email = `${usuario}@${dom}`; S.emailSug = null; delete S.errores.email;
      inp.value = S.datos.email; inp.removeAttribute('aria-invalid');
      const err = document.getElementById('e_email'); if (err) err.remove();
      document.getElementById('emailSug').innerHTML = '';
    },
    usarSug: () => { S.datos.email = S.emailSug; S.emailRevisado = S.emailSug; S.emailSug = null; render(); toast('Listo, corregimos tu correo.'); },
    ignorarSug: () => { S.emailRevisado = S.datos.email.trim(); S.emailSug = null; render(); },
    opt: arg => {
      const [g, v] = arg.split(':');
      const key = S.view === 'mapa' ? 'consulta_' + S.mapaEd : S.sel[S.li], L = lugarDe(key);
      if (g === 'zona') { verZona(L, L.zonas[Number(v)].nombre); return render(); }
      if (g === 'dia') L.dia = v; if (g === 'tam') L.tam = v; if (g === 'comp') L.comp = v === 'si';
      if (L.tam === 'chico' || L.dia !== 'ambos') L.comp = false;
      corregirOpciones(L);
      if (S.view === 'mapa') cargarMapaConsulta(); else cargarMapa(key);
    },
    mesa: n => { const L = lugarDe(S.sel[S.li]); L.mesa = String(L.mesa) === String(n) ? null : String(n); render(); },
    verMesa: n => modalMesa(n),
    apartar: () => conEspera('Apartando tu mesa', apartar),
    archivo: (k, el) => {
      const file = el.files && el.files[0];
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) { el.value = ''; return toast('El archivo pesa más de 10 MB. Elige otro.'); }
      if (!/^image\//.test(file.type) && !/pdf$/i.test(file.type) && !/\.pdf$/i.test(file.name)) { el.value = ''; return toast('Sube una imagen (JPG, PNG) o un PDF.'); }
      const antes = S.archivos[k]; if (antes && antes.preview) URL.revokeObjectURL(antes.preview);
      const entry = { file, preview: /^image\//.test(file.type) ? URL.createObjectURL(file) : null };
      S.archivos[k] = entry;
      render();
    },
    enviarPago: () => {
      S.montoErr = {};
      slotsPago().forEach((s, k) => { const e = errorMonto(k); if (e) S.montoErr[k] = e; });
      const mal = Object.keys(S.montoErr)[0];
      if (mal != null) { render(); const x = document.getElementById('monto_' + mal); if (x) x.focus(); return; }
      conEspera('Enviando tu comprobante', enviarPago);
    },
    copiar: (k, el) => copiar(k, el),
    pagarRegistro: uid => conEspera('Cargando los datos de pago', async () => {
      const r = S.h.registros.find(x => x.uid === uid); if (!r) return;
      const pagado = r.pagos.reduce((a, p) => a + Number(p.monto || 0), 0), anticipo = Math.ceil(r.total * r.anticipoPct / 100);
      const tipo = pagado < anticipo ? 'anticipo' : 'liquidacion';
      const monto = tipo === 'anticipo' ? anticipo - pagado : r.total - pagado;
      await prepararPago([{ ed: r.edicion, uid: r.uid, mesa: r.mesa, total: r.total, pct: r.anticipoPct, pagado: tipo === 'anticipo' ? pagado : 0, yaPagado: pagado, monto, tipo, tam: r.tamano, comp: r.compartida === 'si', dia: r.dias, zona: r.zona }], 'liquidacion');
    }),
    pedirTercera: ed => modalTercera(ed),
    enviarTercera: ed => conEspera('Enviando tu solicitud', async () => {
      S.busy = 'tercera'; modalTercera(ed);
      let res;
      try { res = await api.solicitarTerceraEdicion(S.pass, ed); } catch (e) { console.error('[solicitarTercera]', e); res = null; }
      S.busy = ''; modal(null);
      const mes = esc(getEd(ed).mes), aviso = (t, p) => modal(`<h3 id="mTitle">${t}</h3><p>${p}</p>
          <div class="actions"><button class="btn y block" type="button" data-act="cerrarModal">Entendido</button></div>`);
      if (res && res.ok) {
        await refrescarHomie(); render();
        if (res.estado === 'aprobada') return aviso(`Solicitud aprobada · ${mes}`, 'Ya puedes elegir esta edición con tu misma contraseña.');
        if (res.estado === 'rechazada') return aviso(mes, `Por ahora no hay lugar en ${mes}.`);
        return aviso(`Solicitud enviada · ${mes}`, TXT_ESPERA);
      }
      const msg = esc((res && res.mensaje) || 'No pudimos enviar tu solicitud. Intenta de nuevo.');
      switch (res && res.error) {
        case 'CONTRASENA': salir(); S.err = res.mensaje || 'No reconocemos tu contraseña.'; return render();
        case 'EDICION': case 'EDICION_CERRADA':
          try { S.eds = await api.getEdiciones(); } catch (e) { console.error('[getEdiciones]', e); }
          await refrescarHomie(); render(); return aviso(mes, msg);
        case 'YA_REGISTRADO': case 'NO_NECESITA_SOLICITUD':
          await refrescarHomie(); render(); return aviso(mes, msg);
        default: return toast((res && res.mensaje) || 'No pudimos enviar tu solicitud. Intenta de nuevo.');
      }
    }),
    verMapa: ed => { S.mapaEd = ed; go('mapa'); cargarLugarConsulta(); },
    cerrarModal: (_, el, ev) => { if (!el.classList.contains('modal-bg') || ev.target === el) modal(null); }
  };

  async function cargarLugarConsulta() {
    const key = 'consulta_' + S.mapaEd, L = lugarDe(key), ed = S.mapaEd, cat = S.h.grupo;
    L.cargando = true; render();
    try {
      if (porZonas(getEd(ed))) { ponerZonas(L, await api.getZonas(ed, cat)); L.cargando = false; return render(); }
      const [disp, cupos, cfg] = await Promise.all([api.getDisponibles(ed, cat), api.getCupos(ed), configDe(ed)]);
      L.disp = disp; L.cupos = cupos; L.sizes = (cfg && cfg.sizes) || []; corregirOpciones(L);
      L.mapa = await api.getMapa(ed, cat, L.tam, L.comp, L.dia);
    } catch (e) { console.error('[cargarLugarConsulta]', e); }
    L.cargando = false; render();
  }
  async function cargarMapaConsulta() {
    const key = 'consulta_' + S.mapaEd, L = lugarDe(key);
    L.cargandoMapa = true; render();
    try { L.mapa = await api.getMapa(S.mapaEd, S.h.grupo, L.tam, L.comp, L.dia); } catch (e) { console.error(e); }
    L.cargandoMapa = false; render();
  }

  document.addEventListener('click', ev => {
    if (esperando) { ev.preventDefault(); return; }
    const el = ev.target.closest('[data-act]');
    if (!el || el.matches('input[type="checkbox"], input[type="file"]')) return;
    if (el.getAttribute('aria-disabled') === 'true') return;
    const fn = ACT[el.dataset.act];
    if (!fn) return;
    if (el.tagName === 'A') return; // enlaces normales (Instagram)
    if (el.dataset.act !== 'cerrarModal') ev.preventDefault();
    fn(el.dataset.arg, el, ev);
  });
  document.addEventListener('change', ev => {
    const el = ev.target;
    if (el.matches('input[type="checkbox"][data-act], input[type="file"][data-act]')) ACT[el.dataset.act](el.dataset.arg, el, ev);
  });
  document.addEventListener('input', ev => {
    const f = ev.target.dataset && ev.target.dataset.field;
    if (!f) return;
    if (f === 'pass') { S.pass = ev.target.value; return; }
    if (f.startsWith('monto.')) {
      const k = f.slice(6); S.montos[k] = ev.target.value;
      if (S.montoErr[k]) { delete S.montoErr[k]; ev.target.removeAttribute('aria-invalid'); const e = document.getElementById('e_monto_' + k); if (e) e.remove(); }
      return;
    }
    if (f.startsWith('datos.')) {
      const k = f.slice(6); S.datos[k] = ev.target.value;
      if (S.errores[k]) { delete S.errores[k]; ev.target.removeAttribute('aria-invalid'); const e = document.getElementById('e_' + k); if (e) e.remove(); }
      if (k === 'email' && S.emailSug) { S.emailSug = null; document.getElementById('emailSug').innerHTML = ''; }
    }
  });
  document.addEventListener('focusout', ev => { if (ev.target.id === 'd_email') revisarCorreo(); });
  document.addEventListener('keydown', ev => {
    if (ev.key === 'Enter' && ev.target.id === 'pw') { ev.preventDefault(); if (!esperando) ACT.entrar(); }
    if (ev.key === 'Escape' && !esperando && document.querySelector('.modal-bg')) modal(null);
  });

  (async function init() {
    $app.innerHTML = `<div class="card empty" style="padding:40px">${spin} Cargando…</div>`;
    await cargarEdiciones();
    render();
  })();
})();
