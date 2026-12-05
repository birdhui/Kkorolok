// Shared talk UI — used by every 1:1 conversation (base robot, sea creatures, later NPCs).
//   - 말걸기 button (bubble.svg shape, glass)         talk.showButton(on, worldPoint) / talk.onTalk(fn)
//   - speech bubble (bubble_sam.svg shape, glass) with typewriter text, 3 lines, name-input step
//        talk.ui = { showLine(line), hide() }  ← pass to dialogue.start({ui})
//   - talk.bind(dialogue) so "next" (button / bubble tap / Enter / Space / →) drives that dialogue
//   - talk.screenOf(worldPoint) projects with the camera's *current* transform (works while the camera tweens)
// A line is { text, emotion?, input? }:  [[word]] = bold, {이름} = player name, "\n" = forced line break.
globalThis.createBadaTalkUI=function({pc,camera}){
  // ── overlay DOM ───────────────────────────────────────────────────────────────────
  const PILL='M420 81.6684C420 132.616 370.541 165 206.67 165C42.7987 165 2 132.616 2 81.6684C2 30.7212 45.6855 2 209.557 2C373.428 2 420 30.7212 420 81.6684Z';
  const SAM='M726 151.317C726 241.075 595.832 300.091 351 306.85L290.501 353.5L297.001 306.85C53.7599 300.091 2 241.075 2 151.317C2 55.8302 77.6658 2 361.5 2C645.334 2 726 55.8302 726 151.317Z';
  const CHP='M586 149.561C586 245.205 516.663 306 286.93 306C57.1963 306 0 245.205 0 149.561C0 53.9183 61.2432 0 290.977 0C520.71 0 586 53.9183 586 149.561Z';
  const root=document.createElement('div');root.id='kkOb';
  root.innerHTML=`
  <svg width="0" height="0" style="position:absolute"><defs>
    <clipPath id="obClipPill" clipPathUnits="objectBoundingBox"><path transform="scale(${1/422} ${1/167})" d="${PILL}"/></clipPath>
    <clipPath id="obClipNx" clipPathUnits="objectBoundingBox"><path transform="scale(${1/35} ${1/43})" d="M33.0413 24.7077C35.483 23.1322 35.483 19.5612 33.0413 17.9857L6.16877 0.645504C3.50707 -1.07203 0 0.838776 0 4.00652V38.6868C0 41.8546 3.50707 43.7654 6.16877 42.0479L33.0413 24.7077Z"/></clipPath>
    <linearGradient id="obRimNx" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".95"/><stop offset=".55" stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="#fff" stop-opacity=".7"/></linearGradient>
    <clipPath id="obClipCh" clipPathUnits="objectBoundingBox"><path transform="scale(${1/586} ${1/306})" d="${CHP}"/></clipPath>
    <linearGradient id="obFillCh" x1=".37" y1="0" x2=".63" y2="1"><stop stop-color="#fff" stop-opacity=".22"/><stop offset=".45" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#fff" stop-opacity=".04"/></linearGradient>
    <linearGradient id="obRimCh" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".8"/><stop offset=".22" stop-color="#fff" stop-opacity=".22"/><stop offset=".48" stop-color="#fff" stop-opacity=".03"/><stop offset=".72" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#fff" stop-opacity=".5"/></linearGradient>
    <clipPath id="obInSam"><path d="${SAM}"/></clipPath><clipPath id="obInPill"><path d="${PILL}"/></clipPath><clipPath id="obInCh"><path d="${CHP}"/></clipPath>
    <clipPath id="obClipSam" clipPathUnits="objectBoundingBox"><path transform="scale(${1/728} ${1/359})" d="${SAM}"/></clipPath>
    <linearGradient id="obFill" x1=".37" y1="0" x2=".63" y2="1"><stop stop-color="#fff" stop-opacity=".22"/><stop offset=".45" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#fff" stop-opacity=".04"/></linearGradient>
    <linearGradient id="obRimPill" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".8"/><stop offset=".22" stop-color="#fff" stop-opacity=".22"/><stop offset=".48" stop-color="#fff" stop-opacity=".03"/><stop offset=".72" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#fff" stop-opacity=".5"/></linearGradient>
    <linearGradient id="obRimSam" x1="130.501" y1="120" x2="539.001" y2="228.5" gradientUnits="userSpaceOnUse"><stop stop-color="#fff"/><stop offset=".516131" stop-color="#fff" stop-opacity=".87"/><stop offset="1" stop-color="#fff" stop-opacity=".77"/></linearGradient>
  </defs></svg>
  <button class="ob-el ob-talk" aria-label="말걸기">
    <div class="ob-bub"><div class="bl" style="clip-path:url(#obClipPill)"></div>
      <svg viewBox="0 0 422 167" fill="none"><path d="${PILL}" fill="url(#obFill)" fill-opacity="1"/><path d="${PILL}" stroke-width="6" stroke="url(#obRimPill)" clip-path="url(#obInPill)"/></svg></div>
    <span>말걸기</span>
  </button>
  <div class="ob-el ob-sam" role="dialog" aria-live="polite">
    <div class="ob-bub"><div class="bl" style="clip-path:url(#obClipSam)"></div>
      <svg viewBox="0 0 728 359" preserveAspectRatio="none" fill="none"><path d="${SAM}" fill="url(#obFill)" fill-opacity="1"/><path d="${SAM}" stroke-width="5" stroke="url(#obRimSam)" stroke-opacity=".7" clip-path="url(#obInSam)"/></svg></div>
    <div class="bd"><p class="tx"></p>
    <input class="in" type="text" maxlength="8" placeholder="이름을 입력해 주세요" autocomplete="off" spellcheck="false" aria-label="이름"></div>
    <button class="nx" aria-label="다음"><div class="bl" style="clip-path:url(#obClipNx)"></div>
      <svg viewBox="0 0 35 43" fill="none"><path d="M33.0413 24.7077C35.483 23.1322 35.483 19.5612 33.0413 17.9857L6.16877 0.645504C3.50707 -1.07203 0 0.838776 0 4.00652V38.6868C0 41.8546 3.50707 43.7654 6.16877 42.0479L33.0413 24.7077Z" fill="rgba(18,34,44,.24)"/><path d="M33.0413 24.7077C35.483 23.1322 35.483 19.5612 33.0413 17.9857L6.16877 0.645504C3.50707 -1.07203 0 0.838776 0 4.00652V38.6868C0 41.8546 3.50707 43.7654 6.16877 42.0479L33.0413 24.7077Z" stroke="url(#obRimNx)" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg></button>
  <div class="ob-el ob-ch" role="group" aria-label="대답 고르기">
    <div class="ob-bub"><div class="bl" style="clip-path:url(#obClipCh)"></div>
      <svg viewBox="0 0 586 306" preserveAspectRatio="none" fill="none"><path d="${CHP}" fill="url(#obFillCh)"/><path d="${CHP}" stroke-width="6" stroke="url(#obRimCh)" clip-path="url(#obInCh)"/></svg></div>
    <div class="ci"><img class="fc" src="ui/onboard/kid_face.webp?v=2" alt="" draggable="false"><div class="op"></div></div>
  </div>`;
  document.body.appendChild(root);
  const elTalk=root.querySelector('.ob-talk'),elSam=root.querySelector('.ob-sam'),
        elTx=elSam.querySelector('.tx'),elNx=elSam.querySelector('.nx'),elIn=elSam.querySelector('.in'),elCh=root.querySelector('.ob-ch'),elOp=elCh.querySelector('.op'),elFc=elCh.querySelector('.fc');
  const W=()=>root.clientWidth||1180,H=()=>root.clientHeight||820;


  let dialogue=null,playerName='';
  // Project with the camera entity's *current* transform (the engine's cached view matrix is one frame old while the camera tweens).
  const inv=new pc.Mat4(),tmp=new pc.Vec3();
  const toScreen=v=>{inv.copy(camera.getWorldTransform()).invert();inv.transformPoint(v,tmp);
    const z=-tmp.z,t=Math.tan(camera.camera.fov*Math.PI/360),w=W(),h=H();
    if(z<=.05)return {x:0,y:0,ok:false};
    return {x:(tmp.x/(z*t*(w/h))*.5+.5)*w,y:(1-(tmp.y/(z*t)*.5+.5))*h,ok:true}};
  const place=(el,x,y)=>{el.style.setProperty('--x',x.toFixed(1)+'px');el.style.setProperty('--y',y.toFixed(1)+'px');el.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`};
  const clampX=(x,w)=>Math.max(8,Math.min(W()-w-8,x)),clampY=y=>Math.max(8,y);
  // "hidden" = parked far off-screen (never opacity/visibility/display): keeps every glass bubble's backdrop-filter
  // blur layer permanently rendering, even while not shown, so there's never a "cold" first frame to flash
  // unblurred when it's placed back on screen. See the comment on #kkOb .ob-el in onboard.css for why.
  const PARK=-6000;
  const park=el=>place(el,PARK,PARK);
  [elTalk,elSam,elCh].forEach(park);


  // speech bubble adapter for the dialogue system
  // ── robot "voice": a short marimba blip every few typed letters (dialogue-blips pack), only when the speaker is not a sea creature ──
  const blip=(()=>{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return{start(){},stop(){}};
    let ctx=null,bufs=[],timers=[];
    function init(){if(ctx)return;ctx=new AC();for(let i=1;i<=5;i++)fetch('ui/audio/blip/marimba_'+i+'.wav').then(r=>r.arrayBuffer()).then(ab=>new Promise((a,b)=>ctx.decodeAudioData(ab,a,b))).then(b=>bufs.push(b)).catch(()=>{})}
    function play(){if(!ctx||ctx.state!=='running'||!bufs.length)return;const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=bufs[Math.floor(Math.random()*bufs.length)];
      s.playbackRate.value=.95+Math.random()*.16;g.gain.value=.12;s.connect(g);g.connect(ctx.destination);s.start()}
    function stop(){timers.forEach(clearTimeout);timers=[]}
    const wake=()=>{init();if(ctx.state==='suspended')ctx.resume().catch(()=>{})};for(const ev of['pointerdown','keydown','touchend'])addEventListener(ev,wake,{passive:true});
    return{stop,start(text,chMs){stop();init();if(ctx.state==='suspended')ctx.resume().catch(()=>{});let k=0;
      for(let i=0;i<text.length;i++){if(/\s/.test(text[i]))continue;if(k++%3===0)timers.push(setTimeout(play,i*chMs))}}}})();
  let speakerIsCreature=false;
  let curLine=null,chOn=false,chSel=0,chHi=false;
  const ui={
    showLine(line,npc){
      speakerIsCreature=!!(npc&&npc.isCreature);
      const txt=String(line.text).replace(/\{이름\}/g,()=>playerName||'탐사');
      curLine=line;hideChoices();
      elSam.classList.toggle('ask',!!line.input);elSam.classList.remove('inp');elSam.classList.toggle('pick',!!(line.choices&&line.choices.length));
      if(line.input)elIn.value=playerName;else elIn.blur();
      typeLine(txt,line.input);
      elSam.classList.add('on');
    },
    hide(){blip.stop();elSam.classList.remove('on');park(elSam);hideChoices();curLine=null},
  };

  // ── text: wrapped once up front (so nothing reflows while typing), then revealed char by char ──
  const MEASURE=document.createElement('canvas').getContext('2d');
  const CH_MS=34;let typeTimer=0,typing=false;
  function parseChars(txt){const out=[];let b=false;
    for(let i=0;i<txt.length;i++){if(txt.startsWith('[[',i)){b=true;i++;continue}if(txt.startsWith(']]',i)){b=false;i++;continue}out.push({c:txt[i],b})}
    return out}
  // break at word gaps; a word that alone is wider than the line breaks right after a particle (을/를/은/는/이/가/에/에서/와/과/도/로/으로/의)
  function wrapChars(chars,maxW){
    MEASURE.font='700 19px Pretendard,system-ui,sans-serif';
    const w=t=>MEASURE.measureText(t).width-.19*t.length;
    const lines=[];let cur=[],curW=0;
    const words=[];let wd=[];
    for(const ch of chars){if(ch.c==='\n'){words.push(wd,'\n');wd=[]}else if(ch.c===' '){words.push(wd);wd=[]}else wd.push(ch)}
    words.push(wd);
    const PART=/[을를은는이가에와과도로의]/;
    const pieces=[];
    for(const x of words){if(x==='\n'){pieces.push('\n');continue}
      if(!x.length){continue}
      const tw=w(x.map(k=>k.c).join(''));
      if(tw<=maxW){pieces.push(x);continue}
      let seg=[];for(let i=0;i<x.length;i++){seg.push(x[i]);if(PART.test(x[i].c)&&w(seg.map(k=>k.c).join(''))>maxW*.55&&i<x.length-1){pieces.push(seg);seg=[]}}
      if(seg.length)pieces.push(seg)}
    for(const pc_ of pieces){
      if(pc_==='\n'){lines.push(cur);cur=[];curW=0;continue}
      const pw=w(pc_.map(k=>k.c).join('')),sp=cur.length?w(' '):0;
      if(cur.length&&curW+sp+pw>maxW){lines.push(cur);cur=[];curW=0}
      if(cur.length){cur.push({c:' ',b:false});curW+=sp}
      cur.push(...pc_);curW+=pw}
    lines.push(cur);return lines}
  function typeLine(txt,isInput){
    clearTimeout(typeTimer);
    const maxW=elTx.clientWidth||340,lines=wrapChars(parseChars(txt),maxW);
    let n=0,html='';
    for(const ln of lines){html+='<span class="ln">';let open=false;
      for(const ch of ln){const e=ch.c==='&'?'&amp;':ch.c==='<'?'&lt;':ch.c;
        if(ch.b!==open){html+=open?'</b>':'<b>';open=ch.b}
        html+=`<span class="c" style="animation-delay:${n*CH_MS}ms">${e}</span>`;n++}
      if(open)html+='</b>';html+='</span>'}
    elTx.classList.remove('done');elTx.innerHTML=html;
    elSam.classList.remove('typed');typing=true;
    typeTimer=setTimeout(doneTyping,n*CH_MS+200);
    if(speakerIsCreature)blip.stop();else blip.start(lines.map(l=>l.map(c=>c.c).join('')).join(''),CH_MS);
    void isInput}
  function doneTyping(){clearTimeout(typeTimer);blip.stop();typing=false;elTx.classList.add('done');elSam.classList.add('typed');
    if(curLine&&curLine.choices&&curLine.choices.length)showChoices(curLine.choices);
  }
  const asking=()=>elSam.classList.contains('ask'),inpShown=()=>elSam.classList.contains('inp');
  // one "next" for every input path: finish typing → (name line: reveal the input) → confirm / advance
  function next(){
    if(typing){doneTyping();return}
    if(asking()){if(!inpShown()){elSam.classList.add('inp');setTimeout(()=>{try{elIn.focus({preventScroll:true})}catch(e){}},60)}else confirmName();return}
    if(chOn)return;
    if(dialogue)dialogue.advance()}
  function confirmName(){const v=elIn.value.trim();if(!v){elIn.classList.remove('shake');void elIn.offsetWidth;elIn.classList.add('shake');elIn.focus();return}
    playerName=v;elIn.blur();if(dialogue)dialogue.advance()}
  elNx.addEventListener('click',e=>{e.stopPropagation();next()});
  elSam.addEventListener('click',()=>{if(typing)doneTyping();else if(!asking()&&!chOn)if(dialogue)dialogue.advance()});
  for(const t of ['keydown','keyup','keypress'])elIn.addEventListener(t,e=>{e.stopPropagation();if(t==='keydown'&&e.key==='Enter'&&!e.isComposing){e.preventDefault();if(inpShown())confirmName()}});
  elSam.style.pointerEvents='auto';
  addEventListener('keydown',e=>{if(e.target&&e.target.tagName==='INPUT')return;if(dialogue&&dialogue.phase==='talk'&&(e.code==='Enter'||e.code==='Space'||e.code==='ArrowRight')){e.preventDefault();next()}});


  // ── answer choices (the player's reply bubble: face + options, yellow marker on the picked one) ──
  function setSel(i){chHi=true;chSel=i;[...elOp.children].forEach((b,j)=>b.classList.toggle('on',j===i));elFc.style.setProperty('--fy',(i*38)+'px')}
  function showChoices(list){
    elOp.innerHTML='';
    list.forEach((c,i)=>{const b=document.createElement('button');b.type='button';b.innerHTML='<span class="mk"></span><span class="t"></span>';b.querySelector('.t').textContent=String(c.text);
      b.addEventListener('pointerenter',()=>setSel(i));b.addEventListener('click',e=>{e.stopPropagation();pick(i)});elOp.appendChild(b)});
    chOn=true;chHi=false;chSel=0;[...elOp.children].forEach(b=>b.classList.remove('on'));elFc.style.setProperty('--fy','0px');elCh.classList.add('on');
    elSam.classList.remove('typed')}
  function hideChoices(){chOn=false;elCh.classList.remove('on');park(elCh)}
  function pick(i){if(!chOn||!curLine||!curLine.choices)return;const c=curLine.choices[i];if(!c)return;hideChoices();if(dialogue)dialogue.choose(c.key)}
  addEventListener('keydown',e=>{if(!chOn)return;
    if(e.code==='ArrowDown'||e.code==='ArrowUp'){e.preventDefault();setSel(!chHi?(e.code==='ArrowDown'?0:elOp.children.length-1):(chSel+(e.code==='ArrowDown'?1:-1)+elOp.children.length)%elOp.children.length)}
    else if(e.code==='Enter'||e.code==='Space'){e.preventDefault();e.stopImmediatePropagation();pick(chSel)}},true);
  const CW=290,CHh=134;
  // above the player's head, pushed to the side away from `awayX` (the NPC's screen x) so it doesn't cover the NPC's bubble
  // dialogue adapters call this every frame regardless of whether choices are actually up this line, so when
  // they're not (chOn false) this must keep it parked instead of moving it on-screen, or it would show blank.
  function placeChoice(world,awayX){if(!chOn){park(elCh);return false}
    const s=toScreen(world);if(!s.ok)return false;
    const dir=awayX===undefined?0:(s.x>=awayX?1:-1);
    place(elCh,clampX(s.x-CW/2+dir*(CW*.28),CW),clampY(s.y-CHh-14));return true}
  function bind(d){dialogue=d}
  let talkCb=null;
  elTalk.addEventListener('click',e=>{e.stopPropagation();if(talkCb)talkCb()});
  function showButton(on,world){
    elTalk.classList.toggle('on',!!on);
    if(on&&world){const s=toScreen(world);if(s.ok)place(elTalk,clampX(s.x-64,128),clampY(s.y-50-10));else{elTalk.classList.remove('on');park(elTalk)}}
    else park(elTalk);
  }
  const BW=440,BH=164;
  // dialogue adapters (onboarding.js, sea_talk.js) keep calling this every frame through the whole exit
  // transition (dialogue.active stays true while the camera eases back), not just while the bubble is actually
  // up — so without this guard it kept getting placed back on screen every frame, undoing hide()'s park() and
  // never actually disappearing. Only place it on screen while showLine() has it marked 'on'; otherwise park it.
  function placeBubble(world){if(!elSam.classList.contains('on')){park(elSam);return false}
    const s=toScreen(world);if(!s.ok)return false;place(elSam,clampX(s.x-.399*BW,BW),clampY(s.y-.985*BH-6));return true}
  return {root,ui,bind,showButton,onTalk(fn){talkCb=fn},placeBubble,placeChoice,screenOf:toScreen,place,park,clampX,clampY,W,H,
    get typing(){return typing},next,
    get name(){return playerName},setName(v){playerName=String(v||'')},
    hideAll(){elTalk.classList.remove('on');park(elTalk);elSam.classList.remove('on');park(elSam);hideChoices()}};
};
