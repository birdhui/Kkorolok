// Swimming sound: the supplied underwater whoosh (ui/audio/swim.mp3, ~2.5 s) is played once as the swimmer sets off and then
// again every couple of seconds while they keep swimming (a bit more often when dashing). Idle / talking = silence; a shot that is
// already playing is left to fade out naturally.
//   const sfx=createBadaSwimSfx(); sfx.set(moving, fast, speed)   (call every frame)
globalThis.createBadaSwimSfx=function(){
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;
  let ctx=null,out=null,buf=null,unlocked=false,was=false,nextAt=0;
  const VOL=.34;
  function build(){
    ctx=new AC();out=ctx.createGain();out.gain.value=1;out.connect(ctx.destination);
    fetch('ui/audio/swim.mp3').then(r=>r.arrayBuffer()).then(ab=>new Promise((res,rej)=>ctx.decodeAudioData(ab,res,rej))).then(b=>{buf=b}).catch(()=>{});
  }
  function shot(fast,speed){
    if(!buf)return;
    const t=ctx.currentTime,s=ctx.createBufferSource(),g=ctx.createGain(),d=buf.duration;
    s.buffer=buf;s.playbackRate.value=(fast?1.08:.97)+Math.random()*.06;
    const v=VOL*(fast?1.25:1)*Math.min(1.2,.7+(speed||2.6)/6);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.12);g.gain.setValueAtTime(v,t+Math.max(.2,d/s.playbackRate.value-.6));g.gain.linearRampToValueAtTime(0,t+d/s.playbackRate.value);
    s.connect(g).connect(out);s.start(t);
  }
  function unlock(){if(!ctx)build();const go=()=>{unlocked=true};if(ctx.state==='running')go();else ctx.resume().then(go).catch(()=>{})}
  for(const ev of ['pointerdown','keydown','touchend'])addEventListener(ev,unlock,{passive:true,capture:true});
  document.addEventListener('visibilitychange',()=>{if(ctx){if(document.hidden)ctx.suspend();else if(unlocked)ctx.resume()}});
  function set(moving,fast,speed){
    if(!ctx||!unlocked)return;
    const now=ctx.currentTime;
    if(moving){
      if(!was||now>=nextAt){shot(fast,speed);nextAt=now+(fast?1.5:2.1)+Math.random()*.4}
    }
    was=moving;
  }
  return {set,unlock,get state(){return ctx?ctx.state:'none'}};
};
