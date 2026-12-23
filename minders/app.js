(function(){
  "use strict";

  /* ---------------- icons ---------------- */
  var I = {
    home:'<path d="M4 10.2 12 4l8 6.2v8.1a1.6 1.6 0 0 1-1.6 1.6h-3.2v-6H8.8v6H5.6A1.6 1.6 0 0 1 4 18.3v-8.1Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
    clock:'<circle cx="12" cy="12" r="8.4" stroke="currentColor" stroke-width="1.7"/><path d="M12 7.4V12l3 1.9" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
    news:'<rect x="3.6" y="5.2" width="16.8" height="13.6" rx="2" stroke="currentColor" stroke-width="1.7"/><path d="M7 9h6M7 12.4h10M7 15.6h7" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    crown:'<path d="M3.6 8.2 7 11.4l5-6.6 5 6.6 3.4-3.2-1.6 10H5.2l-1.6-10Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>',
    video:'<rect x="3" y="6" width="12.6" height="12" rx="2.2" stroke="#19D8EF" stroke-width="1.6"/><path d="m15.6 13 5.4 3V8l-5.4 3v2Z" stroke="#19D8EF" stroke-width="1.6" stroke-linejoin="round"/>',
    audio:'<path d="M4 12h2.2l1.6-5.2 2.6 11L13.4 9l1.5 3h4.6" stroke="#19D8EF" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
    check:'<path d="M5 12.4l4.4 4.4 9.6-9.8" stroke="#19D8EF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
    lock:'<rect x="5" y="10.4" width="14" height="9.6" rx="2.2" stroke="#F5C86B" stroke-width="1.7"/><path d="M8.2 10.2V7.8a3.8 3.8 0 0 1 7.6 0v2.4" stroke="#F5C86B" stroke-width="1.7" stroke-linecap="round"/>',
    alert:'<path d="M12 4.6 21 20H3l9-15.4Z" stroke="#F2B33D" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 10.2v3.8" stroke="#F2B33D" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="16.6" r="1" fill="#F2B33D"/>',
    bad:'<path d="M12 3.4 3.6 18.6h16.8L12 3.4Z" stroke="#FF4D5E" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 9.4v3.6" stroke="#FF4D5E" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="15.6" r="1.1" fill="#FF4D5E"/>',
    good:'<path d="M12 2.8 5 5.6v5.9c0 4.3 3 8.3 7 9.3 4-1 7-5 7-9.3V5.6L12 2.8Z" stroke="#2ED19A" stroke-width="1.7" stroke-linejoin="round"/><path d="M8.7 11.9l2.3 2.3 4.3-4.4" stroke="#2ED19A" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    seal:'<circle cx="12" cy="12" r="8.4" stroke="#2ED19A" stroke-width="1.6"/><path d="M8.6 12.2l2.3 2.3 4.5-4.6" stroke="#2ED19A" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
    share:'<path d="M12 15.4V4.2M12 4.2 8.2 8M12 4.2 15.8 8" stroke="#E7EEF9" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 14v4.6a1.8 1.8 0 0 0 1.8 1.8h10.4A1.8 1.8 0 0 0 19 18.6V14" stroke="#E7EEF9" stroke-width="1.7" stroke-linecap="round"/>',
    doc:'<path d="M6 4.4h7.4L18 9v10.6a1.6 1.6 0 0 1-1.6 1.6H6a1.6 1.6 0 0 1-1.6-1.6V6A1.6 1.6 0 0 1 6 4.4Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M13.2 4.6V9H18M7.6 13h8M7.6 16.4h5.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    radar:'<circle cx="12" cy="12" r="8.4" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="4" stroke="currentColor" stroke-width="1.6"/><path d="M12 12 18 6.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
    bolt:'<path d="M13.4 3.4 5.8 13.6h5.2l-.8 7 7.6-10.2h-5.2l.8-7Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
    inf:'<path d="M8.6 9.6c-2 0-3.6 1.1-3.6 2.4s1.6 2.4 3.6 2.4c3.4 0 3.4-4.8 6.8-4.8 2 0 3.6 1.1 3.6 2.4s-1.6 2.4-3.6 2.4c-3.4 0-3.4-4.8-6.8-4.8Z" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>'
  };
  function svg(name, size, cls){
    return '<svg width="'+(size||20)+'" height="'+(size||20)+'" viewBox="0 0 24 24" fill="none"'+(cls?' class="'+cls+'"':'')+'>'+I[name]+'</svg>';
  }
  function esc(s){
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  /* ---------------- state ---------------- */
  var LS = 'minders.proto.v4';
  /** Plano gratuito: 3 verificacoes por MES. Limite mensal e decisao de plano. */
  var LIMITE_GRATIS = 3;
  var state = { premium:false, quota:LIMITE_GRATIS, history:[] };

  function load(){
    try{
      var raw = localStorage.getItem(LS);
      if(raw){ var p = JSON.parse(raw); if(p && typeof p === 'object'){
        state.premium = !!p.premium;
        state.quota = typeof p.quota === 'number' ? p.quota : LIMITE_GRATIS;
        state.history = Array.isArray(p.history) ? p.history : [];
      }}
    }catch(e){}
    if(!state.history.length) state.history = seedHistory();
  }
  function save(){
    try{ localStorage.setItem(LS, JSON.stringify(state)); }catch(e){}
  }

  var HOUR = 3600000;
  function seedHistory(){
    var now = Date.now();
    return [
      mk('Vídeo de entrevista com celebridade','video',now-2*HOUR,false,92,'Golpe de investimento','Rosto e voz de um apresentador conhecido foram recriados por IA para anunciar uma plataforma de investimentos que não existe.','Nenhuma instituição séria oferece investimento com retorno garantido por vídeo em rede social. Procure o anúncio no perfil oficial antes de acreditar.'),
      mk('Áudio recebido no WhatsApp da família','audio',now-6*HOUR,false,96,'Clonagem de voz','A voz foi sintetizada a partir de amostras curtas. É o padrão do golpe do "número novo" — confirme por uma ligação antes de qualquer transferência.','É o roteiro do golpe do "número novo": a voz de alguém próximo pede uma transferência urgente. Ligue para o número antigo e confirme antes de enviar qualquer valor.'),
      mk('Coletiva do Ministério da Saúde','video',now-27*HOUR,true,98,null,'A gravação bate com a transmissão oficial: metadados íntegros, sem sinais de reencode ou troca de rosto.'),
      mk('Discurso de prefeito em evento público','video',now-51*HOUR,false,88,'Desinformação política','O áudio foi trocado sobre a imagem original. A sincronia labial diverge da fala em vários trechos.','Peças assim circulam em grupos de mensagem para distorcer um fato público. Confira na aba Notícias se alguma agência parceira já checou antes de repassar.'),
      mk('Depoimento de médica sobre vacina','audio',now-74*HOUR,true,94,null,'Áudio original, sem emendas. A gravação corresponde ao arquivo publicado pelo conselho regional de medicina.')
    ];
  }
  var seq = 0;
  function mk(title, kind, ts, authentic, score, risk, why, riskText){
    seq++;
    return { id:'v'+ts+'-'+seq, title:title, kind:kind, ts:ts, authentic:authentic, score:score, risk:risk, riskText:riskText || null, why:why, sourceLabel: kind==='audio' ? 'audio-'+(1000+seq)+'.ogg · 0:14' : 'video-'+(1000+seq)+'.mp4 · 1:07' };
  }

  /* ---------------- engine (protótipo determinístico) ---------------- */
  var SAMPLES = [
    { chip:'Áudio: "mãe, troquei de número"', kind:'audio',
      title:'Áudio: "mãe, troquei de número"', src:'wa.me/audio/msg-4471.ogg · 0:11',
      authentic:false, score:96, risk:'Clonagem de voz familiar',
      why:'A voz é sintética. O modelo encontrou entonação uniforme demais e ausência de ruído de ambiente — assinatura típica de voz gerada a partir de poucos segundos de áudio real.',
      riskText:'Este é o roteiro do golpe do "número novo": a voz de um familiar pede uma transferência urgente. Ligue para o número antigo e confirme antes de enviar qualquer valor.' },
    { chip:'Vídeo: celebridade indicando investimento', kind:'video',
      title:'Vídeo: celebridade indicando investimento', src:'instagram.com/reel/CxT9d21 · 0:38',
      authentic:false, score:93, risk:'Golpe bancário',
      why:'O rosto foi sobreposto por IA. Há bordas instáveis na linha do queixo e piscadas fora do ritmo natural em 14 quadros.',
      riskText:'Segurança bancária foi apontada por 71,4% dos usuários como o setor de maior risco. Nenhuma instituição séria oferece investimento por vídeo em rede social.' },
    { chip:'Coletiva oficial (Agência Brasil)', kind:'video',
      title:'Coletiva oficial — Agência Brasil', src:'agenciabrasil.ebc.com.br/video/8821 · 2:46',
      authentic:true, score:98, risk:null,
      why:'A mídia é original. Metadados íntegros, cadeia de custódia preservada e nenhum sinal de reencode ou troca de rosto.',
      riskText:null }
  ];

  var RISKS = [
    { name:'Golpe bancário', text:'O conteúdo direciona para transferências ou "investimentos garantidos". Segurança bancária é o setor apontado como de maior risco por 71,4% dos usuários.' },
    { name:'Clonagem de voz familiar', text:'A voz sintetizada imita alguém próximo pedindo dinheiro com urgência. Confirme por uma ligação ao número antigo antes de qualquer transferência.' },
    { name:'Uso indevido de imagem', text:'O rosto de uma pessoa real foi aplicado sobre outro corpo ou fala. Compartilhar amplia o dano à reputação de quem foi retratado.' },
    { name:'Desinformação em massa', text:'A peça foi montada para circular em grupos de mensagem e distorcer um fato público. Cheque a aba Notícias antes de repassar.' }
  ];

  function hash(str){
    var h = 2166136261;
    for(var i=0;i<str.length;i++){ h ^= str.charCodeAt(i); h = (h * 16777619) >>> 0; }
    return h >>> 0;
  }
  /**
   * Diagnóstico fixo de áudio.
   *
   * No protótipo de demonstração, todo áudio enviado volta com este laudo —
   * é o caso que a apresentação precisa mostrar (clonagem de voz no WhatsApp),
   * e deixá-lo determinístico evita surpresa no meio do pitch.
   * O motor de verdade, no aplicativo funcional, analisa o arquivo.
   */
  var DIAGNOSTICO_AUDIO = {
    score: 96,
    risk: 'Clonagem de voz',
    riskText: 'É o roteiro do golpe do "número novo": a voz de alguém próximo pede uma transferência urgente. Ligue para o número antigo e confirme antes de enviar qualquer valor.',
    why: 'A voz foi sintetizada a partir de amostras curtas. É o padrão do golpe do "número novo" — confirme por uma ligação antes de qualquer transferência.'
  };

  function analyze(input){
    // input: {title, kind, src, key}
    if(input.kind === 'audio'){
      return {
        id:'v'+Date.now()+'-'+(seq++),
        title:input.title, kind:'audio', src:input.src, ts:Date.now(),
        authentic:false,
        score:DIAGNOSTICO_AUDIO.score,
        risk:DIAGNOSTICO_AUDIO.risk,
        riskText:DIAGNOSTICO_AUDIO.riskText,
        why:DIAGNOSTICO_AUDIO.why,
        sourceLabel:input.src
      };
    }

    var h = hash(input.key || input.title);
    var trusted = /(agenciabrasil|ebc\.com\.br|reuters|g1\.globo|gov\.br|lupa|aosfatos|afp)/i.test(input.key||'');
    var authentic = trusted || (h % 100) >= 62;
    var score = authentic ? 90 + (h % 10) : 85 + (h % 14);
    var risk = authentic ? null : RISKS[h % RISKS.length];
    return {
      id:'v'+Date.now()+'-'+(seq++),
      title:input.title, kind:input.kind, src:input.src, ts:Date.now(),
      authentic:authentic, score:score,
      risk: risk ? risk.name : null,
      riskText: risk ? risk.text : null,
      why: authentic
        ? 'A mídia é original. Os metadados estão íntegros, o ruído do sensor é consistente do começo ao fim e não há sinais de reencode ou troca de rosto.'
        : (input.kind === 'audio'
            ? 'A voz é sintética. O modelo detectou prosódia uniforme demais e ausência de ruído de ambiente — padrão de áudio gerado por IA.'
            : 'A imagem foi manipulada por IA. Há bordas instáveis no contorno do rosto e microexpressões que não acompanham a fala.'),
      sourceLabel: input.src
    };
  }

  /* ---------------- helpers ---------------- */
  function thumbStyle(kind, authentic){
    var a = kind === 'audio' ? '#13324A' : '#182B49';
    var b = authentic === false ? '#2A1420' : (authentic === true ? '#10281F' : '#0E1B2E');
    return 'background:linear-gradient(140deg,'+a+','+b+')';
  }
  function ago(ts){
    var d = Date.now() - ts, m = Math.round(d/60000);
    if(m < 1) return 'agora mesmo';
    if(m < 60) return m + (m===1?' minuto atrás':' minutos atrás');
    var h = Math.round(m/60);
    if(h < 24) return h + (h===1?' hora atrás':' horas atrás');
    var dd = Math.round(h/24);
    return dd + (dd===1?' dia atrás':' dias atrás');
  }
  function dayLabel(ts){
    var t = new Date(ts), n = new Date();
    var diff = Math.floor((new Date(n.getFullYear(),n.getMonth(),n.getDate()) - new Date(t.getFullYear(),t.getMonth(),t.getDate()))/86400000);
    if(diff === 0) return 'Hoje';
    if(diff === 1) return 'Ontem';
    return 'Últimos dias';
  }
  function bytes(n){
    if(n < 1024) return n + ' B';
    if(n < 1048576) return (n/1024).toFixed(0) + ' KB';
    return (n/1048576).toFixed(1) + ' MB';
  }
  var toastT;
  function toast(msg){
    var el = document.getElementById('toast');
    document.getElementById('toastTxt').textContent = msg;
    el.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(function(){ el.classList.remove('on'); }, 2600);
  }

  /* ---------------- navigation ---------------- */
  var TABS = [
    {id:'home', label:'Home', icon:'home'},
    {id:'history', label:'Histórico', icon:'clock'},
    {id:'news', label:'Notícias', icon:'news'},
    {id:'premium', label:'Premium', icon:'crown'}
  ];
  var current = 'home';
  function go(id){
    var screens = document.querySelectorAll('.screen');
    for(var i=0;i<screens.length;i++) screens[i].classList.remove('on');
    var el = document.getElementById('scr-'+id);
    if(el){ el.classList.add('on'); el.scrollTop = 0; }
    current = id;
    var tabId = (id === 'result') ? 'home' : id;
    var tabs = document.querySelectorAll('.tab');
    for(var j=0;j<tabs.length;j++){
      tabs[j].classList.toggle('on', tabs[j].getAttribute('data-tab') === tabId);
    }
    if(id === 'history') renderHistory();
    if(id === 'premium') renderPremium();
  }
  function renderTabs(){
    var html = '';
    for(var i=0;i<TABS.length;i++){
      var t = TABS[i];
      html += '<button class="tab'+(t.id==='home'?' on':'')+'" data-tab="'+t.id+'">'+svg(t.icon,22)+'<span>'+t.label+'</span></button>';
    }
    var nav = document.getElementById('tabs');
    nav.innerHTML = html;
    nav.addEventListener('click', function(e){
      var b = e.target.closest('.tab');
      if(b) go(b.getAttribute('data-tab'));
    });
  }

  /* ---------------- sheets ---------------- */
  function openSheet(html){
    var s = document.getElementById('sheet');
    s.innerHTML = '<div class="grab"></div>' + html;
    s.classList.add('on');
    document.getElementById('scrim').classList.add('on');
    s.scrollTop = 0;
  }
  function closeSheet(){
    document.getElementById('sheet').classList.remove('on');
    document.getElementById('scrim').classList.remove('on');
  }
  document.getElementById('scrim').addEventListener('click', closeSheet);

  /* ---------------- home ---------------- */
  function renderSamples(){
    var html = '';
    for(var i=0;i<SAMPLES.length;i++){
      html += '<button class="chip" data-sample="'+i+'">'+svg(SAMPLES[i].kind === 'audio' ? 'audio' : 'video',15)+esc(SAMPLES[i].chip)+'</button>';
    }
    document.getElementById('samples').innerHTML = html;
  }
  function renderQuota(){
    var pro = state.premium;
    var txt = pro ? 'Ilimitado' : state.quota + '/' + LIMITE_GRATIS;
    document.getElementById('quotaTxt').textContent = txt;
    document.getElementById('quotaBar').style.width = (pro ? 100 : (state.quota/LIMITE_GRATIS)*100) + '%';
    var chipTxt = pro ? 'Premium' : 'Plano gratuito';
    var c1 = document.getElementById('planChip'), c2 = document.getElementById('planChip2');
    c1.textContent = chipTxt; c2.textContent = chipTxt;
    c1.classList.toggle('pro', pro); c2.classList.toggle('pro', pro);
  }

  function startCheck(input){
    if(!state.premium && state.quota <= 0){ paywall('quota'); return; }
    runScan(input);
  }

  /* ---------------- scanner ---------------- */
  var MODULES = [
    { key:'pixel', label:'Rastreando artefatos de pixel', short:'Artefatos de pixel e bordas faciais' },
    { key:'meta',  label:'Conferindo metadados', short:'Metadados e cadeia de custódia' },
    { key:'audio', label:'Comparando padrões sonoros', short:'Prosódia e ruído de ambiente' },
    { key:'sync',  label:'Medindo sincronia labial', short:'Sincronia labial x fonemas' },
    { key:'comp',  label:'Analisando compressão', short:'Compressão e ruído do sensor' }
  ];
  function runScan(input){
    var scanner = document.getElementById('scanner');
    var modsEl = document.getElementById('mods');
    var html = '';
    for(var i=0;i<MODULES.length;i++){
      html += '<div class="mod" data-m="'+i+'"><span class="dot">'+svg('check',9)+'</span>'+esc(MODULES[i].label)+'</div>';
    }
    modsEl.innerHTML = html;
    document.getElementById('pct').textContent = '0%';
    document.getElementById('scanLabel').textContent = 'Analisando ' + (input.kind === 'audio' ? 'o áudio' : 'o vídeo') + '…';
    scanner.classList.add('on');

    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var step = reduce ? 70 : 480;
    var i2 = 0;
    var timer = setInterval(function(){
      var m = modsEl.querySelector('[data-m="'+i2+'"]');
      if(m) m.classList.add('done');
      i2++;
      document.getElementById('pct').textContent = Math.round((i2/MODULES.length)*100) + '%';
      if(i2 >= MODULES.length){
        clearInterval(timer);
        setTimeout(function(){
          scanner.classList.remove('on');
          finish(input);
        }, reduce ? 60 : 420);
      }
    }, step);
  }
  function finish(input){
    var res = analyze(input);
    if(!state.premium){ state.quota = Math.max(0, state.quota - 1); }
    state.history.unshift(res);
    if(state.history.length > 40) state.history.length = 40;
    save();
    renderQuota();
    showResult(res, true);
  }

  /* ---------------- result ---------------- */
  var lastResult = null;
  function showResult(r, fresh){
    lastResult = r;
    var bad = !r.authentic;
    var h = '';
    h += '<div class="media">'
      +  '<div class="thumb" style="'+thumbStyle(r.kind, r.authentic)+'">'+svg(r.kind === 'audio' ? 'audio' : 'video',26)+'</div>'
      +  '<div class="meta"><h4>'+esc(r.title)+'</h4><p>'+esc(r.sourceLabel || r.src || '')+'</p></div>'
      +  '</div>';

    h += '<div class="verdict '+(bad?'bad':'good')+'">'
      +  '<div class="icon">'+svg(bad?'bad':'good',24)+'</div>'
      +  '<h3>'+(bad ? 'Conteúdo Manipulado (Deepfake)' : 'Conteúdo Autêntico')+'</h3>'
      +  '<p>'+esc(r.why)+'</p>'
      +  '<div class="score"><span>Etiqueta de Procedência · confiança</span><b>'+r.score+'%</b></div>'
      +  '</div>';

    if(bad && r.risk){
      h += '<div class="risk">'+svg('alert',20)
        +  '<div><h4>Risco de '+esc(r.risk)+'</h4><p>'+esc(r.riskText || '')+'</p></div></div>';
    }
    if(!bad){
      h += '<div class="risk" style="background:var(--safe-bg);border-color:rgba(46,209,154,.28)">'+svg('seal',20)
        +  '<div><h4 style="color:var(--safe)">Pode compartilhar com segurança</h4><p style="color:#A9D9C6">Nenhum sinal de manipulação sintética foi encontrado. Ainda assim, confira a fonte original antes de repassar em grupos.</p></div></div>';
    }

    if(state.premium){
      h += '<div class="locked" style="border-color:rgba(245,200,107,.3)">'
        +  '<div class="hdr">'+svg('doc',18)+'<span style="color:var(--gold)">Premium ativo</span></div>'
        +  '<h4>Relatório forense completo</h4>'
        +  '<p>Pontuação por módulo de detecção, metadados, hash da mídia e modelo gerador provável.</p>'
        +  '<button class="btn btn-gold" id="reportBtn">Relatório Técnico Detalhado</button></div>';
    } else {
      h += '<div class="locked">'
        +  '<div class="hdr">'+svg('lock',18)+'<span>Recurso Premium</span></div>'
        +  '<h4>Relatório Técnico Detalhado</h4>'
        +  '<p>Veja a pontuação de confiança de cada módulo forense, os metadados do arquivo e o modelo de IA provavelmente usado na manipulação.</p>'
        +  '<button class="btn btn-gold" id="reportBtn">Relatório Técnico Detalhado</button></div>';
    }

    h += '<div style="height:12px"></div>'
      +  '<button class="btn btn-ghost" id="shareBtn">'+svg('share',18)+' Compartilhar Resultado</button>';

    h += '<p class="stamp">Análise concluída em '+(2 + (r.score % 3)) +',' + (r.score % 10) + ' s<br>ID '+esc(r.id.toUpperCase())+' · '+(fresh?'agora mesmo':ago(r.ts))+'</p>';

    document.getElementById('resultBody').innerHTML = h;
    document.getElementById('reportBtn').addEventListener('click', function(){
      if(state.premium) openReport(r); else paywall('report');
    });
    document.getElementById('shareBtn').addEventListener('click', function(){ share(r); });
    go('result');
  }

  function share(r){
    var txt = 'Minders — Etiqueta de Procedência: ' + (r.authentic ? 'CONTEÚDO AUTÊNTICO' : 'CONTEÚDO MANIPULADO (DEEPFAKE)')
      + ' · ' + r.score + '% de confiança · "' + r.title + '"';
    if(navigator.share){
      navigator.share({ title:'Minders', text:txt }).catch(function(){});
      return;
    }
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(txt).then(function(){ toast('Resultado copiado. É só colar na conversa.'); })
        .catch(function(){ toast('Resultado pronto para compartilhar.'); });
    } else {
      toast('Resultado pronto para compartilhar.');
    }
  }

  /* ---------------- forensic report (premium) ---------------- */
  function openReport(r){
    var h = hash(r.id + r.title);
    function pick(base, spread, salt){ return Math.min(99, base + ((h >> salt) % spread)); }
    var bad = !r.authentic;
    var scores = [
      { m:MODULES[0], v: bad ? pick(72,22,2) : pick(4,7,2),  d: bad ? 'Bordas instáveis no contorno do rosto em 14 quadros; textura de pele com alta frequência suprimida.' : 'Textura e ruído de sensor consistentes em toda a duração.' },
      { m:MODULES[1], v: bad ? pick(58,26,5) : pick(2,6,5),  d: bad ? 'Metadados de criação removidos; container reescrito por editor de terceiros.' : 'Metadados EXIF/QuickTime íntegros, sem reescrita de container.' },
      { m:MODULES[2], v: bad ? pick(80,17,7) : pick(3,8,7),  d: bad ? 'Prosódia uniforme e piso de ruído digital abaixo de -70 dBFS: ausência de ambiente real.' : 'Piso de ruído e reverberação compatíveis com captação real.' },
      { m:MODULES[3], v: bad ? pick(66,25,11): pick(5,8,11), d: bad ? 'Fonemas bilabiais dessincronizados da abertura da boca em 0,18 s de deriva média.' : 'Sincronia labial dentro da margem de 40 ms.' },
      { m:MODULES[4], v: bad ? pick(61,24,13): pick(6,9,13), d: bad ? 'Dupla compressão detectada: quantização inconsistente entre blocos vizinhos.' : 'Compressão única, coerente com o encoder declarado.' }
    ];
    var hex = (h.toString(16) + (h*7 >>> 0).toString(16) + (h*13 >>> 0).toString(16)).slice(0,24);

    var body = '<h3>Relatório Técnico Detalhado</h3>'
      + '<p class="lede">'+esc(r.title)+' · emitido pelo motor forense Minders v2.4</p>';

    body += '<div class="kv">'
      + '<div>Veredito</div><div style="color:'+(bad?'#FF8A94':'#63E0B6')+'">'+(bad?'SYNTHETIC_DETECTED':'AUTHENTIC')+'</div>'
      + '<div>Confiança agregada</div><div>'+r.score+'.'+(h%10)+'%</div>'
      + '<div>SHA-256 (prefixo)</div><div>'+esc(hex)+'</div>'
      + '<div>Container / codec</div><div>'+(r.kind === 'audio' ? 'OGG / Opus 48 kHz' : 'MP4 / H.264 + AAC')+'</div>'
      + '<div>Quadros analisados</div><div>'+(r.kind === 'audio' ? '— (' + (280 + h%400) + ' janelas)' : (620 + h%900))+'</div>'
      + '<div>Modelo gerador provável</div><div>'+(bad ? (r.kind === 'audio' ? 'TTS neural / voice cloning' : 'GAN de troca facial') : 'nenhum')+'</div>'
      + '<div>Motor / versão</div><div>minders-forensics 2.4.1</div>'
      + '</div>';

    body += '<p class="eyebrow">Pontuação por módulo · probabilidade de manipulação</p>';
    for(var i=0;i<scores.length;i++){
      var s = scores[i];
      var color = s.v >= 60 ? 'var(--danger)' : (s.v >= 30 ? 'var(--warn)' : 'var(--safe)');
      body += '<div class="modscore">'
        + '<div class="top"><b>'+esc(s.m.short)+'</b><span>'+s.v+'%</span></div>'
        + '<div class="track"><i style="width:'+s.v+'%;background:'+color+'"></i></div>'
        + '<p>'+esc(s.d)+'</p></div>';
    }

    body += '<p class="legal" style="text-align:left;margin-top:6px">Documento gerado automaticamente. A pontuação expressa probabilidade estatística de manipulação sintética e não constitui perícia judicial.</p>';
    body += '<div style="height:14px"></div><button class="btn btn-ghost" data-close>Fechar</button>';
    openSheet(body);
  }

  /* ---------------- paywall ---------------- */
  function paywall(reason){
    var title = reason === 'quota' ? 'Você usou suas 3 verificações do mês' : 'Relatório detalhado é Premium';
    var lede = reason === 'quota'
      ? 'O plano gratuito libera 3 checagens por mês. Com o Premium não há limite — e a fila de processamento é prioritária.'
      : 'O relatório traz a pontuação de cada módulo forense, os metadados do arquivo e o modelo de IA provavelmente usado.';
    var body = '<h3>'+esc(title)+'</h3><p class="lede">'+esc(lede)+'</p>'
      + '<div class="price" style="margin-top:0">'
      + '<div class="row"><span class="val">R$ 39,90</span><span class="per">/mês</span></div>'
      + '<p class="note">7 dias grátis. Cancele quando quiser.</p>'
      + '<div class="check">'+svg('seal',16)+' Verificações ilimitadas</div>'
      + '<div class="check">'+svg('seal',16)+' Relatórios forenses completos</div>'
      + '<div class="check">'+svg('seal',16)+' Fila de processamento prioritária</div>'
      + '<button class="btn btn-gold" data-trial>Iniciar Teste Grátis de 7 Dias</button>'
      + '</div>'
      + '<button class="linkish" data-close>Agora não</button>';
    openSheet(body);
  }

  function activateTrial(){
    state.premium = true;
    save();
    renderQuota();
    closeSheet();
    toast('Teste grátis ativado. Verificações ilimitadas por 7 dias.');
    if(current === 'premium') renderPremium();
    if(current === 'result' && lastResult) showResult(lastResult, false);
  }

  /* ---------------- history ---------------- */
  function renderHistory(){
    var el = document.getElementById('histBody');
    if(!state.history.length){
      el.innerHTML = '<div class="empty">Nenhuma verificação ainda.<br>Volte à Home e cole um link para começar.</div>';
      return;
    }
    var html = '', lastDay = null;
    for(var i=0;i<state.history.length;i++){
      var r = state.history[i];
      var d = dayLabel(r.ts);
      if(d !== lastDay){ html += '<p class="day">'+d+'</p>'; lastDay = d; }
      html += '<button class="hist" data-open="'+esc(r.id)+'">'
        + '<div class="thumb" style="width:52px;height:44px;'+thumbStyle(r.kind, r.authentic)+'">'+svg(r.kind === 'audio' ? 'audio' : 'video',19)+'</div>'
        + '<div class="meta"><h4>'+esc(r.title)+'</h4><p>'+ago(r.ts)+'</p></div>'
        + '<span class="badge '+(r.authentic?'good':'bad')+'">'+(r.authentic?'Autêntico':'Falso')+'</span>'
        + '</button>';
    }
    el.innerHTML = html;
  }

  /* ---------------- news ---------------- */
  var NEWS = [
    { t:'Vídeo que mostra apresentador anunciando app de investimentos é gerado por IA', s:'Reuters Brasil', u:'https://www.reuters.com/fact-check/', c:['#16283F','#0F2E3B'], ic:'video' },
    { t:'Áudio atribuído a ministro sobre corte de benefícios foi montado a partir de trechos antigos', s:'Agência Brasil', u:'https://agenciabrasil.ebc.com.br/', c:['#182842','#251A34'], ic:'audio' },
    { t:'Como identificar clonagem de voz em áudios de WhatsApp: o guia prático', s:'Lupa Checagem', u:'https://lupa.uol.com.br/', c:['#12303A','#0E2233'], ic:'audio' },
    { t:'Imagem de enchente compartilhada como recente é de 2019, aponta checagem', s:'Aos Fatos', u:'https://www.aosfatos.org/', c:['#1B2540','#122B34'], ic:'video' },
    { t:'Plataformas passam a exigir selo de procedência em anúncios com rosto de celebridades', s:'AFP Checamos', u:'https://checamos.afp.com/', c:['#202A44','#152036'], ic:'video' }
  ];
  function renderNews(){
    var html = '';
    for(var i=0;i<NEWS.length;i++){
      var n = NEWS[i];
      html += '<a class="news" href="'+esc(n.u)+'" target="_blank" rel="noopener noreferrer">'
        + '<div class="cover" style="background:linear-gradient(135deg,'+n.c[0]+','+n.c[1]+')">'+svg(n.ic,30)+'</div>'
        + '<div class="body"><h4>'+esc(n.t)+'</h4>'
        + '<div class="foot"><span class="verified">'+svg('seal',15)+' Verificado por agência parceira</span>'
        + '<span class="source">'+esc(n.s)+'</span></div></div></a>';
    }
    document.getElementById('newsBody').innerHTML = html;
  }

  /* ---------------- premium ---------------- */
  var BENEFITS = [
    { ic:'doc',   t:'Relatórios Detalhados de IA', d:'Pontuação de confiança por módulo forense, metadados e modelo gerador provável.' },
    { ic:'radar', t:'Detecção Avançada', d:'Modelos de última geração para troca de rosto, clonagem de voz e áudio sintético.' },
    { ic:'bolt',  t:'Verificação Prioritária', d:'Servidores dedicados: sua mídia entra na frente da fila de processamento.' },
    { ic:'inf',   t:'Verificações Ilimitadas', d:'Sem teto diário de checagens, em vídeo ou áudio.' }
  ];
  function renderPremium(){
    var html = '';
    for(var i=0;i<BENEFITS.length;i++){
      var b = BENEFITS[i];
      html += '<div class="benefit"><div class="ic" style="color:var(--cyan)">'+svg(b.ic,19)+'</div>'
        + '<div><h4>'+esc(b.t)+'</h4><p>'+esc(b.d)+'</p></div></div>';
    }
    if(state.premium){
      html += '<div class="active-pro"><b style="color:var(--safe)">Premium ativo.</b> Seu teste grátis de 7 dias está rodando: verificações ilimitadas e relatórios forenses liberados em todos os resultados.</div>'
        + '<button class="linkish" id="cancelPro">Voltar ao plano gratuito (demonstração)</button>';
    } else {
      html += '<div class="price">'
        + '<div class="row"><span class="val">R$ 39,90</span><span class="per">/mês</span></div>'
        + '<p class="note">Após os 7 dias de teste. Cancele quando quiser.</p>'
        + '<div class="check">'+svg('seal',16)+' Relatórios forenses com pontuação de confiança</div>'
        + '<div class="check">'+svg('seal',16)+' Detecção avançada de vídeo e voz</div>'
        + '<div class="check">'+svg('seal',16)+' Fila prioritária de processamento</div>'
        + '<div class="check">'+svg('seal',16)+' Verificações ilimitadas</div>'
        + '<button class="btn btn-gold" data-trial>Iniciar Teste Grátis de 7 Dias</button>'
        + '</div>'
        + '<p class="legal">Ao iniciar o teste você concorda com os Termos de Uso e a Política de Privacidade. A assinatura de R$ 39,90/mês é cobrada automaticamente ao fim dos 7 dias e renovada a cada mês, salvo cancelamento pela loja de aplicativos até 24 h antes do término do período.</p>';
    }
    document.getElementById('premBody').innerHTML = html;
    var c = document.getElementById('cancelPro');
    if(c) c.addEventListener('click', function(){
      state.premium = false; state.quota = LIMITE_GRATIS; save(); renderQuota(); renderPremium();
      toast('De volta ao plano gratuito.');
    });
  }

  /* ---------------- events ---------------- */
  document.addEventListener('click', function(e){
    var t = e.target;
    var back = t.closest('[data-back]');
    if(back){ go(back.getAttribute('data-back')); return; }
    var close = t.closest('[data-close]');
    if(close){ closeSheet(); return; }
    var trial = t.closest('[data-trial]');
    if(trial){ activateTrial(); return; }
    var sample = t.closest('[data-sample]');
    if(sample){
      var s = SAMPLES[+sample.getAttribute('data-sample')];
      if(!state.premium && state.quota <= 0){ paywall('quota'); return; }
      runScanPreset(s);
      return;
    }
    var open = t.closest('[data-open]');
    if(open){
      var id = open.getAttribute('data-open');
      for(var i=0;i<state.history.length;i++){
        if(state.history[i].id === id){ showResult(state.history[i], false); return; }
      }
      return;
    }
  });

  function runScanPreset(s){
    // sample com veredito fixo, para demonstração
    var scanner = document.getElementById('scanner');
    var pre = {
      id:'v'+Date.now()+'-'+(seq++), title:s.title, kind:s.kind, ts:Date.now(),
      authentic:s.authentic, score:s.score, risk:s.risk, riskText:s.riskText, why:s.why, sourceLabel:s.src
    };
    // reaproveita a animação, mas entrega o resultado predefinido
    var modsEl = document.getElementById('mods');
    var html = '';
    for(var i=0;i<MODULES.length;i++){
      html += '<div class="mod" data-m="'+i+'"><span class="dot">'+svg('check',9)+'</span>'+esc(MODULES[i].label)+'</div>';
    }
    modsEl.innerHTML = html;
    document.getElementById('pct').textContent = '0%';
    document.getElementById('scanLabel').textContent = 'Analisando ' + (s.kind === 'audio' ? 'o áudio' : 'o vídeo') + '…';
    scanner.classList.add('on');
    var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var step = reduce ? 70 : 480, k = 0;
    var timer = setInterval(function(){
      var m = modsEl.querySelector('[data-m="'+k+'"]');
      if(m) m.classList.add('done');
      k++;
      document.getElementById('pct').textContent = Math.round((k/MODULES.length)*100) + '%';
      if(k >= MODULES.length){
        clearInterval(timer);
        setTimeout(function(){
          scanner.classList.remove('on');
          if(!state.premium) state.quota = Math.max(0, state.quota - 1);
          state.history.unshift(pre);
          save(); renderQuota(); showResult(pre, true);
        }, reduce ? 60 : 420);
      }
    }, step);
  }

  document.getElementById('verifyBtn').addEventListener('click', function(){
    var v = document.getElementById('linkInput').value.trim();
    if(!v){
      toast('Cole um link ou envie um arquivo para verificar.');
      document.getElementById('linkInput').focus();
      return;
    }
    var kind = /\.(mp3|ogg|wav|m4a|opus)/i.test(v) || /audio/i.test(v) ? 'audio' : 'video';
    var label = v.replace(/^https?:\/\//,'');
    startCheck({ title:'Mídia de ' + label.split('/')[0], kind:kind, src: label.slice(0,44) + (label.length>44?'…':''), key:v });
    document.getElementById('linkInput').value = '';
  });

  document.getElementById('linkInput').addEventListener('keydown', function(e){
    if(e.key === 'Enter') document.getElementById('verifyBtn').click();
  });

  document.getElementById('pasteBtn').addEventListener('click', function(){
    var inp = document.getElementById('linkInput');
    if(navigator.clipboard && navigator.clipboard.readText){
      navigator.clipboard.readText().then(function(txt){
        if(txt){ inp.value = txt.trim(); inp.focus(); }
        else { inp.focus(); toast('Área de transferência vazia.'); }
      }).catch(function(){ inp.focus(); toast('Cole o link com Ctrl+V.'); });
    } else { inp.focus(); toast('Cole o link com Ctrl+V.'); }
  });

  document.getElementById('uploadBtn').addEventListener('click', function(){
    document.getElementById('fileInput').click();
  });
  document.getElementById('fileInput').addEventListener('change', function(e){
    var f = e.target.files && e.target.files[0];
    if(!f) return;
    var kind = /^audio/.test(f.type) || /\.(mp3|ogg|wav|m4a|opus)$/i.test(f.name) ? 'audio' : 'video';
    startCheck({
      title: f.name.replace(/\.[^.]+$/,''),
      kind: kind,
      src: f.name + ' · ' + bytes(f.size),
      key: f.name + f.size
    });
    e.target.value = '';
  });

  document.getElementById('clearHist').addEventListener('click', function(){
    state.history = [];
    save();
    renderHistory();
    toast('Histórico limpo.');
  });

  /* ---------------- reset (apresentação) ---------------- */
  var botaoReset = document.getElementById('resetDemo');
  if(botaoReset) botaoReset.addEventListener('click', function(){
    try{ localStorage.removeItem(LS); }catch(e){}
    state = { premium:false, quota:LIMITE_GRATIS, history:seedHistory() };
    save();
    closeSheet();
    document.getElementById('scanner').classList.remove('on');
    document.getElementById('linkInput').value = '';
    renderQuota(); renderHistory(); renderPremium();
    go('home');
    toast('Demonstração reiniciada.');
  });

  /* ---------------- boot ---------------- */
  function clock(){
    var d = new Date();
    document.getElementById('clock').textContent =
      String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0');
  }
  // ?print ou #print: esconde controles que nao devem sair no documento final
  if(/print/.test(location.search) || /print/.test(location.hash)){
    document.body.classList.add('modo-print');
  }
  load();
  renderTabs();
  renderSamples();
  renderQuota();
  renderNews();
  renderHistory();
  renderPremium();
  clock();
  setInterval(clock, 30000);
})();
