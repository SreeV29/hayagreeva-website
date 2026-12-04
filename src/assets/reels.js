/* Product reels: each card auto-plays its own looping scene (canvas), or a real video if data-video is set. */
(function(){
  var reels=[].slice.call(document.querySelectorAll('.reel'));
  if(!reels.length)return;
  var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  var TAU=Math.PI*2;
  function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
  function ease(x){return x<.5?2*x*x:1-Math.pow(-2*x+2,2)/2}
  function lerp(a,b,f){return a+(b-a)*f}
  function load(src){var i=new Image();i.src=src;return i}
  function ready(i){return i.complete&&i.naturalWidth>0}
  var IMG={plate:load('assets/cold-plate.webp'),racks:load('assets/racks.jpg'),sheet:load('assets/phx-sheet.webp')};
  function glow(c,x,y,r,rgb,a){var g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba('+rgb+','+a+')');g.addColorStop(1,'rgba('+rgb+',0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)}
  function bg(c,w,h){var g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#0c2a57');g.addColorStop(.6,'#071a38');g.addColorStop(1,'#030c1a');c.fillStyle=g;c.fillRect(0,0,w,h)}
  var seed=7;function rnd(){seed=(seed*16807)%2147483647;return (seed-1)/2147483646}

  /* --- Scene 1: HyperKool 5 hero shot --- */
  function plate(c,w,h,t,D,off){
    var p=t/D;bg(c,w,h);glow(c,w*.5,h*.3,w*.95,'0,163,224',.38);
    c.fillStyle='rgba(150,205,255,.12)';var s=w/11,oy=(t*w*.02)%s,d=Math.max(1,w*.004);
    for(var x=s/2;x<w;x+=s)for(var y=-s+oy;y<h;y+=s)c.fillRect(x,y,d,d);
    var img=IMG.plate;if(!ready(img))return;
    var iw=w*1.3,ih=iw*img.naturalHeight/img.naturalWidth,k=Math.sin(p*TAU);
    var sc=1+.05*k,rot=-.22+.05*Math.sin(p*TAU+1),cy=h*.31+Math.sin(p*TAU*2)*h*.008;
    glow(c,w*.5,cy+ih*.45,w*.55,'0,163,224',.28+.1*k);
    var o=off.getContext('2d');o.setTransform(1,0,0,1,0,0);o.globalCompositeOperation='source-over';o.clearRect(0,0,w,h);
    o.translate(w*.5,cy);o.rotate(rot);o.scale(sc,sc);o.drawImage(img,-iw/2,-ih/2,iw,ih);
    o.globalCompositeOperation='source-atop';
    var sp=clamp((p%.5)/.3,0,1),bx=-iw*.75+sp*iw*1.5,g=o.createLinearGradient(bx-iw*.1,-ih/2,bx+iw*.1,ih/2);
    g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(.5,'rgba(255,255,255,.55)');g.addColorStop(1,'rgba(255,255,255,0)');
    o.fillStyle=g;o.fillRect(-iw/2,-ih/2,iw,ih);
    o.globalCompositeOperation='lighter';
    for(var i=0;i<30;i++){var q=(p*4+i/30)%1,a=Math.sin(q*Math.PI);
      o.fillStyle='rgba(90,205,255,'+(.75*a)+')';o.beginPath();
      o.arc((-.1+q*.32)*iw-iw/2,(.67-q*.09+Math.sin(i*7.3)*.025)*ih-ih/2,iw*.006*(.6+a*.6),0,TAU);o.fill()}
    o.setTransform(1,0,0,1,0,0);o.globalCompositeOperation='source-over';
    c.drawImage(off,0,0);
  }

  /* --- Scene 2: blueprint to finished plate --- */
  var HOLES=[];(function(){var i;for(i=0;i<7;i++)HOLES.push([.08+i*.14,.1]);for(i=1;i<4;i++)HOLES.push([.95,.1+i*.2]);for(i=6;i>=0;i--)HOLES.push([.08+i*.14,.9]);for(i=3;i>0;i--)HOLES.push([.05,.1+i*.2])})();
  function partialRect(c,x,y,w,h,f){var pts=[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]],L=f*2*(w+h);c.beginPath();c.moveTo(x,y);
    for(var i=1;i<pts.length&&L>0;i++){var a=pts[i-1],b=pts[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]),u=Math.min(1,L/len);c.lineTo(a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u);L-=len}c.stroke()}
  function custom(c,w,h,t,D){
    var p=t/D;c.fillStyle='#0a2144';c.fillRect(0,0,w,h);glow(c,w*.5,h*.3,w*.9,'0,163,224',.25);
    var gs=w/10,oy=(t*w*.015)%gs;c.lineWidth=Math.max(1,w*.002);c.strokeStyle='rgba(94,199,255,.10)';c.beginPath();
    for(var x=0;x<=w;x+=gs){c.moveTo(x,0);c.lineTo(x,h)}for(var y=-gs+oy;y<=h;y+=gs){c.moveTo(0,y);c.lineTo(w,y)}c.stroke();
    var cx=w*.5,cy=h*.3,rw=w*.64,rh=w*.46,x0=cx-rw/2,y0=cy-rh/2;
    var photo=ease(clamp((p-.5)/.14,0,1)),fade=1-clamp((p-.94)/.06,0,1),bpA=(1-photo*.8)*fade;
    c.save();c.globalAlpha=bpA;c.strokeStyle='#5cd0f5';c.shadowColor='rgba(0,163,224,.9)';c.shadowBlur=w*.025;c.lineWidth=w*.007;
    partialRect(c,x0,y0,rw,rh,ease(clamp(p/.22,0,1)));
    var ip=ease(clamp((p-.14)/.12,0,1));if(ip>0){c.lineWidth=w*.004;c.globalAlpha=bpA*ip;c.strokeRect(x0+rw*.06,cy-rh*.12,rw*.88,rh*.24)}
    var n=Math.floor(clamp((p-.2)/.16,0,1)*HOLES.length);c.lineWidth=w*.004;c.globalAlpha=bpA;
    for(var i=0;i<n;i++){c.beginPath();c.arc(x0+HOLES[i][0]*rw,y0+HOLES[i][1]*rh,w*.014,0,TAU);c.stroke()}
    var pp=clamp((p-.3)/.06,0,1);if(pp>0){c.globalAlpha=bpA*pp;c.strokeRect(x0-w*.07,cy-w*.025,w*.07,w*.05);c.strokeRect(x0+rw,cy-w*.025,w*.07,w*.05)}
    var dp=ease(clamp((p-.34)/.1,0,1));
    if(dp>0){c.shadowBlur=0;c.globalAlpha=bpA*dp;c.strokeStyle='rgba(184,198,216,.9)';c.lineWidth=Math.max(1,w*.003);
      var yb=y0+rh+w*.08;c.beginPath();c.moveTo(cx-rw/2*dp,yb);c.lineTo(cx+rw/2*dp,yb);
      c.moveTo(cx-rw/2*dp,yb-w*.02);c.lineTo(cx-rw/2*dp,yb+w*.02);c.moveTo(cx+rw/2*dp,yb-w*.02);c.lineTo(cx+rw/2*dp,yb+w*.02);c.stroke();
      c.fillStyle='#e6eef8';c.font='600 '+Math.round(w*.042)+'px Sora, sans-serif';c.textAlign='center';c.fillText('80 × 80 mm',cx,yb+w*.075)}
    if(p<.5){var sy=y0+((t*.8)%1)*rh,lg=c.createLinearGradient(0,sy-w*.08,0,sy);lg.addColorStop(0,'rgba(92,208,245,0)');lg.addColorStop(1,'rgba(92,208,245,.35)');
      c.shadowBlur=0;c.globalAlpha=(1-photo)*fade;c.fillStyle=lg;c.fillRect(x0,sy-w*.08,rw,w*.08)}
    c.restore();
    if(photo>0&&ready(IMG.plate)){var img=IMG.plate,iw=rw*1.5,ih=iw*img.naturalHeight/img.naturalWidth;
      c.save();c.globalAlpha=photo*fade;c.translate(cx,cy);c.rotate(-.06+(p-.5)*.14);var s=.9+.1*photo;c.scale(s,s);
      c.drawImage(img,-iw/2,-ih/2,iw,ih);c.restore()}
  }

  /* --- Scene 3: Copper Core cross-section with coolant flow --- */
  var PORES=[],PARTS=[],J=7,COR=.16;
  for(var i=0;i<140;i++)PORES.push([rnd(),rnd(),.35+rnd()*.65]);
  for(i=0;i<120;i++)PARTS.push({jx:COR+(Math.floor(rnd()*J)+.5)*(1-2*COR)/J,fy:.15+rnd()*.7,j:rnd()*2-1,o:rnd()});
  function core(c,w,h,t,D){
    var p=t/D;bg(c,w,h);glow(c,w*.5,h*.28,w*.9,'0,163,224',.18);
    var W=w*.84,x0=(w-W)/2;function X(f){return x0+f*W}function Y(f){return h*(.115+f*.95)}
    var lidT=.13,lidB=.17,plB=.215,jetB=.228,foamT=.235,foamB=.33,baseB=.36,chipB=.38,wallI=.1;
    var heat=.35+.15*Math.sin(t*TAU/2);glow(c,w*.5,Y(chipB),W*.5,'255,120,50',heat);
    c.fillStyle='rgba(230,130,70,.10)';c.fillRect(X(wallI),Y(lidB),X(COR)-X(wallI),Y(foamB)-Y(lidB));c.fillRect(X(1-COR),Y(lidB),X(1-wallI)-X(1-COR),Y(foamB)-Y(lidB));
    c.fillStyle='rgba(0,163,224,.16)';c.fillRect(X(COR),Y(lidB),X(1-COR)-X(COR),Y(plB)-Y(lidB));
    c.fillStyle='#41587a';c.fillRect(X(0),Y(lidT),W,Y(lidB)-Y(lidT));
    c.fillRect(X(0),Y(lidB),X(wallI)-X(0),Y(foamB)-Y(lidB));c.fillRect(X(1-wallI),Y(lidB),X(1)-X(1-wallI),Y(foamB)-Y(lidB));
    c.fillStyle='#2f4463';c.fillRect(X(COR-.015),Y(lidB),W*.015,Y(jetB)-Y(lidB));c.fillRect(X(1-COR),Y(lidB),W*.015,Y(jetB)-Y(lidB));
    c.fillStyle='#5b6f8c';var jw=(1-2*COR)/J;
    for(var k=0;k<J;k++){c.fillRect(X(COR+k*jw+jw*.18),Y(plB),W*jw*.64,Y(jetB)-Y(plB))}
    c.fillStyle='#c9773f';c.fillRect(X(COR),Y(foamT),X(1-COR)-X(COR),Y(foamB)-Y(foamT));
    c.fillStyle='#5a2e14';var fw=X(1-COR)-X(COR),fh=Y(foamB)-Y(foamT);
    for(k=0;k<PORES.length;k++){var q=PORES[k];c.beginPath();c.arc(X(COR)+q[0]*fw,Y(foamT)+q[1]*fh,w*.008*q[2],0,TAU);c.fill()}
    c.fillStyle='#d98a55';c.fillRect(X(0),Y(foamB),W,Y(baseB)-Y(foamB));
    c.fillStyle='#8a97a8';c.fillRect(X(.24),Y(baseB),X(.76)-X(.24),h*.004);
    c.fillStyle='#0b1730';c.strokeStyle='#3a4a64';c.lineWidth=1;c.fillRect(X(.25),Y(baseB)+h*.004,X(.75)-X(.25),Y(chipB)-Y(baseB));c.strokeRect(X(.25),Y(baseB)+h*.004,X(.75)-X(.25),Y(chipB)-Y(baseB));
    c.fillStyle='#41587a';c.fillRect(X(.5)-W*.035,Y(.05),W*.07,Y(lidT)-Y(.05));c.fillRect(X(.13)-W*.03,Y(.05),W*.06,Y(lidT)-Y(.05));c.fillRect(X(.87)-W*.03,Y(.05),W*.06,Y(lidT)-Y(.05));
    c.fillStyle='rgba(0,163,224,.25)';c.fillRect(X(.5)-W*.02,Y(.05),W*.04,Y(lidB)-Y(.05));
    c.fillStyle='rgba(230,130,70,.22)';c.fillRect(X(.13)-W*.016,Y(.05),W*.032,Y(lidB)-Y(.05));c.fillRect(X(.87)-W*.016,Y(.05),W*.032,Y(lidB)-Y(.05));
    c.globalCompositeOperation='lighter';
    for(k=0;k<PARTS.length;k++){var P=PARTS[k],u=(p*2+P.o)%1,jx=X(P.jx),side=P.jx<.5?X(.13):X(.87),fy=Y(foamT+(foamB-foamT)*P.fy),x,y,f;
      if(u<.18){x=X(.5)+P.j*W*.012;y=lerp(Y(.05),Y((lidB+plB)/2),u/.18)}
      else if(u<.3){f=(u-.18)/.12;x=lerp(X(.5),jx,f);y=Y((lidB+plB)/2)+P.j*h*.006}
      else if(u<.42){f=(u-.3)/.12;x=jx;y=lerp(Y((lidB+plB)/2),fy,f)}
      else if(u<.7){f=(u-.42)/.28;x=lerp(jx,side,f);y=fy+Math.sin(f*TAU*2+P.o*9)*h*.004}
      else{f=(u-.7)/.3;x=side+P.j*W*.01;y=lerp(fy,Y(.05),f)}
      var hh=clamp((u-.4)/.35,0,1),r=Math.round(lerp(60,240,hh)),g=Math.round(lerp(190,140,hh)),b=Math.round(lerp(255,70,hh));
      var a=(u>.94?(1-u)/.06:u<.04?u/.04:1)*.85;
      c.fillStyle='rgba('+r+','+g+','+b+','+a+')';c.beginPath();c.arc(x,y,w*.009,0,TAU);c.fill()}
    c.globalCompositeOperation='source-over';
    c.fillStyle='#e6eef8';c.font='700 '+Math.round(w*.032)+'px Sora, sans-serif';c.textAlign='center';
    c.fillText('IN',X(.5),Y(.038));c.fillText('OUT',X(.13),Y(.038));c.fillText('OUT',X(.87),Y(.038));
  }

  /* --- Scene 4: rack integration with live loop readout --- */
  var BOKEH=[];for(i=0;i<36;i++)BOKEH.push([rnd(),rnd(),.4+rnd(),.03+rnd()*.06]);
  function rack(c,w,h,t,D){
    var p=t/D;c.fillStyle='#04101f';c.fillRect(0,0,w,h);
    var img=IMG.racks;
    if(ready(img)){var e=.5-.5*Math.cos(p*TAU),iw=img.naturalWidth,ih=img.naturalHeight,base=Math.max(w/iw,h/ih),s=base*(1.35+.2*e),fx=iw*(.62-.16*e),fy=ih*(.55-.06*e);
      c.drawImage(img,w*.5-fx*s,h*.45-fy*s,iw*s,ih*s)}
    c.fillStyle='rgba(4,16,31,.28)';c.fillRect(0,0,w,h);
    c.globalCompositeOperation='lighter';
    for(var k=0;k<BOKEH.length;k++){var B=BOKEH[k],y=((B[1]-t*B[3])%1+1)%1;glow(c,B[0]*w,y*h,w*.02*B[2],'92,208,245',.35)}
    c.globalCompositeOperation='source-over';
    var sy=((p*2)%1)*h,lg=c.createLinearGradient(0,sy-h*.07,0,sy);lg.addColorStop(0,'rgba(92,208,245,0)');lg.addColorStop(1,'rgba(92,208,245,.22)');
    c.fillStyle=lg;c.fillRect(0,sy-h*.07,w,h*.07);c.fillStyle='rgba(170,235,255,.75)';c.fillRect(0,sy,w,Math.max(1,w*.003));
    var cx=w*.5,cy=h*.225,pulse=1+.03*Math.sin(t*3),bw=w*.62*pulse,bh=w*.42*pulse,L=w*.07;
    c.strokeStyle='#5cd0f5';c.lineWidth=w*.007;c.beginPath();
    [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(function(q){var x=cx+q[0]*bw/2,y=cy+q[1]*bh/2;c.moveTo(x-q[0]*L,y);c.lineTo(x,y);c.lineTo(x,y-q[1]*L)});c.stroke();
    var rp=(t*.8)%1;c.strokeStyle='rgba(92,208,245,'+(.6*(1-rp))+')';c.lineWidth=w*.005;c.beginPath();c.arc(cx,cy,w*.04+rp*w*.2,0,TAU);c.stroke();
    var by=h*.355,bwid=w*.36,bht=w*.15,f1=Math.round(w*.028),f2=Math.round(w*.05);
    [[cx-bwid-w*.02,'INLET','28.1 °C','#5cd0f5'],[cx+w*.02,'OUTLET','35.8 °C','#f0a06a']].forEach(function(d){
      c.fillStyle='rgba(4,16,31,.72)';c.strokeStyle='rgba(255,255,255,.18)';c.lineWidth=1;c.beginPath();
      if(c.roundRect)c.roundRect(d[0],by,bwid,bht,w*.025);else c.rect(d[0],by,bwid,bht);c.fill();c.stroke();
      c.textAlign='left';c.fillStyle='rgba(230,238,248,.7)';c.font='600 '+f1+'px Sora, sans-serif';c.fillText(d[1],d[0]+w*.035,by+bht*.38);
      c.fillStyle=d[3];c.font='700 '+f2+'px Sora, sans-serif';c.fillText(d[2],d[0]+w*.035,by+bht*.8)});
  }

  /* --- Scene 5: Plate Heat Exchanger, chip to sky loop --- */
  function rr(c,x,y,w,h,r){c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h)}
  function phx(c,w,h,t,D,off){
    var p=t/D,i;bg(c,w,h);glow(c,w*.5,h*.24,w*.85,'0,163,224',.3);
    c.fillStyle='rgba(150,205,255,.10)';var s=w/11,oy=(t*w*.02)%s,d=Math.max(1,w*.004);
    for(var x=s/2;x<w;x+=s)for(var y=-s+oy;y<h;y+=s)c.fillRect(x,y,d,d);
    var img=IMG.sheet;
    if(ready(img)){
      /* product render cropped out of the HyperKool 5 PHX product sheet (1536 x 1024) */
      var SX=440,SY=45,SW=630,SH=360,e=.5-.5*Math.cos(p*TAU),sc=1+.05*e,iw=w*.9*sc,ih=iw*SH/SW,cx=w*.5,cy=h*.228+Math.sin(p*TAU*2)*h*.006;
      glow(c,cx,cy+ih*.2,w*.5,'0,163,224',.22+.08*Math.sin(p*TAU));
      var o=off.getContext('2d');o.setTransform(1,0,0,1,0,0);o.globalCompositeOperation='source-over';o.clearRect(0,0,w,h);
      o.drawImage(img,SX,SY,SW,SH,cx-iw/2,cy-ih/2,iw,ih);
      o.globalCompositeOperation='destination-in';
      var gx=o.createLinearGradient(cx-iw/2,0,cx+iw/2,0);gx.addColorStop(0,'rgba(0,0,0,0)');gx.addColorStop(.08,'#000');gx.addColorStop(.92,'#000');gx.addColorStop(1,'rgba(0,0,0,0)');
      o.fillStyle=gx;o.fillRect(cx-iw/2,cy-ih/2,iw,ih);
      var gy=o.createLinearGradient(0,cy-ih/2,0,cy+ih/2);gy.addColorStop(0,'rgba(0,0,0,0)');gy.addColorStop(.12,'#000');gy.addColorStop(.88,'#000');gy.addColorStop(1,'rgba(0,0,0,0)');
      o.fillStyle=gy;o.fillRect(cx-iw/2,cy-ih/2,iw,ih);
      o.globalCompositeOperation='source-over';c.drawImage(off,0,0);
    }
    /* loop: chip -> CDU (PHX) -> dry cooler */
    var ly=h*.412,xs=[w*.17,w*.5,w*.83],nr=w*.068,lane=w*.036,act=Math.min(2,Math.floor(p*3)),f1=Math.round(w*.026);
    c.lineWidth=Math.max(1,w*.004);
    c.strokeStyle='rgba(240,160,106,.35)';c.beginPath();c.moveTo(xs[0],ly-lane);c.lineTo(xs[2],ly-lane);c.stroke();
    c.strokeStyle='rgba(92,208,245,.35)';c.beginPath();c.moveTo(xs[0],ly+lane);c.lineTo(xs[2],ly+lane);c.stroke();
    c.globalCompositeOperation='lighter';
    for(i=0;i<16;i++){var q=(p*3+i/16)%1,xa=lerp(xs[0],xs[2],q),xb=lerp(xs[2],xs[0],q),a=Math.sin(q*Math.PI)*.9+.1;
      c.fillStyle='rgba(240,150,90,'+a+')';rr(c,xa-w*.018,ly-lane-w*.006,w*.036,w*.012,w*.006);c.fill();
      c.fillStyle='rgba(92,208,245,'+a+')';rr(c,xb-w*.018,ly+lane-w*.006,w*.036,w*.012,w*.006);c.fill()}
    c.globalCompositeOperation='source-over';
    ['CHIP','CDU · PHX','DRY COOLER'].forEach(function(label,k){
      var x=xs[k],on=k===act;
      c.save();c.fillStyle='rgba(4,16,31,.92)';c.strokeStyle=on?'#5cd0f5':'rgba(255,255,255,.22)';c.lineWidth=on?w*.006:Math.max(1,w*.003);
      if(on){c.shadowColor='rgba(0,163,224,.9)';c.shadowBlur=w*.04}
      rr(c,x-nr,ly-nr,nr*2,nr*2,w*.03);c.fill();c.stroke();c.restore();
      c.strokeStyle='#e6eef8';c.lineWidth=Math.max(1,w*.004);var u=nr*.48;
      if(k===0){glow(c,x,ly,nr*.9,'255,120,50',.25+.2*Math.sin(t*4));c.strokeRect(x-u*.7,ly-u*.7,u*1.4,u*1.4);c.beginPath();
        for(var j=-1;j<=1;j++){c.moveTo(x+j*u*.45,ly-u*.7);c.lineTo(x+j*u*.45,ly-u);c.moveTo(x+j*u*.45,ly+u*.7);c.lineTo(x+j*u*.45,ly+u);c.moveTo(x-u*.7,ly+j*u*.45);c.lineTo(x-u,ly+j*u*.45);c.moveTo(x+u*.7,ly+j*u*.45);c.lineTo(x+u,ly+j*u*.45)}c.stroke()}
      else if(k===1){c.strokeRect(x-u,ly-u*.8,u*2,u*1.6);c.beginPath();for(j=1;j<6;j++){var px=x-u+j*u*2/6;c.moveTo(px,ly-u*.6);c.lineTo(px,ly+u*.6)}c.stroke()}
      else{c.beginPath();c.arc(x,ly,u,0,TAU);c.stroke();c.save();c.translate(x,ly);c.rotate(t*7);c.fillStyle='#e6eef8';
        for(j=0;j<3;j++){c.rotate(TAU/3);c.beginPath();c.ellipse(0,-u*.45,u*.2,u*.42,0,0,TAU);c.fill()}c.restore()}
      c.fillStyle=on?'#fff':'rgba(230,238,248,.6)';c.font='600 '+f1+'px Sora, sans-serif';c.textAlign='center';c.fillText(label,x,ly+nr+w*.042);
    });
  }

  var SCENES={plate:{D:9,draw:plate},custom:{D:10,draw:custom},core:{D:8,draw:core},rack:{D:9,draw:rack},phx:{D:10,draw:phx}};

  var states=reels.map(function(el,i){
    var cv=el.querySelector('canvas'),sc=SCENES[el.dataset.scene]||SCENES.plate,s={el:el,cv:cv,ctx:cv.getContext('2d'),off:document.createElement('canvas'),
      sc:sc,caps:(el.dataset.caps||'').split('|'),t:reduce?sc.D*.55:(i*1.7)%sc.D,visible:false,paused:false,capIdx:0,
      bar:el.querySelector('.reel__bar i'),cap:el.querySelector('.reel__cap span'),btn:el.querySelector('.reel__btn'),video:null};
    var src=el.dataset.video;
    if(src){var v=document.createElement('video');v.src=src;v.muted=true;v.loop=true;v.playsInline=true;v.setAttribute('playsinline','');v.preload='metadata';
      v.addEventListener('loadeddata',function(){s.video=v;cv.replaceWith(v);if(s.visible&&!s.paused)v.play().catch(function(){})});
      v.addEventListener('error',function(){s.video=null})}
    s.btn.addEventListener('click',function(e){e.stopPropagation();toggle(s)});
    el.querySelector('canvas').addEventListener('click',function(){toggle(s)});
    return s;
  });
  function toggle(s){s.paused=!s.paused;s.el.classList.toggle('is-paused',s.paused);s.btn.setAttribute('aria-pressed',s.paused);s.btn.setAttribute('aria-label',s.paused?'Play reel':'Pause reel');
    if(s.video){s.paused?s.video.pause():s.video.play().catch(function(){})}}
  function size(s){var r=s.cv.getBoundingClientRect(),d=Math.min(window.devicePixelRatio||1,2),W=Math.round(r.width*d),H=Math.round(r.height*d);
    if(W&&H&&(s.cv.width!==W||s.cv.height!==H)){s.cv.width=s.off.width=W;s.cv.height=s.off.height=H}}
  function caption(s,f){var idx=Math.min(s.caps.length-1,Math.floor(f*s.caps.length));
    if(idx!==s.capIdx&&s.caps[idx]){s.capIdx=idx;var el=s.cap;el.classList.add('out');setTimeout(function(){el.textContent=s.caps[idx];el.classList.remove('out')},300)}}
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){var s=states[reels.indexOf(e.target)];s.visible=e.isIntersecting;
      if(s.video){if(s.visible&&!s.paused)s.video.play().catch(function(){});else s.video.pause()}})},{threshold:.15});
    reels.forEach(function(el){io.observe(el)});
  } else states.forEach(function(s){s.visible=true});
  var last=performance.now();
  function frame(now){
    var dt=Math.min((now-last)/1000,.1);last=now;
    states.forEach(function(s){
      if(!s.visible)return;
      if(s.video){var dur=s.video.duration||1;s.bar.style.width=(s.video.currentTime/dur*100)+'%';caption(s,s.video.currentTime/dur);return}
      if(!s.paused&&!reduce)s.t=(s.t+dt)%s.sc.D;
      size(s);s.sc.draw(s.ctx,s.cv.width,s.cv.height,s.t,s.sc.D,s.off);
      s.bar.style.width=(s.t/s.sc.D*100)+'%';caption(s,s.t/s.sc.D);
    });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
