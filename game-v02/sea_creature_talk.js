// Per-species "말걸기" dialogue content for sea creatures.
// Shape: globalThis.badaCreatureTalk[kind] = { lines:[{text, choices:[{key,text}], onChoose}] }
//   - the single line carries both the 첫 대사 (shown first) and its 선택지 (revealed once the
//     text finishes typing, same bubble/UI as the base robot's conversations — see talk_ui.js).
//   - onChoose(key) returns {lines:[{text}]} which is the 1-line 응답; once that line finishes,
//     tapping the bubble again closes the conversation (dialogue.js: advance() past the end -> end()).
//   - 'jelly' is used for two different creatures (크리스탈 해파리 in the shallow reef, 심해 해파리
//     in the trench) — marine_life.js picks `.shallow` / `.deep` by zone automatically.
// Lines are kept to 1 (at most 2, on \n) short sentences, matching the existing bubble sizing.
(function(){
  const T=(text,choices)=>({text,choices});
  // helper: builds the single {text,choices,onChoose} line for a 2-option creature script
  function script(first,[q1,a1],[q2,a2]){
    const choices=[{key:'a',text:q1},{key:'b',text:q2}];
    const onChoose=key=>({lines:[{text:key==='a'?a1:a2}]});
    return {lines:[{text:first,choices,onChoose}]};
  }
  const DATA={
    // ── 01. 몬터레이 만 · 얕은 수심 ──
    fish:   script('안녕! 우리는 항상 함께 헤엄쳐!',
              ['왜 같이 다녀?','함께 있으면 위험을 더 빨리 알아챌 수 있거든!'],
              ['어디로 가는 거야?','저쪽 바위 너머로 가는 중이야. 같이 갈래?']),
    jelly_shallow: script('내 몸이 투명해서 잘 안 보였지?',
              ['정말 투명하네!','그치? 빛도 낼 수 있어!'],
              ['어디로 가고 있어?','물결을 따라 천천히 움직이고 있어.']),
    hammer: script('내 머리 모양이 좀 특별하지?',
              ['왜 그렇게 생겼어?','넓은 머리 덕분에 주변을 더 잘 살필 수 있어!'],
              ['무섭지 않아?','걱정 마. 난 지금 먹이를 찾는 중이야.']),
    leopard:script('쉿, 나는 바닥 근처에서 쉬고 있었어.',
              ['몸에 무늬가 있네!','표범 무늬 같지? 그래서 레오파드상어야.'],
              ['너도 알을 낳아?','아니! 나는 알 대신 새끼를 낳아.']),
    whale:  script('우우— 저 멀리서 내 소리가 들렸니?',
              ['무슨 소리야?','넓은 바다에서 서로 신호를 주고받는 소리야.'],
              ['너도 알을 낳아?','나는 포유류라서 새끼를 낳아!']),
    otter:  script('안녕! 물 위에서 잠깐 쉬고 있었어.',
              ['춥지 않아?','내 털은 아주 촘촘해서 따뜻해!'],
              ['혹시 이 알 봤어?','음, 처음 보는 알인데? 다시마 숲도 살펴봐!']),
    octopus:script('어? 나를 어떻게 찾았어? 숨어 있었는데!',
              ['어떻게 숨었어?','피부색과 무늬를 바꾸면 감쪽같거든!'],
              ['이 알에 대해 알아?','알이라… 누군가 소중하게 지키고 있었을지도 몰라.']),
    starfish:script('안녕! 나는 천천히 산책하는 중이야.',
              ['어떻게 움직여?','팔 아래에 작은 발이 아주 많이 있어!'],
              ['어디로 가고 있어?','저쪽 바위까지! 조금 오래 걸리겠지만.']),
    // ── 02. 마리아나 해구 · 심해 구역 ──
    butterfly:script('안녕! 나는 바다천사라고도 불려.',
              ['날개가 있네!','사실 날개가 아니라 발이 변한 부분이야!'],
              ['어떻게 헤엄쳐?','이렇게 팔랑팔랑 움직이면 돼!']),
    comb:   script('내 몸에서 무지갯빛이 반짝이는 거 보여?',
              ['왜 반짝이는 거야?','작은 빗살들이 빛을 반사하고 있거든!'],
              ['해파리랑 친구야?','비슷해 보여도 우리는 서로 다른 무리야.']),
    angler: script('이렇게 어두운 곳까지 왔네? 안녕!',
              ['머리 위에 그건 뭐야?','불빛으로 먹이를 유인하는 데 사용할 수 있어!'],
              ['여기 무섭지 않아?','나는 어두운 바다에 익숙해!']),
    barreleye:script('어? 위쪽을 보고 있었는데 네가 나타났네!',
              ['머리가 투명해!','맞아! 머리 안에 있는 눈이 보이지?'],
              ['왜 위를 보고 있어?','위쪽을 지나가는 먹이를 찾고 있었어.']),
    vampire:script('이름만 듣고 무서워하지는 마!',
              ['왜 뱀파이어야?','팔 사이에 망토 같은 막이 있거든!'],
              ['여기서 뭘 하고 있어?','바닷속에 떠다니는 작은 먹이를 찾고 있어.']),
    dumbo:  script('안녕! 내 귀처럼 생긴 지느러미 봤어?',
              ['귀로 헤엄치는 거야?','응! 지느러미를 팔랑거리며 움직여.'],
              ['혹시 이 알 봤어?','글쎄, 해저 바닥을 조금 더 살펴볼래?']),
    seapig: script('어, 안녕! 나는 바닥에서 먹이를 찾고 있어.',
              ['뭘 먹고 있어?','바닥에 내려앉은 작은 유기물들을 먹어.'],
              ['왜 바닥에만 있어?','여기가 내가 살아가는 곳이거든!']),
    jelly_deep:script('여기까지 내려왔구나. 반가워!',
              ['어떻게 헤엄쳐?','몸을 오므렸다 펴면서 천천히 움직여.'],
              ['여기 혼자 있어?','아니, 근처에 친구들도 있어!']),
  };
  // 'jelly' is one kind used in both zones; marine_life.js's linesFor() picks shallow/deep by a.zone.
  const merged=Object.assign({},DATA);
  merged.jelly={shallow:{lines:DATA.jelly_shallow.lines},deep:{lines:DATA.jelly_deep.lines}};
  delete merged.jelly_shallow;delete merged.jelly_deep;
  globalThis.badaCreatureTalk=Object.assign(globalThis.badaCreatureTalk||{},merged);
  void T;
})();
