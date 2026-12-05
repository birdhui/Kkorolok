// Sea: "말걸기" for marine creatures. Uses the shared talk UI (talk_ui.js) and dialogue system (dialogue.js).
// Creature lines live in globalThis.badaCreatureTalk[kind] = {lines:[{text,emotion?}]} (filled in later).
globalThis.createBadaSeaTalk=function({pc,canvas,talk,dialogue,marineLife,player}){
  let cur=null,talking=false,near=null;
  talk.bind(dialogue);
  // the choice bubble (answer picker) sits above the PLAYER's own head, not the creature's —
  // same placement onboarding.js uses for the robot's choices
  const playerHead=()=>{const h=player&&player.findByName('mixamorig:Head'),p=(h||player).getPosition();return new pc.Vec3(p.x,p.y+(h?.62:2.2),p.z)};
  function start(){
    if(!near||dialogue.active)return;
    const npc=marineLife.npcFor(near);
    const ok=dialogue.start({npc,lines:npc.lines(),ui:talk.ui,onEnd:()=>{talking=false;cur=null;canvas.dataset.seaTalk='idle'}});
    if(ok){talking=true;cur=near;canvas.dataset.seaTalk='talk'}
  }
  talk.onTalk(start);
  function update(){
    if(talking||dialogue.active){
      talk.showButton(false);
      if(cur){const head=marineLife.headPoint(cur),s=talk.screenOf(head);talk.placeBubble(head);if(player)talk.placeChoice(playerHead(),s.x)}
      return;
    }
    near=marineLife.nearestTalkable(near);
    if(near)talk.showButton(true,marineLife.headPoint(near));else talk.showButton(false);
    canvas.dataset.seaNear=near?near.kind:'';
  }
  return {update,get near(){return near},get talking(){return talking}};
};
