(function(){
  var SCRIPT_SRC=(document.currentScript&&document.currentScript.src)||location.href;
  var $=function(id){return document.getElementById(id)};

  /* Mobile nav */
  var tog=document.querySelector('.nav-toggle'),mob=$('navMobile');
  if(tog&&mob){
    tog.addEventListener('click',function(){var o=mob.classList.toggle('is-open');tog.setAttribute('aria-expanded',o);tog.setAttribute('aria-label',o?'Close menu':'Open menu')});
    mob.querySelectorAll('a').forEach(function(a){a.addEventListener('click',function(){mob.classList.remove('is-open');tog.setAttribute('aria-expanded','false')})});
  }

  /* Reveal on scroll */
  if('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    document.documentElement.classList.add('motion');
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('is-visible');io.unobserve(e.target)}})},{threshold:.12,rootMargin:'0px 0px -40px 0px'});
    document.querySelectorAll('.reveal').forEach(function(el){io.observe(el)});
  } else {
    document.querySelectorAll('.reveal').forEach(function(el){el.classList.add('is-visible')});
  }

  /* Product rail arrows */
  document.querySelectorAll('.products').forEach(function(sec){
    var rail=sec.querySelector('.reels'),btns=sec.querySelectorAll('[data-rail]');
    if(!rail||!btns.length)return;
    function upd(){btns[0].disabled=rail.scrollLeft<=2;btns[1].disabled=rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-2}
    btns.forEach(function(b){b.addEventListener('click',function(){
      var card=rail.querySelector('.reel'),gap=parseFloat(getComputedStyle(rail).columnGap)||0;
      rail.scrollBy({left:+b.getAttribute('data-rail')*(card.offsetWidth+gap),behavior:'smooth'});
    })});
    rail.addEventListener('scroll',upd,{passive:true});window.addEventListener('resize',upd);upd();
  });

  /* Form submissions go to Firebase (assets/backend.js); if that fails, forms fall back to email. */
  var backendUrl=new URL('backend.js'+new URL(SCRIPT_SRC).search,SCRIPT_SRC).href,backend=null;
  function submitTo(fn,data){
    backend=backend||import(backendUrl);
    return backend.then(function(m){return m[fn](data)});
  }
  function busy(btn,on){if(!btn)return;btn.disabled=on;btn.classList.toggle('is-busy',on);if(on){btn.dataset.label=btn.innerHTML;btn.textContent='Sending…'}else if(btn.dataset.label){btn.innerHTML=btn.dataset.label}}

  function val(id){var el=$(id);return el?(el.value||'').trim():''}
  function required(ids){
    var miss=ids.filter(function(id){var el=$(id);return !val(id)||(el.type==='email'&&!el.checkValidity())});
    if(!miss.length)return true;
    var el=$(miss[0]);el.focus();el.classList.add('err');setTimeout(function(){el.classList.remove('err')},1800);
    return false;
  }
  function copy(btn,text,node){
    var o=btn.textContent;
    function sel(){var r=document.createRange();r.selectNodeContents(node);var s=getSelection();s.removeAllRanges();s.addRange(r);btn.textContent='Selected, press copy'}
    try{navigator.clipboard.writeText(text).then(function(){btn.textContent='Copied';setTimeout(function(){btn.textContent=o},1600)},sel)}catch(e){sel()}
  }
  document.querySelectorAll('[data-copy]').forEach(function(b){
    b.addEventListener('click',function(){copy(b,b.getAttribute('data-copy'),$(b.getAttribute('data-copy-node'))||b)});
  });

  /* Calculator */
  var p=$('c-p'),f=$('c-f'),t=$('c-t');
  if(p&&f&&t){
    var fill=function(el){el.style.setProperty('--p',((el.value-el.min)/(el.max-el.min)*100)+'%')};
    var calc=function(){
      var P=+p.value*1000,lpm=+f.value,Tin=+t.value,dT=P/(lpm/60*0.997*4180);
      $('o-p').textContent=(+p.value).toFixed(1)+' kW';
      $('o-f').textContent=lpm.toFixed(1)+' LPM';
      $('o-t').textContent=Tin.toFixed(1)+' °C';
      $('r-dt').textContent=dT.toFixed(1)+' °C';
      $('r-out').textContent=(Tin+dT).toFixed(1)+' °C';
      [p,f,t].forEach(fill);
    };
    [p,f,t].forEach(function(el){el.addEventListener('input',calc)});calc();
  }

  /* Upload form: file drop + email summary */
  var drop=$('drop'),file=$('f-file'),fname='';
  if(drop&&file){
    var setFile=function(fl){if(!fl)return;fname=fl.name;drop.classList.add('has');
      $('dropTitle').textContent=fl.name;
      $('dropSub').textContent=(fl.size/1048576).toFixed(2)+' MB · attach this file to your email';};
    file.addEventListener('change',function(){setFile(file.files[0])});
    ['dragover','dragenter'].forEach(function(e){drop.addEventListener(e,function(ev){ev.preventDefault();drop.classList.add('has')})});
    drop.addEventListener('dragleave',function(){if(!fname)drop.classList.remove('has')});
    drop.addEventListener('drop',function(ev){ev.preventDefault();setFile(ev.dataTransfer.files[0])});
  }
  var form=$('ffForm');
  if(form){
    var res=$('result'),sum=$('summary');
    form.addEventListener('submit',function(e){
      e.preventDefault();
      if(!required(['f-name','f-company','f-email']))return;
      var text=['HyperKool custom cold plate request','',
        'Name: '+val('f-name'),'Company: '+val('f-company'),'Email: '+val('f-email'),'',
        'Device / package: '+(val('f-device')||'—'),
        'Heat load per plate: '+(val('f-tdp')?val('f-tdp')+' W':'—'),
        'Coolant inlet: '+(val('f-inlet')?val('f-inlet')+' °C':'—'),
        'Flow per plate: '+(val('f-flow')?val('f-flow')+' LPM':'—'),
        'Quantity: '+val('f-qty'),
        'Form factor file: '+(fname||'to be attached'),'',
        'Notes: '+(val('f-notes')||'—')].join('\n');
      var file=fname||'your form factor file';
      function show(ref){
        var t=text+(ref?'\n\nReference: '+ref:'');
        sum.textContent=t;
        $('mailLink').href='mailto:enquiries@hayagreevaenergy.com?subject='+encodeURIComponent('Form factor: '+val('f-company')+(ref?' · ref '+ref:''))+'&body='+encodeURIComponent(t);
        if(ref){$('resTitle').textContent='Request received';
          $('resText').innerHTML='Thanks, our engineers have your request (reference <b></b>). Email <span id="resFile"></span> to us with this summary so we can start the CAD. It comes back within 2 hours.';
          $('resText').querySelector('b').textContent=ref;}
        else{$('resTitle').textContent='Ready to send';
          $('resText').innerHTML='Email this to us and attach <span id="resFile"></span>. CAD comes back within 2 hours.';}
        $('resFile').textContent=file;
        res.hidden=false;res.scrollIntoView({behavior:'smooth',block:'nearest'});
      }
      if(val('f-website'))return show('');
      var btn=$('ffSubmit');busy(btn,true);
      submitTo('saveQuery',{name:val('f-name'),company:val('f-company'),email:val('f-email'),device:val('f-device'),tdp:val('f-tdp'),
        inlet:val('f-inlet'),flow:val('f-flow'),qty:val('f-qty'),fileName:fname,notes:val('f-notes')})
        .then(function(id){show(id.slice(0,8).toUpperCase())},function(){show('')})
        .then(function(){busy(btn,false)});
    });
    var ca=$('copyAddr'),cs=$('copySum');
    if(ca)ca.addEventListener('click',function(){copy(this,'enquiries@hayagreevaenergy.com',$('mailAddr'))});
    if(cs)cs.addEventListener('click',function(){copy(this,sum.textContent,sum)});
  }

  /* Contact form → email */
  var cf=$('contactForm');
  if(cf){
    var topic=$('c-topic'),q=new URLSearchParams(location.search).get('topic');
    if(q&&topic&&topic.querySelector('option[value="'+q+'"]'))topic.value=q;
    cf.addEventListener('submit',function(e){
      e.preventDefault();
      if(!required(['c-name','c-email','c-message']))return;
      var tl=topic.options[topic.selectedIndex].text;
      var text=['Name: '+val('c-name'),'Company: '+(val('c-company')||'—'),'Email: '+val('c-email'),'Phone: '+(val('c-phone')||'—'),'Topic: '+tl,'','Message:',val('c-message')].join('\n');
      var href='mailto:sjulapally@hayagreevaenergy.com?subject='+encodeURIComponent('HyperKool enquiry: '+tl+(val('c-company')?' · '+val('c-company'):''))+'&body='+encodeURIComponent(text);
      $('cMail').href=href;$('cSummary').textContent=text;
      function done(saved){
        $('cDoneTitle').textContent=saved?'Thanks, message received.':'Your message is ready.';
        $('cDoneText').innerHTML=saved?'Our team will reply within one business day. For anything urgent call <a href="tel:+15189610342">+1 518-961-0342</a>. A copy of your message:'
          :'We couldn\'t send it from this page, so your email app should have opened with it filled in. If not, email <a href="mailto:sjulapally@hayagreevaenergy.com">sjulapally@hayagreevaenergy.com</a> with this text:';
        $('cMail').hidden=saved;
        cf.hidden=true;$('cDone').hidden=false;$('cDone').focus();
        if(!saved)location.href=href;
      }
      if(val('c-website'))return done(true);
      var btn=$('cSubmit');busy(btn,true);
      submitTo('saveContact',{name:val('c-name'),company:val('c-company'),email:val('c-email'),phone:val('c-phone'),topic:tl,message:val('c-message')})
        .then(function(){done(true)},function(){done(false)})
        .then(function(){busy(btn,false)});
    });
    $('cAgain').addEventListener('click',function(){$('cDone').hidden=true;cf.hidden=false;cf.reset();$('c-name').focus()});
  }
})();
