/* ============================================================
   milk-pad.js v1.0.0（2026-12-27）— 共用觸控操作介面（虛擬手把）
   統一各遊戲手機控制器／同裝置觸控的操作介面：一支虛擬搖桿
   （含斜向）＋一組環狀動作按鈕＋一組次要按鈕，各遊戲只傳
   按鈕設定與 callback，不再各寫一份搖桿/按鈕 HTML 與 pointer 邏輯。

   左右手配置（預設，設計理由見規格書討論）：
   - 搖桿預設在左下（左拇指移動），動作環在右下拇指熱區
     （右拇指按動作）：移動與動作分屬兩手，才能同時邊跑邊按。
     若搖桿與動作環同側，同一根拇指無法同時操作兩者。
   - leftButtons 是次要鍵，排在搖桿上方（左拇指上滑可及）：
     放「不需要邊移動邊按」的動作（例：格擋），或切換型功能。
     需要「邊移動邊按住」的動作（例：加速衝刺）應放右手環。
   - stickSide:"right" 或 mirror:true 可整組左右鏡像（左撇子模式），
     鏡像時搖桿與動作環一起換邊，仍維持兩手分工。

   API（window.MilkPad）：
   - VERSION / MILK_PAD_VERSION
   - create(opts) → handle
       opts:
         mount       掛載元素或 selector（預設 document.body）；
                     pad 以 absolute inset:0 填滿 mount，mount 需
                     position:relative/absolute（static 時模組自動補
                     relative）。容器 pointer-events:none，只有
                     搖桿/按鈕吃觸控，不擋畫面其他操作。
         stickSide   "left"（預設）| "right"：搖桿在哪一側。
         mirror      true 時左右鏡像（等同 stickSide 換邊＋
                     leftButtons/rightButtons 換邊）。
         onMove      function(x,y,angle,mag)：搖桿向量回呼。
                     x/y 為 -1..1（y 向下為正，螢幕座標），
                     angle=atan2(y,x)（弧度），mag=0..1 強度
                     （已套 deadzone 並重新縮放）。放開時回呼
                     一次 (0,0,angle,0)。
         onDir8      function(dir,name,x,y)：八方向變化時回呼
                     （斜向含在內）。dir -1=中央，0..7 依序
                     E,SE,S,SW,W,NW,N,NE；name 為方向名或 ""。
         onStickStart/onStickEnd  搖桿按下/放開（可選）。
         rightButtons  右下環狀動作按鈕陣列（見下）。
         leftButtons   左下次要按鈕陣列（排在搖桿上方橫列；
                     搖桿在右側時排左下角）。同 rightButtons 設定。
         buttonSize  按鈕基準直徑 px（預設 64）。
         stickSize   搖桿底座直徑 px（預設 128）。
         opacity     整組不透明度 0..1（預設 0.85，半透明不擋畫面）。
         deadzone    搖桿死區 0..0.9（預設 0.18）。
         bottom      距 mount 底邊 px（預設 16，另加 safe-area）。
         zIndex      預設 7。
         vibrate     按鈕按下震動 ms（預設 0 不震）。
         keyboard    true 或 {up,down,left,right}（KeyboardEvent.code）：
                     鍵盤控制搖桿（預設 WASD＋方向鍵）；按鈕以各自
                     key 欄位對應。輸入框打字時不觸發。
       按鈕設定 {id, icon, label, color, size, primary, key,
                 onDown, onUp, disabled, className}：
         id 必填（setButtonState 用）；icon 圖示字元、label 小字標籤；
         color 背景色（半透明化呈現）；size 直徑 px 或倍率（<4 視為
         buttonSize 倍率）；primary:true 為環心主按鈕（放大、放右下
         拇指正下方；未指定時第一顆為主按鈕，其餘沿弧排列）；
         onDown/onUp 按下/放開回呼（多點觸控可同時按多顆＋搖桿，
         以 pointerId 逐指追蹤）；key 鍵盤 code（需 keyboard 開啟）。
       handle: {el, show(), hide(), destroy(), reset(),
                setOpacity(v), setEnabled(bool),
                setButtonState(id,{disabled,active,label,icon,className}),
                state() → {x,y,angle,mag,dir8,pressed:{id:true}}}
   - dir8Of(x,y) → {dir,name} 八方向判定工具（遊戲可重用）。

   座標：搖桿經 MilkUI.localPoint（若存在）換算，強制橫式
   （body.force-land 舞台旋轉）時方向正確；無 milk-ui 時以
   getBoundingClientRect 計算。CSS 由模組注入一次，class 前綴 mpad-。
   載入方式：milk-ui 之後、遊戲本體之前
   <script src="shared/milk-pad.js?v=1.0.0"></script>
   模組缺失時遊戲應 guard（window.MilkPad）顯示提示、不得凍結。
   ============================================================ */
(function(){
"use strict";
var MILK_PAD_VERSION="1.0.0";
var DIR8_NAMES=["E","SE","S","SW","W","NW","N","NE"];

function dir8Of(x,y){
  if(!x&&!y)return{dir:-1,name:""};
  var d=Math.round(Math.atan2(y,x)/(Math.PI/4));
  d=((d%8)+8)%8;
  return{dir:d,name:DIR8_NAMES[d]};
}

var cssDone=false;
function injectCSS(){
  if(cssDone)return;cssDone=true;
  var s=document.createElement("style");
  s.textContent=
  ".mpad-root{position:absolute;inset:0;pointer-events:none;overflow:visible}"+
  ".mpad-root.mpad-hidden{display:none}"+
  ".mpad-stick{position:absolute;border-radius:50%;pointer-events:auto;touch-action:none;"+
  "background:rgba(255,255,255,.13);border:3px solid rgba(255,255,255,.42);"+
  "box-shadow:inset 0 0 0 2px rgba(0,0,0,.18),0 6px 18px rgba(0,0,0,.30);"+
  "user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}"+
  ".mpad-stick:before,.mpad-stick:after{content:'';position:absolute;background:rgba(255,255,255,.20)}"+
  ".mpad-stick:before{left:50%;top:8%;width:2px;height:84%;transform:translateX(-50%)}"+
  ".mpad-stick:after{top:50%;left:8%;height:2px;width:84%;transform:translateY(-50%)}"+
  ".mpad-knob{position:absolute;width:46%;height:46%;left:50%;top:50%;border-radius:50%;"+
  "background:rgba(255,255,255,.88);box-shadow:0 4px 12px rgba(0,0,0,.45);"+
  "transform:translate(-50%,-50%);pointer-events:none}"+
  ".mpad-stick.mpad-active .mpad-knob{background:#fff}"+
  ".mpad-btn{position:absolute;border-radius:50%;pointer-events:auto;touch-action:none;"+
  "border:3px solid rgba(255,255,255,.55);color:#fff;font-family:inherit;font-weight:1000;"+
  "display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;"+
  "line-height:1.12;padding:2px;cursor:pointer;text-shadow:0 1px 3px rgba(0,0,0,.55);"+
  "box-shadow:0 5px 14px rgba(0,0,0,.35);user-select:none;-webkit-user-select:none;"+
  "-webkit-touch-callout:none;min-height:0}"+
  ".mpad-btn .mpad-ic{font-size:1.35em;line-height:1.05;pointer-events:none}"+
  ".mpad-btn .mpad-lb{font-size:11px;font-weight:900;pointer-events:none;white-space:nowrap}"+
  ".mpad-btn.mpad-pressed{filter:brightness(1.35);transform:scale(.92)}"+
  ".mpad-btn.mpad-on{box-shadow:0 0 0 3px rgba(255,255,255,.85),0 0 22px 6px rgba(255,207,63,.8)}"+
  ".mpad-btn:disabled{opacity:.45;filter:grayscale(.6)}"+
  ".mpad-root.mpad-disabled .mpad-stick,.mpad-root.mpad-disabled .mpad-btn{pointer-events:none}";
  document.head.appendChild(s);
}

function clamp(v,a,b){return v<a?a:v>b?b:v}

function create(opts){
  opts=opts||{};
  injectCSS();
  var mount=opts.mount||document.body;
  if(typeof mount==="string")mount=document.querySelector(mount)||document.body;
  try{
    if(window.getComputedStyle&&getComputedStyle(mount).position==="static")
      mount.style.position="relative";
  }catch(e){}
  var mirror=!!opts.mirror;
  var stickSide=(opts.stickSide==="right")?"right":"left";
  if(mirror)stickSide=(stickSide==="left")?"right":"left";
  var ringSide=(stickSide==="left")?"right":"left"; /* 動作環永遠與搖桿異側（兩手分工） */
  var buttonSize=opts.buttonSize||64;
  var stickSize=opts.stickSize||128;
  var deadzone=clamp(typeof opts.deadzone==="number"?opts.deadzone:0.18,0,0.9);
  var bottom=(typeof opts.bottom==="number"?opts.bottom:16);
  var bottomCss="calc("+bottom+"px + env(safe-area-inset-bottom,0px))";

  var root=document.createElement("div");
  root.className="mpad-root";
  root.style.zIndex=String(opts.zIndex||7);
  root.style.opacity=String(typeof opts.opacity==="number"?opts.opacity:0.85);
  mount.appendChild(root);

  var state={x:0,y:0,angle:0,mag:0,dir8:-1,pressed:{}};
  var destroyed=false,enabled=true;
  var btnById={},btnList=[];

  /* ---------- 搖桿 ---------- */
  var stick=document.createElement("div");
  stick.className="mpad-stick";
  stick.setAttribute("role","application");
  stick.setAttribute("aria-label","虛擬搖桿");
  stick.style.width=stickSize+"px";stick.style.height=stickSize+"px";
  stick.style.bottom=bottomCss;
  stick.style[stickSide]="16px";
  var knob=document.createElement("div");knob.className="mpad-knob";
  stick.appendChild(knob);
  root.appendChild(stick);

  function setKnob(dx,dy){
    knob.style.transform="translate(calc(-50% + "+dx+"px),calc(-50% + "+dy+"px))";
  }
  function emitMove(x,y){
    var mag=Math.min(1,Math.hypot(x,y));
    var angle=(x||y)?Math.atan2(y,x):state.angle;
    state.x=x;state.y=y;state.mag=mag;state.angle=angle;
    if(opts.onMove)try{opts.onMove(x,y,angle,mag)}catch(e){}
    var d=mag>0?dir8Of(x,y):{dir:-1,name:""};
    if(d.dir!==state.dir8){
      state.dir8=d.dir;
      if(opts.onDir8)try{opts.onDir8(d.dir,d.name,x,y)}catch(e){}
    }
  }
  function stickFromPoint(clientX,clientY){
    var pt;
    if(window.MilkUI&&MilkUI.localPoint)pt=MilkUI.localPoint(stick,clientX,clientY);
    else{
      var r=stick.getBoundingClientRect();
      pt={x:clientX-r.left,y:clientY-r.top,w:r.width,h:r.height};
    }
    var max=Math.max(10,pt.w/2-6);
    var dx=pt.x-pt.w/2,dy=pt.y-pt.h/2;
    var len=Math.hypot(dx,dy);
    if(len>max){dx*=max/len;dy*=max/len;len=max}
    setKnob(dx,dy);
    var nx=dx/max,ny=dy/max,mag=Math.hypot(nx,ny);
    if(mag<=deadzone){emitMove(0,0);return}
    var scaled=(mag-deadzone)/(1-deadzone);
    emitMove(nx/mag*scaled,ny/mag*scaled);
  }
  var stickPointer=null;
  stick.addEventListener("pointerdown",function(e){
    if(!enabled||stickPointer!==null)return;
    e.preventDefault();
    stickPointer=e.pointerId;
    try{stick.setPointerCapture(e.pointerId)}catch(_){}
    stick.classList.add("mpad-active");
    if(opts.onStickStart)try{opts.onStickStart()}catch(_){}
    stickFromPoint(e.clientX,e.clientY);
  });
  stick.addEventListener("pointermove",function(e){
    if(e.pointerId===stickPointer)stickFromPoint(e.clientX,e.clientY);
  });
  function stickEnd(e){
    if(e.pointerId!==stickPointer)return;
    stickPointer=null;
    stick.classList.remove("mpad-active");
    setKnob(0,0);
    emitMove(0,0);
    if(opts.onStickEnd)try{opts.onStickEnd()}catch(_){}
  }
  stick.addEventListener("pointerup",stickEnd);
  stick.addEventListener("pointercancel",stickEnd);
  stick.addEventListener("contextmenu",function(e){e.preventDefault()});

  /* ---------- 按鈕 ---------- */
  function btnDiameter(cfg,primary){
    var s=cfg.size;
    if(typeof s==="number"&&s>0)return s<4?Math.round(buttonSize*s):s;
    return primary?Math.round(buttonSize*1.28):buttonSize;
  }
  function makeButton(cfg,primary){
    var b=document.createElement("button");
    b.type="button";
    b.className="mpad-btn"+(cfg.className?" "+cfg.className:"");
    b.dataset.mpadId=cfg.id||"";
    b.setAttribute("aria-label",cfg.label||cfg.id||"按鈕");
    var d=btnDiameter(cfg,primary);
    b.style.width=d+"px";b.style.height=d+"px";
    b.style.fontSize=Math.max(13,Math.round(d*0.30))+"px";
    var color=cfg.color||"rgba(51,65,85,.85)";
    b.style.background=color;
    try{b.style.background="color-mix(in srgb, "+color+" 80%, transparent)"}catch(e){}
    b.innerHTML='<span class="mpad-ic"></span><span class="mpad-lb"></span>';
    b.querySelector(".mpad-ic").textContent=cfg.icon||"";
    b.querySelector(".mpad-lb").textContent=cfg.label||"";
    if(cfg.disabled)b.disabled=true;
    var rec={cfg:cfg,el:b,pointers:{},keyDown:false,d:d};
    function press(source){
      if(!enabled||b.disabled)return;
      var was=Object.keys(rec.pointers).length>0||rec.keyDown;
      if(source==="key")rec.keyDown=true;else rec.pointers[source]=true;
      if(was)return;
      state.pressed[cfg.id]=true;
      b.classList.add("mpad-pressed");
      if(opts.vibrate&&navigator.vibrate)try{navigator.vibrate(opts.vibrate)}catch(e){}
      if(cfg.onDown)try{cfg.onDown()}catch(e){}
    }
    function release(source){
      if(source==="key")rec.keyDown=false;else delete rec.pointers[source];
      if(Object.keys(rec.pointers).length>0||rec.keyDown)return;
      if(!state.pressed[cfg.id])return;
      delete state.pressed[cfg.id];
      b.classList.remove("mpad-pressed");
      if(cfg.onUp)try{cfg.onUp()}catch(e){}
    }
    rec.press=press;rec.release=release;
    rec.releaseAll=function(){
      rec.pointers={};rec.keyDown=false;
      if(state.pressed[cfg.id]){
        delete state.pressed[cfg.id];
        b.classList.remove("mpad-pressed");
        if(cfg.onUp)try{cfg.onUp()}catch(e){}
      }
    };
    b.addEventListener("pointerdown",function(e){
      e.preventDefault();
      try{b.setPointerCapture(e.pointerId)}catch(_){}
      press(e.pointerId);
    });
    b.addEventListener("pointerup",function(e){e.preventDefault();release(e.pointerId)});
    b.addEventListener("pointercancel",function(e){release(e.pointerId)});
    b.addEventListener("contextmenu",function(e){e.preventDefault()});
    root.appendChild(b);
    if(cfg.id)btnById[cfg.id]=rec;
    btnList.push(rec);
    return rec;
  }

  /* 環狀排列：主按鈕在拇指正下方（靠邊下角），其餘沿弧往上/往內排。
     弧角度以主按鈕中心為原點：90°=正上方、180°=往畫面中央。 */
  function layoutRing(list,side){
    if(!list.length)return;
    var primaryIdx=0;
    list.forEach(function(cfg,i){if(cfg.primary)primaryIdx=i});
    var recs=list.map(function(cfg,i){return makeButton(cfg,i===primaryIdx)});
    var prim=recs[primaryIdx];
    var edge=14;
    var pcx=edge+prim.d/2;              /* 距該側邊緣的主按鈕中心 x */
    var pcy=bottom+prim.d/2;            /* 距底邊的主按鈕中心 y */
    function place(rec,cx,cy){
      rec.el.style[side]=(cx-rec.d/2)+"px";
      rec.el.style.bottom="calc("+(cy-rec.d/2)+"px + env(safe-area-inset-bottom,0px))";
    }
    place(prim,pcx,pcy);
    var others=recs.filter(function(_,i){return i!==primaryIdx});
    var R=prim.d/2+buttonSize/2+12;
    others.forEach(function(rec,i){
      var t=others.length===1?0.5:i/(others.length-1);
      var ang=(90+90*t)*Math.PI/180;    /* 90°(上) → 180°(內側) */
      var cx=pcx+(-Math.cos(ang))*R;    /* cos90=0(正上方),cos180=-1(往內側) */
      var cy=pcy+Math.sin(ang)*R;
      place(rec,cx,cy);
    });
  }
  /* 次要鍵：橫列排在搖桿上方（同側）或對側下角 */
  function layoutRow(list,side){
    if(!list.length)return;
    var x=16;
    var aboveStick=(side===stickSide);
    var baseBottom=aboveStick?(bottom+stickSize+10):bottom;
    list.forEach(function(cfg){
      var rec=makeButton(cfg,false);
      rec.el.style[side]=x+"px";
      rec.el.style.bottom="calc("+baseBottom+"px + env(safe-area-inset-bottom,0px))";
      x+=rec.d+10;
    });
  }

  var rightButtons=opts.rightButtons||[];
  var leftButtons=opts.leftButtons||[];
  if(mirror){var tmp=rightButtons;rightButtons=leftButtons;leftButtons=tmp}
  /* 環狀動作鍵放與搖桿異側；設定陣列命名以預設配置（左搖桿）為準：
     rightButtons=動作環、leftButtons=次要列，鏡像時整組換邊。 */
  layoutRing(rightButtons,ringSide);
  layoutRow(leftButtons,stickSide);

  /* ---------- 鍵盤（可選） ---------- */
  var kbCleanup=null;
  if(opts.keyboard){
    var kb=(typeof opts.keyboard==="object")?opts.keyboard:{};
    var keyDir={};
    keyDir[kb.up||"KeyW"]=[0,-1];keyDir[kb.down||"KeyS"]=[0,1];
    keyDir[kb.left||"KeyA"]=[-1,0];keyDir[kb.right||"KeyD"]=[1,0];
    if(!kb.up){keyDir.ArrowUp=[0,-1];keyDir.ArrowDown=[0,1];
      keyDir.ArrowLeft=[-1,0];keyDir.ArrowRight=[1,0]}
    var held={};
    function typing(e){
      var t=e.target;
      return t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||
        t.tagName==="SELECT"||t.isContentEditable);
    }
    function kbMove(){
      var x=0,y=0;
      Object.keys(held).forEach(function(c){
        if(held[c]&&keyDir[c]){x+=keyDir[c][0];y+=keyDir[c][1]}
      });
      var mag=Math.hypot(x,y);
      if(mag>1){x/=mag;y/=mag}
      var max=stickSize/2-6;
      setKnob(x*max,y*max);
      emitMove(x,y);
    }
    function onKeyDown(e){
      if(destroyed||!enabled||typing(e))return;
      if(keyDir[e.code]){
        if(!held[e.code]){held[e.code]=true;kbMove()}
        e.preventDefault();return;
      }
      btnList.forEach(function(rec){
        if(rec.cfg.key&&rec.cfg.key===e.code&&!e.repeat)rec.press("key");
      });
    }
    function onKeyUp(e){
      if(keyDir[e.code]&&held[e.code]){held[e.code]=false;kbMove();return}
      btnList.forEach(function(rec){
        if(rec.cfg.key&&rec.cfg.key===e.code)rec.release("key");
      });
    }
    window.addEventListener("keydown",onKeyDown);
    window.addEventListener("keyup",onKeyUp);
    kbCleanup=function(){
      window.removeEventListener("keydown",onKeyDown);
      window.removeEventListener("keyup",onKeyUp);
    };
  }

  function reset(){
    stickPointer=null;
    stick.classList.remove("mpad-active");
    setKnob(0,0);
    btnList.forEach(function(rec){rec.releaseAll()});
    if(state.x||state.y)emitMove(0,0);
  }

  return{
    el:root,
    stickEl:stick,
    show:function(){root.classList.remove("mpad-hidden")},
    hide:function(){reset();root.classList.add("mpad-hidden")},
    setOpacity:function(v){root.style.opacity=String(clamp(v,0,1))},
    setEnabled:function(on){
      enabled=!!on;
      root.classList.toggle("mpad-disabled",!enabled);
      if(!enabled)reset();
    },
    setButtonState:function(id,st){
      var rec=btnById[id];if(!rec||!st)return;
      if(st.disabled!==undefined)rec.el.disabled=!!st.disabled;
      if(st.active!==undefined)rec.el.classList.toggle("mpad-on",!!st.active);
      if(st.label!==undefined)rec.el.querySelector(".mpad-lb").textContent=st.label;
      if(st.icon!==undefined)rec.el.querySelector(".mpad-ic").textContent=st.icon;
      if(st.className!==undefined)
        rec.el.className="mpad-btn "+st.className+
          (state.pressed[id]?" mpad-pressed":"");
    },
    state:function(){
      return{x:state.x,y:state.y,angle:state.angle,mag:state.mag,
        dir8:state.dir8,pressed:Object.assign({},state.pressed)};
    },
    reset:reset,
    destroy:function(){
      if(destroyed)return;destroyed=true;
      reset();
      if(kbCleanup)kbCleanup();
      if(root.parentNode)root.parentNode.removeChild(root);
    }
  };
}

window.MilkPad={
  VERSION:MILK_PAD_VERSION,
  MILK_PAD_VERSION:MILK_PAD_VERSION,
  create:create,
  dir8Of:dir8Of,
  DIR8_NAMES:DIR8_NAMES
};
})();
