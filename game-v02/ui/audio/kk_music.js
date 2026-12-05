/* Background music for the page wrapper (WebAudio, so fades also work on iPad where audio.volume is read-only).
   KkMusic.create({base}) -> { set(track, {fade}), duck(on), unlock() }   tracks: 'title' | 'sea' | null
   - the browser only lets sound start after a tap/click: unlock() is called from the first gesture (also forwarded from iframes) */
(function(){
  const AC=window.AudioContext||window.webkitAudioContext;
  const LEVEL={title:.36,sea:.36},DUCKED=.2;      // per-track level, and the master level while someone is talking
  const FILES={title:'title.mp3',sea:'sea.mp3'};
  function create({base}){
    const OUT=4;   // seconds for a full fade-out
    let ctx=null,master=null,want=null,fadeIn=3,ducked=false,unlocked=false;
    const T={};
    const ok=!!AC;
    function init(){
      if(ctx||!ok)return;
      ctx=new AC();master=ctx.createGain();master.gain.value=ducked?DUCKED:1;master.connect(ctx.destination);
      for(const k of Object.keys(FILES)){
        const t=T[k]={buf:null,gain:ctx.createGain(),src:null,stopTimer:0,loading:null};
        t.gain.gain.value=0;t.gain.connect(master);
        t.loading=fetch(base+FILES[k]).then(r=>r.arrayBuffer()).then(ab=>new Promise((res,rej)=>ctx.decodeAudioData(ab,res,rej))).then(b=>{t.buf=b;apply()}).catch(()=>{});
      }
    }
    // smooth S-curve ramp that can start `delay` seconds from now
    function ramp(g,to,sec,delay=0){const now=ctx.currentTime+delay,n=64,c=new Float32Array(n);
      if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(ctx.currentTime);else g.cancelScheduledValues(ctx.currentTime);
      const from=g.value;for(let i=0;i<n;i++){const x=i/(n-1),e=x*x*(3-2*x);c[i]=from+(to-from)*e}
      g.setValueAtTime(from,ctx.currentTime);
      try{g.setValueAtTime(from,now);g.setValueCurveAtTime(c,now,Math.max(.05,sec))}catch(e){g.linearRampToValueAtTime(to,now+Math.max(.05,sec))}}
    // one theme at a time: the old one fades out completely, and only then does the new one fade in
    function apply(){
      if(!ctx||!unlocked)return;
      let outgoing=0;
      for(const k of Object.keys(T)){const t=T[k];if(k!==want&&t.src&&t.gain.gain.value>.003)outgoing=Math.max(outgoing,t.gain.gain.value/Math.max(.05,LEVEL[k]||1))}
      const outSec=OUT*(outgoing||0);        // a half-faded track needs proportionally less time
      for(const k of Object.keys(T)){
        const t=T[k],on=k===want;
        if(on){
          clearTimeout(t.stopTimer);
          if(!t.src&&t.buf){const s=ctx.createBufferSource();s.buffer=t.buf;s.loop=true;s.connect(t.gain);s.start(0);t.src=s}
          if(t.src)ramp(t.gain.gain,LEVEL[k],fadeIn,outSec);
        }else if(t.src){
          const left=OUT*Math.min(1,t.gain.gain.value/Math.max(.05,LEVEL[k]||1));
          ramp(t.gain.gain,0,Math.max(.4,left));
          clearTimeout(t.stopTimer);const s=t.src;t.stopTimer=setTimeout(()=>{if(want!==k){try{s.stop()}catch(e){}if(t.src===s)t.src=null}},Math.max(.4,left)*1000+300);
        }
      }
    }
    function unlock(){
      if(!ok)return;init();
      const go=()=>{unlocked=true;apply()};
      if(ctx.state==='running')go();else ctx.resume().then(go).catch(()=>{});
    }
    function set(track,opt={}){
      if(track===want)return;
      want=track;fadeIn=opt.fade||3;apply();
    }
    function duck(on){
      ducked=!!on;if(!ctx)return;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(ducked?DUCKED:1,ctx.currentTime,ducked?.35:.8);   // quick to lower, slow to come back
    }
    // pause while the tab is hidden
    document.addEventListener('visibilitychange',()=>{if(!ctx)return;if(document.hidden)ctx.suspend();else if(unlocked)ctx.resume()});
    for(const ev of ['pointerdown','keydown','touchend'])addEventListener(ev,unlock,{passive:true});
    addEventListener('message',e=>{if(e.data&&e.data.kkorolok==='gesture')unlock()});
    init();                                        // start loading early; sound begins at the first gesture
    if(ctx&&ctx.state==='running')unlocked=true;   // autoplay already allowed
    return {set,duck,unlock,get state(){return ctx?ctx.state:'none'}};
  }
  window.KkMusic={create};
})();
