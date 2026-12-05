// Onboarding (base / main hall).
//  - a "?" floats over the guide robot's head and follows it while it roams
//  - when the player walks up to the robot, the "?" turns into a 말걸기 button (bubble.svg)
//  - pressing it starts a 1:1 conversation through the shared dialogue system (dialogue.js);
//    the lines appear in a speech bubble (bubble_sam.svg) above the robot's head
//  - while onboarding is running the tunnels between rooms are closed and the robot stays in the hall
// Add the next onboarding steps to SCRIPT / finish(). `?onboard=0` switches onboarding off.
globalThis.createBadaOnboarding=function({app,pc,canvas,camera,player,interior,robot,dialogue,talk}){
  // ── conversation script ([[name]] is shown in yellow) ─────────────────────────────
  // Flow: talk 1 = intro + name  →  talk 2 = "look around the base"  →  talk 3 = the egg + choices (좋아 / 할 일이 있어).
  // 할 일이 있어 → the player roams freely and can ask again; 좋아 → "go to the sea for a hint" and onboarding ends (the game starts).
  const choices=[{key:'yes',text:'좋아'},{key:'later',text:'할 일이 있어'}];
  let picked=null;
  const onChoose=key=>{picked=key;return key==='yes'?{lines:[{text:'그럼 바다로 나가서 힌트를 얻어봐요!',emotion:'happy'}]}:{lines:[{text:'알겠어요! 준비되면 다시 말을 걸어 주세요.'}]}};
  const SCRIPT={
    intro:[
      {text:'오, 도착하셨네요!',emotion:'happy'},
      {text:'새로 오신 탐사대원 분이신가봐요.'},
      {text:'저는 이 기지를 돌보는 로봇 [[시매]]에요.\n앞으로 잘 부탁드려요!',emotion:'happy'},
      {text:'대원분 이름을 뭐라고 부르면 될까요?',input:true},
      {text:'[[{이름}]]대원님!\n기지를 천천히 둘러보시고,\n필요한 게 있으시면 불러주세요!',emotion:'happy'},
    ],
    look:[{text:'[[{이름}]]대원님, 기지를 둘러보고 와보세요!',emotion:'happy'}],
    egg:()=>[
      {text:'오늘 아침에 기지 밖을 나가보니\n주인 모를 알이 있었어요.'},
      {text:'아무래도 알의 주인을\n찾아줘야 할 것 같아요.',choices,onChoose},
    ],
    eggAgain:()=>[{text:'알의 주인을 찾으러 가볼까요?',choices,onChoose}],
  };
  // progress survives the game page reloading (base <-> sea) for the length of the browser tab
  const KEY='kk.onboarding';let stage=0,asked=false;
  try{const s=JSON.parse(sessionStorage.getItem(KEY)||'null');if(s){stage=s.stage|0;asked=!!s.asked;if(s.name)talk.setName(s.name)}}catch(e){}
  const save=()=>{try{sessionStorage.setItem(KEY,JSON.stringify({stage,asked,name:talk.name}))}catch(e){}};
    const NEAR=10.5,FAR=12.5;                            // talk-range (world units, with hysteresis) -- was 7/8.6,
    // which forced the player right up against (overlapping) the info desk the robot parks at just to trigger
    // the 말걸기 button; pushed out so the button activates comfortably before the player reaches the desk

  // ── overlay: the shared talk UI (talk_ui.js) + this scene's "?" marker ──
  const elQ=document.createElement('div');elQ.className='ob-el ob-q';elQ.setAttribute('aria-hidden','true');elQ.innerHTML='<i>?</i>';talk.root.appendChild(elQ);
  talk.park(elQ);   // starts parked off-screen (see talk_ui.js park()) — never shown unblurred/at the wrong spot
  talk.bind(dialogue);
  // ── state ─────────────────────────────────────────────────────────────────────────
  let active=true,near=false,talking=false;
  interior.lockPortals(stage<1);robot.lockRoom(true);
  // the robot used to be parked floating above the info-desk chair for the whole intro — but that's exactly
  // where the desk/chair clutter sits, and getting close enough to trigger 말걸기 kept landing the player right
  // in the middle of that clutter. It now just roams the hall like normal from the very start (lockRoom(true)
  // above still keeps it from wandering into another room); robot.park()/unpark() are no longer called here.
  canvas.dataset.onboarding='running';

  const npc={
    position:()=>robot.anchor.getPosition(),
    bounds:()=>robot.bounds(),
    headroom:2.6,                                      // room above the head for the bubble
    setHold:on=>robot.setHold(on),
    faceToward:(x,z)=>robot.faceToward(x,z),
    setEmotion:e=>robot.setEmotion(e),
  };
  const headPoint=()=>{const p=robot.anchor.getPosition();return new pc.Vec3(p.x,robot.headTop()+.25,p.z)};
  const ui=talk.ui;

  const playerHead=()=>{const h=player.findByName('mixamorig:Head'),p=(h||player).getPosition();return new pc.Vec3(p.x,p.y+(h?.62:2.2),p.z)};
  function startTalk(){
    if(dialogue.active||!active)return;
    const was=stage;
    const lines=stage===0?SCRIPT.intro:stage===1?SCRIPT.look:asked?SCRIPT.eggAgain():SCRIPT.egg();
    picked=null;
    const ok=dialogue.start({npc,lines,ui,onEnd:()=>{
      talking=false;
      if(was===0){stage=1;interior.lockPortals(false);robot.unpark&&robot.unpark()}          // intro done → rooms open
      else if(was===1)stage=2;                                  // told to look around
      else{asked=true;if(picked==='yes'){stage=3;save();finish();return}}
      save();canvas.dataset.onboardingStep='stage'+stage}});
    if(ok){talking=true;near=false}
  }
  talk.onTalk(startTalk);

  function update(){
    if(!active)return;
    const visible=canvas.dataset.guideRobotVisible==='true'&&interior.room==='hall'&&interior.transition==='ready';
    const rp=robot.anchor.getPosition(),pp=player.getPosition(),d=Math.hypot(rp.x-pp.x,rp.z-pp.z);
    if(!visible||talking||dialogue.active){near=false}
    else near=near?d<FAR:d<NEAR;
    const head=headPoint(),s=talk.screenOf(head),show=visible&&s.ok;
    // "?" follows the head until the first conversation has happened
    const showQ=show&&stage<3&&!near&&!talking;
    elQ.classList.toggle('on',showQ);
    if(showQ)talk.place(elQ,talk.clampX(s.x-22,44),talk.clampY(s.y-44-14));else talk.park(elQ);
    // 말걸기 replaces the "?" when the player is close
    const showTalk=show&&near;
    talk.showButton(showTalk,head);
    // speech bubble: the tail tip (40% / 98.5%) points at the head
    if(show&&(talking||dialogue.active)){talk.placeBubble(head);talk.placeChoice(playerHead(),s.x)}
    canvas.dataset.onboardingNear=String(near);
  }
  function finish(){
    active=false;interior.lockPortals(false);robot.lockRoom(false);
    elQ.classList.remove('on');talk.park(elQ);talk.hideAll();
    canvas.dataset.onboarding='done';
    // the game proper starts here: go to the sea and look for a hint about the egg's owner
    globalThis.badaGame=Object.assign(globalThis.badaGame||{},{stage:'seek-hint',egg:true});
    canvas.dataset.gameStage='seek-hint';
    try{dispatchEvent(new CustomEvent('bada:game-start',{detail:{stage:'seek-hint'}}))}catch(e){}
  }
  return {update,finish,startTalk,get name(){return talk.name},get stage(){return stage},get active(){return active},script:SCRIPT};
};
