// ==UserScript==
// @name         Asistente FUESMEN -> Hospital Italiano
// @namespace    fuesmen.local
// @version      7.48
// @description  Asistente multiusuario: login Supabase, worklist y coordinacion (lock al cargar) en la nube. Muestra el N de turno de FUESMEN al lado de cada pedido y lo carga en "Numero de informe". v7: automatizacion SIN TURNO (busca DNI +-3 dias en FUESMEN y anula en Italiano con confirmacion en lote). v7.7: cache local de worklist => la info propia (turnos/badges/contadores) aparece al instante en cada recarga; refresca en segundo plano y repinta solo si cambio. v7.8: el N de pedido aparece en todas las filas (incluidas las sin turno). v7.9: en la grilla de FUESMEN el N° Ref aparece en TODAS las filas del turno (antes solo en la primera) y el badge se renombra a "N° Ref". v7.10: la anulacion SIN TURNO ahora sobrevive las recargas (cola en localStorage), procesa en tandas de 20 con confirmacion entre tandas y boton PARAR; ya no se marca anulado si no se encontro el boton baja(). v7.11: tras cada accion la vista vuelve al tope (el postback de GeneXus saltaba al fondo); se cancela si el usuario scrollea y se respeta la carga en lote. v7.26: boton copiar N Turno en grilla FUESMEN (HIS). v7.28: boton "Otorgar turno" en pendientes -> Vista Semanal + precarga Servicio+Estudio + overlay. v7.29: lee matricula y O.S. del detalle; DNI y matricula clickeables. v7.30: internados autocompleta Aseguradora=FINAMED SA y Cuenta=O.S. v7.31 FIX: cartel en localStorage (todas las pestanas) + no pisa el mensaje de exito. v7.32: cartel arrastrable; Nuevo Turno autocompleta Inst.Derivante=H ITALIANO y marca INT si internado. v7.33: el radio INT es _VMTIPOTURNO value=2 (los radios no tienen label ni id). v7.46: boton PLAY HIS: para los pedidos sin turno busca el DNI en el HIS y carga el N de turno como informe si N Referencia == N pedido, DNI coincide, turno unico y REA. v7.47: el boton se llama PLAY y procesa del ultimo (mas antiguo) al primero. v7.48: los salteados quedan en Pendiente revisar; si refhi no pinta en un turno H ITAL/PAMI frena; hora 24h.
// @updateURL    https://raw.githubusercontent.com/santipitre/fuesmen-italiano/main/fuesmen-italiano.user.js
// @downloadURL  https://raw.githubusercontent.com/santipitre/fuesmen-italiano/main/fuesmen-italiano.user.js
// @match        http://hitalianomza.no-ip.org:9000/*
// @match        https://hitalianomza.no-ip.org:9000/*
// @match        http://his.fuesmen.edu.ar:8180/*
// @grant        GM_xmlhttpRequest
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_deleteValue
// @connect      kjwsruebchhhrqwicdfx.supabase.co
// @connect      raw.githubusercontent.com
// @connect      localhost
// @connect      127.0.0.1
// @run-at       document-end
// ==/UserScript==
(function () {
  'use strict';
  var SB_URL = 'https://kjwsruebchhhrqwicdfx.supabase.co';
  var SB_KEY = 'sb_publishable_VVVtZ9H7Lz3PnOBqgNibKA_b4Uxg6G9';
  var RAW_URL='https://raw.githubusercontent.com/santipitre/fuesmen-italiano/main/fuesmen-italiano.user.js';
  var SCRIPT_VER=(typeof GM_info!=='undefined' && GM_info.script && GM_info.script.version) || '0';
  var LATEST_VER=null;
  function verCmp(a,b){ a=(''+a).split('.').map(Number); b=(''+b).split('.').map(Number); for(var i=0;i<Math.max(a.length,b.length);i++){ var x=a[i]||0,y=b[i]||0; if(x!==y) return x<y?-1:1; } return 0; }
  function fmParseVer(txt){ var i=txt.indexOf('@version'); if(i<0) return null; var rest=txt.slice(i+8, i+30); var vv=''; for(var k=0;k<rest.length;k++){ var ch=rest[k]; if((ch>='0'&&ch<='9')||ch==='.'){ vv+=ch; } else if(vv){ break; } } return vv||null; }
  function openUpdate(){ try{ window.open(RAW_URL,'_blank'); }catch(e){} }
  function showUpdateBar(ver){
    if(document.getElementById('fm-upd')) return;
    var bar=document.createElement('div'); bar.id='fm-upd';
    bar.style.cssText='position:fixed;top:0;left:0;right:0;z-index:100002;background:#d1242f;color:#fff;font:800 15px Segoe UI,sans-serif;padding:12px 16px;display:flex;align-items:center;justify-content:center;gap:14px;flex-wrap:wrap;box-shadow:0 2px 12px rgba(0,0,0,.4)';
    var tx=document.createElement('span'); tx.textContent='⚠ Asistente FUESMEN: hay una versión nueva (v'+ver+'). Tenés que actualizar.';
    var b=document.createElement('button'); b.textContent='ACTUALIZAR AHORA';
    b.style.cssText='font:800 14px Segoe UI;color:#d1242f;background:#fff;border:0;padding:8px 18px;border-radius:8px;cursor:pointer';
    b.onclick=openUpdate;
    var hint=document.createElement('span'); hint.style.cssText='font:600 12px Segoe UI;opacity:.92'; hint.textContent='(Apretá Actualizar, confirmá en Tampermonkey y recargá la página)';
    bar.appendChild(tx); bar.appendChild(b); bar.appendChild(hint);
    document.body.appendChild(bar);
    setInterval(function(){ if(!document.getElementById('fm-upd')) document.body.appendChild(bar); }, 5000);
  }
  function markLoginOutdated(ver){
    var ov=document.getElementById('fm-login'); if(!ov) return;
    var box=ov.firstChild; if(!box || box.querySelector('.fm-upd-note')) return;
    var note=document.createElement('div'); note.className='fm-upd-note';
    note.style.cssText='background:#fff0f0;border:2px solid #d1242f;border-radius:8px;padding:10px;margin-bottom:12px';
    var t=document.createElement('div'); t.style.cssText='font:800 13px Segoe UI;color:#d1242f;margin-bottom:6px'; t.textContent='⚠ Hay una versión nueva (v'+ver+'). Actualizá antes de entrar.';
    var b=document.createElement('button'); b.textContent='Actualizar ahora'; b.style.cssText='width:100%;font:700 13px Segoe UI;color:#fff;background:#d1242f;border:0;padding:9px;border-radius:8px;cursor:pointer'; b.onclick=openUpdate;
    note.appendChild(t); note.appendChild(b); box.insertBefore(note, box.firstChild);
  }
  var LAST_VCHECK=0;
  function checkVersion(){
    if(document.getElementById('fm-upd')) return;
    LAST_VCHECK=Date.now();
    try{
      GM_xmlhttpRequest({ method:'GET', url:RAW_URL+'?cb='+Date.now(), headers:{'Range':'bytes=0-400','Cache-Control':'no-cache'},
        onload:function(r){ var ver=fmParseVer(r.responseText||''); if(!ver) return; LATEST_VER=ver;
          if(verCmp(SCRIPT_VER,LATEST_VER)<0){ showUpdateBar(LATEST_VER); markLoginOutdated(LATEST_VER); } },
        onerror:function(){} });
    }catch(e){}
  }
  var STOP = ['DE','DEL','LA','EL','LOS','LAS','CON','SIN','POR','Y','O','A','EXP','EXPOSICION',
              'PRIMERA','SEGUNDA','OTROS','OTRO','OTRAS','REGIONES','ORGANOS','SIMPLE'];
  // Sinonimos: A y B nombran distinto el mismo estudio. Canonizamos antes de comparar.
  var SYN = { TELERX:'TELERRADIOGRAFIA', TELERADIOGRAFIA:'TELERRADIOGRAFIA', TELERAD:'TELERRADIOGRAFIA',
    RX:'RADIOGRAFIA', RADIOLOGIA:'RADIOGRAFIA', ECO:'ECOGRAFIA', ECODOPPLER:'ECOGRAFIA', DOPPLER:'ECOGRAFIA',
    DOPP:'ECOGRAFIA', DUPLEX:'ECOGRAFIA', TC:'TOMOGRAFIA', TAC:'TOMOGRAFIA', HELICOIDAL:'TOMOGRAFIA',
    RMN:'RESONANCIA', RM:'RESONANCIA', RNM:'RESONANCIA', TX:'TORAX' };

  // ---- utilidades ----
  function norm(s){ return (s||'').toString().toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Z0-9 ]/g,' ').replace(/\s+/g,' ').trim(); }
  function tokens(s){ return norm(s).split(' ').map(function(t){ return SYN[t]||t; }).filter(function(t){ return t.length>=3 && STOP.indexOf(t)<0 && !/^[0-9]+$/.test(t); }); }
  function score(a,b){ var A=tokens(a),B=tokens(b); if(!A.length||!B.length) return 0; var sa={}; A.forEach(function(t){sa[t]=1;}); var sb={}; B.forEach(function(t){sb[t]=1;}); var i=0; Object.keys(sa).forEach(function(t){ if(sb[t]) i++; }); var u={}; A.concat(B).forEach(function(t){u[t]=1;}); return i/Object.keys(u).length; }
  function onlyDigits(s){ return (s||'').replace(/[^0-9]/g,''); }
  function btnCss(c){ return 'font:600 12px Segoe UI;color:#fff;background:'+c+';border:0;padding:3px 10px;border-radius:6px;cursor:pointer;margin-left:4px'; }
  function toast(msg,color){ var d=document.createElement('div'); d.textContent=msg; d.style.cssText='position:fixed;z-index:99999;right:18px;bottom:18px;max-width:380px;background:'+(color||'#0969da')+';color:#fff;padding:12px 16px;border-radius:8px;font:600 14px Segoe UI,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.3)'; document.body.appendChild(d); setTimeout(function(){ d.style.transition='opacity .5s'; d.style.opacity='0'; setTimeout(function(){d.remove();},500); },4500); }

  // ====== SUPABASE: sesion / auth / datos ======
  function sbGetSession(){ try { return JSON.parse(GM_getValue('fuesmen_session','null')); } catch(e){ return null; } }
  function sbSetSession(s){ try { GM_setValue('fuesmen_session', JSON.stringify(s)); } catch(e){} }
  function sbClearSession(){ try { GM_deleteValue('fuesmen_session'); } catch(e){} }
  // ---- Cache local de la worklist (pintado instantaneo en cada recarga) ----
  var WL_HARD_MS = 24*60*60*1000; // mas vieja que esto: ignorar y esperar la red
  var WL_SOFT_MS = 8*60*1000;     // dentro de esta ventana: usar cache, NO ir a la red (ahorra egress)
  function wlCacheGet(){ try{ var o=JSON.parse(GM_getValue('fuesmen_wl_cache','null')); if(!o||!o.list||!o.list.length) return null; if((Date.now()-(o.t||0))>WL_HARD_MS) return null; return o; }catch(e){ return null; } }
  function wlCacheSet(list,sig,ver){ try{ GM_setValue('fuesmen_wl_cache', JSON.stringify({t:Date.now(),sig:sig,ver:(ver===undefined?null:ver),list:list})); }catch(e){} }
  function wlSig(list){ var s=0; for(var i=0;i<list.length;i++){ var w=list[i]; var str=(w.TurnoN||'')+'|'+(w.DNI||''); for(var k=0;k<str.length;k++){ s=(s*31+str.charCodeAt(k))>>>0; } } return list.length+':'+s; }
  // Quita todo lo inyectado por annotate/applyCargas/markRevisar para poder repintar limpio.
  function clearAnnotations(){
    ['.fm-panel','.fm-dni','.fm-dni-nomatch','.fm-dia','.fm-pedido','.fm-carga','.fm-rev-badge'].forEach(function(sel){
      [].slice.call(document.querySelectorAll(sel)).forEach(function(n){ try{ n.remove(); }catch(e){} });
    });
    [].slice.call(document.querySelectorAll('tr')).forEach(function(r){
      if(r.dataset && r.dataset.fmRev){ r.dataset.fmRev=''; try{ r.style.outline=''; }catch(e){}
        [].slice.call(r.children).forEach(function(c){ if(c.tagName==='TD') c.style.backgroundColor=''; }); }
    });
    [].slice.call(document.querySelectorAll('[onclick*="informe("]')).forEach(function(a){ if(a.dataset) a.dataset.fmDone=''; });
  }
  function sbEmail(){ var s=sbGetSession(); return s ? s.email : ''; }
  function sbReq(method, path, token, body, ok, fail){
    var headers = { 'apikey': SB_KEY, 'Content-Type':'application/json' };
    if (token) headers['Authorization'] = 'Bearer ' + token;
    GM_xmlhttpRequest({ method:method, url:SB_URL+path, headers:headers,
      data: body ? JSON.stringify(body) : null,
      onload:function(r){ var d=null; try{ d = r.responseText ? JSON.parse(r.responseText) : null; }catch(e){}
        if (r.status>=200 && r.status<300) { ok && ok(d,r); } else { fail && fail(d,r); } },
      onerror:function(e){ fail && fail(null,e); } });
  }
  function sbLogin(email, password, ok, fail){
    sbReq('POST','/auth/v1/token?grant_type=password', null, { email:email, password:password },
      function(d){ if(d && d.access_token){ sbSetSession({ access_token:d.access_token, refresh_token:d.refresh_token, expires_at:(Date.now()/1000)+(d.expires_in||3600), email:(d.user&&d.user.email)||email }); ok && ok(); } else { fail && fail(d); } },
      function(d){ fail && fail(d); });
  }
  function sbWithToken(cb){
    var s = sbGetSession();
    if (!s){ cb(null); return; }
    if (s.expires_at && (Date.now()/1000) < (s.expires_at - 60)){ cb(s.access_token); return; }
    sbReq('POST','/auth/v1/token?grant_type=refresh_token', null, { refresh_token:s.refresh_token },
      function(d){ if(d && d.access_token){ s.access_token=d.access_token; s.refresh_token=d.refresh_token||s.refresh_token; s.expires_at=(Date.now()/1000)+(d.expires_in||3600); sbSetSession(s); cb(s.access_token); } else { sbClearSession(); cb(null); } },
      function(){ sbClearSession(); cb(null); });
  }
  function mapWl(w){ return { TurnoN:w.turno_n, DNI:w.dni, Fecha:w.fecha||'', Practicas:w.practicas||'', Alerta:(w.alerta?'SI':''), Aseguradora:w.aseguradora||'', Cuenta:w.cuenta||'', PedidoMed:w.pedido_med||'', Revisar:'' }; }
  function sbFetchWorklist(cb){
    sbWithToken(function(t){ if(!t){ cb(null); return; }
      var out=[], page=0, size=1000;
      // Filtro por fecha: solo turnos de los ultimos 30 dias (la columna fecha es
      // 'YYYY-MM-DD' segun Parse-SystemA.ps1/ConvertTo-FechaStr, ordenable). Reduce egress.
      var _d=new Date(); _d.setDate(_d.getDate()-30);
      var _fechaDesde=_d.toISOString().slice(0,10);   // YYYY-MM-DD
      function next(){
        var from=page*size, to=from+size-1;
        GM_xmlhttpRequest({ method:'GET', url:SB_URL+'/rest/v1/fuesmen_worklist?select=turno_n,pedido_med,dni,practicas,fecha,alerta,aseguradora,cuenta&fecha=gte.'+_fechaDesde,
          headers:{ 'apikey':SB_KEY, 'Authorization':'Bearer '+t, 'Range-Unit':'items', 'Range':from+'-'+to },
          onload:function(r){ var d=[]; try{ d=JSON.parse(r.responseText)||[]; }catch(e){}
            out=out.concat(d);
            if (d.length===size){ page++; next(); } else { cb(out.map(mapWl)); } },
          onerror:function(){ cb(out.length?out.map(mapWl):null); } });
      }
      next();
    });
  }
  // ---- v7.21: chequeo liviano de cambios. Lee solo worklist_meta.version (bytes) y baja
  // la worklist completa SOLO si la version del server cambio. Un postback ya no re-descarga 5MB.
  function sbFetchWorklistMeta(cb){
    sbWithToken(function(t){ if(!t){ cb(null); return; }
      GM_xmlhttpRequest({ method:'GET', url:SB_URL+'/rest/v1/worklist_meta?select=version&id=eq.1',
        headers:{ 'apikey':SB_KEY, 'Authorization':'Bearer '+t },
        onload:function(r){ var v=null; try{ var a=JSON.parse(r.responseText)||[]; if(a.length) v=a[0].version; }catch(e){} cb(v); },
        onerror:function(){ cb(null); } });
    });
  }
  function sbFetchWorklistIfChanged(onNew){
    var c=wlCacheGet();
    sbFetchWorklistMeta(function(ver){
      if(c && c.list && c.list.length && ver!=null && String(c.ver)===String(ver)){ wlCacheSet(c.list, c.sig, ver); return; }
      sbFetchWorklist(function(list){ if(list){ wlCacheSet(list, wlSig(list), ver); onNew(list); } });
    });
  }
  var USERNAMES={};
  var USR_TTL_MS = 24*60*60*1000;   // cache de usuarios por 1 dia (ahorra egress)
  function sbFetchUsuarios(cb){
    try{
      var co=JSON.parse(GM_getValue('fuesmen_usuarios_cache','null'));
      if(co && co.map && (Date.now()-(co.t||0)) < USR_TTL_MS){
        USERNAMES=co.map; cb&&cb(); return;
      }
    }catch(e){}
    sbWithToken(function(t){ if(!t){ cb&&cb(); return; }
      sbReq('GET','/rest/v1/fuesmen_usuarios?select=email,nombre', t, null,
        function(d){ (d||[]).forEach(function(u){ USERNAMES[u.email]=u.nombre; });
          try{ GM_setValue('fuesmen_usuarios_cache', JSON.stringify({t:Date.now(), map:USERNAMES})); }catch(e){}
          cb&&cb(); },
        function(){ cb&&cb(); }); });
  }
  function shortName(email){ return USERNAMES[email] || (email||'').split('@')[0] || 'otro'; }

  // ---- Coordinacion (lock) ----
  var CARGAS={};
  function sbFetchCargas(cb){
    sbWithToken(function(t){ if(!t){ cb&&cb(); return; }
      sbReq('GET','/rest/v1/fuesmen_cargas?select=pedido_id,turno_n,estado,usuario_email,updated_at', t, null,
        function(d){ var m={}; (d||[]).forEach(function(c){ m[String(c.pedido_id)]=c; }); CARGAS=m; cb&&cb(); },
        function(){ cb&&cb(); }); });
  }
  function cargaUpsert(pedidoId, turnoN, estado){
    if(!pedidoId) return;
    sbWithToken(function(t){ if(!t) return;
      var row={ pedido_id:String(pedidoId), turno_n:String(turnoN||''), estado:estado, usuario_email:sbEmail(), updated_at:new Date().toISOString() };
      GM_xmlhttpRequest({ method:'POST', url:SB_URL+'/rest/v1/fuesmen_cargas',
        headers:{ 'apikey':SB_KEY, 'Authorization':'Bearer '+t, 'Content-Type':'application/json', 'Prefer':'resolution=merge-duplicates' },
        data:JSON.stringify([row]),
        onload:function(){ CARGAS[String(pedidoId)]=row; },
        onerror:function(){} });
    });
  }
  function cargaEstado(pedidoId){
    var c=CARGAS[String(pedidoId)]; if(!c) return {k:'free'};
    if(c.estado==='cargado') return {k:'done', email:c.usuario_email};
    if(c.usuario_email===sbEmail()) return {k:'mine'};
    var age=(Date.now()-new Date(c.updated_at).getTime())/60000;
    if(age>30) return {k:'free'};
    return {k:'locked', email:c.usuario_email};
  }

  // ---- MODO 2: pantalla "Carga informe" ----
  function findGuardar(){
    return [].slice.call(document.querySelectorAll('button,input[type=submit],input[type=button]'))
      .filter(function(b){ return /guardar/i.test(b.textContent||b.value||''); })[0];
  }
  function fillMode(input){
    var turno=sessionStorage.getItem('fuesmen_turno'); var meta=sessionStorage.getItem('fuesmen_meta')||'';
    var auto=sessionStorage.getItem('fuesmen_autosave')==='1';
    var pid=sessionStorage.getItem('fuesmen_pedidoid')||''; var tn=sessionStorage.getItem('fuesmen_turno_n')||turno;
    if(!turno){
      // v7.46 PLAY: si volvimos a esta pantalla despues de Guardar, seguir en la lista.
      var pc=playActive()?playGet('fm_play_cur',null):null;
      if(pc && pc.phase==='saving'){ setTimeout(function(){ location.href='/main/pedido-medico-grupo.php'; }, 1500); return; }
      toast('Asistente activo. Volve a la lista y apreta Cargar en un pedido.','#57606a'); return;
    }
    var expect=sessionStorage.getItem('fm_play_expect');
    if(expect){
      var hid=document.querySelector('input[name="id_pedido_medico"]');
      var real=hid?String(hid.value||'').trim():((document.body.innerText||'').match(/ID de informe:\s*(\d+)/)||[])[1]||'';
      if(real!==expect){
        ['fuesmen_turno','fuesmen_meta','fuesmen_autosave','fuesmen_pedidoid','fuesmen_turno_n','fm_play_expect'].forEach(function(k){ sessionStorage.removeItem(k); });
        var pc2=playGet('fm_play_cur',null); if(pc2 && pc2.item) playLog(pc2.item,'error','La pantalla abrió el pedido '+(real||'?')+' en vez del '+expect+': NO se guardó', turno);
        try{ localStorage.removeItem('fm_play_cur'); }catch(e){}
        playStop('PLAY detenido: se abrió el pedido '+(real||'?')+' en vez del '+expect+'. No se guardó nada.','#d1242f');
        return;
      }
    }
    input.value=turno; input.dispatchEvent(new Event('input',{bubbles:true})); input.dispatchEvent(new Event('change',{bubbles:true}));
    input.style.cssText+=';outline:3px solid #2ea043;background:#eaffea';
    sessionStorage.removeItem('fuesmen_turno'); sessionStorage.removeItem('fuesmen_meta'); sessionStorage.removeItem('fuesmen_autosave');
    var g=findGuardar();
    if(g){ g.style.cssText+=';outline:3px solid #2ea043;box-shadow:0 0 0 4px #2ea04344'; g.scrollIntoView({block:'center'}); }
    if(g && auto){
      sessionStorage.setItem('fuesmen_justsaved','1');
      toast('N° '+turno+' pegado'+(meta?(' - '+meta):'')+'. Guardando…','#2ea043');
      setTimeout(function(){ g.click(); try{ if(g.form && g.form.requestSubmit) g.form.requestSubmit(g); }catch(e){} if(pid){ cargaUpsert(pid, tn, 'cargado'); sessionStorage.removeItem('fuesmen_pedidoid'); sessionStorage.removeItem('fuesmen_turno_n'); } }, 300);
    } else {
      if(pid){ cargaUpsert(pid, tn, 'cargado'); sessionStorage.removeItem('fuesmen_pedidoid'); sessionStorage.removeItem('fuesmen_turno_n'); }
      toast('N de turno '+turno+' pegado'+(meta?(' - '+meta):'')+(g?'. Revisa y apreta GUARDAR.':'. No encontre GUARDAR; apretalo vos.'),'#2ea043');
    }
  }

  var DONE={};
  function nextPendingGreen(){
    var arr=Object.keys(SIDE_REG).map(function(id){ return SIDE_REG[id]; })
      .filter(function(e){ return e.kind==='green' && !DONE[e.id]; })
      .sort(function(a,b){ return dkey(a.fecha)-dkey(b.fecha); });
    if(arr[0]) scrollToPedido(arr[0], true);
  }

  var SIDE_REG={};
  function dkey(s){ var m=(s||'').match(/(\d{2})\D(\d{2})\D(\d{4})/); return m ? (+m[3]*10000 + (+m[2])*100 + (+m[1])) : 99999999; }
  function liveRow(e){
    if(!e) return null;
    if(e.id){
      var all=document.querySelectorAll('[onclick*="informe('+e.id+')"]');
      for(var i=0;i<all.length;i++){ if(all[i].offsetParent!==null) return all[i].closest('tr')||pedidoRow(all[i]); }
      if(all[0]) return all[0].closest('tr')||pedidoRow(all[0]);
    }
    return (e.info && e.info.tr && document.body.contains(e.info.tr)) ? e.info.tr : null;
  }
  function flashRow(tr, outline, bg){
    if(!tr) return;
    var cells = (tr.tagName==='TR') ? [].slice.call(tr.children) : [tr];
    if(!cells.length) cells=[tr];
    cells.forEach(function(c){
      var ob=c.style.backgroundColor, ot=c.style.transition;
      c.style.transition='background-color .3s'; c.style.backgroundColor=bg;
      setTimeout(function(){ c.style.backgroundColor=ob||''; c.style.transition=ot||''; }, 1800);
    });
    try{ var oo=tr.style.outline; tr.style.outline='3px solid '+outline; setTimeout(function(){ tr.style.outline=oo||''; }, 1800); }catch(e){}
  }
  function scrollToPedido(e, flash){
    var tr=liveRow(e); if(!tr) return;
    tr.scrollIntoView({block:'center', behavior:'smooth'});
    if(flash) flashRow(tr, '#2ea043', '#caf5d6');
  }
  function scrollToDni(arr){
    if(!arr||!arr.length) return;
    var first=liveRow(arr[0]); if(first) first.scrollIntoView({block:'center', behavior:'smooth'});
    arr.forEach(function(e){ flashRow(liveRow(e), '#1f6feb', '#cfe0ff'); });
  }

  // ---- MODO 1: lista de pedidos ----
  var DNIMAP={};
  function buildIndex(list){ DNIMAP={}; list.forEach(function(w){ var dni=onlyDigits(w.DNI); if(!dni) return; if(!DNIMAP[dni]) DNIMAP[dni]=[]; DNIMAP[dni].push({ turno:String(w.TurnoN), fecha:w.Fecha||'', practicas:(w.Practicas||'').split('|').map(function(x){return x.trim();}).filter(Boolean), revisar:w.Revisar==='SI', alerta:w.Alerta==='SI', aseg:w.Aseguradora||'', cuenta:w.Cuenta||'' }); }); }
  function bestForRow(dni,estudioB){ var arr=DNIMAP[onlyDigits(dni)]||[]; var cands=arr.map(function(c){ var sc=0; c.practicas.forEach(function(p){ var s=score(estudioB,p); if(s>sc) sc=s; }); return {c:c,sc:sc}; }); cands.sort(function(a,b){ return b.sc-a.sc; }); return cands; }
  function parseRow(anchor){
    var tr=anchor.closest('tr'); if(!tr) return null;
    var txt=tr.innerText||tr.textContent||'';
    var mDni=txt.match(/DNI[-\s]?([0-9]{6,9})/);
    var mId=(anchor.getAttribute('onclick')||'').match(/informe\(([0-9]+)\)/);
    if(!mId){ var any=tr.querySelector('[onclick*="informe("]'); if(any) mId=(any.getAttribute('onclick')||'').match(/informe\(([0-9]+)\)/); }
    var mEst=txt.match(/[0-9]\s*-\s*[0-9]{4,6}\s+([^\n]+)/);
    var mFec=txt.match(/([0-9]{2}\/[0-9]{2}\/[0-9]{4})/);
    var mPac=txt.match(/DNI[-\s]?[0-9]{6,9}\s*\n?\s*([^\n]+)/);
    return { tr:tr, anchor:anchor, dni:mDni?mDni[1]:'', pedidoId:mId?mId[1]:'', estudio:mEst?mEst[1].trim():'', fechaPedido:mFec?mFec[1]:'', paciente:mPac?mPac[1].trim():'' };
  }
  function loadInforme(info,turno,metaTxt){
    var est=cargaEstado(info.pedidoId);
    if(est.k==='locked'){ toast('Ese pedido lo esta cargando '+shortName(est.email),'#9a6700'); return; }
    cargaUpsert(info.pedidoId, turno, 'en_curso');
    sessionStorage.setItem('fuesmen_turno',turno); sessionStorage.setItem('fuesmen_meta',metaTxt||'');
    sessionStorage.setItem('fuesmen_autosave','1');
    sessionStorage.setItem('fuesmen_pedidoid', info.pedidoId||'');
    sessionStorage.setItem('fuesmen_turno_n', String(turno));
    clickInforme(info);
  }

  // v7.22: el "Cargar" a veces no disparaba a la primera. Se clickeaba el ancla capturada
  // en annotate(), que queda detachada del DOM cuando la worklist se repinta (cache v7.7)
  // o tras un postback parcial de GeneXus. Fix: re-resolver el ancla VIVA por pedidoId al
  // momento del click y reintentar SOLO si la pagina no navego (si navego, el timeout muere
  // en el unload => sin doble submit).
  function clickInforme(info, attempt){
    attempt = attempt || 0;
    var a = null;
    if(info && info.pedidoId){
      var all = document.querySelectorAll('[onclick*="informe('+info.pedidoId+')"]');
      for(var i=0;i<all.length;i++){ if(all[i].offsetParent!==null){ a=all[i]; break; } }
      if(!a && all[0]) a=all[0];
    }
    if((!a || !document.body.contains(a)) && info) a=info.anchor;
    if(!a || !document.body.contains(a)){
      toast('No encontre el pedido en la lista. Recarga (F5) y proba de nuevo.','#d1242f');
      return;
    }
    a.click();
    if(info && info.pedidoId && attempt < 2){
      setTimeout(function(){
        if(!document.querySelector('#numero_informe') &&
           document.querySelector('[onclick*="informe('+info.pedidoId+')"]')){
          clickInforme(info, attempt+1);
        }
      }, 1500);
    }
  }
  // ===== CARGA EN LOTE de casos SEGUROS =====
  var SAFE_MAP={};
  function safeList(){ return Object.keys(SAFE_MAP).map(function(k){ return SAFE_MAP[k]; }); }
  var REFMAP={};
  function buildSafeIndex(list){
    REFMAP={};
    (list||[]).forEach(function(w){
      var ref=String(w.PedidoMed||''); if(!ref) return;
      if(!REFMAP[ref]) REFMAP[ref]={ turno:String(w.TurnoN), alerta:(w.Alerta==='SI'), meta:((w.Practicas||'').split('|')[0]||'').trim(), count:0 };
      REFMAP[ref].count++;
    });
  }
  function scanSafe(){
    SAFE_MAP={};
    [].slice.call(document.querySelectorAll('[onclick*="informe("]')).forEach(function(a){
      if(a.offsetParent===null) return;
      var tr=a.closest('tr'); if(!tr) return;
      var mId=(a.getAttribute('onclick')||'').match(/informe\((\d+)\)/); if(!mId) return;
      if(REVISAR[mId[1]]) return;
      var est=cargaEstado(mId[1]); if(est.k==='locked'||est.k==='done') return;
      var prtEl=tr.querySelector('[onclick*="prt("]'); var mPrt=prtEl?(prtEl.getAttribute('onclick')||'').match(/prt\((\d+)\)/):null; if(!mPrt) return;
      var ref=mPrt[1]; var r=REFMAP[ref]; if(!r || r.count!==1 || r.alerta) return;
      var txt=tr.innerText||'';
      var mDni=txt.match(/DNI[-\s]?(\d{6,9})/);
      var mPac=txt.match(/DNI[-\s]?[0-9]{6,9}\s*\n?\s*([^\n]+)/);
      var mFec=txt.match(/(\d{2}\/\d{2}\/\d{4})/);
      SAFE_MAP[mId[1]]={ pedidoId:mId[1], turno:r.turno, meta:r.meta, dni:mDni?mDni[1]:'', paciente:mPac?mPac[1].trim():'', pedido:ref, fecha:mFec?mFec[1]:'' };
    });
    updateSafeBtn();
  }
  function queueGet(){ try{ return JSON.parse(localStorage.getItem('fuesmen_queue')||'[]'); }catch(e){ return []; } }
  function queueActive(){ try{ return localStorage.getItem('fuesmen_queue_active')==='1'; }catch(e){ return false; } }
  function updateSafeBtn(){
    var b=document.getElementById('fm-b4'); if(!b) return;
    if(queueActive()){ b.textContent='⛔ Detener carga ('+queueGet().length+')'; b.style.background='#d1242f'; b.disabled=false; b.style.opacity='1'; return; }
    var n=safeList().length;
    b.textContent='✅ Cargar seguros ('+n+')';
    b.style.background=n?'#1a7f37':'#6e7781'; b.disabled=!n; b.style.opacity=n?'1':'.6';
  }
  function showSafeModal(){
    function fk(s){ var m=(s.fecha||'').match(/(\d{2})\/(\d{2})\/(\d{4})/); return m?(+m[3]*10000+ +m[2]*100+ +m[1]):99999999; }
    var list=safeList().sort(function(a,b){ return fk(a)-fk(b); });
    var old=document.getElementById('fm-modal'); if(old) old.remove();
    var ov=document.createElement('div'); ov.id='fm-modal';
    ov.style.cssText='position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;font-family:Segoe UI,sans-serif';
    ov.onclick=function(e){ if(e.target===ov) ov.remove(); };
    var box=document.createElement('div');
    box.style.cssText='background:#fff;max-width:580px;width:92%;max-height:82vh;display:flex;flex-direction:column;border-radius:12px;overflow:hidden;box-shadow:0 10px 40px rgba(0,0,0,.4)';
    var head=document.createElement('div'); head.style.cssText='background:#1a7f37;color:#fff;padding:12px 16px;font:800 15px Segoe UI;display:flex;justify-content:space-between;align-items:center';
    var ht=document.createElement('span'); ht.textContent='✅ Casos seguros para cargar ('+list.length+')'; head.appendChild(ht);
    var x=document.createElement('button'); x.textContent='✕'; x.style.cssText='background:transparent;border:0;color:#fff;font-size:18px;cursor:pointer'; x.onclick=function(){ ov.remove(); }; head.appendChild(x);
    var body=document.createElement('div'); body.style.cssText='overflow:auto;padding:10px 16px;flex:1';
    if(!list.length){ body.innerHTML='<div style="color:#57606a;font:500 13px Segoe UI;padding:10px">No hay casos seguros disponibles (libres, tramite completo, turno unico).</div>'; }
    else{
      var tbl=document.createElement('table'); tbl.style.cssText='width:100%;border-collapse:collapse;font:13px Segoe UI';
      var hr=document.createElement('tr'); hr.style.cssText='text-align:left;color:#57606a;border-bottom:2px solid #eee';
      hr.innerHTML='<th style="padding:4px">Fecha</th><th>DNI</th><th>Turno</th><th>Pedido N°</th>'; tbl.appendChild(hr);
      list.forEach(function(s){ var tr=document.createElement('tr'); tr.style.cssText='border-bottom:1px solid #f0f0f0';
        tr.innerHTML='<td style="padding:4px;color:#57606a">'+(s.fecha||'')+'</td><td>'+s.dni+'</td><td style="color:#0a5c28;font-weight:800">'+s.turno+'</td><td style="color:#1f6feb;font-weight:700">'+s.pedido+'</td>';
        tbl.appendChild(tr); });
      body.appendChild(tbl);
    }
    var foot=document.createElement('div'); foot.style.cssText='padding:12px 16px;border-top:1px solid #eee;display:flex;gap:10px;justify-content:flex-end;align-items:center';
    var warn=document.createElement('span'); warn.style.cssText='flex:1;font:600 11px Segoe UI;color:#9a6700'; warn.textContent='Carga y Guarda cada uno en secuencia.';
    var test=document.createElement('button'); test.textContent='🔍 Probar 3';
    test.style.cssText='font:800 13px Segoe UI;color:#1a7f37;background:#eafbf0;border:2px solid #1a7f37;padding:8px 13px;border-radius:9px;cursor:'+(list.length?'pointer':'default'); test.disabled=!list.length; if(!list.length) test.style.opacity='.6';
    test.onclick=function(){ ov.remove(); startBatch(list.slice(0,3)); };
    var go2=document.createElement('button'); go2.textContent='⚡ Cargar todos ('+list.length+')';
    go2.style.cssText='font:800 14px Segoe UI;color:#fff;background:'+(list.length?'#1a7f37':'#6e7781')+';border:0;padding:10px 18px;border-radius:9px;cursor:'+(list.length?'pointer':'default'); go2.disabled=!list.length;
    go2.onclick=function(){ ov.remove(); startBatch(list); };
    foot.appendChild(warn); foot.appendChild(test); foot.appendChild(go2);
    box.appendChild(head); box.appendChild(body); box.appendChild(foot); ov.appendChild(box); document.body.appendChild(ov);
  }
  function startBatch(list){
    if(!list||!list.length) return;
    var q=list.map(function(s){ return {pedidoId:s.pedidoId, turno:s.turno, meta:s.meta}; });
    try{ localStorage.setItem('fuesmen_queue', JSON.stringify(q)); localStorage.setItem('fuesmen_queue_active','1'); }catch(e){}
    updateSafeBtn();
    toast('Cargando '+q.length+' casos seguros…','#1a7f37');
    processQueue();
  }
  var QUEUE_TRIES=0;
  function processQueue(){
    if(!queueActive()) return;
    var q=queueGet();
    if(!q.length){ try{ localStorage.removeItem('fuesmen_queue_active'); }catch(e){} updateSafeBtn(); toast('✅ Carga en lote terminada.','#1a7f37'); return; }
    var item=q[0];
    var a=document.querySelector('[onclick*="informe('+item.pedidoId+')"]');
    if(!a){ if(QUEUE_TRIES++ < 20){ setTimeout(processQueue, 500); return; } q.shift(); try{ localStorage.setItem('fuesmen_queue', JSON.stringify(q)); }catch(e){} QUEUE_TRIES=0; setTimeout(processQueue, 300); return; }
    QUEUE_TRIES=0;
    q.shift(); try{ localStorage.setItem('fuesmen_queue', JSON.stringify(q)); }catch(e){}
    cargaUpsert(item.pedidoId, item.turno, 'en_curso');
    sessionStorage.setItem('fuesmen_turno', item.turno);
    sessionStorage.setItem('fuesmen_meta', item.meta||'');
    sessionStorage.setItem('fuesmen_autosave','1');
    sessionStorage.setItem('fuesmen_pedidoid', item.pedidoId||'');
    sessionStorage.setItem('fuesmen_turno_n', String(item.turno));
    toast('Lote: turno '+item.turno+' ('+q.length+' restantes)…','#1f6feb');
    a.click();
  }


  // ============================================================
  // ===== v7.46: PLAY HIS -> carga N de turno como informe =====
  //  Para los pedidos "sin turno" (no estan en la worklist): la
  //  ventana fuesmenHIS busca el DNI (+-3 dias) y espera el
  //  N Referencia que pone lumen-his-refhi (span.lumen-ref).
  //  Carga SOLO si: ref == N pedido, el DNI coincide, un unico
  //  turno y estado REA. Saltea "A revisar", ya cargados y los
  //  que no tienen ref. Puente: GM_setValue/GM_getValue (el HIS
  //  hace polling; asi no hace falta window.open sin gesto).
  // ============================================================
  var PLAY_ST_TIMEOUT=60000;
  function playActive(){ try{ return localStorage.getItem('fm_play_active')==='1'; }catch(e){ return false; } }
  function playGet(k,d){ try{ var v=JSON.parse(localStorage.getItem(k)||'null'); return v===null?d:v; }catch(e){ return d; } }
  function playSet(k,v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
  function playLog(it, res, motivo, turno){
    var log=playGet('fm_play_log',[]);
    log.push({ t:new Date().toLocaleString('es-AR',{hour12:false}), pedido:it.pedidoId, dni:it.dni, paciente:it.paciente||'', turno:turno||'', res:res, motivo:motivo||'' });
    if(log.length>500) log=log.slice(-500);
    playSet('fm_play_log', log);
  }
  function playCandidates(){
    var seen={}, out=[];
    [].slice.call(document.querySelectorAll('[onclick*="informe("]')).forEach(function(a){
      if(a.offsetParent===null) return;
      var id=pedidoId(a); if(!id || seen[id]) return;
      var row=pedidoRow(a)||a.closest('tr'); if(!row || !row.querySelector('.fm-dni-nomatch')) return;
      seen[id]=1;
      var info=parseRow(a); if(!info || !info.dni) return;
      var est=cargaEstado(id);
      out.push({ pedidoId:id, dni:info.dni, fecha:info.fechaPedido, paciente:info.paciente, revisar:!!REVISAR[id], estado:est.k, quien:est.email||'' });
    });
    // v7.47: del ultimo al primero de la lista (los mas antiguos tienen prioridad de carga)
    return out.reverse();
  }
  function updatePlayBtn(){
    var b=document.getElementById('fm-bplay'); if(!b) return;
    if(playActive()){ b.textContent='⏹ Detener PLAY ('+playGet('fm_play_queue',[]).length+')'; b.style.background='#d1242f'; return; }
    b.textContent='▶ PLAY'; b.style.background='#8250df';
  }
  function playStop(msg, color){
    try{ ['fm_play_active','fm_play_queue','fm_play_cur'].forEach(function(k){ localStorage.removeItem(k); }); sessionStorage.removeItem('fm_play_expect'); }catch(e){}
    try{ GM_deleteValue('fm_play_req'); }catch(e){}
    updatePlayBtn();
    if(msg) toast(msg, color||'#9a6700');
    setTimeout(function(){ showPlayLog(true); }, 600);
  }
  function playModalShell(title, color){
    var old=document.getElementById('fm-play-modal'); if(old) old.remove();
    var ov=document.createElement('div'); ov.id='fm-play-modal';
    ov.style.cssText='position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;font-family:Segoe UI,sans-serif';
    ov.onclick=function(e){ if(e.target===ov) ov.remove(); };
    var box=document.createElement('div'); box.style.cssText='background:#fff;max-width:760px;width:94%;max-height:84vh;display:flex;flex-direction:column;border-radius:12px;overflow:hidden;box-shadow:0 10px 40px rgba(0,0,0,.4)';
    var head=document.createElement('div'); head.style.cssText='background:'+color+';color:#fff;padding:12px 16px;font:800 15px Segoe UI;display:flex;justify-content:space-between;align-items:center';
    var ht=document.createElement('span'); ht.textContent=title; head.appendChild(ht);
    var x=document.createElement('button'); x.textContent='✕'; x.style.cssText='background:transparent;border:0;color:#fff;font-size:18px;cursor:pointer'; x.onclick=function(){ ov.remove(); }; head.appendChild(x);
    var body=document.createElement('div'); body.style.cssText='overflow:auto;padding:10px 16px;flex:1;font:13px Segoe UI';
    var foot=document.createElement('div'); foot.style.cssText='padding:12px 16px;border-top:1px solid #eee;display:flex;gap:10px;justify-content:flex-end;align-items:center';
    box.appendChild(head); box.appendChild(body); box.appendChild(foot); ov.appendChild(box); document.body.appendChild(ov);
    return { ov:ov, body:body, foot:foot };
  }
  function playBtn(txt, bg, fg, border){ var b=document.createElement('button'); b.textContent=txt; b.style.cssText='font:800 13px Segoe UI;color:'+(fg||'#fff')+';background:'+bg+';border:'+(border||'0')+';padding:9px 15px;border-radius:9px;cursor:pointer'; return b; }
  function showPlayModal(){
    var all=playCandidates();
    var ok=all.filter(function(c){ return !c.revisar && c.estado!=='done' && c.estado!=='locked'; });
    var m=playModalShell('▶ PLAY: cargar N° de turno como informe, del más antiguo al más nuevo ('+ok.length+')', '#8250df');
    var intro=document.createElement('div'); intro.style.cssText='color:#57606a;margin-bottom:8px';
    intro.textContent='Para cada pedido "sin turno" busca el DNI en el HIS (±3 días). Carga solo si el N° Referencia del HIS es igual al N° de pedido, el DNI coincide, hay un único turno y está REA. Si no, lo saltea y lo anota. Necesita la pestaña del HIS abierta y logueada (se abre sola) y el script lumen-his-refhi activo.';
    m.body.appendChild(intro);
    var tbl=document.createElement('table'); tbl.style.cssText='width:100%;border-collapse:collapse';
    tbl.innerHTML='<tr style="text-align:left;color:#57606a;border-bottom:2px solid #eee"><th style="padding:4px">Pedido N°</th><th>DNI</th><th>Paciente</th><th>Fecha</th><th></th></tr>';
    all.forEach(function(c){
      var tr=document.createElement('tr'); tr.style.cssText='border-bottom:1px solid #f0f0f0'+(ok.indexOf(c)<0?';color:#8c959f':'');
      var why=c.revisar?'A revisar (se saltea)':(c.estado==='done'?'Ya cargado':(c.estado==='locked'?'Lo está cargando '+shortName(c.quien):''));
      [c.pedidoId, c.dni, c.paciente, c.fecha, why].forEach(function(v,i){ var td=document.createElement('td'); td.style.padding='4px'; if(i===0) td.style.cssText+=';font-weight:800;color:#1f6feb'; td.textContent=v||''; tr.appendChild(td); });
      tbl.appendChild(tr);
    });
    if(!all.length){ var e=document.createElement('div'); e.style.cssText='color:#57606a;padding:10px'; e.textContent='No hay pedidos "sin turno" visibles en la lista.'; m.body.appendChild(e); }
    else m.body.appendChild(tbl);
    var lg=playBtn('📋 Último registro','#f6f8fa','#24292f','1px solid #d0d7de'); lg.onclick=function(){ showPlayLog(false); };
    var t1=playBtn('🔍 Probar 1','#f3eefe','#8250df','2px solid #8250df'); t1.disabled=!ok.length; if(!ok.length) t1.style.opacity='.5';
    t1.onclick=function(){ m.ov.remove(); playStart(ok.slice(0,1)); };
    var go=playBtn('▶ Todos ('+ok.length+')', ok.length?'#8250df':'#6e7781'); go.disabled=!ok.length;
    go.onclick=function(){ m.ov.remove(); playStart(ok); };
    var sp=document.createElement('span'); sp.style.flex='1';
    m.foot.appendChild(lg); m.foot.appendChild(sp); m.foot.appendChild(t1); m.foot.appendChild(go);
  }
  function showPlayLog(onlyIfNew){
    var log=playGet('fm_play_log',[]); var from=playGet('fm_play_log_from',0);
    var rows=onlyIfNew?log.slice(from):log.slice(-200);
    if(onlyIfNew && !rows.length) return;
    var nOk=rows.filter(function(r){ return r.res==='cargado'; }).length;
    var m=playModalShell('Registro PLAY · '+nOk+' cargados · '+(rows.length-nOk)+' salteados', '#24292f');
    var tbl=document.createElement('table'); tbl.style.cssText='width:100%;border-collapse:collapse';
    tbl.innerHTML='<tr style="text-align:left;color:#57606a;border-bottom:2px solid #eee"><th style="padding:4px">Hora</th><th>Pedido</th><th>DNI</th><th>Turno</th><th>Resultado</th><th>Motivo</th></tr>';
    rows.forEach(function(r){
      var tr=document.createElement('tr'); tr.style.cssText='border-bottom:1px solid #f0f0f0';
      [r.t, r.pedido, r.dni, r.turno, r.res, r.motivo].forEach(function(v,i){ var td=document.createElement('td'); td.style.padding='4px'; if(i===4) td.style.cssText+=';font-weight:800;color:'+(r.res==='cargado'?'#1a7f37':(r.res==='error'?'#d1242f':'#9a6700')); td.textContent=v||''; tr.appendChild(td); });
      tbl.appendChild(tr);
    });
    m.body.appendChild(tbl);
    var cp=playBtn('Copiar (Excel)','#f6f8fa','#24292f','1px solid #d0d7de');
    cp.onclick=function(){ var txt='Hora\tPedido\tDNI\tTurno\tResultado\tMotivo\n'+rows.map(function(r){ return [r.t,r.pedido,r.dni,r.turno,r.res,r.motivo].join('\t'); }).join('\n'); fmCopyText(txt); toast('Registro copiado','#1a7f37'); };
    m.foot.appendChild(cp);
  }
  function playStart(list){
    if(!list||!list.length) return;
    playSet('fm_play_queue', list.map(function(c){ return { pedidoId:c.pedidoId, dni:c.dni, fecha:c.fecha, paciente:c.paciente }; }));
    playSet('fm_play_log_from', playGet('fm_play_log',[]).length);
    try{ localStorage.setItem('fm_play_active','1'); localStorage.removeItem('fm_play_cur'); }catch(e){}
    // Se abre/enfoca la ventana del HIS con el gesto del click (despues ya no hace falta window.open).
    try{ window.open(hisOpenUrl('fuesmenPlay=1'),'fuesmenHIS'); }catch(e){}
    updatePlayBtn();
    toast('PLAY: '+list.length+' pedido(s). Esperando al HIS…','#8250df');
    setTimeout(playStep, 2500);
  }
  var PLAY_POLL=null, PLAY_RESUMED=false;
  function playStep(){
    if(!playActive()) return;
    clearTimeout(PLAY_POLL);
    var cur=playGet('fm_play_cur',null);
    if(cur && cur.phase==='saving'){
      // Volvimos a la lista despues del Guardar.
      playLog(cur.item, 'cargado', '', cur.turno);
      try{ localStorage.removeItem('fm_play_cur'); sessionStorage.removeItem('fm_play_expect'); }catch(e){}
      cur=null;
    }
    if(cur && cur.phase==='his'){ playWait(cur); return; }
    var q=playGet('fm_play_queue',[]);
    if(!q.length){ playStop('▶ PLAY terminado.','#1a7f37'); return; }
    var it=q.shift(); playSet('fm_play_queue', q); updatePlayBtn();
    if(REVISAR[it.pedidoId]){ playLog(it,'salteado','Marcado "A revisar"'); setTimeout(playStep,200); return; }
    var est=cargaEstado(it.pedidoId);
    if(est.k==='done'){ playLog(it,'salteado','Ya estaba cargado'); setTimeout(playStep,200); return; }
    if(est.k==='locked'){ playLog(it,'salteado','Lo está cargando '+shortName(est.email)); setTimeout(playStep,200); return; }
    if(!document.querySelector('[onclick*="informe('+it.pedidoId+')"]')){ playLog(it,'salteado','El pedido ya no está en la lista'); setTimeout(playStep,200); return; }
    var id=it.pedidoId+'-'+Date.now();
    cur={ phase:'his', id:id, item:it, t:Date.now() }; playSet('fm_play_cur', cur);
    try{ GM_setValue('fm_play_req', JSON.stringify({ id:id, pedido:it.pedidoId, dni:it.dni, fecha:it.fecha, t:Date.now() })); }catch(e){}
    var e0=liveRow({id:it.pedidoId}); if(e0){ e0.scrollIntoView({block:'center'}); flashRow(e0,'#8250df','#efe6ff'); }
    toast('PLAY: buscando DNI '+it.dni+' (pedido '+it.pedidoId+') en el HIS… · quedan '+q.length,'#8250df');
    playWait(cur);
  }
  function playWait(cur){
    if(!playActive()) return;
    var res=null; try{ res=JSON.parse(GM_getValue('fm_play_res','null')); }catch(e){}
    if(!res || res.id!==cur.id){
      var hb=0; try{ hb=+GM_getValue('fm_play_hb',0)||0; }catch(e){}
      if(Date.now()-cur.t > PLAY_ST_TIMEOUT){
        playLog(cur.item,'error', (Date.now()-hb>15000)?'La pestaña del HIS no responde (¿cerrada o sin login?)':'El HIS tardó demasiado');
        try{ localStorage.removeItem('fm_play_cur'); }catch(e){}
        playStop('PLAY detenido: el HIS no respondió. Dejá abierta la pestaña del HIS (logueada) y volvé a apretar PLAY.','#d1242f');
        return;
      }
      PLAY_POLL=setTimeout(function(){ playWait(cur); }, 700); return;
    }
    try{ localStorage.removeItem('fm_play_cur'); }catch(e){}
    var it=cur.item;
    if(res.status==='fatal'){ playLog(it,'error',res.motivo); playStop('PLAY detenido: '+res.motivo,'#d1242f'); return; }
    if(res.status==='retry'){ playLog(it,'error',res.motivo+' (no se marcó)', res.turno); setTimeout(playStep,300); return; }
    if(res.status!=='ok'){
      // v7.48: todo pedido salteado por el HIS queda en "Pendiente revisar"
      revSet(it.pedidoId, true); try{ applyView(); }catch(e){}
      playLog(it,'salteado → a revisar',res.motivo, res.turno); setTimeout(playStep,300); return;
    }
    // OK: abrir Carga informe, pegar y Guardar (fillMode con autosave + chequeo de ID).
    var a=null, all=document.querySelectorAll('[onclick*="informe('+it.pedidoId+')"]');
    for(var i=0;i<all.length;i++){ if(all[i].offsetParent!==null){ a=all[i]; break; } }
    if(!a) a=all[0];
    if(!a){ playLog(it,'salteado','El pedido ya no está en la lista', res.turno); setTimeout(playStep,300); return; }
    playSet('fm_play_cur', { phase:'saving', item:it, turno:res.turno, t:Date.now() });
    cargaUpsert(it.pedidoId, res.turno, 'en_curso');
    sessionStorage.setItem('fuesmen_turno', res.turno);
    sessionStorage.setItem('fuesmen_meta', 'PLAY · pedido '+it.pedidoId);
    sessionStorage.setItem('fuesmen_autosave','1');
    sessionStorage.setItem('fuesmen_pedidoid', it.pedidoId);
    sessionStorage.setItem('fuesmen_turno_n', String(res.turno));
    sessionStorage.setItem('fm_play_expect', it.pedidoId);
    toast('PLAY: pedido '+it.pedidoId+' → turno '+res.turno+'. Cargando…','#1a7f37');
    a.click();
  }

  // ---- lado HIS: responde los pedidos del PLAY (solo la ventana fuesmenHIS) ----
  var PLAY_HIS_BUSY=null;
  function playHisRows(dni){
    var out=[];
    [].slice.call(document.querySelectorAll('a[href*="hmuestraturno"]')).forEach(function(a){
      if(a.dataset.fmPlayOld) return;
      var m=(a.getAttribute('href')||'').match(/hmuestraturno\?(\d+)/); if(!m) return;
      var tr=a.closest('tr'); if(!tr) return;
      var cells=[].slice.call(tr.children);
      var dniOk=cells.some(function(td){ return (td.textContent||'').replace(/\D/g,'')===dni; });
      var td=a.closest('td'); var est=td&&td.nextElementSibling ? (td.nextElementSibling.textContent||'').replace(/\s+/g,'').toUpperCase() : '';
      var refEl=tr.querySelector('.lumen-ref'), offEl=tr.querySelector('.lumen-ref-off');
      var aseg='', tbl=tr.closest('table');
      if(tbl){ var ths=[].slice.call(tbl.querySelectorAll('th')).filter(function(h){ return /^Asegur/i.test((h.textContent||'').trim()) && h.parentElement.children.length===tr.children.length; });
        var th=ths[ths.length-1]; if(th && tr.children[th.cellIndex]) aseg=(tr.children[th.cellIndex].textContent||'').replace(/\s+/g,' ').trim(); }
      out.push({ aseg:aseg, turno:m[1], dniOk:dniOk, estado:est, ref:refEl?(refEl.textContent||'').replace(/\D/g,''):'', off:offEl?(offEl.textContent||'').trim():'' });
    });
    return out;
  }
  function playHisReply(req, status, motivo, turno){
    try{ GM_setValue('fm_play_res', JSON.stringify({ id:req.id, status:status, motivo:motivo||'', turno:turno||'' })); }catch(e){}
    try{ sessionStorage.removeItem('fm_play_his'); }catch(e){}
    PLAY_HIS_BUSY=null;
    toast('PLAY · pedido '+req.pedido+': '+(status==='ok'?('turno '+turno):motivo), status==='ok'?'#1a7f37':(status==='fatal'?'#d1242f':'#9a6700'));
  }
  // El BUSCAR del HIS a veces recarga la pagina entera (POST a hturno?1) y a veces
  // repinta por AJAX. Por eso el estado vive en sessionStorage (fm_play_his) y la
  // espera se retoma sola en la pagina nueva. PLAY_HIS_HERE = esta carga de pagina
  // fue la que apreto BUSCAR (todavia puede venir la recarga).
  var PLAY_HIS_HERE=null;
  function playHisPoll(){
    if(window.name!=='fuesmenHIS') return;
    try{ GM_setValue('fm_play_hb', Date.now()); }catch(e){}
    if(PLAY_HIS_BUSY) return;
    var req=null; try{ req=JSON.parse(GM_getValue('fm_play_req','null')); }catch(e){}
    if(!req || !req.id) return;
    var done=null; try{ done=JSON.parse(GM_getValue('fm_play_res','null')); }catch(e){}
    if(done && done.id===req.id) return;
    if(Date.now()-(req.t||0) > PLAY_ST_TIMEOUT) return;
    var st=null; try{ st=JSON.parse(sessionStorage.getItem('fm_play_his')||'null'); }catch(e){}
    PLAY_HIS_BUSY=req.id;
    if(!st || st.id!==req.id){
      // Pedido nuevo: marcar la grilla vieja y buscar el DNI.
      [].slice.call(document.querySelectorAll('a[href*="hmuestraturno"]')).forEach(function(a){ a.dataset.fmPlayOld='1'; });
      var campo=document.getElementById('_DOCUMENTOPERSONA') || hisFindField(/N[º°o]?\.?\s*Doc/i,12);
      if(!campo){ playHisReply(req,'fatal','No encuentro el campo N° Doc en el HIS (¿sesión vencida o la pestaña no está en Turnos?)'); return; }
      st={ id:req.id, t0:Date.now() };
      try{ sessionStorage.setItem('fm_play_his', JSON.stringify(st)); }catch(e){}
      PLAY_HIS_HERE=req.id;
      hisModeDni(req.dni, req.fecha);
    }
    playHisWait(req, st);
  }
  function playHisWait(req, st){
    if(PLAY_HIS_BUSY!==req.id) return;
    var el=Date.now()-st.t0;
    var here=(PLAY_HIS_HERE===req.id);   // true: puede que la recarga todavia no haya llegado
    var again=function(ms){ setTimeout(function(){ playHisWait(req, st); }, ms||500); };
    if(el>45000){ playHisReply(req,'retry','El HIS no devolvió la búsqueda a tiempo'); return; }
    var rows=playHisRows(req.dni);
    if(!rows.length){
      var rc=hisResultCount();
      var oldLeft=!!document.querySelector('a[data-fm-play-old]');
      var docOk=((document.getElementById('_DOCUMENTOPERSONA')||{}).value||'').replace(/\D/g,'')===String(req.dni);
      var listo = rc.ok && rc.turnos===0 && !oldLeft && docOk && (!here || el>15000) && el>1500;
      if(listo){ playHisReply(req,'skip','Sin turnos en el HIS para ese DNI (±3 días del pedido)'); return; }
      again(500); return;
    }
    rows=rows.filter(function(r){ return r.dniOk; });
    if(!rows.length){ if(!here && el>8000){ playHisReply(req,'skip','El HIS devolvió turnos de otro DNI'); return; } again(500); return; }
    if(rows.some(function(r){ return /falta aprender/i.test(r.off); })){ playHisReply(req,'fatal','lumen-his-refhi no sabe pedir la referencia (falta aprender): panel abajo a la izquierda del HIS → Aprender (1 click)'); return; }
    var pend=rows.some(function(r){ return !r.ref && /buscando/i.test(r.off); });
    if(pend && el<35000){ again(700); return; }
    var match=rows.filter(function(r){ return r.ref===String(req.pedido); });
    var turnos={}; match.forEach(function(r){ turnos[r.turno]=r; });
    var ks=Object.keys(turnos);
    if(!ks.length){
      var refs=rows.map(function(r){ return r.ref; }).filter(Boolean);
      if(!refs.length){
        if(pend){ playHisReply(req,'retry','La referencia no llegó a tiempo'); return; }
        if(rows.some(function(r){ return r.off; })){ playHisReply(req,'skip','Sin N° Referencia en el HIS'); return; }
        // Sin ninguna marca de lumen-his-refhi: es normal si la aseguradora del turno no es H ITAL ni PAMI.
        var asegs={}; rows.forEach(function(r){ if(r.aseg) asegs[r.aseg]=1; });
        var aplica=rows.some(function(r){ return /H\.?\s*ITAL|PAMI/i.test(r.aseg); });
        if(aplica || !Object.keys(asegs).length){ playHisReply(req,'fatal','lumen-his-refhi no está mostrando la referencia en el HIS (¿apagado en Tampermonkey o pestaña sin recargar?)'); return; }
        playHisReply(req,'skip','Turno con aseguradora '+Object.keys(asegs).join('/')+': el HIS no muestra referencia (solo H ITAL/PAMI)');
      } else playHisReply(req,'skip','Ningún turno tiene referencia '+req.pedido+' (hay: '+refs.join(', ')+')');
      return;
    }
    if(ks.length>1){ playHisReply(req,'skip','Más de un turno con referencia '+req.pedido+': '+ks.join(', ')); return; }
    var r=turnos[ks[0]];
    if(r.estado!=='REA'){ playHisReply(req,'skip','Turno '+r.turno+' no está REA (estado: '+(r.estado||'pendiente')+')', r.turno); return; }
    playHisReply(req,'ok','',r.turno);
  }

  // ---- helpers FUESMEN ----
  function weekdayEs(ddmmyyyy){
    var m=(ddmmyyyy||'').match(/(\d{2})\D(\d{2})\D(\d{4})/); if(!m) return '';
    var d=new Date(+m[3], +m[2]-1, +m[1]);
    return ['Domingo','Lunes','Martes','Miercoles','Jueves','Viernes','Sabado'][d.getDay()];
  }
  function hisOpenUrl(hash){ return 'http://his.fuesmen.edu.ar:8180/his/servlet/hturno?0#'+hash; }
  function openHisTurno(t){ window.open(hisOpenUrl('fuesmenTurno='+t),'fuesmenHIS'); }
  function openHisDni(dni,ref){ window.open(hisOpenUrl('fuesmenDni='+dni+'&ref='+encodeURIComponent(ref||'')),'fuesmenHIS'); }

  // ---- Vistas ----
  var soloMatch=false; try{ soloMatch=localStorage.getItem('fuesmen_solomatch')==='1'; }catch(e){}
  var viewRevisar=false;
  var viewHarefield=false; try{ viewHarefield=localStorage.getItem('fuesmen_harefield')==='1'; }catch(e){}
  var viewSinTurno=false;
  var REVISAR={};
  function revSave(){ try{ localStorage.setItem('fuesmen_revisar', JSON.stringify(Object.keys(REVISAR))); }catch(e){} }
  function revCount(){ var s={}; [].slice.call(document.querySelectorAll('[onclick*="informe("]')).forEach(function(a){ var id=pedidoId(a); if(id && REVISAR[id]) s[id]=1; }); return Object.keys(s).length; }
  function sbFetchRevisar(cb){
    sbWithToken(function(t){ if(!t){ cb&&cb(); return; }
      sbReq('GET','/rest/v1/fuesmen_revisar?select=pedido_id', t, null,
        function(d){ var m={}; (d||[]).forEach(function(x){ m[String(x.pedido_id)]=1; }); REVISAR=m; cb&&cb(); },
        function(){ cb&&cb(); }); });
  }
  function revSet(pedidoId, on){
    if(!pedidoId) return; pedidoId=String(pedidoId);
    if(on){ REVISAR[pedidoId]=1; } else { delete REVISAR[pedidoId]; }
    sbWithToken(function(t){ if(!t) return;
      if(on){
        GM_xmlhttpRequest({ method:'POST', url:SB_URL+'/rest/v1/fuesmen_revisar',
          headers:{ 'apikey':SB_KEY,'Authorization':'Bearer '+t,'Content-Type':'application/json','Prefer':'resolution=ignore-duplicates' },
          data:JSON.stringify([{ pedido_id:pedidoId, usuario_email:sbEmail(), updated_at:new Date().toISOString() }]) });
      } else {
        GM_xmlhttpRequest({ method:'DELETE', url:SB_URL+'/rest/v1/fuesmen_revisar?pedido_id=eq.'+encodeURIComponent(pedidoId),
          headers:{ 'apikey':SB_KEY,'Authorization':'Bearer '+t } });
      }
    });
  }
  function pedidoId(a){ var m=(a.getAttribute('onclick')||'').match(/informe\((\d+)\)/); return m?m[1]:''; }
  function pedidoRow(a){
    var r=a.closest('tr'); if(r) return r;
    var el=a;
    for(var i=0;i<6 && el;i++){ el=el.parentElement; if(el && /DNI[-\s]?\d/i.test(el.textContent||'') && el.children && el.children.length>=3) return el; }
    return a.parentNode;
  }
  function markRevisar(row, on){
    if(!row) return;
    var marked = row.dataset.fmRev==='1';
    if(on && !marked){
      row.dataset.fmRev='1';
      try{ row.style.outline='2px solid #e0a106'; }catch(e){}
      [].slice.call(row.children).forEach(function(c){ if(c.tagName==='TD') c.style.backgroundColor='#fff8e5'; });
      var cell=row.querySelector('td')||row;
      if(!cell.querySelector('.fm-rev-badge')){
        var b=document.createElement('span'); b.className='fm-rev-badge';
        b.textContent='📌 A REVISAR';
        b.style.cssText='display:inline-block;margin-top:4px;font:800 11px Segoe UI;color:#fff;background:#e0a106;padding:2px 8px;border-radius:6px';
        cell.appendChild(b);
      }
    } else if(!on && marked){
      row.dataset.fmRev='';
      row.style.outline='';
      [].slice.call(row.children).forEach(function(c){ if(c.tagName==='TD') c.style.backgroundColor=''; });
      var ex=row.querySelector('.fm-rev-badge'); if(ex) ex.remove();
    }
  }
  function applyView(announce){
    var anchors=[].slice.call(document.querySelectorAll('[onclick*="informe("]'));
    var shown=0;
    anchors.forEach(function(a){
      var row=pedidoRow(a); if(!row) return;
      var isRev = !!REVISAR[pedidoId(a)];
      var show;
      if(viewHarefield){ show = /HAREFIELD/i.test(row.textContent||'') && !isRev; }
      else if(viewRevisar){ show = isRev; }
      else if(viewSinTurno){ show = !!row.querySelector('.fm-dni-nomatch') || !!row.querySelector('.fm-panel.fm-noturno'); }
      else if(soloMatch){ show = !!row.querySelector('.fm-panel') && !row.querySelector('.fm-noturno') && !isRev; }
      else { show = true; }
      row.style.display = show ? '' : 'none';
      markRevisar(row, show && isRev && !viewRevisar);
      if(show) shown++;
    });
    updateToggleLabels();
    if(announce) toast('Mostrando '+shown+' pedidos', '#0969da');
  }
  function addCargaBadge(row,txt,col){ var cell=row.querySelector('td')||row; var b=document.createElement('span'); b.className='fm-carga'; b.textContent=txt; b.style.cssText='display:inline-block;margin-top:4px;margin-right:6px;font:800 11px Segoe UI;color:#fff;background:'+col+';padding:2px 8px;border-radius:6px'; cell.insertBefore(b, cell.firstChild); }
  function applyCargas(){
    [].slice.call(document.querySelectorAll('[onclick*="informe("]')).forEach(function(a){
      if(a.offsetParent===null) return;
      var row=pedidoRow(a); if(!row) return;
      var id=pedidoId(a); if(!id) return;
      var prev=row.querySelector('.fm-carga'); if(prev) prev.remove();
      var btns=[].slice.call(row.querySelectorAll('.fm-panel button')).filter(function(b){ return /Cargar/i.test(b.textContent||''); });
      var st=cargaEstado(id);
      if(st.k==='done'){ DONE[id]=1; addCargaBadge(row,'✓ Cargado'+(st.email?(' · '+shortName(st.email)):''),'#1a7f37'); btns.forEach(function(b){ b.disabled=true; b.style.opacity='.45'; }); }
      else if(st.k==='locked'){ addCargaBadge(row,'🔒 En curso · '+shortName(st.email),'#9a6700'); btns.forEach(function(b){ b.disabled=true; b.style.opacity='.45'; b.title='Lo esta cargando '+shortName(st.email); }); }
      else if(st.k==='mine'){ addCargaBadge(row,'✋ Lo tenés vos','#1f6feb'); }
    });
    updateSafeBtn();
  }
  function updateToggleLabels(){
    var b1=document.getElementById('fm-b1'), b2=document.getElementById('fm-b2'), b5=document.getElementById('fm-b5');
    if(b1){ b1.textContent=soloMatch?'👁 Ver TODOS':'👁 Solo los que tienen turno'; b1.style.background=soloMatch?'#2ea043':'#1f6feb'; }
    if(b2){ b2.textContent=(viewRevisar?'↩ Volver a la lista':'📌 A revisar')+' ('+revCount()+')'; b2.style.background=viewRevisar?'#9a6700':'#444c56'; }
    if(b5){ var hc=[].slice.call(document.querySelectorAll('[onclick*="informe("]')).filter(function(a){ var r=pedidoRow(a); return r && r.offsetParent!==null && /HAREFIELD/i.test(r.textContent||''); }).length;
      b5.textContent=(viewHarefield?'↩ Ver todas':'🏥 HAREFIELD')+' ('+hc+')'; b5.style.background=viewHarefield?'#8250df':'#6f42c1'; }
    var b6=document.getElementById('fm-b6');
    if(b6){ var sc=[].slice.call(document.querySelectorAll('[onclick*="informe("]')).filter(function(a){ var r=pedidoRow(a); return r && (r.querySelector('.fm-dni-nomatch')||r.querySelector('.fm-panel.fm-noturno')); }).length;
      b6.textContent=(viewSinTurno?'↩ Ver todas':'🚫 SIN TURNO')+' ('+sc+')'; b6.style.background=viewSinTurno?'#a40e26':'#d1242f'; }
  }
  function injectToggle(){
    if(document.getElementById('fm-bar')) return;
    var bar=document.createElement('div'); bar.id='fm-bar';
    bar.style.cssText='position:fixed;top:12px;right:16px;z-index:99999;display:flex;gap:8px;align-items:center';
    var b4=document.createElement('button'); b4.id='fm-b4';
    var b5=document.createElement('button'); b5.id='fm-b5';
    var b1=document.createElement('button'); b1.id='fm-b1';
    var b2=document.createElement('button'); b2.id='fm-b2';
    var b3=document.createElement('button'); b3.id='fm-b3';
    var b6=document.createElement('button'); b6.id='fm-b6';
    var b7=document.createElement('button'); b7.id='fm-b7';
    var bp=document.createElement('button'); bp.id='fm-bplay';
    [bp,b4,b5,b1,b6,b7,b2,b3].forEach(function(b){ b.style.cssText='font:700 13px Segoe UI;color:#fff;border:0;padding:9px 14px;border-radius:8px;cursor:pointer;box-shadow:0 3px 10px rgba(0,0,0,.3)'; });
    b4.onclick=function(){ if(queueActive()){ try{ localStorage.removeItem('fuesmen_queue_active'); localStorage.removeItem('fuesmen_queue'); }catch(e){} toast('Carga en lote detenida.','#9a6700'); updateSafeBtn(); return; } showSafeModal(); };
    b5.onclick=function(){ viewSinTurno=false; viewHarefield=!viewHarefield; if(viewHarefield){ viewRevisar=false; soloMatch=false; try{localStorage.setItem('fuesmen_solomatch','0');}catch(e){} } try{localStorage.setItem('fuesmen_harefield',viewHarefield?'1':'0');}catch(e){} applyView(true); };
    b1.onclick=function(){ viewSinTurno=false; viewRevisar=false; viewHarefield=false; try{localStorage.setItem('fuesmen_harefield','0');}catch(e){} soloMatch=!soloMatch; try{localStorage.setItem('fuesmen_solomatch',soloMatch?'1':'0');}catch(e){} applyView(true); };
    b2.onclick=function(){ viewSinTurno=false; viewHarefield=false; try{localStorage.setItem('fuesmen_harefield','0');}catch(e){} viewRevisar=!viewRevisar; applyView(true); };
    b6.onclick=function(){ viewHarefield=false; viewRevisar=false; soloMatch=false; try{localStorage.setItem('fuesmen_harefield','0');localStorage.setItem('fuesmen_solomatch','0');}catch(e){} viewSinTurno=!viewSinTurno; applyView(true); };
    b7.textContent='🤖 Anular SIN TURNO'; b7.style.background='#a40e26'; b7.title='Automatiza los SIN TURNO: busca cada DNI ±3 días en FUESMEN y, con tu confirmación, anula en Italiano los que no tengan turno.';
    b7.onclick=function(){ startSinTurnoFlow(); };
    bp.title='Para los pedidos sin turno: busca el DNI en el HIS y, si el N° Referencia es igual al N° de pedido (y el turno está REA), carga el N° de turno en Número de informe y guarda.';
    bp.onclick=function(){ if(playActive()){ playStop('PLAY detenido.','#9a6700'); return; } showPlayModal(); };
    b3.textContent='⬇ Ir al final'; b3.style.background='#444c56';
    b3.onclick=function(){ window.scrollTo({top:document.documentElement.scrollHeight, behavior:'smooth'}); };
    var who=document.createElement('span'); who.style.cssText='font:600 12px Segoe UI;color:#fff;background:#24292f;padding:6px 10px;border-radius:8px'; who.textContent='👤 '+shortName(sbEmail());
    var bx=document.createElement('button'); bx.textContent='Salir'; bx.style.cssText='font:700 12px Segoe UI;color:#fff;background:#6e7781;border:0;padding:9px 12px;border-radius:8px;cursor:pointer';
    bx.onclick=function(){ sbClearSession(); location.reload(); };
    bar.appendChild(bp); bar.appendChild(b4); bar.appendChild(b5); bar.appendChild(b1); bar.appendChild(b6); bar.appendChild(b7); bar.appendChild(b2); bar.appendChild(b3); bar.appendChild(who); bar.appendChild(bx);
    document.body.appendChild(bar);
    updateToggleLabels(); updateSafeBtn(); updatePlayBtn();
  }

  function annotate(){
    if(!Object.keys(DNIMAP).length) return;
    [].slice.call(document.querySelectorAll('[onclick*="informe("]')).forEach(function(a){
      if(a.dataset.fmDone) return;
      if(a.offsetParent===null) return;
      a.dataset.fmDone='1';
      // Pedido N° en TODAS las filas (incl. las "sin turno", antes de cualquier return)
      (function(){
        var prow=pedidoRow(a); if(!prow) return;
        var prtA=prow.querySelector('[onclick*="prt("]'); if(!prtA) return;
        var mp=(prtA.getAttribute('onclick')||'').match(/prt\((\d+)\)/);
        var acc=prtA.closest('td')||prtA.parentNode;
        if(mp && acc && !acc.querySelector('.fm-pedido')){
          var pn=document.createElement('div'); pn.className='fm-pedido';
          pn.style.cssText='font:800 13px Segoe UI;color:#1f6feb;margin-bottom:6px;white-space:nowrap';
          pn.textContent='Pedido N° '+mp[1];
          acc.insertBefore(pn, acc.firstChild);
        }
      })();
      var info=parseRow(a); if(!info||!info.dni) return;
      var cands=bestForRow(info.dni,info.estudio);
      if(!cands.length){
        // Pedido SIN turno asociado en A: ofrecer buscar el DNI en FUESMEN (±3 dias del pedido)
        // para confirmar si el estudio se hizo; si no aparece, el operador lo anula.
        var cellsN=[].slice.call(info.tr.querySelectorAll('td'));
        var pacN=cellsN.filter(function(c){ return /DNI[-\s]?\d/i.test(c.textContent||''); })[0];
        var presN=pacN ? pacN.nextElementSibling : null;
        if(presN && presN.tagName==='TD' && !presN.querySelector('.fm-dni-nomatch')){
          var wN=document.createElement('div'); wN.className='fm-dni-nomatch'; wN.style.cssText='margin-top:8px';
          var nb=document.createElement('button'); nb.textContent='\uD83D\uDD0D DNI '+info.dni+' \u00b7 sin turno';
          nb.title='No hay turno de A asociado. Buscar este DNI en FUESMEN (\u00b13 dias del pedido) para ver si se hizo; si no, anularlo.';
          nb.style.cssText='font:700 12px Segoe UI;color:#fff;background:#d1242f;border:0;padding:6px 11px;border-radius:7px;cursor:pointer';
          nb.onclick=function(){ openHisDni(info.dni, info.fechaPedido); };
          wN.appendChild(nb);
          if(info.pedidoId){
            var rbN=document.createElement('button');
            var rbNl=function(){ rbN.textContent = REVISAR[info.pedidoId] ? '\u2715 Quitar de "a revisar"' : '\uD83D\uDCCC Pendiente revisar'; rbN.style.background = REVISAR[info.pedidoId] ? '#6e7781' : '#9a6700'; };
            rbN.style.cssText='display:block;margin-top:6px;font:700 12px Segoe UI;color:#fff;border:0;padding:6px 12px;border-radius:7px;cursor:pointer';
            rbNl();
            rbN.onclick=function(ev){ ev.preventDefault(); var on=!REVISAR[info.pedidoId]; revSet(info.pedidoId, on); rbNl(); applyView(); };
            wN.appendChild(rbN);
          }
          presN.appendChild(wN);
        }
        return;
      }
      var box=document.createElement('div'); box.className='fm-panel'; box.style.cssText='margin-top:8px;font-family:Segoe UI,sans-serif';
      function panel(bord,bg){ var p=document.createElement('div'); p.style.cssText='display:inline-flex;align-items:center;gap:14px;padding:8px 14px;border:1px solid '+bord+';border-left:4px solid '+bord+';border-radius:8px;background:'+bg+';max-width:560px'; return p; }
      function cargarBtn(color,fn){ var b=document.createElement('button'); b.textContent='Cargar'; b.style.cssText=btnCss(color)+';padding:7px 16px;font-size:13px'; b.onclick=function(ev){ ev.preventDefault(); fn(); }; return b; }
      {
        var top=cands[0], second=cands[1]?cands[1].sc:0;
        var MIN=0.30;
        var strong=(top.sc>=0.5 && (top.sc-second)>=0.2);
        var sole=(cands.length===1 && top.sc>=MIN);
        if(top.sc<=0){
          box.className+=' fm-noturno';
          var p0=panel('#d1242f','#fff5f5');
          var d0=document.createElement('div'); d0.style.cssText='line-height:1.4;font:600 12px Segoe UI;color:#b3261e;max-width:540px';
          d0.textContent='DNI con '+cands.length+' turno(s) en A, ninguno coincide con este estudio. Verificar a mano (puede faltar el turno en el export).';
          p0.appendChild(d0); box.appendChild(p0);
        } else if(strong || sole){
          var t=top.c; var nota=strong?('coincidencia '+Math.round(top.sc*100)+'%'):('unico turno del DNI \u00b7 '+Math.round(top.sc*100)+'% \u2014 verificar');
          var p1=panel('#2ea043','#eafbf0');
          var d1=document.createElement('div'); d1.style.cssText='line-height:1.4';
          var l1=document.createElement('div'); l1.style.cssText='font:600 13px Segoe UI;color:#1a7f37';
          l1.appendChild(document.createTextNode('Turno sugerido: '));
          var tt=document.createElement('span'); tt.textContent=t.turno;
          tt.style.cssText='font-size:17px;color:#0a5c28;font-weight:800;cursor:pointer;text-decoration:underline';
          tt.title='Buscar este turno en FUESMEN';
          tt.onclick=function(){ openHisTurno(t.turno); };
          l1.appendChild(tt);
          var l2=document.createElement('div'); l2.style.cssText='font-size:12px;color:#57606a'; l2.textContent=t.fecha+' · '+nota;
          var l3=document.createElement('div'); l3.style.cssText='font-size:12px;color:#1a7f37;font-weight:600;margin-top:1px'; l3.textContent='📋 '+(t.practicas.join(', ')||'(sin práctica)');
          d1.appendChild(l1); d1.appendChild(l2); d1.appendChild(l3);
          p1.appendChild(d1); p1.appendChild(cargarBtn('#1f6feb', function(){ loadInforme(info,t.turno,t.practicas[0]||''); }));
          p1.style.display='none'; box.appendChild(p1);
          if(info.pedidoId){ SIDE_REG[info.pedidoId]={ id:info.pedidoId, kind:'green', dni:info.dni, paciente:info.paciente, turno:t.turno, fecha:info.fechaPedido, info:info,
            load:(function(tt2,mm){ return function(){ loadInforme(info,tt2,mm); }; })(t.turno, t.practicas[0]||'') }; }
        } else {
          var p2=panel('#9a6700','#fff8e5');
          var d2=document.createElement('div'); d2.style.cssText='line-height:1.5';
          d2.innerHTML='<div style="font:600 13px Segoe UI;color:#8a5a00">'+cands.length+' turnos posibles &mdash; elegi el correcto:</div>';
          var sel=document.createElement('select'); sel.style.cssText='font:13px Segoe UI;margin-top:4px;max-width:360px;padding:4px';
          cands.forEach(function(o){ var op=document.createElement('option'); op.value=o.c.turno; op.textContent='Turno '+o.c.turno+'  -  '+o.c.fecha+'  -  '+o.c.practicas.join(', ').slice(0,46); sel.appendChild(op); });
          d2.appendChild(sel);
          p2.appendChild(d2); p2.appendChild(cargarBtn('#9a6700', function(){ var meta=''; cands.forEach(function(o){ if(o.c.turno===sel.value) meta=o.c.practicas[0]||''; }); loadInforme(info,sel.value,meta); }));
          p2.style.display='none'; box.appendChild(p2);
          if(info.pedidoId){ SIDE_REG[info.pedidoId]={ id:info.pedidoId, kind:'orange', dni:info.dni, paciente:info.paciente, fecha:info.fechaPedido, info:info, cands:cands, sel:sel,
            load:(function(s,cs){ return function(){ var meta=''; cs.forEach(function(o){ if(o.c.turno===s.value) meta=o.c.practicas[0]||''; }); loadInforme(info,s.value,meta); }; })(sel,cands) }; }
        }
        if(info.pedidoId){
          var rb=document.createElement('button');
          var rbLbl=function(){ rb.textContent = REVISAR[info.pedidoId] ? '✕ Quitar de "a revisar"' : '📌 Pendiente revisar'; rb.style.background = REVISAR[info.pedidoId] ? '#6e7781' : '#9a6700'; };
          rb.style.cssText='display:inline-block;margin-top:8px;font:700 12px Segoe UI;color:#fff;border:0;padding:6px 12px;border-radius:7px;cursor:pointer';
          rbLbl();
          rb.onclick=function(ev){ ev.preventDefault(); var on=!REVISAR[info.pedidoId]; revSet(info.pedidoId, on); rbLbl(); applyView(); };
          box.appendChild(rb);
        }
      }
      var cells=[].slice.call(info.tr.querySelectorAll('td'));
      var diaSem=weekdayEs(info.fechaPedido);
      if(diaSem){
        var dcell=cells.filter(function(c){ return /\d{2}\/\d{2}\/\d{4}/.test(c.textContent||''); })[0];
        if(dcell && !dcell.querySelector('.fm-dia')){
          var ds=document.createElement('div'); ds.className='fm-dia';
          ds.style.cssText='margin-top:6px;font:800 13px Segoe UI;color:#8250df'; ds.textContent=diaSem;
          dcell.appendChild(ds);
        }
      }
      var pacCell=cells.filter(function(c){ return /DNI[-\s]?\d/i.test(c.textContent||''); })[0];
      var presCell=pacCell ? pacCell.nextElementSibling : null;
      if(presCell && presCell.tagName==='TD' && !presCell.querySelector('.fm-dni')){
        var dwrap=document.createElement('div'); dwrap.className='fm-dni'; dwrap.style.cssText='margin-top:8px';
        var dbtn=document.createElement('button'); dbtn.textContent='🔍 DNI '+info.dni;
        dbtn.title='Buscar este DNI en FUESMEN (rango ±3 días de la fecha del pedido)';
        dbtn.style.cssText='font:700 12px Segoe UI;color:#fff;background:#1f6feb;border:0;padding:6px 11px;border-radius:7px;cursor:pointer';
        dbtn.onclick=function(){ openHisDni(info.dni, info.fechaPedido); };
        dwrap.appendChild(dbtn);
        if(cands.some(function(o){ return o.c.alerta; })){
          var fl=document.createElement('div');
          fl.style.cssText='margin-top:6px;font:800 12px Segoe UI;color:#fff;background:#d1242f;display:inline-block;padding:4px 9px;border-radius:6px';
          fl.textContent='🚩 Trámite incompleto';
          dwrap.appendChild(fl);
        }
        var aseg=cands[0] && cands[0].c.aseg;
        if(aseg){
          var asl=document.createElement('div');
          asl.style.cssText='margin-top:6px;font:600 12px Segoe UI;color:#1f2328;background:#fff3bf;border:1px solid #ffe066;padding:4px 9px;border-radius:6px;display:inline-block';
          asl.textContent='Aseguradora: '+aseg;
          dwrap.appendChild(asl);
        }
        var cuenta=cands[0] && cands[0].c.cuenta;
        if(cuenta){
          var cul=document.createElement('div');
          cul.style.cssText='margin-top:6px;font:600 12px Segoe UI;color:#1f2328;background:#e7f5ff;border:1px solid #a5d8ff;padding:4px 9px;border-radius:6px;display:inline-block';
          cul.textContent='Cuenta: '+cuenta;
          dwrap.appendChild(cul);
        }
        presCell.appendChild(dwrap);
      }
      var target=cells.filter(function(c){ return /Pedido/i.test(c.textContent||''); }).sort(function(x,y){ return (y.textContent||'').length-(x.textContent||'').length; })[0];
      if(!target) target=a.closest('td')||a.parentNode;
      target.appendChild(box);
    });
    applyView();
    scanSafe();
    applyCargas();
  }

  // ---- Buscador ----
  function filterB(q){
    q=(q||'').toLowerCase().trim();
    var n=0,tot=0;
    [].slice.call(document.querySelectorAll('tr')).forEach(function(tr){
      var t=tr.innerText||tr.textContent||'';
      if(!/DNI[-\s]?\d/i.test(t)) return;
      tot++;
      var show=!q || t.toLowerCase().indexOf(q)>=0;
      tr.style.display = show?'':'none';
      if(show) n++;
    });
    [].slice.call(document.querySelectorAll('.fm-binput')).forEach(function(i){ if(document.activeElement!==i) i.value=q; });
    [].slice.call(document.querySelectorAll('.fm-bcount')).forEach(function(c){ c.textContent=q?(n+' de '+tot):''; });
  }
  function makeSearchBar(){
    var bar=document.createElement('div'); bar.className='fm-bsearch';
    bar.style.cssText='margin:8px 0;display:flex;gap:10px;align-items:center';
    var inp=document.createElement('input'); inp.className='fm-binput';
    inp.placeholder='🔎 Buscar en esta página por DNI o apellido…';
    inp.style.cssText='flex:1;max-width:480px;font:14px Segoe UI;padding:8px 12px;border:2px solid #2ea043;border-radius:8px';
    inp.oninput=function(){ filterB(inp.value); };
    var lbl=document.createElement('span'); lbl.className='fm-bcount'; lbl.style.cssText='font:12px Segoe UI;color:#57606a';
    bar.appendChild(inp); bar.appendChild(lbl);
    return bar;
  }
  function injectSearch(){
    var cands=[].slice.call(document.querySelectorAll('button,a,input[type=button],input[type=submit]'));
    function find(re){ for(var i=0;i<cands.length;i++){ var t=(cands[i].textContent||cands[i].value||'').trim(); if(re.test(t)) return cands[i]; } return null; }
    var refs=[ find(/Imprimir Pendientes/i), find(/Imprimir Procesados/i) ].filter(Boolean);
    if(!refs.length){ var any=find(/Imprimir/i); if(any) refs=[any]; }
    refs.forEach(function(ref){
      if(ref.previousElementSibling && ref.previousElementSibling.classList && ref.previousElementSibling.classList.contains('fm-bsearch')) return;
      ref.parentNode.insertBefore(makeSearchBar(), ref);
    });
  }

  // ---- MODO 3: HIS FUESMEN (hturno) ----
  function hisInputNear(el){
    var c = el.querySelector && el.querySelector('input'); if(c) return c;
    var sib=el.nextElementSibling, g=0;
    while(sib && g<4){
      if(sib.tagName==='INPUT') return sib;
      var inp=sib.querySelector && sib.querySelector('input[type=text],input:not([type])');
      if(inp) return inp;
      sib=sib.nextElementSibling; g++;
    }
    return null;
  }
  function hisFindField(re, maxLen){
    var els=[].slice.call(document.querySelectorAll('td,th,label,span,div,b'));
    for(var i=0;i<els.length;i++){
      var t=(els[i].textContent||'').replace(/\s+/g,' ').trim();
      if(re.test(t) && t.length<=(maxLen||16)){ var f=hisInputNear(els[i]); if(f) return f; }
    }
    return null;
  }
  function hisSetVal(el,v){ if(!el) return false; el.focus(); el.value=v;
    el.dispatchEvent(new Event('input',{bubbles:true}));
    el.dispatchEvent(new Event('change',{bubbles:true}));
    el.dispatchEvent(new Event('blur',{bubbles:true})); return true; }
  function hpad(n){ return (n<10?'0':'')+n; }
  function hfmt(d){ return hpad(d.getDate())+'/'+hpad(d.getMonth()+1)+'/'+d.getFullYear(); }
  function hisRango(d1,d2){ hisSetVal(hisFindField(/^Hasta/i,12), hfmt(d2)); hisSetVal(hisFindField(/^Desde/i,12), hfmt(d1)); }
  function hisBuscar(msg){
    var btn=document.querySelector('input.ui-button-buscar, input[name="BUTTON7"], input[value="BUSCAR" i]');
    if(!btn){ btn=[].slice.call(document.querySelectorAll('input[type=submit],input[type=SUBMIT],input[type=button],button')).filter(function(b){ return /^\s*buscar\s*$/i.test(b.value||b.textContent||''); })[0]; }
    // Solo click: dispara el AJAX de GeneXus (igual que cuando lo aprieta una persona).
    // NO usar requestSubmit(): fuerza un envio nativo y RECARGA la pagina, lo que rompe el loop SIN TURNO.
    if(btn){ toast(msg,'#0969da'); setTimeout(function(){ btn.click(); }, 300); }
    else { toast('Completado. No encontre BUSCAR; apretalo vos.','#9a6700'); }
  }
  function hisMode(turno){
    var campo=hisFindField(/^N[º°o]?\.?\s*Turno/i, 14);
    if(!campo){ toast('No encontre el campo "N Turno". Pegá a mano (copiado): '+turno,'#9a6700'); return; }
    var doc=document.getElementById('_DOCUMENTOPERSONA'); if(doc) hisSetVal(doc,'');
    hisSetVal(campo, turno); campo.style.cssText+=';outline:3px solid #2ee6d6';
    var hoy=new Date(); var desde=new Date(); desde.setDate(desde.getDate()-179);
    hisRango(desde, hoy);
    hisBuscar('Buscando turno '+turno+'…');
  }
  function hisModeDni(dni, ref){
    var campo=document.getElementById('_DOCUMENTOPERSONA') || hisFindField(/N[º°o]?\.?\s*Doc/i,12) || hisFindField(/Documento/i,14);
    if(!campo){ toast('No encontre el campo Documento en el HIS. DNI: '+dni,'#9a6700'); return; }
    var tno=hisFindField(/^N[º°o]?\.?\s*Turno/i,14); if(tno) hisSetVal(tno,'0');
    hisSetVal(campo, dni); campo.style.cssText+=';outline:3px solid #2ee6d6';
    var m=(ref||'').match(/(\d{2})\D(\d{2})\D(\d{4})/);
    var base=m?new Date(+m[3], +m[2]-1, +m[1]):new Date();
    var d1=new Date(base); d1.setDate(d1.getDate()-3);
    var d2=new Date(base); d2.setDate(d2.getDate()+3);
    hisRango(d1, d2);
    hisBuscar('Buscando DNI '+dni+' (±3 días de '+hfmt(base)+')…');
  }
  var PEDIDOMAP={};
  function buildPedidoMap(list){ PEDIDOMAP={}; (list||[]).forEach(function(w){ if(w && w.TurnoN && w.PedidoMed) PEDIDOMAP[String(w.TurnoN)]=w.PedidoMed; }); }
  // ---- Copiar N Turno (grilla FUESMEN / HIS) - v7.26 --------
  // Boton chico junto al N Turno de cada fila para copiarlo al
  // portapapeles. La pagina es HTTP => navigator.clipboard puede
  // no estar disponible; fallback a textarea + execCommand('copy').
  function fmCopyText(text){
    try{ if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(String(text)); return true; } }catch(e){}
    try{
      var ta=document.createElement('textarea'); ta.value=String(text);
      ta.setAttribute('readonly',''); ta.style.cssText='position:fixed;top:-1000px;left:-1000px;opacity:0';
      document.body.appendChild(ta); ta.focus(); ta.select();
      try{ ta.setSelectionRange(0, ta.value.length); }catch(e){}
      var ok=false; try{ ok=document.execCommand('copy'); }catch(e){}
      ta.remove(); return ok;
    }catch(e){ return false; }
  }
  function hisCopyTurno(){
    [].slice.call(document.querySelectorAll('tr')).forEach(function(tr){
      if(tr.dataset.fmCopyT) return;
      var cells=[].slice.call(tr.querySelectorAll('td')); if(!cells.length) return;
      var turno=null, cell=null;
      for(var i=0;i<cells.length;i++){ var tx=(cells[i].textContent||'').replace(/\s+/g,''); var m=tx.match(/^(\d{6,8})(?!\d)/); if(m){ turno=m[1]; cell=cells[i]; break; } }
      if(!turno) return;
      tr.dataset.fmCopyT='1';
      if(cell.querySelector('.fm-copy-turno')) return;
      var t=turno;
      var btn=document.createElement('button'); btn.type='button'; btn.className='fm-copy-turno';
      btn.title='Copiar N Turno '+t; btn.textContent='\u{1F4CB}';
      btn.style.cssText='margin-left:6px;font:800 12px Segoe UI;line-height:1;color:#1f6feb;background:#eef4ff;border:1px solid #1f6feb;padding:2px 6px;border-radius:5px;cursor:pointer;vertical-align:middle;display:inline-block';
      btn.addEventListener('click', function(ev){
        ev.stopPropagation(); ev.preventDefault();
        var ok=fmCopyText(t);
        btn.textContent = ok ? '\u2714' : '\u2716';
        btn.style.background = ok ? '#eafbf0' : '#ffebe9';
        btn.style.borderColor = ok ? '#2ea043' : '#d1242f';
        if(typeof toast==='function') toast((ok?'Copiado N Turno ':'No pude copiar ')+t, ok?'#2ea043':'#d1242f');
        setTimeout(function(){ btn.textContent='\u{1F4CB}'; btn.style.background='#eef4ff'; btn.style.borderColor='#1f6feb'; }, 1200);
      }, true);
      cell.appendChild(btn);
    });
  }
  function annotateHisGrid(){
    if(!Object.keys(PEDIDOMAP).length) return;
    [].slice.call(document.querySelectorAll('tr')).forEach(function(tr){
      if(tr.dataset.fmHis) return;
      var cells=[].slice.call(tr.querySelectorAll('td')); if(!cells.length) return;
      var turno=null, cell=null;
      for(var i=0;i<cells.length;i++){ var tx=(cells[i].textContent||'').replace(/\s+/g,''); var m=tx.match(/^(\d{6,8})/); if(m && PEDIDOMAP[m[1]]){ turno=m[1]; cell=cells[i]; break; } }
      if(!turno) return;
      tr.dataset.fmHis='1';
      var b=document.createElement('div'); b.className='fm-his-pedido'; b.setAttribute('data-turno',turno);
      b.style.cssText='font:800 12px Segoe UI;color:#0a5c28;background:#eafbf0;border:1px solid #2ea043;padding:2px 7px;border-radius:5px;margin-top:3px;display:inline-block';
      b.textContent='N° Ref: '+PEDIDOMAP[turno];
      cell.appendChild(b);
    });
  }

  // ============================================================
  // ===== SIN TURNO: automatizacion (v7) =======================
  //  A (FUESMEN) busca el DNI +-3 dias del pedido. Si la grilla
  //  vuelve VACIA -> candidato a anular. B (Italiano) muestra el
  //  lote y SOLO anula (baja()) tras confirmacion del operador.
  //  Puente entre ventanas: tabla Supabase fuesmen_sinturno.
  // ============================================================
  function sbStUpsert(rows, cb){
    sbWithToken(function(t){ if(!t){ cb&&cb(false); return; }
      GM_xmlhttpRequest({ method:'POST', url:SB_URL+'/rest/v1/fuesmen_sinturno',
        headers:{ 'apikey':SB_KEY,'Authorization':'Bearer '+t,'Content-Type':'application/json','Prefer':'resolution=merge-duplicates' },
        data:JSON.stringify(rows),
        onload:function(r){ cb&&cb(r.status>=200&&r.status<300, r); },
        onerror:function(){ cb&&cb(false); } });
    });
  }
  function sbStFetchMine(cb){
    sbWithToken(function(t){ if(!t){ cb&&cb([]); return; }
      var since=new Date(Date.now()-30*60000).toISOString();
      var url=SB_URL+'/rest/v1/fuesmen_sinturno?select=pedido_id,informe_id,dni,fecha_pedido,estado,resultado'
            +'&usuario_email=eq.'+encodeURIComponent(sbEmail())
            +'&updated_at=gte.'+encodeURIComponent(since)+'&order=updated_at.asc';
      GM_xmlhttpRequest({ method:'GET', url:url,
        headers:{ 'apikey':SB_KEY,'Authorization':'Bearer '+t },
        onload:function(r){ var d=[]; try{ d=JSON.parse(r.responseText)||[]; }catch(e){} cb&&cb(d); },
        onerror:function(){ cb&&cb([]); } });
    });
  }
  function sbStSetEstado(pedidoId, estado, resultado){
    sbWithToken(function(t){ if(!t) return;
      GM_xmlhttpRequest({ method:'PATCH', url:SB_URL+'/rest/v1/fuesmen_sinturno?pedido_id=eq.'+encodeURIComponent(pedidoId),
        headers:{ 'apikey':SB_KEY,'Authorization':'Bearer '+t,'Content-Type':'application/json','Prefer':'return=minimal' },
        data:JSON.stringify({ estado:estado, resultado:resultado||'', updated_at:new Date().toISOString() }) });
    });
  }

  // ---------- B (Italiano): escaneo + flujo ----------
  function scanSinTurno(){
    var out=[], seen={};
    [].slice.call(document.querySelectorAll('[onclick*="informe("]')).forEach(function(a){
      if(a.offsetParent===null) return;
      var info=parseRow(a); if(!info||!info.tr) return;
      if(!info.tr.querySelector('.fm-dni-nomatch')) return; // SOLO los SIN TURNO reales
      if(!info.dni) return;
      var bj=info.tr.querySelector('[onclick*="baja("]');
      var mb=bj?(bj.getAttribute('onclick')||'').match(/baja\((\d+)\)/):null;
      if(!mb) return; // sin boton de baja -> no se toca
      var bajaId=mb[1];
      if(seen[bajaId]) return; seen[bajaId]=1;
      out.push({ baja_id:bajaId, informe_id:info.pedidoId||'', dni:onlyDigits(info.dni),
                 fecha_pedido:info.fechaPedido||'', paciente:info.paciente||'',
                 estudio:info.estudio||'' });
    });
    return out;
  }
  var ST_ITEMS=[];      // copia local con paciente (NO se sube a Supabase)
  var ST_POLL=null;
  function stItemByPedido(pid){ for(var i=0;i<ST_ITEMS.length;i++){ if(ST_ITEMS[i].baja_id===pid) return ST_ITEMS[i]; } return null; }
  function startSinTurnoFlow(){
    if(ST_POLL){ stShowProgressModal(); return; }
    var items=scanSinTurno();
    if(!items.length){ toast('No hay pedidos SIN TURNO visibles. Activá la vista 🚫 SIN TURNO primero.','#9a6700'); return; }
    var ok=window.confirm('Voy a buscar en FUESMEN '+items.length+' DNI (±3 días de la fecha del pedido).\n\nNO se borra nada todavía: al terminar te muestro cuáles quedaron SIN turno para que confirmes la anulación.\n\nDejá abierta la pestaña de FUESMEN. ¿Empezar?');
    if(!ok) return;
    ST_ITEMS=items;
    var rows=items.map(function(it){ return {
      pedido_id:it.baja_id, informe_id:it.informe_id, dni:it.dni, fecha_pedido:it.fecha_pedido,
      estado:'buscando', resultado:'', usuario_email:sbEmail(), updated_at:new Date().toISOString() }; });
    sbStUpsert(rows, function(success){
      if(!success){ toast('No pude encolar el lote en Supabase. Probá salir y entrar.','#d1242f'); return; }
      try{ window.open('http://his.fuesmen.edu.ar:8180/his/servlet/hturno?0#fuesmenSinTurno=1','fuesmenHIS'); }catch(e){}
      toast('Lote encolado ('+rows.length+'). Buscando en FUESMEN…','#1f6feb');
      stShowProgressModal();
      ST_POLL=setInterval(stPoll, 3000); stPoll();
    });
  }
  function stCounts(jobs){
    var c={buscando:0,vacio:0,con:0,anulado:0,error:0,total:jobs.length};
    jobs.forEach(function(j){ if(j.estado==='buscando')c.buscando++; else if(j.estado==='vacio')c.vacio++;
      else if(j.estado==='con_resultados')c.con++; else if(j.estado==='anulado')c.anulado++; else if(j.estado==='error')c.error++; });
    return c;
  }
  function stPoll(){
    sbStFetchMine(function(jobs){
      // limitar a los del lote actual
      var mine=jobs.filter(function(j){ return stItemByPedido(j.pedido_id); });
      var c=stCounts(mine);
      stUpdateProgress(c);
      if(c.total && c.buscando===0){ clearInterval(ST_POLL); ST_POLL=null; stShowConfirmDelete(mine); }
    });
  }
  function stModalShell(id,title,color){
    var old=document.getElementById(id); if(old) old.remove();
    var ov=document.createElement('div'); ov.id=id;
    ov.style.cssText='position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;font-family:Segoe UI,sans-serif';
    var box=document.createElement('div'); box.style.cssText='background:#fff;max-width:620px;width:92%;max-height:84vh;display:flex;flex-direction:column;border-radius:12px;overflow:hidden;box-shadow:0 10px 40px rgba(0,0,0,.4)';
    var head=document.createElement('div'); head.style.cssText='background:'+color+';color:#fff;padding:12px 16px;font:800 15px Segoe UI;display:flex;justify-content:space-between;align-items:center';
    var ht=document.createElement('span'); ht.textContent=title; head.appendChild(ht);
    var x=document.createElement('button'); x.textContent='✕'; x.style.cssText='background:transparent;border:0;color:#fff;font-size:18px;cursor:pointer'; x.onclick=function(){ ov.remove(); }; head.appendChild(x);
    box.appendChild(head); ov.appendChild(box); document.body.appendChild(ov);
    return { ov:ov, box:box, head:ht };
  }
  function stShowProgressModal(){
    var s=stModalShell('fm-st-modal','🚫 Buscando SIN TURNO en FUESMEN…','#1f6feb');
    var body=document.createElement('div'); body.id='fm-st-body'; body.style.cssText='padding:16px;font:14px Segoe UI;color:#1f2328'; s.box.appendChild(body);
    var foot=document.createElement('div'); foot.style.cssText='padding:10px 16px;border-top:1px solid #eee;display:flex;gap:10px;justify-content:space-between;align-items:center';
    var hint=document.createElement('span'); hint.style.cssText='font:600 11px Segoe UI;color:#9a6700;flex:1';
    hint.textContent='Tené abierta la pestaña de FUESMEN logueada. Podés seguir trabajando; corre en segundo plano.';
    var stop=document.createElement('button'); stop.textContent='⛔ Detener';
    stop.style.cssText='font:800 13px Segoe UI;color:#fff;background:#d1242f;border:0;padding:9px 16px;border-radius:8px;cursor:pointer';
    stop.onclick=function(){ stStopAll(); };
    foot.appendChild(hint); foot.appendChild(stop);
    s.box.appendChild(foot);
    stUpdateProgress(stCounts(ST_ITEMS.map(function(){ return {estado:'buscando'}; })));
  }
  function stStopAll(){
    if(ST_POLL){ clearInterval(ST_POLL); ST_POLL=null; }
    sbWithToken(function(t){ if(!t) return;
      GM_xmlhttpRequest({ method:'PATCH',
        url:SB_URL+'/rest/v1/fuesmen_sinturno?estado=eq.buscando&usuario_email=eq.'+encodeURIComponent(sbEmail()),
        headers:{ 'apikey':SB_KEY,'Authorization':'Bearer '+t,'Content-Type':'application/json','Prefer':'return=minimal' },
        data:JSON.stringify({ estado:'error', resultado:'detenido por usuario', updated_at:new Date().toISOString() }),
        onload:function(){ toast('Búsqueda detenida. No se anuló nada.','#9a6700'); },
        onerror:function(){ toast('No pude avisar al servidor; cerrá la pestaña de FUESMEN para frenar.','#9a6700'); } });
    });
    var m=document.getElementById('fm-st-modal'); if(m) m.remove();
  }
  function stUpdateProgress(c){
    var body=document.getElementById('fm-st-body'); if(!body) return;
    var done=c.total-c.buscando;
    body.innerHTML='<div style="font:700 14px Segoe UI;margin-bottom:8px">Progreso: '+done+' / '+c.total+'</div>'
      +'<div style="height:10px;background:#eee;border-radius:6px;overflow:hidden;margin-bottom:14px"><div style="height:100%;width:'+(c.total?Math.round(done/c.total*100):0)+'%;background:#1f6feb"></div></div>'
      +'<div style="display:flex;gap:18px;flex-wrap:wrap;font:600 13px Segoe UI">'
      +'<span style="color:#1f6feb">🔎 Buscando: '+c.buscando+'</span>'
      +'<span style="color:#d1242f">🗑 Sin turno (anular): '+c.vacio+'</span>'
      +'<span style="color:#1a7f37">✓ Con turno: '+c.con+'</span>'
      +(c.error?'<span style="color:#9a6700">⚠ Error: '+c.error+'</span>':'')
      +'</div>';
  }
  function stShowConfirmDelete(jobs){
    var vacios=jobs.filter(function(j){ return j.estado==='vacio'; });
    var con=jobs.filter(function(j){ return j.estado==='con_resultados'; });
    var errs=jobs.filter(function(j){ return j.estado==='error'; });
    var s=stModalShell('fm-st-modal','🗑 Confirmar anulación ('+vacios.length+')','#d1242f');
    var body=document.createElement('div'); body.style.cssText='overflow:auto;padding:12px 16px;flex:1';
    if(con.length){
      var note=document.createElement('div'); note.style.cssText='background:#eafbf0;border:1px solid #2ea043;border-radius:8px;padding:8px 10px;margin-bottom:10px;font:600 12px Segoe UI;color:#1a7f37';
      note.textContent='ℹ '+con.length+' pedido(s) SÍ tienen turno en FUESMEN (±3 días) aunque faltaban en el export. NO se anulan: revisalos a mano.';
      body.appendChild(note);
    }
    if(errs.length){
      var en=document.createElement('div'); en.style.cssText='background:#fff8e5;border:1px solid #e0a106;border-radius:8px;padding:8px 10px;margin-bottom:10px;font:600 12px Segoe UI;color:#8a5a00';
      en.textContent='⚠ '+errs.length+' no se pudieron leer en FUESMEN. NO se anulan (quedan para revisar a mano).';
      body.appendChild(en);
    }
    if(!vacios.length){ var nd=document.createElement('div'); nd.style.cssText='color:#57606a;font:500 13px Segoe UI;padding:8px'; nd.textContent='No quedó ningún pedido para anular.'; body.appendChild(nd); }
    else {
      var hint=document.createElement('div'); hint.style.cssText='font:600 12px Segoe UI;color:#b3261e;margin-bottom:8px';
      hint.textContent='Estos pedidos NO tienen turno en FUESMEN en ±3 días. Al confirmar se anulan en Italiano (irreversible):';
      body.appendChild(hint);
      var tbl=document.createElement('table'); tbl.style.cssText='width:100%;border-collapse:collapse;font:13px Segoe UI';
      var hr=document.createElement('tr'); hr.style.cssText='text-align:left;color:#57606a;border-bottom:2px solid #eee';
      hr.innerHTML='<th style="padding:4px;width:28px"></th><th>Fecha</th><th>DNI</th><th>Paciente</th><th>Pedido</th>'; tbl.appendChild(hr);
      vacios.forEach(function(j){ var it=stItemByPedido(j.pedido_id)||{};
        var tr=document.createElement('tr'); tr.style.cssText='border-bottom:1px solid #f0f0f0';
        var cb='<td style="padding:4px"><input type="checkbox" class="fm-st-ck" data-pid="'+j.pedido_id+'" checked></td>';
        tr.innerHTML=cb+'<td style="color:#57606a">'+(it.fecha_pedido||'')+'</td><td>'+(it.dni||j.dni)+'</td>'
          +'<td style="color:#1f2328">'+(it.paciente||'')+'</td><td style="color:#1f6feb;font-weight:700">'+(it.estudio||'').slice(0,30)+'</td>';
        tbl.appendChild(tr); });
      body.appendChild(tbl);
    }
    s.box.appendChild(body);
    var foot=document.createElement('div'); foot.style.cssText='padding:12px 16px;border-top:1px solid #eee;display:flex;gap:10px;justify-content:flex-end;align-items:center';
    var cancel=document.createElement('button'); cancel.textContent='Cerrar (no anular)';
    cancel.style.cssText='font:700 13px Segoe UI;color:#24292f;background:#eaeef2;border:0;padding:9px 14px;border-radius:8px;cursor:pointer';
    cancel.onclick=function(){ s.ov.remove(); };
    var del=document.createElement('button'); del.textContent='🗑 Anular seleccionados';
    del.style.cssText='font:800 14px Segoe UI;color:#fff;background:'+(vacios.length?'#d1242f':'#6e7781')+';border:0;padding:10px 18px;border-radius:9px;cursor:'+(vacios.length?'pointer':'default'); del.disabled=!vacios.length;
    del.onclick=function(){
      var cks=[].slice.call(document.querySelectorAll('.fm-st-ck')).filter(function(c){ return c.checked; });
      var pids=cks.map(function(c){ return c.getAttribute('data-pid'); });
      if(!pids.length){ toast('No seleccionaste ninguno.','#9a6700'); return; }
      if(!window.confirm('Vas a ANULAR '+pids.length+' pedido(s) en Italiano, en tandas de '+ANUL_BATCH+' con confirmación. Es IRREVERSIBLE. ¿Confirmás?')) return;
      s.ov.remove(); anularStart(pids);
    };
    foot.appendChild(cancel); foot.appendChild(del); s.box.appendChild(foot);
  }
  // ---- Anulacion SIN TURNO: cola que SOBREVIVE las recargas (baja() recarga la pagina) ----
  //  Cada baja() hace un postback nativo que recarga el Italiano y borraria el loop en memoria.
  //  Por eso la lista de pedidos a anular vive en localStorage; en cada carga se reanuda sola.
  //  Procesa en tandas de ANUL_BATCH con confirmacion entre tandas y un boton PARAR.
  var ANUL_BATCH=20, ANUL_TRIES=0, ANUL_BUSY=false;
  function anularActive(){ try{ return localStorage.getItem('fuesmen_anular_active')==='1'; }catch(e){ return false; } }
  function anularGet(){ try{ return JSON.parse(localStorage.getItem('fuesmen_anular')||'[]'); }catch(e){ return []; } }
  function anularSet(q){ try{ localStorage.setItem('fuesmen_anular', JSON.stringify(q)); }catch(e){} }
  function anularNum(k,d){ var v; try{ v=parseInt(localStorage.getItem(k),10); }catch(e){ v=NaN; } return isNaN(v)?d:v; }
  function anularSetNum(k,v){ try{ localStorage.setItem(k,String(v)); }catch(e){} }
  function anularStop(msg){ try{ ['fuesmen_anular','fuesmen_anular_active','fuesmen_anular_batchleft','fuesmen_anular_done','fuesmen_anular_total'].forEach(function(k){ localStorage.removeItem(k); }); }catch(e){} var b=document.getElementById('fm-anular-stop'); if(b) b.remove(); if(msg) toast(msg,'#9a6700'); }
  function anularStart(pids){
    anularSet(pids);
    anularSetNum('fuesmen_anular_total', pids.length);
    anularSetNum('fuesmen_anular_done', 0);
    anularSetNum('fuesmen_anular_batchleft', ANUL_BATCH);
    try{ localStorage.setItem('fuesmen_anular_active','1'); }catch(e){}
    anularStopBtn(); anularProcess();
  }
  function anularStopBtn(){
    var b=document.getElementById('fm-anular-stop');
    if(!b){ b=document.createElement('button'); b.id='fm-anular-stop';
      b.style.cssText='position:fixed;left:16px;bottom:16px;z-index:100002;font:800 14px Segoe UI;color:#fff;background:#d1242f;border:0;padding:11px 18px;border-radius:10px;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.4)';
      b.onclick=function(){ anularStop('Anulación detenida ('+anularNum('fuesmen_anular_done',0)+'/'+anularNum('fuesmen_anular_total',0)+').'); };
      document.body.appendChild(b);
    }
    b.textContent='⛔ PARAR anulación ('+anularGet().length+' restantes)';
  }
  function anularPauseDialog(done,total,left){
    var s=stModalShell('fm-anular-pause','✋ Tanda completada','#9a6700');
    var body=document.createElement('div'); body.style.cssText='padding:16px;font:600 14px Segoe UI;color:#1f2328;line-height:1.5';
    body.innerHTML='Anulaste <b>'+done+'</b> de <b>'+total+'</b>. Quedan <b>'+left+'</b>.<br><br>¿Seguir con la próxima tanda de hasta '+ANUL_BATCH+'?';
    s.box.appendChild(body);
    var foot=document.createElement('div'); foot.style.cssText='padding:12px 16px;border-top:1px solid #eee;display:flex;gap:10px;justify-content:flex-end';
    var stop=document.createElement('button'); stop.textContent='Parar acá'; stop.style.cssText='font:700 13px Segoe UI;color:#24292f;background:#eaeef2;border:0;padding:9px 14px;border-radius:8px;cursor:pointer';
    stop.onclick=function(){ s.ov.remove(); anularStop('Anulación detenida ('+done+'/'+total+').'); };
    var cont=document.createElement('button'); cont.textContent='Continuar tanda'; cont.style.cssText='font:800 14px Segoe UI;color:#fff;background:#d1242f;border:0;padding:10px 18px;border-radius:9px;cursor:pointer';
    cont.onclick=function(){ s.ov.remove(); anularSetNum('fuesmen_anular_batchleft', ANUL_BATCH); anularProcess(); };
    foot.appendChild(stop); foot.appendChild(cont); s.box.appendChild(foot);
  }
  function anularProcess(){
    if(!anularActive() || ANUL_BUSY) return;
    var q=anularGet();
    var done=anularNum('fuesmen_anular_done',0), total=anularNum('fuesmen_anular_total',0);
    if(!q.length){ anularStop(); toast('✅ Anulación terminada ('+done+'/'+total+'). Recargá para ver la lista.','#1a7f37'); return; }
    anularStopBtn();
    var bleft=anularNum('fuesmen_anular_batchleft', ANUL_BATCH);
    if(bleft<=0){ anularPauseDialog(done,total,q.length); return; }
    var pid=q[0];
    var a=document.querySelector('[onclick*="baja('+pid+')"]');
    if(!a){
      if(ANUL_TRIES++ < 12){ setTimeout(anularProcess, 600); return; }
      ANUL_TRIES=0; q.shift(); anularSet(q); sbStSetEstado(pid,'error','no encontrado en Italiano (no se anuló)');
      setTimeout(anularProcess, 200); return;
    }
    ANUL_TRIES=0; ANUL_BUSY=true;
    q.shift(); anularSet(q);
    anularSetNum('fuesmen_anular_batchleft', bleft-1);
    anularSetNum('fuesmen_anular_done', done+1);
    sbStSetEstado(pid,'anulado','baja() ok');
    anularStopBtn();
    toast('Anulando '+pid+' ('+(done+1)+'/'+total+')…','#d1242f');
    a.click(); // recarga la pagina; anularProcess se reanuda al cargar
  }

  // ---------- A (FUESMEN): worker re-entrante ----------
  function hisResultCount(){
    var txt=(document.body.innerText||document.body.textContent||'');
    var mt=txt.match(/(\d+)\s*TURNOS/i);
    var me=txt.match(/(\d+)\s*ESTUDIOS/i);
    if(!mt) return { ok:false };
    var turnos=parseInt(mt[1],10);
    var estudios=me?parseInt(me[1],10):null;
    var vacio=(turnos===0 && (estudios===null || estudios===0));
    return { ok:true, turnos:turnos, estudios:estudios, vacio:vacio };
  }
  function stBannerA(c){
    var bar=document.getElementById('fm-st-banner');
    if(!c){ if(bar) bar.remove(); return; }
    if(!bar){ bar=document.createElement('div'); bar.id='fm-st-banner';
      bar.style.cssText='position:fixed;top:0;left:0;right:0;z-index:100002;background:#1f6feb;color:#fff;font:800 14px Segoe UI;padding:10px 16px;text-align:center;box-shadow:0 2px 10px rgba(0,0,0,.35)';
      document.body.appendChild(bar); }
    var done=c.total-c.buscando;
    bar.textContent='Asistente: buscando SIN TURNO en FUESMEN — '+done+' / '+c.total+' (no cierres esta pestaña)';
  }
  // --- A: worker POSTBACK-reentrante. VERIFICADO en vivo: BUSCAR es <input
  //     type=submit> con POST nativo => RECARGA la pagina. No es AJAX. Por eso
  //     el estado va en sessionStorage: cada carga (1) lee el resultado de la
  //     busqueda anterior y (2) dispara la siguiente, que recarga de nuevo. ---
  var ST_BUSY=false;            // candado sincrono dentro de una misma carga
  var ST_SEARCHING=false;       // ya disparamos BUSCAR; esperar la recarga (se resetea al recargar)
  var ST_JUST_DONE=null;        // id recien marcado en ESTA carga (evita repicarlo antes de que Supabase confirme)
  function sinturnoWorker(){
    if(ST_SEARCHING || ST_BUSY) return;
    // FUESMEN carga la pagina con 8 sub-frames vacios (chat, notificaciones,
    // syngovia, etc.) y Tampermonkey inyecta el userscript en TODOS. El form de
    // busqueda y el contador "X TURNOS" viven SOLO en el documento principal.
    // sessionStorage (fm_st_cur) se comparte entre frames del mismo origen: sin
    // este guard, un frame vacio gana la carrera, no encuentra el contador y
    // marca "error" borrando fm_st_cur antes de que el frame real lea el
    // resultado. => Solo procesa el frame que realmente tiene el formulario.
    if(!document.getElementById('_DOCUMENTOPERSONA')) return;
    ST_BUSY=true;
    var cur=sessionStorage.getItem('fm_st_cur');
    sbStFetchMine(function(jobs){
      var c=stCounts(jobs);
      // (1) Veniamos de una busqueda: la pagina ya recargo con su resultado.
      if(cur){
        try{ sessionStorage.removeItem('fm_st_cur'); }catch(e){}
        var job=null; jobs.forEach(function(j){ if(j.pedido_id===cur) job=j; });
        if(job && job.estado==='buscando'){
          var doc=document.getElementById('_DOCUMENTOPERSONA');
          var docVal=doc?onlyDigits(doc.value):'';
          // FUESMEN NO devuelve el DNI en el campo tras la recarga (vuelve vacio).
          // Por eso solo es "mismatch" real si el campo trae un valor NO vacio y distinto.
          // Si esta vacio, confiamos en la recarga y leemos el contador: hisResultCount()
          // ya valida que la pagina sea una grilla de resultados ("X TURNOS").
          if(!docVal || docVal===onlyDigits(job.dni)){
            var res=hisResultCount();
            if(res.ok){ sbStSetEstado(cur, res.vacio?'vacio':'con_resultados', res.turnos+' turnos / '+(res.estudios==null?'?':res.estudios)+' estudios'); }
            else { sbStSetEstado(cur,'error','sin contador tras la recarga'); }
          } else {
            sbStSetEstado(cur,'error','doc no coincide tras recarga ('+docVal+' vs '+job.dni+')');
          }
        }
        ST_JUST_DONE=cur; stBannerA(c); ST_BUSY=false;
        setTimeout(sinturnoWorker, 250);  // pasar al siguiente (misma carga)
        return;
      }
      // (2) Arrancar la proxima busqueda.
      var pend=jobs.filter(function(j){ return j.estado==='buscando' && j.pedido_id!==ST_JUST_DONE; });
      if(!jobs.length || !pend.length){ stBannerA(null); ST_BUSY=false; return; }
      stBannerA(c);
      var next=pend[0];
      try{ sessionStorage.setItem('fm_st_cur', next.pedido_id); }catch(e){}
      ST_SEARCHING=true; ST_BUSY=false;
      hisModeDni(next.dni, next.fecha_pedido); // setea doc + rango +-3 + click BUSCAR => RECARGA
      // Red de seguridad: si en 15s NO recargo (busqueda no se ejecuto), marcar error y seguir.
      setTimeout(function(){
        if(sessionStorage.getItem('fm_st_cur')===next.pedido_id){
          sbStSetEstado(next.pedido_id,'error','no se pudo ejecutar la busqueda en FUESMEN');
          try{ sessionStorage.removeItem('fm_st_cur'); }catch(e){}
          ST_SEARCHING=false; setTimeout(sinturnoWorker, 400);
        }
      }, 15000);
    });
  }

  var FM_SETUP_DONE=false;   // observer + timers escalonados: una sola vez por carga
  var WL_PAINTED_SIG=null;   // firma de la worklist ya pintada en esta carga
  function startListB(){
    function go(list){
      if(!Array.isArray(list)) list=[list];
      if(queueActive()){ injectToggle(); setTimeout(processQueue, 200); return; }
      buildIndex(list); buildPedidoMap(list); buildSafeIndex(list);
      injectToggle(); annotate();
      if(playActive() && !PLAY_RESUMED){ PLAY_RESUMED=true; setTimeout(function(){ annotate(); playStep(); }, 1800); }
      if(!FM_SETUP_DONE){
        FM_SETUP_DONE=true;
        [120,350,800,1600,3000].forEach(function(ms){ setTimeout(annotate, ms); });
        if(sessionStorage.getItem('fuesmen_justsaved')==='1'){ sessionStorage.removeItem('fuesmen_justsaved'); [1000,2000].forEach(function(ms){ setTimeout(nextPendingGreen, ms); }); }
        var t1; new MutationObserver(function(){ clearTimeout(t1); t1=setTimeout(annotate, 250); }).observe(document.body,{childList:true,subtree:true});
      }
    }
    injectToggle();
    if(anularActive()){ anularStopBtn(); setTimeout(anularProcess, 700); return; }
    // Mantener la vista ARRIBA tras cada accion (el postback de GeneXus salta al fondo).
    // Salvo en carga en lote (justsaved/cola), que scrollea al proximo pedido a proposito.
    // Se cancela si el usuario empieza a scrollear (wheel/touch).
    if(sessionStorage.getItem('fuesmen_justsaved')!=='1' && !queueActive()){
      var fmKillTop=false;
      var fmOnScroll=function(){ fmKillTop=true; window.removeEventListener('wheel',fmOnScroll); window.removeEventListener('touchmove',fmOnScroll); };
      window.addEventListener('wheel',fmOnScroll,{passive:true});
      window.addEventListener('touchmove',fmOnScroll,{passive:true});
      [0,150,450,900].forEach(function(ms){ setTimeout(function(){ if(!fmKillTop){ try{ window.scrollTo(0,0); }catch(e){} } }, ms); });
    }
    sbFetchUsuarios(function(){});

    // 1) PINTAR YA desde cache (si hay): saca la latencia de red del camino critico.
    var cached=wlCacheGet();
    if(cached && cached.list && cached.list.length){
      WL_PAINTED_SIG = cached.sig || wlSig(cached.list);
      go(cached.list);
      toast('Asistente activo · '+cached.list.length+' turnos · '+shortName(sbEmail()),'#0969da');
    }

    // 2) Refrescar en segundo plano; re-anotar SOLO si la worklist cambio.
    var fresh = cached && (Date.now()-(cached.t||0)) < WL_SOFT_MS;
    if(!fresh){
      sbFetchWorklistIfChanged(function(list){
        if(!list){ if(!cached) toast('No pude leer la worklist. ¿Sesión vencida? Probá salir y entrar.','#d1242f'); return; }
        var sig=wlSig(list);

        if(WL_PAINTED_SIG===sig) return;                 // sin cambios: no re-pintar
        if(WL_PAINTED_SIG!==null){ clearAnnotations(); toast('Worklist actualizada · '+list.length+' turnos','#1a7f37'); }
        else { toast('Asistente activo · '+list.length+' turnos · '+shortName(sbEmail()),'#0969da'); }
        WL_PAINTED_SIG=sig;
        go(list);
      });
    }

    sbFetchCargas(applyCargas);
    sbFetchRevisar(function(){ applyView(); });
    setInterval(function(){ sbFetchCargas(applyCargas); sbFetchRevisar(function(){ applyView(); applyCargas(); }); }, 30000);
  }

  function start(){
    showUpdatedOk();
    checkVersion();
    // v7.45: vuelve a revisar cada 3 min y al volver a la pestana, para avisar la version nueva sin recargar la pagina
    setInterval(checkVersion, 3*60*1000);
    document.addEventListener('visibilitychange', function(){ if(document.visibilityState==='visible' && Date.now()-LAST_VCHECK>60000) checkVersion(); });
    window.addEventListener('focus', function(){ if(Date.now()-LAST_VCHECK>60000) checkVersion(); });
    if(/his\.fuesmen\.edu\.ar/i.test(location.host)){
      function runHis(){
        var h=location.hash||'';
        var mt=h.match(/fuesmenTurno=(\d+)/);
        var md=h.match(/fuesmenDni=(\d+)/);
        if(!mt && !md) return;
        try{ history.replaceState(null,'',location.pathname+location.search); }catch(e){}
        if(mt){ hisMode(mt[1]); }
        else { var mr=h.match(/ref=([^&]+)/); hisModeDni(md[1], mr?decodeURIComponent(mr[1]):''); }
      }
      window.addEventListener('hashchange', runHis);
      runHis();
      // v7.20: gate TTL tambien en host FUESMEN (antes re-bajaba la worklist en cada postback -> egress)
      (function(){ var c=wlCacheGet(); if(c&&c.list&&c.list.length){ buildPedidoMap(c.list); annotateHisGrid(); } var fr=c&&(Date.now()-(c.t||0))<WL_SOFT_MS; if(!fr){ sbFetchWorklistIfChanged(function(l){ buildPedidoMap(l); annotateHisGrid(); }); } })(); hisCopyTurno();
      [500,1300,2600].forEach(function(ms){ setTimeout(annotateHisGrid, ms); setTimeout(hisCopyTurno, ms); });
      // v7: loop SIN TURNO (se auto-encadena; el interval solo lo arranca si aparecen jobs)
      sinturnoWorker();
      [900,2200].forEach(function(ms){ setTimeout(sinturnoWorker, ms); });
      setInterval(sinturnoWorker, 4000);
      // v7.46: PLAY HIS (solo responde la ventana fuesmenHIS)
      setInterval(playHisPoll, 1000);
      var ht; new MutationObserver(function(){ clearTimeout(ht); ht=setTimeout(function(){ annotateHisGrid(); hisCopyTurno(); },400); }).observe(document.body,{childList:true,subtree:true});
      return;
    }
    var input=document.querySelector('#numero_informe');
    if(input){ fillMode(input); return; }
    if(!/pedido-medico-grupo/i.test(location.pathname)){
      var pcx=playActive()?playGet('fm_play_cur',null):null;
      if(pcx && pcx.phase==='saving' && /hitalianomza/i.test(location.host)){ setTimeout(function(){ location.href='/main/pedido-medico-grupo.php'; }, 2000); }
      return;
    }
    sbWithToken(function(t){
      if(t){ enterApp(); }
      else { showLogin(enterApp); }
    });
  }

  // ---- Login UI ----
  function inpCss(){ return 'width:100%;box-sizing:border-box;font:14px Segoe UI;padding:9px 11px;margin-bottom:8px;border:2px solid #d0d7de;border-radius:8px'; }
  function showLogin(cb){
    if(document.getElementById('fm-login')) return;
    var ov=document.createElement('div'); ov.id='fm-login';
    ov.style.cssText='position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;font-family:Segoe UI,sans-serif';
    var box=document.createElement('div'); box.style.cssText='background:#fff;padding:22px;border-radius:12px;width:320px;box-shadow:0 10px 40px rgba(0,0,0,.4)';
    var h=document.createElement('div'); h.style.cssText='font:800 16px Segoe UI;color:#1f2328'; h.textContent='Asistente FUESMEN';
    var sub=document.createElement('div'); sub.style.cssText='font:13px Segoe UI;color:#57606a;margin:4px 0 14px'; sub.textContent='Ingresá con tu cuenta';
    var em=document.createElement('input'); em.type='email'; em.placeholder='Email'; em.style.cssText=inpCss();
    var pw=document.createElement('input'); pw.type='password'; pw.placeholder='Contraseña'; pw.style.cssText=inpCss();
    var er=document.createElement('div'); er.style.cssText='color:#d1242f;font:12px Segoe UI;min-height:16px;margin:2px 0 8px';
    var bt=document.createElement('button'); bt.textContent='Entrar'; bt.style.cssText='width:100%;font:700 14px Segoe UI;color:#fff;background:#1f6feb;border:0;padding:10px;border-radius:8px;cursor:pointer';
    function doLogin(){ er.textContent=''; bt.disabled=true; bt.textContent='Entrando…';
      sbLogin(em.value.trim(), pw.value, function(){ ov.remove(); cb && cb(); },
        function(d){ bt.disabled=false; bt.textContent='Entrar'; er.textContent=(d&&(d.error_description||d.msg||d.message))||'No pude entrar. Revisá email y contraseña.'; }); }
    bt.onclick=doLogin;
    pw.addEventListener('keydown',function(e){ if(e.key==='Enter') doLogin(); });
    box.appendChild(h); box.appendChild(sub); box.appendChild(em); box.appendChild(pw); box.appendChild(er); box.appendChild(bt);
    var bc=document.createElement('button'); bc.textContent='Cancelar (usar la página sin asistente)';
    bc.style.cssText='width:100%;font:600 13px Segoe UI;color:#57606a;background:transparent;border:0;padding:8px;margin-top:8px;cursor:pointer;text-decoration:underline';
    bc.onclick=function(){ ov.remove(); };
    box.appendChild(bc);
    ov.appendChild(box); document.body.appendChild(ov); em.focus();
    if(LATEST_VER && verCmp(SCRIPT_VER,LATEST_VER)<0) markLoginOutdated(LATEST_VER);
  }

  function enterApp(){ checkMustChange(function(){ startListB(); }); }
  function checkMustChange(cb){
    sbWithToken(function(t){
      if(!t){ cb(); return; }
      sbReq('GET','/auth/v1/user', t, null,
        function(u){ var mc = u && u.user_metadata && u.user_metadata.must_change; if(mc){ showChangePassword(cb); } else { cb(); } },
        function(){ cb(); });
    });
  }
  function showChangePassword(cb){
    if(document.getElementById('fm-cp')) return;
    var ov=document.createElement('div'); ov.id='fm-cp';
    ov.style.cssText='position:fixed;inset:0;z-index:100001;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;font-family:Segoe UI,sans-serif';
    var box=document.createElement('div'); box.style.cssText='background:#fff;padding:22px;border-radius:12px;width:340px;box-shadow:0 10px 40px rgba(0,0,0,.4)';
    var h=document.createElement('div'); h.style.cssText='font:800 16px Segoe UI;color:#1f2328'; h.textContent='Creá tu contraseña';
    var sub=document.createElement('div'); sub.style.cssText='font:13px Segoe UI;color:#57606a;margin:4px 0 14px'; sub.textContent='Es tu primer ingreso. Elegí una contraseña nueva (mínimo 6).';
    var p1=document.createElement('input'); p1.type='password'; p1.placeholder='Nueva contraseña'; p1.style.cssText=inpCss();
    var p2=document.createElement('input'); p2.type='password'; p2.placeholder='Repetir contraseña'; p2.style.cssText=inpCss();
    var er=document.createElement('div'); er.style.cssText='color:#d1242f;font:12px Segoe UI;min-height:16px;margin:2px 0 8px';
    var bt=document.createElement('button'); bt.textContent='Guardar contraseña'; bt.style.cssText='width:100%;font:700 14px Segoe UI;color:#fff;background:#1f6feb;border:0;padding:10px;border-radius:8px;cursor:pointer';
    function save(){
      er.textContent='';
      if((p1.value||'').length<6){ er.textContent='Mínimo 6 caracteres.'; return; }
      if(p1.value!==p2.value){ er.textContent='No coinciden.'; return; }
      bt.disabled=true; bt.textContent='Guardando...';
      sbWithToken(function(t){
        if(!t){ er.textContent='Sesión vencida, volvé a entrar.'; bt.disabled=false; bt.textContent='Guardar contraseña'; return; }
        sbReq('PUT','/auth/v1/user', t, { password:p1.value, data:{ must_change:false } },
          function(){ ov.remove(); cb && cb(); },
          function(d){ bt.disabled=false; bt.textContent='Guardar contraseña'; er.textContent=(d&&(d.msg||d.error_description||d.message))||'No se pudo cambiar.'; });
      });
    }
    bt.onclick=save; p2.addEventListener('keydown',function(e){ if(e.key==='Enter') save(); });
    box.appendChild(h); box.appendChild(sub); box.appendChild(p1); box.appendChild(p2); box.appendChild(er); box.appendChild(bt);
    ov.appendChild(box); document.body.appendChild(ov); p1.focus();
  }
  function showUpdatedOk(){
    try{
      var last=localStorage.getItem('fuesmen_lastver');
      if(last && verCmp(last, SCRIPT_VER)<0){
        var bar=document.createElement('div'); bar.id='fm-ok';
        bar.style.cssText='position:fixed;top:0;left:0;right:0;z-index:100002;background:#1a7f37;color:#fff;font:800 15px Segoe UI,sans-serif;padding:12px 16px;display:flex;align-items:center;justify-content:center;gap:10px;box-shadow:0 2px 12px rgba(0,0,0,.35)';
        bar.textContent='✓ Asistente actualizado a v'+SCRIPT_VER+'. Ya podés seguir.';
        document.body.appendChild(bar);
        setTimeout(function(){ bar.style.transition='opacity .6s'; bar.style.opacity='0'; setTimeout(function(){ if(bar.parentNode) bar.remove(); },700); }, 6000);
      }
      localStorage.setItem('fuesmen_lastver', SCRIPT_VER);
    }catch(e){}
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start); else start();
})();

// >>> FM-REPORTE START (módulo Reporte/Excel "A revisar")
(function () {
  'use strict';
  if (window.__fmReporteInit) return; window.__fmReporteInit = true;

  function clean(s){ return (s||'').replace(/ /g,' ').replace(/\s+/g,' ').trim(); }
  function esc(s){ return (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  function stamp(){ var d=new Date(),p=function(n){return(n<10?'0':'')+n;}; return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'_'+p(d.getHours())+p(d.getMinutes()); }

  // ---- raspar la tabla "en proceso" (la de más filas) ----
  function scrape(){
    var t=null,max=0;
    [].slice.call(document.querySelectorAll('table')).forEach(function(x){ if(x.rows.length>max){max=x.rows.length;t=x;} });
    if(!t) return [];
    var out=[];
    for(var i=1;i<t.rows.length;i++){
      var c=t.rows[i].cells; if(c.length<6) continue;
      var paciente=c[1].innerText.trim(), prestador=c[2].innerText.trim(), detalle=c[3].innerText.trim(), accion=c[5].innerText.trim(), fecha=c[0].innerText.trim();
      var pacLines=paciente.split('\n').map(function(s){return s.replace(/ /g,' ').trim();}).filter(Boolean);
      var dm=(pacLines[0]||'').match(/^([A-Za-z]{2,4})\.?-?\s*([\d\.]+)/);
      var docTipo=dm?dm[1].toUpperCase():'', doc=dm?dm[2].replace(/\./g,''):'';
      var nombre='';
      for(var k=1;k<pacLines.length;k++){ if(!/^(Ubicaci|Servicio|O\.S|N[°º]|Ambulatorio|Internado)/i.test(pacLines[k])){ nombre=pacLines[k]; break; } }
      var ubic=(paciente.match(/Ubicaci[oó]n:\s*([^\n]+)/i)||[])[1]||'';
      var servicio=(paciente.match(/Servicio:\s*([^\n]+)/i)||[])[1]||'';
      var os=(paciente.match(/O\.S\.?:\s*([^\n]+)/i)||[])[1]||'';
      var tipo=ubic?'Internado':(/Ambulatorio/i.test(paciente)?'Ambulatorio':'');
      var presName=(prestador.split('\n').map(clean).filter(Boolean)[0])||'';
      var sinTurno=/sin turno/i.test(prestador), tram=/Tr[aá]mite incompleto/i.test(prestador);
      var aseg=(prestador.match(/Aseguradora:\s*([\s\S]*?)\s*(?=Cuenta:|$)/i)||[])[1]||'';
      var cuenta=(prestador.match(/Cuenta:\s*([^\n]+)/i)||[])[1]||'';
      var turnos=[];
      detalle.split('\n').forEach(function(ln){ var m=ln.match(/^Turno\s*(\d+)\s*-\s*(\d{4}-\d{2}-\d{2})\s*-\s*(.+)$/i); if(m) turnos.push({num:m[1],fecha:m[2],desc:clean(m[3])}); });
      var codigos=[]; detalle.split('\n').forEach(function(ln){ var m=ln.trim().match(/^(\d-\d{6})\s+(.+)$/); if(m) codigos.push(m[1]+' '+clean(m[2])); });
      var diag=(detalle.match(/Diagn[oó]stico\s*\n\s*([^\n]+)/i)||[])[1]||''; if(/^Observaci/i.test(diag)) diag='';
      var obs=(detalle.match(/Observaci[oó]n:\s*([^\n]*)/i)||[])[1]||'';
      var pm=accion.match(/Pedido N[°º]\s*(\d+)/i);
      var fl=fecha.split('\n').map(clean).filter(Boolean);
      out.push({pedidoNro:pm?pm[1]:'',docTipo:docTipo,doc:doc,nombre:clean(nombre),tipo:tipo,fecha:fl[0]||'',ubicacion:clean(ubic),servicio:clean(servicio),os:clean(os),aseguradora:clean(aseg),cuenta:clean(cuenta),prestador:presName,estadoTurno:sinTurno?'SIN TURNO':(tram?'Trámite incompleto':(turnos.length?'Turnos candidatos':'-')),nTurnos:turnos.length,turnos:turnos,codigos:codigos,diagnostico:clean(diag),observacion:clean(obs)});
    }
    return out;
  }

  // ---- construir el HTML del reporte ----
  function buildHTML(P){
    var nSin=P.filter(function(p){return p.estadoTurno==='SIN TURNO';}).length;
    var nTra=P.filter(function(p){return p.estadoTurno==='Trámite incompleto';}).length;
    var nInt=P.filter(function(p){return p.tipo==='Internado';}).length;
    var fechaGen=new Date().toLocaleString('es-AR');
    function tc(p){ return !p.turnos.length?'<span class="badge sin">'+esc(p.estadoTurno)+'</span>':'<span class="badge tra">'+p.nTurnos+' turno(s)</span><ul class="tlist">'+p.turnos.map(function(t){return '<li><b>'+esc(t.num)+'</b> · '+esc(t.fecha)+'<br><span class="td">'+esc(t.desc)+'</span></li>';}).join('')+'</ul>'; }
    var rh=P.map(function(p,i){
      var ubic=p.tipo==='Internado'?(esc(p.ubicacion)+(p.servicio?' · '+esc(p.servicio):'')):'Ambulatorio';
      var est=p.codigos.map(esc).join('<br>');
      return '<tr data-estado="'+esc(p.estadoTurno)+'" data-tipo="'+esc(p.tipo)+'" data-aseg="'+esc(p.aseguradora)+'" data-cuenta="'+esc(p.cuenta)+'"><td>'+(i+1)+'</td><td class="ped">'+esc(p.pedidoNro)+'</td><td class="dni">'+esc(p.docTipo)+' '+esc(p.doc)+'</td><td>'+esc(p.nombre)+'</td><td class="nw">'+esc(p.fecha)+'</td><td>'+ubic+'</td><td>'+esc(p.os)+'</td><td>'+esc(p.aseguradora)+'</td><td>'+esc(p.cuenta)+'</td><td>'+esc(p.prestador)+'</td><td>'+tc(p)+'</td><td>'+est+'</td><td>'+esc(p.diagnostico)+'</td><td>'+esc(p.observacion)+'</td></tr>';
    }).join('');
    var DATA=JSON.stringify(P).replace(/<\//g,'<\\/');
    return '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    +'<title>A revisar - Pedidos Médicos FUESMEN/Italiano - '+fechaGen+'</title>'
    +'<script src="https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx.bundle.js"><\/script>'
    +'<style>:root{--b:#b91c1c}*{box-sizing:border-box}body{font-family:system-ui,Segoe UI,Arial,sans-serif;margin:0;color:#1f2937;background:#f3f4f6}header{background:var(--b);color:#fff;padding:14px 20px}header h1{margin:0;font-size:18px}header .sub{font-size:12px;opacity:.9;margin-top:3px}.bar{position:sticky;top:0;background:#fff;padding:10px 20px;border-bottom:1px solid #e5e7eb;display:flex;gap:10px;flex-wrap:wrap;align-items:center;z-index:5}.bar input,.bar select{padding:7px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:13px}.bar input{flex:1;min-width:220px}.btn{border:0;border-radius:6px;padding:8px 12px;font-weight:700;font-size:13px;cursor:pointer;color:#fff}.btn.x{background:#1f883d}.btn.c{background:#0969da}.btn.r{background:#6e7781}.stat{font-size:12px;background:#eef2ff;color:#3730a3;padding:5px 9px;border-radius:20px;font-weight:600}.stat.r{background:#fee2e2;color:#991b1b}.stat.y{background:#fef9c3;color:#854d0e}.wrap{overflow:auto;padding:0 12px 40px}table{border-collapse:collapse;width:100%;background:#fff;font-size:12px}th,td{border:1px solid #e5e7eb;padding:6px 8px;vertical-align:top;text-align:left}th{background:#374151;color:#fff;position:sticky;top:58px;z-index:4;font-size:11px;white-space:nowrap}tr:nth-child(even){background:#fafafa}td.dni{font-weight:700;white-space:nowrap;color:#0f766e}td.ped{font-weight:600}td.nw{white-space:nowrap}.badge{display:inline-block;padding:2px 7px;border-radius:10px;font-size:10px;font-weight:700}.badge.sin{background:#fee2e2;color:#991b1b}.badge.tra{background:#fef9c3;color:#854d0e}ul.tlist{margin:5px 0 0;padding-left:14px}ul.tlist li{margin-bottom:4px}.td{color:#6b7280;font-size:11px}.hide{display:none}@media print{.bar{display:none}th{position:static}}</style></head><body>'
    +'<header><h1>Pedidos Médicos — Pestaña "A revisar"</h1><div class="sub">Hospital Italiano Mza. / FUESMEN-FINAMED · Generado: '+fechaGen+' · Total: '+P.length+' pedidos</div></header>'
    +'<div class="bar"><input id="q" placeholder="Buscar por DNI, nombre, prestador, estudio, N° turno, pedido..."><select id="fEstado"><option value="">Todos los estados</option><option>SIN TURNO</option><option>Trámite incompleto</option></select><select id="fTipo"><option value="">Amb. + Internado</option><option>Ambulatorio</option><option>Internado</option></select><select id="fAseg"><option value="">Toda Aseguradora</option></select><select id="fCuenta"><option value="">Toda Cuenta</option></select>'
    +'<button class="btn r" id="bClr">Limpiar</button><button class="btn x" id="bx">⬇ Exportar Excel</button><button class="btn c" id="bc">⬇ CSV</button>'
    +'<span class="stat">Total: '+P.length+'</span><span class="stat r">Sin turno: '+nSin+'</span><span class="stat y">Trámite incompleto: '+nTra+'</span><span class="stat">Internados: '+nInt+'</span><span class="stat" id="shown"></span></div>'
    +'<div class="wrap"><table id="t"><thead><tr><th>#</th><th>N° Pedido</th><th>Documento</th><th>Paciente</th><th>Fecha y hora</th><th>Tipo / Ubicación</th><th>O.S.</th><th>Aseguradora</th><th>Cuenta</th><th>Prestador</th><th>Turno(s)</th><th>Estudios solicitados</th><th>Diagnóstico</th><th>Observación</th></tr></thead><tbody>'+rh+'</tbody></table></div>'
    +'<script>var DATA='+DATA+';'
    +'var q=document.getElementById("q"),fe=document.getElementById("fEstado"),ft=document.getElementById("fTipo"),fa=document.getElementById("fAseg"),fc=document.getElementById("fCuenta"),sh=document.getElementById("shown");'
    +'function uniq(key){var s={};DATA.forEach(function(p){var v=(p[key]||"").trim();if(v)s[v]=1;});return Object.keys(s).sort(function(a,b){return a.localeCompare(b);});}'
    +'function fill(sel,arr){arr.forEach(function(v){var o=document.createElement("option");o.value=v;o.textContent=v;sel.appendChild(o);});}'
    +'fill(fa,uniq("aseguradora"));fill(fc,uniq("cuenta"));'
    +'var rows=[].slice.call(document.querySelectorAll("#t tbody tr"));'
    +'function flt(){var s=q.value.toLowerCase(),e=fe.value,tp=ft.value,ag=fa.value,cu=fc.value,n=0;rows.forEach(function(r){var ok=(!s||r.textContent.toLowerCase().indexOf(s)>=0)&&(!e||r.getAttribute("data-estado")===e)&&(!tp||r.getAttribute("data-tipo")===tp)&&(!ag||r.getAttribute("data-aseg")===ag)&&(!cu||r.getAttribute("data-cuenta")===cu);r.className=ok?"":"hide";if(ok)n++;});sh.textContent="Mostrando: "+n;}'
    +'q.oninput=flt;fe.onchange=flt;ft.onchange=flt;fa.onchange=flt;fc.onchange=flt;'
    +'document.getElementById("bClr").onclick=function(){q.value="";fe.value="";ft.value="";fa.value="";fc.value="";flt();};'
    +'flt();'
    +'function stamp(){var d=new Date(),p=function(n){return(n<10?"0":"")+n;};return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate())+"_"+p(d.getHours())+p(d.getMinutes());}'
    +'function flat(){var out=[];DATA.forEach(function(p,i){var base={"#":i+1,"N° Pedido":p.pedidoNro,"Doc":p.docTipo,"Documento":p.doc,"Paciente":p.nombre,"Tipo":p.tipo||"","Ubicación":p.ubicacion||"","Servicio":p.servicio||"","O.S.":p.os||"","Aseguradora":p.aseguradora||"","Cuenta":p.cuenta||"","Prestador":p.prestador,"Fecha y hora":p.fecha,"Estado turno":p.estadoTurno,"Estudios solicitados":(p.codigos||[]).join(" | "),"Diagnóstico":p.diagnostico||"","Observación":p.observacion||""};'
    +'if(p.turnos&&p.turnos.length){p.turnos.forEach(function(t){var r={};for(var kk in base)r[kk]=base[kk];r["Turno N°"]=t.num;r["Turno Fecha"]=t.fecha;r["Turno Estudio"]=t.desc;out.push(r);});}else{var r2={};for(var kk2 in base)r2[kk2]=base[kk2];r2["Turno N°"]="";r2["Turno Fecha"]="";r2["Turno Estudio"]="";out.push(r2);}});return out;}'
    +'var COLS=["Fecha y hora","Turno N°","N° Pedido","Documento","Paciente","Estado turno","Estudios solicitados","Tipo","O.S.","Aseguradora","Cuenta","Observación"];var WID=[16,12,10,12,28,18,44,12,10,26,22,38];'
    +'document.getElementById("bx").onclick=function(){if(typeof XLSX==="undefined"){alert("No se pudo cargar la librería de Excel (sin internet). Usá el botón CSV.");return;}var rs=flat().map(function(r){var o={};COLS.forEach(function(c){o[c]=r[c];});return o;});var ws=XLSX.utils.json_to_sheet(rs,{header:COLS});var rg=XLSX.utils.decode_range(ws["!ref"]);ws["!cols"]=WID.map(function(w){return {wch:w};});ws["!autofilter"]={ref:ws["!ref"]};ws["!rows"]=[{hpt:30}];var thin={style:"thin",color:{rgb:"D9D9D9"}};var bd={top:thin,bottom:thin,left:thin,right:thin};var num={"Turno N°":1,"Documento":1,"N° Pedido":1};for(var C=rg.s.c;C<=rg.e.c;C++){var h=ws[XLSX.utils.encode_cell({r:0,c:C})];if(h)h.s={font:{bold:true,sz:11,color:{rgb:"FFFFFF"}},fill:{patternType:"solid",fgColor:{rgb:"1F4E5F"}},alignment:{horizontal:"center",vertical:"center",wrapText:true},border:bd};}for(var R=1;R<=rg.e.r;R++){for(var K=rg.s.c;K<=rg.e.c;K++){var cl=ws[XLSX.utils.encode_cell({r:R,c:K})];if(!cl)continue;var isN=num[COLS[K]]===1;cl.s={alignment:{vertical:"top",wrapText:true,horizontal:isN?"center":"left"},border:bd,fill:{patternType:"solid",fgColor:{rgb:(R%2?"FFFFFF":"EAF1F4")}}};}}var wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"A revisar");XLSX.writeFile(wb,"A_revisar_FUESMEN_"+stamp()+".xlsx");};'
    +'document.getElementById("bc").onclick=function(){var rs=flat();var csv=COLS.join(";")+"\\n"+rs.map(function(r){return COLS.map(function(c){var v=r[c]==null?"":String(r[c]);return \'"\'+v.replace(/"/g,\'""\')+\'"\';}).join(";");}).join("\\n");var blob=new Blob(["\\ufeff"+csv],{type:"text/csv;charset=utf-8"});var a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="A_revisar_FUESMEN_"+stamp()+".csv";document.body.appendChild(a);a.click();setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},1500);};'
    +'<\/script></body></html>';
  }

  function openReport(){
    var P=scrape();
    if(!P.length){ alert('No se encontraron pedidos en la tabla "En proceso".'); return; }
    var w=window.open('','_blank');
    if(!w){ alert('El navegador bloqueó la ventana emergente. Permití pop-ups para este sitio y volvé a intentar.'); return; }
    w.document.open(); w.document.write(buildHTML(P)); w.document.close();
  }

  // ---- insertar el botón en la barra #fm-bar (idempotente) ----
  function injectBtn(){
    var bar=document.getElementById('fm-bar');
    if(!bar || document.getElementById('fm-bRep')) return;
    var b=document.createElement('button'); b.id='fm-bRep';
    b.textContent='📋 Reporte/Excel';
    b.style.cssText='font:700 13px Segoe UI;color:#fff;border:0;padding:9px 14px;border-radius:8px;cursor:pointer;box-shadow:0 3px 10px rgba(0,0,0,.3);background:#1f883d';
    b.title='Abre el reporte completo de "A revisar" con filtros y exportación a Excel/CSV';
    b.onclick=openReport;
    bar.appendChild(b);
  }
  setInterval(injectBtn, 1500);
  injectBtn();
})();
// <<< FM-REPORTE END



// >>> FM-OTORGAR START (v7.32) — boton "Otorgar turno": precarga Servicio/Estudio (+Aseguradora/Cuenta si internado) en Vista Semanal, y en Nuevo Turno Inst.Derivante=H ITALIANO (+INT si internado). Lee matricula/O.S./internado del detalle. Overlay ARRASTRABLE con DNI/matricula clickeables. Estado en localStorage (todas las pestanas).
(function () {
  'use strict';
  if (window.__fmOtorgarInit) return; window.__fmOtorgarInit = true;

  var HIS_VS = 'http://his.fuesmen.edu.ar:8180/his/servlet/hvistasemanal6';

  var STOP = ['DE','DEL','LA','EL','LOS','LAS','CON','SIN','POR','Y','O','A','EXP','EXPOSICION',
              'PRIMERA','SEGUNDA','OTROS','OTRO','OTRAS','REGIONES','ORGANOS','SIMPLE'];
  var SYN = { TELERX:'TELERRADIOGRAFIA', TELERADIOGRAFIA:'TELERRADIOGRAFIA', TELERAD:'TELERRADIOGRAFIA',
    RX:'RADIOGRAFIA', RADIOLOGIA:'RADIOGRAFIA', ECO:'ECOGRAFIA', ECODOPPLER:'ECOGRAFIA', DOPPLER:'ECOGRAFIA',
    DOPP:'ECOGRAFIA', DUPLEX:'ECOGRAFIA', TC:'TOMOGRAFIA', TAC:'TOMOGRAFIA', HELICOIDAL:'TOMOGRAFIA',
    RMN:'RESONANCIA', RM:'RESONANCIA', RNM:'RESONANCIA', TX:'TORAX' };
  function norm(s){ return (s||'').toString().toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^A-Z0-9 ]/g,' ').replace(/\s+/g,' ').trim(); }
  function tokens(s){ return norm(s).split(' ').map(function(t){ return SYN[t]||t; }).filter(function(t){ return t.length>=3 && STOP.indexOf(t)<0 && !/^[0-9]+$/.test(t); }); }
  function score(a,b){ var A=tokens(a),B=tokens(b); if(!A.length||!B.length) return 0; var sa={}; A.forEach(function(t){sa[t]=1;}); var sb={}; B.forEach(function(t){sb[t]=1;}); var i=0; Object.keys(sa).forEach(function(t){ if(sb[t]) i++; }); var u={}; A.concat(B).forEach(function(t){u[t]=1;}); return i/Object.keys(u).length; }
  function esc(s){ return (s||'').toString().replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
  function b64enc(o){ return btoa(unescape(encodeURIComponent(JSON.stringify(o)))); }
  function b64dec(s){ try{ return JSON.parse(decodeURIComponent(escape(atob(s)))); }catch(e){ return null; } }
  function copyClip(txt){
    try{ if(navigator.clipboard && navigator.clipboard.writeText){ navigator.clipboard.writeText(txt); return; } }catch(e){}
    try{ var ta=document.createElement('textarea'); ta.value=txt; ta.style.position='fixed'; ta.style.opacity='0'; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }catch(e){}
  }

  // ============================================================
  // ===============  LADO B (Hospital Italiano)  ===============
  // ============================================================
  function otTable(){
    var tabs=[].slice.call(document.querySelectorAll('table')), best=null;
    tabs.forEach(function(t){
      var hasP=[].slice.call(t.querySelectorAll('td,span,div')).some(function(c){ return /^\s*Pendiente\s*$/i.test(c.textContent||''); });
      var hasDni=/DNI[-\s]?\d{6,9}/.test(t.innerText||'');
      if(hasP && hasDni && (!best || t.rows.length<best.rows.length)) best=t;
    });
    return best;
  }
  function otExtract(tr){
    var cells=[].slice.call(tr.cells);
    var pacCell=cells.filter(function(c){ return /DNI[-\s]?\d/i.test(c.textContent||''); })[0];
    if(!pacCell) return null;
    var presCell=pacCell.nextElementSibling;
    var detCell=cells.filter(function(c){ return /Pedido/i.test(c.textContent||'') && /\d\s*-\s*\d{4,6}/.test(c.textContent||''); })[0];
    var accCell=cells[cells.length-1];
    var pacTxt=pacCell.innerText||'';
    var dni=(pacTxt.match(/DNI[-\s]?(\d{6,9})/)||[])[1]||'';
    var pacLines=pacTxt.split('\n').map(function(s){ return s.trim(); }).filter(Boolean);
    var paciente='';
    for(var k=0;k<pacLines.length;k++){ if(!/DNI[-\s]?\d/.test(pacLines[k]) && !/^(Ambulatorio|Internado|Ubicaci|Servicio|O\.S)/i.test(pacLines[k])){ paciente=pacLines[k]; break; } }
    var prestador=presCell ? ((presCell.innerText||'').trim().split('\n')[0]||'').trim() : '';
    var detTxt=detCell ? (detCell.innerText||'') : '';
    var mEst=detTxt.match(/(\d\s*-\s*\d{4,6})\s+([^\n]+)/);
    var pedidoId='';
    var infA=tr.querySelector('[onclick*="informe("]')||tr.querySelector('[onclick*="prt("]');
    if(infA){ var mm=(infA.getAttribute('onclick')||'').match(/(?:informe|prt)\((\d+)\)/); pedidoId=mm?mm[1]:''; }
    return { accCell:accCell, dni:dni, pac:paciente, med:prestador,
             cod:mEst?mEst[1].replace(/\s/g,''):'', est:mEst?mEst[2].trim():'', ped:pedidoId };
  }
  function fetchDetail(pedidoId){
    return new Promise(function(resolve){
      if(!pedidoId || !document.formulario){ resolve({}); return; }
      try{
        var f=document.formulario, body=new URLSearchParams();
        [].slice.call(f.elements).forEach(function(e){ if(e.name) body.set(e.name, e.value); });
        body.set('id_pedido_medico', pedidoId);
        fetch('pedido-medico-prt.php',{method:'POST',body:body})
          .then(function(r){ return r.text(); })
          .then(function(html){
            var doc=new DOMParser().parseFromString(html,'text/html');
            [].slice.call(doc.querySelectorAll('script,style')).forEach(function(s){ s.remove(); });
            var t=(doc.body?doc.body.textContent:'').replace(/\s+/g,' ').trim();
            var mat=(t.match(/Matr[ií]cula:?\s*(\d{2,7})/i)||[])[1]||'';
            var os=(t.match(/O\.?\s*S\.?\s*:\s*([A-Za-z0-9ÁÉÍÓÚÑ.][^]{1,40}?)(?:\s+(?:N[°º]|N[uú]mero|Cuenta|Ceja|Imprimir|Ambulatorio|Internado)\b|$)/i)||[])[1]
                 ||(t.match(/Otro\s*Social:\s*([A-Za-z0-9ÁÉÍÓÚÑ.][^]{1,40}?)(?:\s+(?:N[°º]|N[uú]mero|Cuenta|$))/i)||[])[1]||'';
            var ubic=(t.match(/Ubicaci[oó]n:\s*([^:]{0,60})/i)||[])[1]||'';
            var internado=/piso|sala|cama/i.test(ubic);
            resolve({ mat:mat, os:(os||'').trim(), int:internado });
          })
          .catch(function(){ resolve({}); });
      }catch(e){ resolve({}); }
    });
  }
  function otOpen(info){
    var w=null; try{ w=window.open('about:blank','fuesmenHIS'); }catch(e){}
    fetchDetail(info.ped).then(function(x){
      var pl={ est:info.est, cod:info.cod, dni:info.dni, pac:info.pac, med:info.med, ped:info.ped, mat:(x&&x.mat)||'', os:(x&&x.os)||'', int:!!(x&&x.int) };
      var url=HIS_VS+'?0#fmAlta='+b64enc(pl);
      if(w){ try{ w.location.href=url; return; }catch(e){} }
      window.open(url,'fuesmenHIS');
    });
  }
  function injectOtorgar(){
    var t=otTable(); if(!t) return;
    [].slice.call(t.rows).forEach(function(tr){
      if(!/DNI[-\s]?\d/i.test(tr.innerText||'')) return;
      if(tr.dataset.fmOt) return;
      var info=otExtract(tr); if(!info||!info.dni) return;
      tr.dataset.fmOt='1';
      var b=document.createElement('button'); b.className='fm-ot-btn';
      b.textContent='🎫 Otorgar turno';
      b.title='Abre FUESMEN, precarga Servicio+Estudio (+Aseguradora/Cuenta e INT si internado, +Inst.Derivante=H ITALIANO) y trae DNI+matricula+O.S. del pedido.';
      b.style.cssText='display:block;margin-top:6px;font:700 12px Segoe UI;color:#fff;background:#8250df;border:0;padding:7px 12px;border-radius:7px;cursor:pointer';
      b.onclick=function(ev){ ev.preventDefault(); otOpen(info); };
      (info.accCell||tr.cells[tr.cells.length-1]).appendChild(b);
    });
  }

  // ============================================================
  // ===================  LADO A (FUESMEN HIS)  =================
  // ============================================================
  function altaRead(){ try{ return JSON.parse(localStorage.getItem('fm_alta')||'null'); }catch(e){ return null; } }
  function altaSave(o){ try{ localStorage.setItem('fm_alta', JSON.stringify(o)); }catch(e){} }
  function altaClear(){ try{ localStorage.removeItem('fm_alta'); }catch(e){} }

  function inferServicio(est){
    var e=norm(est);
    if(/DOPPLER|DUPLEX/.test(e)) return 'ECOGRAFIA DOPPLER';
    if(/ECOGRAF|\bECO\b|TOCOGINECOL|OBSTETRIC/.test(e)) return 'ECOGRAFIA';
    if(/MAMOGRAF/.test(e)) return 'MAMOGRAFIA';
    if(/DENSITOMETR/.test(e)) return 'DENSITOMETRIA';
    if(/CENTELLO|GAMMA|SPECT/.test(e)) return 'CAMARA GAMMA';
    if(/\bPET\b/.test(e)) return 'PET';
    if(/RESONAN|\bRMN\b|\bRNM\b|\bRM\b/.test(e)) return 'RESONANCIA';
    if(/\bTC\b|\bTAC\b|TOMOGRAF|HELICOIDAL/.test(e)) return 'TOMOGRAFIA';
    if(/\bRX\b|TELERX|RAYOS|RADIOGRAF|\bTORAX\b/.test(e)) return 'RAYOS X';
    return '';
  }
  function pickOption(sel, want){
    var w=norm(want); var opts=[].slice.call(sel.options), exact=null, part=null;
    opts.forEach(function(o){ if(!o.value) return; var t=norm(o.text);
      if(t===w){ exact=o; }
      else if(!part && (t.indexOf(w)>=0 || w.indexOf(t)>=0) && t.length>1){ part=o; }
    });
    return exact||part;
  }
  function bestEstudio(sel, est){
    var best=null;
    [].slice.call(sel.options).forEach(function(o){ if(!o.value) return; var sc=score(est,o.text); if(!best||sc>best.sc) best={opt:o,sc:sc}; });
    return best;
  }
  function matchFinamed(sel){
    var opts=[].slice.call(sel.options), pref=null, any=null;
    opts.forEach(function(o){ if(!o.value) return; var t=norm(o.text);
      if(/FINAMED/.test(t)){ if(!any) any=o; if(/HOSP ITAL/.test(t) || /PROV/.test(t)){ if(!pref) pref=o; } }
    });
    return pref||any;
  }
  function matchCuenta(sel, os){
    var w=norm(os); if(!w) return null;
    var opts=[].slice.call(sel.options), exact=null, part=null, fuzzy=null, fz=0;
    opts.forEach(function(o){ if(!o.value) return; var t=norm(o.text);
      if(t===w) exact=o;
      else if(!part && w.length>=3 && (t.indexOf(w)>=0 || w.indexOf(t)>=0)) part=o;
      var sc=score(os,o.text); if(sc>fz){ fz=sc; fuzzy=o; }
    });
    return exact||part||(fz>=0.5?fuzzy:null);
  }
  function fmFire(el){
    try{ el.focus(); }catch(e){}
    try{ el.dispatchEvent(new Event('input',{bubbles:true})); }catch(e){}
    try{ el.dispatchEvent(new Event('change',{bubbles:true})); }catch(e){}
    try{ el.blur(); }catch(e){}
  }
  function flashStatus(msg){ var s=document.getElementById('fm-ot-status'); if(s){ s.textContent=msg; s.style.color='#1a7f37'; } }
  function pasteInto(fieldName, val, label){
    copyClip(val);
    var el=document.querySelector('[name="'+fieldName+'"]');
    if(el){ try{ el.focus(); }catch(e){} el.value=val; fmFire(el); flashStatus(label+' pegado ✓ ('+val+')'); }
    else { flashStatus('Copiado '+val+'. Abri el form de turno para pegar '+label); }
  }

  // Autocompletar el form de NUEVO TURNO (hturnosemanal5): Inst.Derivante=H ITALIANO siempre; INT si internado.
  function fillTurnoForm(p, raw){
    var inst=document.querySelector('[name="_INSTDERIVANTEID"]');
    if(!inst) return; // no estamos en el form de turno
    if(!raw.instDone){
      var target=null;
      [].slice.call(inst.options).forEach(function(o){ if(target) return; var t=norm(o.text);
        if(o.value==='2' || /\bH\s*ITALIANO\b/.test(t) || /HOSP.*ITAL/.test(t) || t==='ITALIANO') target=o; });
      if(target){ raw.instDone=1; altaSave(raw); if(inst.value!==target.value){ inst.value=target.value; fmFire(inst); } flashStatus('Inst. Derivante = H ITALIANO ✓'); }
    }
    if(p.int && !raw.tipoDone){
      var radios=[].slice.call(document.querySelectorAll('[name="_VMTIPOTURNO"]'));
      var intR=null;
      radios.forEach(function(r){ if(intR) return;
        var lab='';
        if(r.id){ var lb=document.querySelector('label[for="'+r.id+'"]'); if(lb) lab=lb.textContent||''; }
        if(!lab){ var ns=r.nextSibling, guard=0; while(ns && guard<4){ var tx=(ns.nodeType===3?ns.nodeValue:(ns.nodeType===1?ns.textContent:'')); if(tx && tx.trim()){ lab=tx; break; } ns=ns.nextSibling; guard++; } }
        var v=(r.value||'');
        if(v.trim()==='2' || /^INT$/i.test(v.trim()) || /\bINT\b/i.test(v) || /^\s*INT\b/i.test(lab) || /INTERNAD/i.test(lab)) intR=r; // _VMTIPOTURNO: value 2 = INT (verificado 2026-07-30)
      });
      if(intR){ raw.tipoDone=1; altaSave(raw); try{ intR.checked=true; }catch(e){} try{ intR.click(); }catch(e){} try{ intR.dispatchEvent(new Event('change',{bubbles:true})); }catch(e){} flashStatus('Tipo turno = INT ✓'); }
    }
  }

  function altaOverlay(p, status){
    var o=document.getElementById('fm-ot-ov');
    var sig=[p.dni,p.mat,p.os,p.int?'1':'0',status||''].join('|');
    if(o && o.dataset.sig===sig) return; // no re-renderizar si no cambio (preserva el drag)
    if(!o){ o=document.createElement('div'); o.id='fm-ot-ov';
      o.style.cssText='position:fixed;top:12px;right:12px;z-index:100000;width:312px;background:#fff;border:2px solid #8250df;border-radius:10px;box-shadow:0 6px 22px rgba(0,0,0,.32);font:13px Segoe UI;color:#1f2328;overflow:hidden';
      document.body.appendChild(o);
    }
    o.dataset.sig=sig;
    var chip='cursor:pointer;background:#efe9fc;border:1px solid #c9b8f2;border-radius:6px;padding:1px 7px;font-weight:800;color:#5a32a3;text-decoration:underline';
    o.innerHTML='<div id="fm-ot-head" style="background:#8250df;color:#fff;font-weight:800;padding:8px 12px;display:flex;justify-content:space-between;align-items:center;cursor:move;user-select:none">🎫 Turno a otorgar<span id="fm-ot-x" style="cursor:pointer">✕</span></div>'
      +'<div style="padding:10px 12px;line-height:1.6">'
      +'<div><b>DNI:</b> <span id="fm-ot-dni" style="'+chip+'" title="Clic: pega en Documento del paciente">'+esc(p.dni)+'</span></div>'
      +'<div><b>Paciente:</b> '+esc(p.pac)+'</div>'
      +'<div><b>Estudio:</b> '+esc((p.cod?p.cod+' ':'')+(p.est||''))+'</div>'
      +'<div><b>Medico:</b> '+esc(p.med)+'</div>'
      +(p.mat ? '<div><b>Matricula:</b> <span id="fm-ot-mat" style="'+chip+'" title="Clic: pega en Mat. Derivante">'+esc(p.mat)+'</span></div>' : '<div style="color:#b3261e"><b>Matricula:</b> no la pude leer del pedido</div>')
      +'<div><b>'+(p.int?'INTERNADO':'Ambulatorio')+'</b>'+(p.os?' · O.S.: '+esc(p.os):'')+'</div>'
      +'<div style="margin-top:6px;font-size:11px;color:#8a8a8a">Clic en DNI → Documento · clic en Matricula → Mat. Derivante · arrastra la barra para mover</div>'
      +'<div id="fm-ot-status" style="margin-top:8px;padding-top:8px;border-top:1px solid #eee;color:#5a32a3;font-weight:700">'+esc(status||'')+'</div>'
      +'</div>';
    var x=document.getElementById('fm-ot-x'); if(x) x.onclick=function(ev){ ev.stopPropagation(); o.remove(); altaClear(); };
    var dc=document.getElementById('fm-ot-dni'); if(dc) dc.onclick=function(){ pasteInto('_DOCUMENTOPACIENTE', p.dni, 'DNI'); };
    var mc=document.getElementById('fm-ot-mat'); if(mc) mc.onclick=function(){ pasteInto('_DERIVANTEMATRICULA', p.mat, 'Matricula'); };
    var head=document.getElementById('fm-ot-head');
    if(head){ head.onmousedown=function(e){
      if(e.target && e.target.id==='fm-ot-x') return;
      e.preventDefault();
      var rect=o.getBoundingClientRect(), offX=e.clientX-rect.left, offY=e.clientY-rect.top;
      o.style.right='auto'; o.style.left=rect.left+'px'; o.style.top=rect.top+'px';
      function mv(ev){ o.style.left=Math.max(0,ev.clientX-offX)+'px'; o.style.top=Math.max(0,ev.clientY-offY)+'px'; }
      function up(){ document.removeEventListener('mousemove',mv); document.removeEventListener('mouseup',up); }
      document.addEventListener('mousemove',mv); document.addEventListener('mouseup',up);
    }; }
  }

  function altaWorker(){
    var raw=altaRead(); if(!raw||!raw.payload) return;
    if(Date.now()-(raw.t||0) > 10*60000){ altaClear(); var ov=document.getElementById('fm-ot-ov'); if(ov) ov.remove(); return; }
    var p=raw.payload;
    altaOverlay(p, raw.msg||'Datos del pedido');       // SIEMPRE mostrar el cartel
    fillTurnoForm(p, raw);                              // autocompletar el form de turno si estamos ahi
    if(raw.done) return;                               // Vista Semanal ya completa
    var sv=document.querySelector('[name="_USUARIOSERVICIOID"]');
    var ev=document.querySelector('[name="_ESTUDIOID"]');
    if(!sv) return;                                    // no es la Vista Semanal
    raw.n=(raw.n||0)+1;
    if(raw.n>40){ raw.done=1; raw.msg='Revisa a mano (no pude autocompletar todo)'; altaSave(raw); altaOverlay(p,raw.msg); return; }
    altaSave(raw);

    // ---- paso 1: SERVICIO ----
    if(!raw.svDone){
      var want=inferServicio((p.est||'')+' '+(p.cod||''));
      var opt=want?pickOption(sv,want):null;
      if(!opt){ raw.svDone=1; raw.svFail=1; raw.done=1; raw.msg='Elegi Servicio y Estudio a mano'; altaSave(raw); altaOverlay(p,raw.msg); return; }
      if(sv.value!==opt.value){ sv.value=opt.value; raw.svDone=1; raw.msg='Cargando estudios de '+opt.text+'…'; altaSave(raw); altaOverlay(p,raw.msg); fmFire(sv); return; }
      raw.svDone=1; altaSave(raw);
    }

    // ---- paso 2: ESTUDIO ----
    if(!raw.esDone && ev){
      var best=bestEstudio(ev,p.est);
      if(best && best.sc>=0.34){
        if(ev.value!==best.opt.value){ ev.value=best.opt.value; fmFire(ev); }
        raw.esDone=1; raw.esName=best.opt.text; altaSave(raw);
        if(!p.int){ raw.done=1; raw.msg='✓ Servicio y estudio cargados. En el turno: Inst.Derivante=H ITALIANO auto. Segui a mano: hueco, paciente, financiador.'; altaSave(raw); altaOverlay(p,raw.msg); return; }
        raw.msg='Estudio cargado. Cargando financiador…'; altaSave(raw); altaOverlay(p,raw.msg);
      } else { raw.msg='Buscando el estudio…'; altaSave(raw); altaOverlay(p,raw.msg); return; }
    }

    // ---- paso 3/4: ASEGURADORA + CUENTA (solo internados) ----
    if(p.int && raw.esDone){
      var fin=document.querySelector('[name="_FINANCIADORID"]');
      var cta=document.querySelector('[name="_FINANCIADORCUENTAID"]');
      if(fin && !raw.asDone){
        var fopt=matchFinamed(fin);
        if(fopt){
          if(fin.value!==fopt.value){ fin.value=fopt.value; raw.asDone=1; raw.msg='Cargando cuentas de FINAMED…'; altaSave(raw); altaOverlay(p,raw.msg); fmFire(fin); return; }
          raw.asDone=1; altaSave(raw);
        } else { raw.asDone=1; raw.asFail=1; raw.done=1; raw.msg='✓ Servicio, estudio. Elegi Aseguradora y Cuenta a mano.'; altaSave(raw); altaOverlay(p,raw.msg); return; }
      }
      if(raw.asDone && !raw.ctDone){
        if(!cta){ raw.msg='Cargando cuentas…'; altaSave(raw); altaOverlay(p,raw.msg); return; }
        var copt=p.os?matchCuenta(cta,p.os):null;
        if(copt){ if(cta.value!==copt.value){ cta.value=copt.value; fmFire(cta); } raw.ctDone=1; raw.ctName=copt.text; altaSave(raw); }
        else { raw.ctDone=1; raw.ctFail=1; altaSave(raw); }
      }
      if(raw.asDone && raw.ctDone){
        raw.done=1;
        raw.msg='✓ Servicio, estudio, FINAMED'+(raw.ctFail?' · elegi la CUENTA a mano ('+(p.os||'?')+')':(raw.ctName?' · cuenta '+raw.ctName:''))+'. En el turno: Inst.Derivante=H ITALIANO + INT auto. Segui a mano: hueco, paciente.';
        altaSave(raw); altaOverlay(p,raw.msg); return;
      }
    }

    altaOverlay(p, raw.msg||'Procesando…');
  }

  // ============================================================
  // ========================  ARRANQUE  ========================
  // ============================================================
  if(/his\.fuesmen\.edu\.ar/i.test(location.host)){
    function readAltaHash(){
      var h=location.hash||''; var ma=h.match(/fmAlta=([^&]+)/); if(!ma) return;
      var pl=b64dec(ma[1]); if(pl){ altaSave({ payload:pl, t:Date.now(), n:0 }); }
      try{ history.replaceState(null,'',location.pathname+location.search); }catch(e){}
    }
    window.addEventListener('hashchange', function(){ readAltaHash(); altaWorker(); });
    window.addEventListener('storage', function(e){ if(e.key==='fm_alta') altaWorker(); });
    readAltaHash(); altaWorker();
    [400,900,1600,2600,4000,6000].forEach(function(ms){ setTimeout(altaWorker, ms); });
    setInterval(altaWorker, 2000);
    var to; new MutationObserver(function(){ clearTimeout(to); to=setTimeout(altaWorker,350); }).observe(document.body,{childList:true,subtree:true});
    return;
  }
  if(/hitalianomza/i.test(location.host) && /pedido-medico-grupo/i.test(location.pathname)){
    setInterval(injectOtorgar, 1500); injectOtorgar();
  }
})();
// <<< FM-OTORGAR END
// >>> PMV BEGIN (botón VER - ventana flotante del pedido médico)
(function () {
  'use strict';
  if (!/hitalianomza/i.test(location.host)) return;
  if (window.__pmvLoaded) return; window.__pmvLoaded = true;

  var KEY = 'pmv_wins_v3';
  var DATE_RE = /\d{2}\/\d{2}\/\d{4}/;
  var wins = [];          // {id,title,html,pno,x,y,w,h,min,z}
  var els = {};           // id -> elemento
  var zTop = 2147480000;

  // ---------- estilos ----------
  var st = document.createElement('style');
  st.textContent =
    '.pmv-btn{display:inline-flex;align-items:center;gap:4px;margin-top:6px;padding:5px 12px;border:0;border-radius:5px;background:#f59e0b;color:#fff;font:700 12px Arial,sans-serif;cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,.3)}' +
    '.pmv-btn:hover{background:#d97706}' +
    '.pmv-win{position:fixed;inset:auto;margin:0;padding:0;display:flex;flex-direction:column;overflow:hidden;min-width:320px;min-height:90px;background:#fff;color:#111;border:1px solid #d97706;border-radius:8px;box-shadow:0 8px 30px rgba(0,0,0,.45);font:13px Arial,sans-serif}' +
    '.pmv-hd{flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px;background:#f59e0b;color:#fff;font-weight:700;cursor:move;user-select:none;touch-action:none}' +
    '.pmv-hd .pmv-t{overflow:hidden;white-space:nowrap;text-overflow:ellipsis}' +
    '.pmv-hd button{border:0;border-radius:4px;padding:3px 9px;font-weight:700;cursor:pointer;margin-left:4px;font-size:12px}' +
    '.pmv-pr,.pmv-zo,.pmv-zi,.pmv-zf{background:#fff;color:#b45309}.pmv-zp{font-size:11px;font-weight:700;color:#fff;margin-right:4px;display:inline-block;min-width:34px;text-align:right}.pmv-mn{background:#fde68a;color:#78350f}.pmv-x{background:#7f1d1d;color:#fff}' +
    '.pmv-bd{flex:1 1 auto;overflow:auto;padding:6px;background:#fff}' +
    '.pmv-bd.pmv-frame{overflow:hidden;padding:0 0 14px 0}.pmv-if{display:block;width:100%;height:100%;border:0;background:#fff}' +
    '.pmv-bd table{width:100%;border-collapse:collapse}' +
    '.pmv-bd th,.pmv-bd td{vertical-align:top;text-align:left;padding:6px 8px}' +
    '.pmv-bd *{user-select:text}' +
    '.pmv-c{cursor:copy;border-radius:3px}.pmv-c:hover{background:#fde68a}.pmv-ok{background:#86efac!important}' +
    '.pmv-rz{position:absolute;z-index:5;background:transparent;touch-action:none}.pmv-win.pmv-min .pmv-rz{display:none}' +
    '.pmv-rz-n,.pmv-rz-s{left:12px;right:12px;height:6px;cursor:ns-resize}.pmv-rz-n{top:-2px}.pmv-rz-s{bottom:-2px}' +
    '.pmv-rz-e,.pmv-rz-w{top:12px;bottom:12px;width:6px;cursor:ew-resize}.pmv-rz-e{right:-2px}.pmv-rz-w{left:-2px}' +
    '.pmv-rz-nw,.pmv-rz-ne,.pmv-rz-sw,.pmv-rz-se{width:16px;height:16px}' +
    '.pmv-rz-nw{top:-2px;left:-2px;cursor:nwse-resize}.pmv-rz-se{bottom:-2px;right:-2px;cursor:nwse-resize}' +
    '.pmv-rz-ne{top:-2px;right:-2px;cursor:nesw-resize}.pmv-rz-sw{bottom:-2px;left:-2px;cursor:nesw-resize}' +
    '.pmv-win.pmv-min{height:auto!important;min-height:0;resize:none}.pmv-win.pmv-min .pmv-bd{display:none}' +
    '.pmv-toast{position:fixed;inset:auto;margin:0;border:0;overflow:visible;width:auto;height:auto;bottom:24px;left:50%;transform:translateX(-50%);background:#065f46;color:#fff;padding:8px 16px;border-radius:20px;font:600 13px Arial,sans-serif;z-index:2147483647;pointer-events:none}';
  document.head.appendChild(st);

  // ---------- persistencia ----------
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(wins.map(function (w) { var c = {}; for (var k in w) c[k] = w[k]; if (c.pno) delete c.html; return c; }))); } catch (e) {}
  }
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { return []; }
  }

  // ---------- copiar ----------
  function copy(text, el, doc) {
    doc = doc || document;
    var done = false;
    try { if (typeof GM_setClipboard === 'function') { GM_setClipboard(text, 'text'); done = true; } } catch (e) {}
    if (!done) {
      var ta = doc.createElement('textarea');
      ta.value = text; ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
      doc.body.appendChild(ta); ta.setAttribute('data-pmv-tmp', '1'); ta.select();
      try { doc.execCommand('copy'); } catch (e) {}
      ta.remove();
    }
    if (el) { el.classList.add('pmv-ok'); setTimeout(function () { el.classList.remove('pmv-ok'); }, 600); }
    var t = document.createElement('div');
    t.className = 'pmv-toast';
    t.textContent = 'Copiado: ' + (text.length > 60 ? text.slice(0, 60) + '…' : text);
    document.body.appendChild(t);
    try { t.setAttribute('popover', 'manual'); t.showPopover(); } catch (e) {}
    setTimeout(function () { t.remove(); }, 1200);
  }

  function norm(s) { return (s || '').replace(/\s+/g, ' ').trim(); }

  // ---------- snapshot del pedido (misma forma que la lista) ----------
  function snapshot(tr) {
    var table = tr.closest('table');
    var n = tr.children.length;
    var heads = [];
    if (table) {
      var hr = table.querySelector('thead tr') || table.rows[0];
      if (hr && hr !== tr) for (var i = 0; i < hr.children.length; i++) heads.push(norm(hr.children[i].textContent));
    }
    while (heads.length < n) heads.push('');

    var rc = tr.cloneNode(true);
    rc.removeAttribute('id'); rc.removeAttribute('data-pmv'); rc.removeAttribute('data-pmvid');
    // caja de "turnos posibles" con select
    rc.querySelectorAll('select').forEach(function (s) {
      var d = s.closest('div');
      if (d && !/^(td|th|tr)$/i.test(d.tagName) && d.querySelectorAll('select').length === 1 && d.textContent.length < 250) d.remove(); else s.remove();
    });
    // botones de acción conocidos y nuestro VER
    rc.querySelectorAll('button,a,span,div').forEach(function (e) {
      if (e.classList.contains('pmv-btn') || e.classList.contains('pmv2-btn') || e.classList.contains('fm-ot-btn')) { e.remove(); return; }
      if (e.children.length > 1) return;
      var t = norm(e.textContent).replace(/[^A-Za-zÁÉÍÓÚáéíóúñÑ ]/g, '').trim().toLowerCase();
      if (/^(otorgar turno|pendiente revisar|cargar|ver)$/.test(t)) e.remove();
    });
    // última celda: sacar íconos sin texto
    var last = rc.children[rc.children.length - 1];
    var lastEmpty = false;
    if (last) {
      last.querySelectorAll('a,button,input').forEach(function (e) { if (!norm(e.textContent)) e.remove(); });
      lastEmpty = !norm(last.textContent);
    }
    // inertizar
    rc.querySelectorAll('*').forEach(function (e) {
      Array.prototype.slice.call(e.attributes).forEach(function (a) {
        if (/^on/i.test(a.name) || a.name === 'id' || a.name === 'name') e.removeAttribute(a.name);
      });
      if (e.tagName === 'A') e.removeAttribute('href');
    });
    if (lastEmpty) { rc.removeChild(last); heads.pop(); }

    var tbl = document.createElement('table');
    if (table) tbl.className = table.className;
    var th = document.createElement('thead'), htr = document.createElement('tr');
    heads.forEach(function (h) { var c = document.createElement('th'); c.textContent = h; htr.appendChild(c); });
    th.appendChild(htr); tbl.appendChild(th);
    var tb = document.createElement('tbody'); tb.appendChild(rc); tbl.appendChild(tb);
    return tbl.outerHTML;
  }

  function idOf(tr) {
    var pb = tr.querySelector('a[onclick*="prt("]');
    var pm = pb && pb.getAttribute('onclick').match(/prt\(\s*(\d+)/);
    if (pm) return { id: 'p' + pm[1], pno: pm[1] };
    var tx = tr.innerText || '';
    var m = tx.match(/Pedido\s*N[°º]?\s*(\d+)/i);
    if (m) return { id: 'p' + m[1], pno: m[1] };
    var s = norm(tx), h = 0;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return { id: 'h' + h, pno: '' };
  }
  function titleOf(tr, pno) {
    var c = tr.children[1], nm = '';
    if (c) {
      var ls = (c.innerText || '').split('\n').map(norm).filter(Boolean);
      nm = ls.filter(function (l) { return !/^DNI/i.test(l); })[0] || '';
    }
    return 'Pedido médico' + (pno ? ' N° ' + pno : '') + (nm ? ' · ' + nm : '');
  }

  // ---------- celdas copiables ----------
  function makeCopyable(root) {
    var doc = root.ownerDocument, win = doc.defaultView || window;
    var tw = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), nodes = [], n;
    while ((n = tw.nextNode())) { if (norm(n.nodeValue) && !/^(script|style|noscript)$/i.test(n.parentNode.nodeName)) nodes.push(n); }
    nodes.forEach(function (t) {
      var sp = doc.createElement('span');
      sp.className = 'pmv-c'; sp.title = 'Click para copiar';
      t.parentNode.replaceChild(sp, t); sp.appendChild(t);
    });
    (root.nodeName === 'BODY' ? doc : root).addEventListener('click', function (ev) {
      var sp = ev.target.closest && ev.target.closest('.pmv-c');
      if (!sp) return;
      ev.preventDefault();
      var sel = win.getSelection && win.getSelection().toString();
      if (sel) return; // el usuario seleccionó texto a mano
      var txt = norm(sp.textContent), all = root.querySelectorAll('.pmv-c');
      if (/:$/.test(txt)) {
        var i = Array.prototype.indexOf.call(all, sp);
        if (all[i + 1]) txt = txt + ' ' + norm(all[i + 1].textContent);
      } else {
        var d = txt.match(/^DNI[-\s]?(\d+)$/i);
        if (d) txt = d[1];
      }
      copy(txt, sp, doc);
    }, true);
  }

  // Solo se pueden copiar estos campos del pedido: N° de pedido, nombre, DNI, código de práctica y matrícula
  function wrapRange(doc, node, from, to) {
    if (!node || from < 0 || to <= from) return;
    var r = doc.createRange(); r.setStart(node, from); r.setEnd(node, to);
    var sp = doc.createElement('span'); sp.className = 'pmv-c'; sp.title = 'Click para copiar';
    r.surroundContents(sp);
  }
  function wrapMatch(doc, textNode, re) {   // envuelve el grupo 1 del regex
    if (!textNode || textNode.nodeType !== 3) return;
    var m = re.exec(textNode.nodeValue);
    if (!m) return;
    var start = m.index + m[0].indexOf(m[1]);
    wrapRange(doc, textNode, start, start + m[1].length);
  }
  function nextText(el) {
    var n = el.nextSibling;
    while (n && !(n.nodeType === 3 && n.nodeValue.trim())) { if (n.nodeType === 1 && n.nodeName === 'BR') return null; n = n.nextSibling; }
    return n;
  }
  function makeCopyableDoc(body) {
    var doc = body.ownerDocument, win = doc.defaultView || window;
    // N° de pedido
    var nro = body.querySelector('table.width-30 tbody tr:last-child td');
    if (nro && nro.firstChild) wrapMatch(doc, nro.firstChild, /(\d+)/);
    // nombre y DNI
    Array.prototype.forEach.call(body.querySelectorAll('address strong'), function (st) {
      var t = (st.textContent || '').trim();
      if (/^Nombre y apellido/i.test(t)) wrapMatch(doc, nextText(st), /(\S[^\n]*?)\s*$/);
      else if (/^DNI$/i.test(t)) wrapMatch(doc, nextText(st), /(\d+)/);
    });
    // código de práctica (ej. 1-180112 -> 180112)
    Array.prototype.forEach.call(body.querySelectorAll('table.table-condensed tbody td'), function (td) {
      if (td.firstChild && td.firstChild.nodeType === 3 && /^\s*\d+-\d+/.test(td.firstChild.nodeValue)) wrapMatch(doc, td.firstChild, /^\s*\d+-(\d+)/);
    });
    // matrícula
    Array.prototype.forEach.call(body.querySelectorAll('strong'), function (st) {
      if (/Matr[ií]cula/i.test(st.textContent) && st.firstChild && st.firstChild.nodeType === 3) wrapMatch(doc, st.firstChild, /Matr[ií]cula:\s*(\d+)/i);
    });
    doc.addEventListener('click', function (ev) {
      var sp = ev.target.closest && ev.target.closest('.pmv-c');
      if (!sp) return;
      ev.preventDefault();
      copy(norm(sp.textContent), sp, doc);
    }, true);
    doc.addEventListener('copy', function (ev) {
      if (ev.target && ev.target.getAttribute && ev.target.getAttribute('data-pmv-tmp')) return;   // copia propia (textarea temporal)   // no permitir copiar otra cosa por selección
      var sel = win.getSelection && win.getSelection();
      var a = sel && sel.anchorNode && (sel.anchorNode.parentNode.closest ? sel.anchorNode.parentNode.closest('.pmv-c') : null);
      if (!a) ev.preventDefault();
    }, true);
  }

  // ---------- el pedido médico original (mismo que abre el botón imprimir) ----------
  function fetchDoc(pno) {
    var p = new URLSearchParams();
    var f = document.formulario || document.querySelector('form[name="formulario"]');
    if (f) Array.prototype.forEach.call(f.elements, function (e) { if (e.name) p.set(e.name, e.value); });
    p.set('id_pedido_medico', pno);
    return fetch(location.origin + '/main/pedido-medico-prt.php', { method: 'POST', body: p, credentials: 'same-origin' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(function (t) {
        var d = new DOMParser().parseFromString(t, 'text/html');
        var box = d.getElementById('ContenidoParaImprimir');
        var head = '';
        Array.prototype.forEach.call(d.querySelectorAll('link[rel="stylesheet"],style'), function (e) { head += e.outerHTML; });
        var body = box ? box.outerHTML : (d.body ? d.body.innerHTML : t);
        body = body.replace(/<script[\s\S]*?<\/script>/gi, '')
                   .replace(/\son[a-z]+\s*=\s*"[^"]*"/gi, '')
                   .replace(/\son[a-z]+\s*=\s*'[^']*'/gi, '');
        return '<!doctype html><html><head><meta charset="utf-8"><base href="' + location.origin + '/main/">' + head +
          '<style>html,body{background:#fff!important;margin:0}html{overflow:hidden!important}body{padding:12px}#ContenidoParaImprimir{width:100%!important;max-width:none!important;float:none!important;margin:0!important;padding:0!important}' +
          'body{-webkit-user-select:none;user-select:none}img{max-width:100%!important;height:auto!important}@media print{html{zoom:1!important;width:auto!important;margin:0!important}}.pmv-c{background:#bbf7d0;outline:2px solid #22c55e;outline-offset:1px;border-radius:3px;cursor:copy;padding:0 3px;-webkit-user-select:text;user-select:text}.pmv-c:hover{background:#4ade80}.pmv-ok{background:#16a34a!important;color:#fff!important}@media print{.pmv-c,.pmv-c:hover,.pmv-ok{background:none!important;outline:none!important;padding:0!important;border-radius:0!important;color:inherit!important;cursor:auto!important}}</style></head><body>' + body + '</body></html>';
      });
  }
  // ajusta (zoom) el pedido completo al tamano del recuadro, sin scroll
  function fitDoc(fr, w) {
    try {
      var d = fr.contentDocument;
      if (!d || !d.documentElement || !d.body) return;
      var vw = fr.clientWidth, vh = fr.clientHeight;
      if (vw < 60 || vh < 60) return;
      var de = d.documentElement;
      de.style.zoom = '1'; de.style.width = '620px'; de.style.margin = '0 auto';
      var H = d.body.scrollHeight;
      if (!H) return;
      var auto = Math.max(0.2, Math.min(3, vw / 620, vh / H) * 0.985);
      var z = (w && w.zoom) ? w.zoom : auto;
      if (w) w.curz = z;
      de.style.zoom = String(z);
      de.style.setProperty('overflow', (w && w.zoom) ? 'auto' : 'hidden', 'important');
      var lab = fr.closest && fr.closest('.pmv-win') && fr.closest('.pmv-win').querySelector('.pmv-zp');
      if (lab) lab.textContent = Math.round(z * 100) + '%';
      Array.prototype.forEach.call(d.images, function (im) {
        if (!im.__pf) { im.__pf = 1; im.addEventListener('load', function () { fitDoc(fr, w); }); }
      });
    } catch (e) {}
  }
  // zoom manual: factor sobre el zoom actual; w.zoom = null vuelve al ajuste automatico
  function zoomBy(w, el, f) {
    w.zoom = Math.max(0.2, Math.min(4, (w.zoom || w.curz || 1) * f));
    if (el.pmvFrame) fitDoc(el.pmvFrame, w);
    save();
  }
  function render(w, el, bd) {
    if (!w.pno) { bd.innerHTML = w.html || ''; makeCopyable(bd); return; }
    bd.classList.add('pmv-frame');
    var ck = 'pmv_doc_' + w.pno, cached = null;
    // fuera de la pagina de pedidos no hay formulario para pedir el documento: uso el guardado en esta pestana
    try { if (!/pedido-medico-grupo/i.test(location.pathname)) cached = sessionStorage.getItem(ck); } catch (e) {}
    function show(html) {
      try {
        for (var k = sessionStorage.length - 1; k >= 0; k--) { var nm = sessionStorage.key(k); if (nm && nm.indexOf('pmv_doc_') === 0) sessionStorage.removeItem(nm); }
        sessionStorage.setItem(ck, html);
      } catch (e) {}
      var fr = document.createElement('iframe');
      fr.className = 'pmv-if';
      fr.onload = function () {
        fitDoc(fr, w);
        try { makeCopyableDoc(fr.contentDocument.body); } catch (e) {}
        // Ctrl + rueda sobre el pedido = zoom
        try { fr.contentDocument.addEventListener('wheel', function (ev) { if (!ev.ctrlKey) return; ev.preventDefault(); zoomBy(w, el, ev.deltaY < 0 ? 1.1 : 1 / 1.1); }, { passive: false }); } catch (e) {}
      };
      bd.innerHTML = ''; bd.appendChild(fr);
      el.pmvFrame = fr;
      try { new ResizeObserver(function () { fitDoc(fr, w); }).observe(fr); } catch (e) {}
      fr.srcdoc = html;
    }
    if (cached) { show(cached); return; }
    bd.innerHTML = '<div style="padding:16px;color:#6b7280">Cargando pedido médico…</div>';
    fetchDoc(w.pno).then(show).catch(function () {
      bd.classList.remove('pmv-frame');
      if (w.html) { bd.innerHTML = w.html; makeCopyable(bd); }
      else bd.textContent = 'No se pudo cargar el pedido médico.';
    });
  }

  // ---------- imprimir ----------
  // Botón original: <a onclick="prt(NUMERO)"><i class="fa fa-print"></i></a>
  function printOriginal(w) {
    var trs = document.querySelectorAll('tr[data-pmvid]');
    for (var i = 0; i < trs.length; i++) {
      if (trs[i].dataset.pmvid !== w.id) continue;
      var p = trs[i].querySelector('a[onclick^="prt("],a[onclick*="prt("]');
      if (p) { p.click(); return; }
    }
    if (w.pno) {            // la fila ya no está: llamo a la misma función de la página
      var s = document.createElement('script');
      s.textContent = 'if(typeof prt==="function"){prt(' + parseInt(w.pno, 10) + ');}else{window.__pmvNoPrt=1;}';
      document.documentElement.appendChild(s); s.remove();
      if (!window.__pmvNoPrt) return;
    }
    printSnap(w);
  }
  function printSnap(w) {
    var f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    var css = Array.prototype.map.call(document.querySelectorAll('link[rel=stylesheet],style'), function (e) { return e.outerHTML; }).join('');
    f.srcdoc = '<!doctype html><html><head><meta charset="utf-8"><base href="' + location.origin + '/main/">' + css +
      '<style>.pmv-c{cursor:auto}body{background:#fff;margin:12px}</style></head><body><h3>' + (w.title || '') + '</h3>' + w.html + '</body></html>';
    f.onload = function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) {} setTimeout(function () { f.remove(); }, 60000); };
    document.body.appendChild(f);
  }

  // ---------- ventana ----------
  function front(w) { w.z = ++zTop; els[w.id].style.zIndex = w.z; }
  function build(w) {
    var el = document.createElement('div');
    el.className = 'pmv-win' + (w.min ? ' pmv-min' : '');
    el.style.cssText = 'left:' + w.x + 'px;top:' + w.y + 'px;width:' + w.w + 'px;height:' + w.h + 'px;z-index:' + w.z;
    el.innerHTML = '<div class="pmv-hd"><span class="pmv-t"></span><span style="white-space:nowrap">' +
      '<span class="pmv-zp" title="Zoom actual">100%</span>' +
      '<button class="pmv-zo" title="Alejar (Ctrl + rueda)">\u2212</button>' +
      '<button class="pmv-zi" title="Acercar (Ctrl + rueda)">+</button>' +
      '<button class="pmv-zf" title="Ajustar el pedido al recuadro">Ajustar</button>' +
      '<button class="pmv-pr" title="Imprimir el pedido médico">🖨 Imprimir</button>' +
      '<button class="pmv-mn" title="Minimizar / restaurar">—</button>' +
      '<button class="pmv-x" title="Cerrar">✕</button></span></div><div class="pmv-bd"></div>';
    el.querySelector('.pmv-t').textContent = w.title;
    var bd = el.querySelector('.pmv-bd');
    document.body.appendChild(el);
    try { el.setAttribute('popover', 'manual'); el.showPopover(); } catch (e) {}
    els[w.id] = el;
    render(w, el, bd);

    el.addEventListener('mousedown', function () { front(w); save(); }, true);
    el.querySelector('.pmv-zo').onclick = function () { zoomBy(w, el, 1 / 1.2); };
    el.querySelector('.pmv-zi').onclick = function () { zoomBy(w, el, 1.2); };
    el.querySelector('.pmv-zf').onclick = function () { w.zoom = null; if (el.pmvFrame) fitDoc(el.pmvFrame, w); save(); };
    el.querySelector('.pmv-pr').onclick = function () {
      if (el.pmvFrame && el.pmvFrame.contentWindow) { try { el.pmvFrame.contentWindow.focus(); el.pmvFrame.contentWindow.print(); return; } catch (e) {} }
      printOriginal(w);
    };
    el.querySelector('.pmv-mn').onclick = function () {
      w.min = !w.min; el.classList.toggle('pmv-min', w.min);
      if (!w.min) el.style.height = w.h + 'px';
      save();
    };
    el.querySelector('.pmv-x').onclick = function () {
      el.remove(); delete els[w.id];
      wins = wins.filter(function (x) { return x !== w; }); save();
    };
    // mover
    var hd = el.querySelector('.pmv-hd');
    hd.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button')) return;
      var dx = e.clientX - el.offsetLeft, dy = e.clientY - el.offsetTop;
      hd.setPointerCapture(e.pointerId);
      function mv(ev) {
        w.x = Math.max(0, Math.min(window.innerWidth - 80, ev.clientX - dx));
        w.y = Math.max(0, Math.min(window.innerHeight - 30, ev.clientY - dy));
        el.style.left = w.x + 'px'; el.style.top = w.y + 'px';
      }
      function up() { hd.removeEventListener('pointermove', mv); hd.removeEventListener('pointerup', up); save(); }
      hd.addEventListener('pointermove', mv); hd.addEventListener('pointerup', up);
    });
    hd.addEventListener('dblclick', function (e) { if (!e.target.closest('button')) el.querySelector('.pmv-mn').click(); });
    // redimensionar desde cualquier borde o vertice
    ['n', 's', 'e', 'w', 'nw', 'ne', 'sw', 'se'].forEach(function (dir) {
      var h = document.createElement('div');
      h.className = 'pmv-rz pmv-rz-' + dir;
      el.appendChild(h);
      h.addEventListener('pointerdown', function (e) {
        if (w.min) return;
        e.preventDefault(); e.stopPropagation();
        var sx = e.clientX, sy = e.clientY, x0 = el.offsetLeft, y0 = el.offsetTop, w0 = el.offsetWidth, h0 = el.offsetHeight;
        var MINW = 320, MINH = 160, R = x0 + w0, B = y0 + h0;
        h.setPointerCapture(e.pointerId);
        function mv(ev) {
          var dx = ev.clientX - sx, dy = ev.clientY - sy, nx = x0, ny = y0, nw = w0, nh = h0;
          if (dir.indexOf('e') >= 0) nw = Math.max(MINW, Math.min(w0 + dx, window.innerWidth - x0));
          if (dir.indexOf('s') >= 0) nh = Math.max(MINH, Math.min(h0 + dy, window.innerHeight - y0));
          if (dir.indexOf('w') >= 0) { nw = Math.max(MINW, Math.min(w0 - dx, R)); nx = R - nw; }
          if (dir.indexOf('n') >= 0) { nh = Math.max(MINH, Math.min(h0 - dy, B)); ny = B - nh; }
          w.x = nx; w.y = ny; w.w = nw; w.h = nh;
          el.style.left = nx + 'px'; el.style.top = ny + 'px'; el.style.width = nw + 'px'; el.style.height = nh + 'px';
        }
        function up() { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); save(); }
        h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
      });
    });
  }

  // tamano y lugar por defecto: arriba a la derecha
  function defGeo() {
    var W = window.innerWidth, H = window.innerHeight;
    var w = Math.min(516, W - 20), h = Math.min(692, H - 20);
    return { x: Math.max(10, W - w - 36), y: Math.max(10, Math.min(140, H - h - 10)), w: w, h: h };
  }

  function openWin(tr) {
    var k = idOf(tr);
    var ex = wins.filter(function (x) { return x.id === k.id; })[0];
    if (ex) {
      if (ex.min) els[ex.id].querySelector('.pmv-mn').click();
      front(ex); save(); return;
    }
    // solo una ventana a la vez: cierro las anteriores y heredo su posición y tamaño
    var prev = wins[wins.length - 1];
    wins.slice().forEach(function (o) {
      if (els[o.id]) { els[o.id].remove(); delete els[o.id]; }
    });
    wins = [];
    var g = prev ? { x: prev.x, y: prev.y, w: prev.w, h: prev.h } : defGeo();
    var w = {
      id: k.id, pno: k.pno, title: titleOf(tr, k.pno), html: snapshot(tr),
      x: g.x, y: g.y, w: g.w, h: g.h, min: false, z: ++zTop
    };
    wins.push(w); build(w); save();
  }

  // ---------- botones VER ----------
  function inject() {
    if (!/pedido-medico-grupo/i.test(location.pathname)) return;
    document.querySelectorAll('tr').forEach(function (tr) {
      if (tr.dataset.pmv || tr.closest('.pmv-win')) return;
      var c = tr.children;
      if (c.length < 5 || !DATE_RE.test(c[0].innerText || '')) return;
      tr.dataset.pmv = '1';
      tr.dataset.pmvid = idOf(tr).id;
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'pmv-btn'; b.textContent = '👁 VER';
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); openWin(tr); });
      c[c.length - 1].appendChild(b);
    });
  }

  // restaurar ventanas abiertas (sobreviven a recargas de la página)
  load().slice(-1).forEach(function (w) {
    if (!w || !w.id || els[w.id]) return;
    zTop = Math.max(zTop, w.z || 0);
    wins.push(w); build(w);
  });

  inject();
  var tmr = null;
  new MutationObserver(function () { clearTimeout(tmr); tmr = setTimeout(inject, 150); })
    .observe(document.body, { childList: true, subtree: true });
})();
// <<< PMV END

// >>> PMV-DESIGN BEGIN
(function () {
  'use strict';
  if (window.__fmDesign) return; window.__fmDesign = true;
  var BTN = '#fm-bar button,.fm-panel button,.fm-dni-nomatch button,[class^="fm-"] button,.fm-ot-btn,.fm-copy-turno,.fm-carga button,.pmv-btn,.pmv-hd button,[id^="fm-"] button';
  function sel(suffix) { return BTN.split(',').map(function (s) { return s + (suffix || ''); }).join(','); }
  var css =
    // ---- barra superior: sacar estos botones (siguen existiendo, solo se ocultan) ----
    '#fm-b1,#fm-b5,#fm-b6,#fm-b7,#fm-b4{display:none!important}' +
    '#fm-bar #fm-b4.fm-keep{display:inline-block!important}' +
    // ---- botones 3D ----
    sel() + '{background-image:linear-gradient(180deg,rgba(255,255,255,.30) 0%,rgba(255,255,255,.06) 48%,rgba(0,0,0,.16) 100%)!important;' +
    'border:1px solid rgba(0,0,0,.28)!important;border-top-color:rgba(255,255,255,.5)!important;' +
    'box-shadow:0 4px 0 rgba(0,0,0,.40),0 7px 10px rgba(0,0,0,.28),inset 0 1px 0 rgba(255,255,255,.40)!important;' +
    'text-shadow:0 1px 1px rgba(0,0,0,.45)!important;transform:translateY(0);' +
    'transition:transform .06s ease,box-shadow .06s ease,filter .12s ease!important}' +
    sel(':hover') + '{filter:brightness(1.10)!important}' +
    sel(':active') + '{transform:translateY(3px)!important;filter:brightness(.97)!important;' +
    'box-shadow:0 1px 0 rgba(0,0,0,.40),0 2px 4px rgba(0,0,0,.30),inset 0 2px 4px rgba(0,0,0,.28)!important}' +
    sel(':disabled') + '{filter:grayscale(.35)!important;transform:translateY(2px)!important;' +
    'box-shadow:0 2px 0 rgba(0,0,0,.25)!important;cursor:not-allowed!important}' +
    '.pmv-hd button{margin-bottom:4px}';
  var st = document.createElement('style');
  st.id = 'fm-design-css'; st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  // Los filtros (solo con turno / HAREFIELD / sin turno) quedan ocultos: si alguno quedo activo de antes, lo apago
  // para no dejar la lista filtrada sin boton para volver. Y "Detener carga" se muestra solo si hay una carga en curso.

  // ---- Pedido N: copiable y resaltado ----
  var css2 =
    '.fm-pedido{cursor:pointer!important;background:#bbf7d0!important;outline:2px solid #22c55e!important;outline-offset:1px;border-radius:5px;padding:2px 8px!important;display:inline-block!important;user-select:none;transition:background .15s}' +
    '.fm-pedido:hover{background:#86efac!important}' +
    '.fm-pedido.fm-ok{background:#16a34a!important;color:#fff!important}';
  var st2 = document.createElement('style'); st2.textContent = css2;
  (document.head || document.documentElement).appendChild(st2);
  function cp(text) {
    try { if (typeof GM_setClipboard === 'function') { GM_setClipboard(text, 'text'); return true; } } catch (e) {}
    var ta = document.createElement('textarea'); ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
    document.body.appendChild(ta); ta.select();
    var ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
    ta.remove(); return ok;
  }
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest && e.target.closest('.fm-pedido'); if (!el) return;
    var m = (el.dataset.num || el.textContent).match(/\d+/); if (!m) return;
    e.preventDefault(); e.stopPropagation();
    el.dataset.num = m[0];
    cp(m[0]);
    var old = el.textContent; el.classList.add('fm-ok'); el.textContent = '✓ Copiado ' + m[0];
    setTimeout(function () { el.classList.remove('fm-ok'); el.textContent = old; }, 900);
  }, true);
  document.addEventListener('mouseover', function (e) {
    var el = e.target && e.target.closest && e.target.closest('.fm-pedido'); if (el && !el.title) el.title = 'Click para copiar el número de pedido';
  });
  var offed = {};
  setInterval(function () {
    var b4 = document.getElementById('fm-b4');
    if (b4) b4.classList.toggle('fm-keep', /^⛔/.test(b4.textContent || ''));
    ['fm-b1', 'fm-b5', 'fm-b6'].forEach(function (id) {
      var b = document.getElementById(id);
      if (!b || offed[id]) return;
      var t = b.textContent || '';
      if (/Ver TODOS/i.test(t) || /^↩/.test(t)) { offed[id] = true; b.click(); }
      else if (t) offed[id] = true;
    });
  }, 800);
})();
// <<< PMV-DESIGN END