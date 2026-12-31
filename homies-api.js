(function () {
  'use strict';

  const MSG_RED = 'No pudimos conectarnos. Revisa tu internet e intenta de nuevo.';

  function crearAdaptadorRemoto(cfg) {
    const urls = {}; // id de edición → url de su script (llega en getEdiciones)

    function urlSegura(url, nombre) {
      const u = String(url || '').trim();
      if (!u) throw new Error(`Falta la URL de ${nombre}`);
      if (cfg.SCRIPT_URL_ACTUAL && u === String(cfg.SCRIPT_URL_ACTUAL).trim()) {
        throw new Error('Bloqueado: no se usa el script en vivo de Casa ÖKO desde esta página.');
      }
      if (!/^https:\/\//i.test(u)) throw new Error(`La URL de ${nombre} no es https`);
      return u;
    }
    const urlIntegracion = () => urlSegura(cfg.INTEGRACION, 'INTEGRACION');
    const urlEdicion = ed => urlSegura(urls[ed], 'la edición ' + ed);

    async function leerJson(res) {
      const txt = await res.text();
      try { return JSON.parse(txt); } catch (e) { throw new Error('El servidor no respondió JSON (HTTP ' + res.status + ')'); }
    }
    async function get(url, action, params = {}) {
      const u = new URL(url);
      u.searchParams.set('action', action);
      Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, String(v)));
      return leerJson(await fetch(u.toString(), { redirect: 'follow' }));
    }
    async function post(url, action, body = {}) {
      return leerJson(await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(Object.assign({ action }, body)), redirect: 'follow' }));
    }
    const lectura = (fn, esperado) => async (...a) => {
      const r = await fn(...a);
      const falla = r == null || (typeof r === 'object' && !Array.isArray(r) && (r.ok === false || ('error' in r && !('ok' in r))));
      if (falla || (esperado === 'lista' && !Array.isArray(r))) throw new Error((r && (r.mensaje || r.error)) || 'Respuesta vacía');
      return r;
    };
    const escritura = fn => async (...a) => {
      try { const r = await fn(...a); return r && typeof r === 'object' ? r : { ok: false, error: 'TEMPORAL', mensaje: MSG_RED }; }
      catch (e) { console.error('[okoApi]', e); return { ok: false, error: 'RED', mensaje: MSG_RED }; }
    };

    return {
      modo: 'remoto',

      getEdiciones: lectura(async () => {
        const eds = await get(urlIntegracion(), 'getEdiciones');
        if (!Array.isArray(eds)) return eds;
        return eds.filter(e => {
          try { urls[e.id] = urlSegura(e.url, 'la edición ' + e.id); return true; }
          catch (err) { console.error('[getEdiciones]', e.id, err.message); return false; }
        }).map(e => { const c = Object.assign({}, e); delete c.url; return c; });
      }, 'lista'),
      verificarContrasena:     escritura(pass       => get(urlIntegracion(), 'verificarContrasena', { pass })),
      consultarRegistro:       escritura(pass       => get(urlIntegracion(), 'consultarRegistro', { pass })),
      solicitarTerceraEdicion: escritura((pass, ed) => post(urlIntegracion(), 'solicitarTerceraEdicion', { pass, edicion: ed })),

      getConfig:      lectura(ed => get(urlEdicion(ed), 'getConfig')),
      getReglamento:  lectura(ed => get(urlEdicion(ed), 'getReglamento'), 'lista'),
      getDisponibles: lectura((ed, categoria) => get(urlEdicion(ed), 'getDisponibles', { categoria })),
      getLugares:     lectura((ed, categoria, tamano, compartida, dia) => get(urlEdicion(ed), 'getLugares', { categoria, tamano, compartida: String(!!compartida), dia }), 'lista'),
      getMapa:        lectura((ed, categoria, tamano, compartida, dia) => get(urlEdicion(ed), 'getMapa', { categoria, tamano, compartida: String(!!compartida), dia }), 'lista'),
      getZonas:       lectura((ed, categoria) => get(urlEdicion(ed), 'getZonas', { categoria })),
      getPrecio:      (ed, dia, tipo, compartida) => get(urlEdicion(ed), 'getPrecio', { dia, tipo, compartida: String(!!compartida) }),
      getCupos:       lectura(ed => get(urlEdicion(ed), 'getCupos')),
      guardarRegistro:    escritura((ed, form) => post(urlEdicion(ed), 'guardarRegistro', { form })),
      guardarComprobante: escritura((ed, uid, base64, filename, mimeType, marca, lugar, monto, montoTotal) =>
                            post(urlEdicion(ed), 'guardarComprobante', { uid, base64, filename, mimeType, marca, lugar, monto, montoTotal })),
      enviarConfirmacion: escritura((ed, uid) => post(urlEdicion(ed), 'enviarConfirmacion', { uid }))
    };
  }

  const cfg = window.CASA_OKO_CONFIG || {};
  const demo = window.CASA_OKO_DEMO && window.CASA_OKO_DEMO.adapter;
  const MODO = String(cfg.INTEGRACION || '').trim() ? 'remoto' : 'demo';

  window.okoApi = MODO === 'demo' ? demo : crearAdaptadorRemoto(cfg);
  window.okoApiModo = MODO;
})();
