/* ============================================================
   milk-ui.js v1.4.0（2026-12-28）— 共用系統設定浮動按鈕
   所有系統面功能（回大廳/全螢幕/橫式/音效/說明/關閉）整合到
   一顆小設定圓鈕，展開選單，各遊戲同一份版式（規格書 §1.4）。
   主鈕 40px、背景 25% 透明；展開選項約 50% 透明；可拖曳記位置。
   齒輪所有頁面常駐（使用者 2026-12-28 定）：手機控制板、結算、
   overlay/modal 開著時都顯示、不隱藏；回小遊戲大廳／回大富翁
   只放齒輪選單，頁面不另放回大廳按鈕。z-index 999 壓過各遊戲
   結算/modal/overlay（現各遊戲 max 130）。
   同一畫面永遠只有一顆齒輪（1.4.0）：大廳/大富翁母體以 iframe
   開子遊戲時，母體齒輪與子遊戲齒輪同角落疊兩顆——母體改呼叫
   handle.setSuppressed(true) 讓位（隱藏齒輪＋版號角標，只留子
   遊戲那顆，其 back 經既有 postMessage 關 overlay 回母體），
   overlay 關閉再 setSuppressed(false) 恢復。直接開子遊戲本來就
   一顆，不受影響。
   全螢幕防凍結與強制橫式邏輯搬自 smash.html 已驗證寫法：
   requestFullscreen/orientation.lock 全部 try/catch＋逾時競態，
   lock 只在全螢幕生效後試，被擋只跳提示/強制橫式，絕不凍結。

   API（window.MilkUI）：
   - VERSION / MILK_UI_VERSION / BUILD（全遊戲共用部署版號，畫面右下角
     半透明小字常駐顯示 v<BUILD>，手機控制板也看得到、pointer-events
     none 不擋操作；齒輪展開末項顯示完整版號＋各共用模組版本。
     每次部署必須 bump BUILD（日期＋當日序號），規格書 §1.4）
   - showBuildBadge() 顯示版號角標（模組載入自動顯示，免各遊戲呼叫）
   - settings(opts) → handle
       opts:
         mount      掛載元素（預設 document.body；強制橫式舞台內要傳舞台元素）
         posKey     localStorage 位置 key（省略不記位置）
         defaultPos {x,y} 預設位置（預設左上 10,10）
         viewSize   function 回 {w,h}（強制橫式時寬高互換，預設 innerWidth/Height）
         isRotated  function 回 bool（舞台被 CSS 旋轉時拖曳座標軸互換）
         back       {label, onClick} 或 null（回小遊戲大廳/回大富翁）
         fullscreen true 或 {onForcedChange(on), toast(msg)}；含全螢幕防凍結邏輯，
                    被擋且直式手機自動強制橫式（body.force-land class，
                    舞台旋轉 CSS 由遊戲提供，onForcedChange 通知遊戲重排）
         stage      true=模組把 body 內容包進 .mui-stage 舞台（之後 append 到
                    body 的元素也自動搬入）；字串/元素=用遊戲既有容器當舞台。
                    強制橫式時模組 CSS 把舞台 rotate(90deg) 寬高互換填滿，
                    八遊戲全適用（直式設計遊戲在橫式尺寸下由遊戲 CSS 重排）
         orientation true 時多一顆「🔄 橫式/直式」手動切換（需 fullscreen 設定）
         sound      {isOn(), onToggle()} 或 null（標籤自動 🔊音效開/🔇音效關）
         help       onClick 或 null（❓ 說明）
         close      {label, onClick} 或 null（✕ 關閉遊戲）
         extra      [{id,icon,label,onClick,visible}] 遊戲專屬系統項
                    （visible 可傳 bool 或 function，展開/refresh 時求值）
       handle: {open(), close(), toggle(), refresh(), setVisible(bool),
                setSuppressed(on), isForceLand(), setForceLand(on),
                destroy(), el}
                setVisible 維持常駐語意 no-op（永遠顯示）；
                setSuppressed 是母體讓位專用：iframe 子遊戲 overlay
                開著時隱藏本頁齒輪＋版號角標，同一畫面只留一顆。
   - toggleFullscreen(opts) / isFullscreen() / settleWithin(p,ms)
   - rotDelta(dx,dy) 螢幕位移→舞台座標位移（強制橫式軸向換算）
   - localPoint(el,clientX,clientY) → {x,y,w,h,fx,fy} 元素內座標（旋轉時已換算）
   ============================================================ */
(function(){
"use strict";
var MILK_UI_VERSION="1.4.28";
var MILK_BUILD="2027.01.01.14"; /* 全遊戲共用部署版號：每次部署 bump（日期.當日序號） */

function settleWithin(p,ms){
  try{
    if(!p||typeof p.then!=="function")return Promise.resolve();
    return Promise.race([
      Promise.resolve(p).then(function(){},function(){}),
      new Promise(function(res){setTimeout(res,ms)})
    ]);
  }catch(e){return Promise.resolve()}
}
function isFullscreen(){return !!(document.fullscreenElement||document.webkitFullscreenElement)}
function forceLandOn(){return document.body.classList.contains("force-land")}
function rotDelta(dx,dy){
  return forceLandOn()?{x:dy,y:-dx}:{x:dx,y:dy};
}
function localPoint(el,cx,cy){
  var r=el.getBoundingClientRect();
  if(!forceLandOn())
    return {x:cx-r.left,y:cy-r.top,w:r.width,h:r.height,
      fx:r.width?(cx-r.left)/r.width:0,fy:r.height?(cy-r.top)/r.height:0};
  var x=cy-r.top,y=r.right-cx,w=r.height,h=r.width;
  return {x:x,y:y,w:w,h:h,fx:w?x/w:0,fy:h?y/h:0};
}

var cssDone=false;
function injectCSS(){
  if(cssDone)return;cssDone=true;
  var s=document.createElement("style");
  s.textContent=
  ".mui-wrap{position:fixed;z-index:999;left:0;top:0}"+ /* 齒輪常駐最上層，壓過結算/modal/overlay */
  ".mui-main{width:40px;height:40px;border-radius:50%;border:1.5px solid rgba(255,255,255,.7);"+
  "background:rgba(15,23,42,.25);color:#fff;font-size:19px;line-height:1;"+
  "display:flex;align-items:center;justify-content:center;cursor:pointer;"+
  "text-shadow:0 1px 4px #000;touch-action:none;user-select:none;-webkit-user-select:none;"+
  "-webkit-touch-callout:none;padding:0}"+
  ".mui-main:active{background:rgba(15,23,42,.6)}"+
  ".mui-item{position:absolute;left:0;height:36px;min-width:118px;padding:0 14px;border-radius:999px;"+
  "border:1.5px solid rgba(255,255,255,.65);background:rgba(15,23,42,.5);color:#fff;"+
  "font-size:14px;font-weight:800;white-space:nowrap;cursor:pointer;text-shadow:0 1px 3px #000;"+
  "display:flex;align-items:center;gap:6px;opacity:0;pointer-events:none;transform:scale(.7);"+
  "transition:opacity .16s,transform .16s}"+
  ".mui-wrap.open .mui-item{opacity:1;pointer-events:auto;transform:scale(1)}"+
  ".mui-item:active{background:rgba(15,23,42,.85)}"+
  ".mui-stage{width:100%;min-height:100dvh;flex:1 1 auto;align-self:stretch}"+
  "body.force-land{overflow:hidden}"+
  "body.force-land .mui-stage{position:fixed;left:50%;top:50%;width:100dvh;height:100dvw;"+
  "min-height:0;transform:translate(-50%,-50%) rotate(90deg);overflow:auto;"+
  "overscroll-behavior:contain}"+
  ".mui-build{position:fixed;right:6px;bottom:calc(4px + env(safe-area-inset-bottom));"+
  "z-index:190;font-size:10px;font-weight:700;letter-spacing:.3px;color:rgba(255,255,255,.75);"+
  "text-shadow:0 1px 3px rgba(0,0,0,.85);pointer-events:none;user-select:none}"+
  ".mui-item.mui-info{cursor:default;font-size:11px;font-weight:700;opacity:0}"+
  ".mui-wrap.open .mui-item.mui-info{opacity:.85}"+
  ".mui-toast{position:fixed;left:50%;bottom:calc(20px + env(safe-area-inset-bottom));"+
  "transform:translateX(-50%);z-index:210;background:rgba(20,12,45,.95);color:#ffe9a8;"+
  "font-weight:900;padding:10px 18px;border-radius:999px;border:2px solid rgba(255,207,63,.6);"+
  "display:none;max-width:92vw;text-align:center;font-size:14px}";
  document.head.appendChild(s);
}
var toastEl=null,toastTimer=null;
function toast(msg){
  if(!toastEl){toastEl=document.createElement("div");toastEl.className="mui-toast";
    (document.querySelector(".mui-stage")||document.body).appendChild(toastEl)}
  toastEl.textContent=msg;toastEl.style.display="block";
  clearTimeout(toastTimer);
  toastTimer=setTimeout(function(){toastEl.style.display="none"},2600);
}

/* 全螢幕切換（防凍結）：cfg {onForcedChange, toast}。
   退出：解除強制橫式＋exitFullscreen。進入：requestFullscreen（逾時競態）
   → 生效後才試 orientation.lock → 仍直式手機就強制橫式保證橫式可玩。 */
var fsBusy=false;
function setForceLand(on,cfg,silent){
  cfg=cfg||{};
  if(forceLandOn()===on)return;
  document.body.classList.toggle("force-land",on);
  if(cfg.onForcedChange)try{cfg.onForcedChange(on)}catch(e){}
  setTimeout(function(){try{dispatchEvent(new Event("resize"))}catch(e){}},60);
  if(on&&!silent)(cfg.toast||toast)("已強制橫式：把手機打橫拿，畫面就是橫的");
}
function toggleFullscreen(cfg){
  cfg=cfg||{};
  if(fsBusy)return;
  fsBusy=true;setTimeout(function(){fsBusy=false},1500);
  try{
    if(isFullscreen()||forceLandOn()){
      setForceLand(false,cfg,true);
      if(isFullscreen()){
        var ex=document.exitFullscreen||document.webkitExitFullscreen;
        if(ex)settleWithin(ex.call(document),1200);
      }
      return;
    }
    var el=document.documentElement;
    var req=el.requestFullscreen||el.webkitRequestFullscreen;
    if(!req){setForceLand(true,cfg);return}
    var fp=null;
    try{fp=req.call(el)}catch(e){}
    settleWithin(fp,1200).then(function(){
      var lockP=null;
      if(isFullscreen()){
        try{
          if(screen.orientation&&screen.orientation.lock)
            lockP=screen.orientation.lock("landscape");
        }catch(e){}
      }
      settleWithin(lockP,900).then(function(){
        setTimeout(function(){
          if(innerHeight>innerWidth&&Math.min(innerWidth,innerHeight)<=900)
            setForceLand(true,cfg);
        },250);
      });
    });
  }catch(e){}
}

var buildBadgeEl=null;
var buildBadgeSuppressed=false; /* 母體讓位中：角標跟齒輪一起隱藏，只留子遊戲那份 */
function showBuildBadge(){
  injectCSS();
  if(buildBadgeEl&&document.documentElement.contains(buildBadgeEl)){
    buildBadgeEl.style.display=buildBadgeSuppressed?"none":"";
    return buildBadgeEl;
  }
  buildBadgeEl=document.createElement("div");
  buildBadgeEl.className="mui-build";buildBadgeEl.textContent="v"+MILK_BUILD;
  buildBadgeEl.setAttribute("aria-label","版本 "+MILK_BUILD);
  if(buildBadgeSuppressed)buildBadgeEl.style.display="none";
  /* 掛 html 不掛 body：避開 .mui-stage 搬移與 force-land 旋轉，角標永遠正向 */
  document.documentElement.appendChild(buildBadgeEl);
  return buildBadgeEl;
}
function setBuildBadgeSuppressed(on){
  buildBadgeSuppressed=!!on;
  if(buildBadgeEl)buildBadgeEl.style.display=buildBadgeSuppressed?"none":"";
}
function moduleVersions(){
  var mods=[["net","MilkNet"],["lobby","MilkLobby"],["ui","MilkUI"],
    ["wallet","MilkWallet"],["pad","MilkPad"],["voice","MilkVoice"],
    ["char","MilkChar"],["radial","MilkRadial"],["zodiac","MilkZodiac"]],out=[];
  mods.forEach(function(m){
    var g=window[m[1]];
    if(g&&g.VERSION)out.push(m[0]+" "+g.VERSION);
  });
  return out.join("・");
}
function settings(opts){
  opts=opts||{};
  injectCSS();
  var fsCfg=(opts.fullscreen&&typeof opts.fullscreen==="object")?opts.fullscreen:{};
  var stageEl=null;
  if(opts.stage===true){
    stageEl=document.createElement("div");stageEl.className="mui-stage";
    var movable=function(n){
      return n.nodeType===1&&n!==stageEl&&
        !/^(SCRIPT|STYLE|LINK)$/.test(n.tagName);
    };
    Array.prototype.slice.call(document.body.childNodes).forEach(function(n){
      if(movable(n))stageEl.appendChild(n);
    });
    document.body.appendChild(stageEl);
    if(window.MutationObserver){
      var moving=false;
      new MutationObserver(function(muts){
        if(moving)return;moving=true;
        muts.forEach(function(m){
          Array.prototype.slice.call(m.addedNodes).forEach(function(n){
            if(n.parentNode===document.body&&movable(n))stageEl.appendChild(n);
          });
        });
        moving=false;
      }).observe(document.body,{childList:true});
    }
  }else if(opts.stage){
    stageEl=typeof opts.stage==="string"?document.querySelector(opts.stage):opts.stage;
    if(stageEl)stageEl.classList.add("mui-stage");
  }
  var wrap=document.createElement("div");wrap.className="mui-wrap";
  var main=document.createElement("button");
  main.type="button";main.className="mui-main";main.textContent="⚙️";
  main.setAttribute("aria-label","設定");
  wrap.appendChild(main);
  (opts.mount||stageEl||document.body).appendChild(wrap);

  var items=[]; /* {id,btn,labelFn,visibleFn} */
  function addItem(id,icon,labelFn,onClick,visibleFn){
    var b=document.createElement("button");
    b.type="button";b.className="mui-item";b.dataset.mui=id;
    b.onclick=function(){close();if(onClick)onClick();refresh()};
    wrap.appendChild(b);
    items.push({id:id,btn:b,icon:icon,labelFn:labelFn,visibleFn:visibleFn});
    return b;
  }
  if(opts.back)addItem("back","🏠",function(){return opts.back.label||"回小遊戲大廳"},
    opts.back.onClick);
  if(opts.fullscreen)addItem("fullscreen","🔲",
    function(){return isFullscreen()||forceLandOn()?"退出全螢幕":"全螢幕"},
    function(){toggleFullscreen(fsCfg)});
  if(opts.orientation)addItem("orientation","🔄",
    function(){return forceLandOn()?"直式":"橫式"},
    function(){
      if(!forceLandOn()&&innerWidth>=innerHeight){toast("已經是橫式畫面");return}
      setForceLand(!forceLandOn(),fsCfg);
    });
  if(opts.sound)addItem("sound","",
    function(){return opts.sound.isOn()?"🔊 音效開":"🔇 音效關"},
    opts.sound.onToggle);
  if(opts.help)addItem("help","❓",function(){return "說明"},opts.help);
  (opts.extra||[]).forEach(function(x){
    addItem(x.id,x.icon||"",function(){return x.label},x.onClick,
      typeof x.visible==="function"?x.visible:
      (x.visible===undefined?null:function(){return x.visible}));
  });
  if(opts.close)addItem("close","✕",
    function(){return opts.close.label||"關閉遊戲"},opts.close.onClick);
  var infoBtn=addItem("buildinfo","🏷️",
    function(){return "版本 v"+MILK_BUILD+"（"+moduleVersions()+"）"},null);
  infoBtn.classList.add("mui-info");
  infoBtn.onclick=function(e){e.stopPropagation()}; /* 純顯示，不收合選單 */

  function viewSize(){
    if(opts.viewSize)return opts.viewSize();
    return forceLandOn()?{w:innerHeight,h:innerWidth}
                        :{w:innerWidth,h:innerHeight};
  }
  function isRotated(){
    return opts.isRotated?opts.isRotated():forceLandOn();
  }
  var pos=opts.defaultPos?{x:opts.defaultPos.x,y:opts.defaultPos.y}:{x:10,y:10};
  if(opts.posKey){
    try{var saved=JSON.parse(localStorage.getItem(opts.posKey)||"null");
      if(saved&&isFinite(saved.x)&&isFinite(saved.y))pos=saved}catch(e){}
  }
  function place(){
    var vs=viewSize();
    pos.x=Math.max(4,Math.min(vs.w-46,pos.x));
    pos.y=Math.max(4,Math.min(vs.h-46,pos.y));
    wrap.style.transform="translate("+pos.x+"px,"+pos.y+"px)";
    var vis=items.filter(function(it){return it.btn.style.display!=="none"});
    var need=vis.length*42+46;
    var up=pos.y>vs.h-need;
    var right=pos.x>vs.w-170;
    vis.forEach(function(it,i){
      it.btn.style.top=(up?-(42*(i+1)):42*(i+1))+"px";
      it.btn.style.left=right?"auto":"0";
      it.btn.style.right=right?"0":"auto";
    });
  }
  function refresh(){
    items.forEach(function(it){
      var label=it.labelFn();
      it.btn.textContent=(it.icon?it.icon+" ":"")+label;
      if(it.visibleFn)it.btn.style.display=it.visibleFn()?"":"none";
    });
    place();
  }
  var closeTimer=null;
  function open(){
    refresh();wrap.classList.add("open");main.textContent="✕";
    clearTimeout(closeTimer);closeTimer=setTimeout(close,5000);
  }
  function close(){wrap.classList.remove("open");main.textContent="⚙️";
    clearTimeout(closeTimer)}
  function toggle(){wrap.classList.contains("open")?close():open()}

  var drag=null;
  main.addEventListener("pointerdown",function(e){
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
    try{main.setPointerCapture(e.pointerId)}catch(err){}
  });
  main.addEventListener("pointermove",function(e){
    if(!drag||e.pointerId!==drag.id)return;
    var dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(isRotated()){var t=dx;dx=dy;dy=-t}
    if(Math.abs(dx)+Math.abs(dy)>8)drag.moved=true;
    if(drag.moved){close();pos.x+=dx;pos.y+=dy;
      drag.x=e.clientX;drag.y=e.clientY;place()}
  });
  main.addEventListener("pointerup",function(e){
    if(!drag||e.pointerId!==drag.id)return;
    var moved=drag.moved;drag=null;
    if(opts.posKey)try{localStorage.setItem(opts.posKey,JSON.stringify(pos))}catch(err){}
    if(!moved)toggle();
  });
  main.addEventListener("pointercancel",function(){drag=null});
  document.addEventListener("pointerdown",function(e){
    if(!wrap.contains(e.target))close()});
  function onFsChange(){
    refresh();
    if(!isFullscreen()&&forceLandOn())setForceLand(false,fsCfg,true);
  }
  document.addEventListener("fullscreenchange",onFsChange);
  document.addEventListener("webkitfullscreenchange",onFsChange);
  function checkRealLandscape(){
    if(forceLandOn()&&innerWidth>innerHeight)setForceLand(false,fsCfg,true);
    place();
  }
  addEventListener("resize",checkRealLandscape);
  addEventListener("orientationchange",function(){setTimeout(checkRealLandscape,300)});
  refresh();

  var suppressed=false;
  function setSuppressed(on){
    suppressed=!!on;
    if(suppressed)close();
    wrap.style.display=suppressed?"none":"";
    setBuildBadgeSuppressed(suppressed);
    if(!suppressed)refresh();
  }
  return {
    el:wrap,open:open,close:close,toggle:toggle,refresh:refresh,
    /* 齒輪全頁面常駐（2026-12-28 定）：setVisible 永遠顯示、no-op
       保持 API 相容——手機控制板/結算/overlay 都顯示，不再隱藏；
       母體讓位（setSuppressed）期間不被 setVisible 蓋回來。 */
    setVisible:function(v){if(!suppressed)wrap.style.display="";},
    /* 母體讓位（1.4.0）：iframe 子遊戲 overlay 開著時隱藏本頁齒輪
       ＋版號角標，同一畫面只留子遊戲一顆；關閉 overlay 後恢復。 */
    setSuppressed:setSuppressed,
    isForceLand:forceLandOn,
    setForceLand:function(on){setForceLand(on,fsCfg);refresh()},
    destroy:function(){if(suppressed)setSuppressed(false);wrap.remove()}
  };
}

if(document.readyState==="loading")
  document.addEventListener("DOMContentLoaded",showBuildBadge);
else showBuildBadge();
window.MilkUI={
  VERSION:MILK_UI_VERSION,
  BUILD:MILK_BUILD,
  showBuildBadge:showBuildBadge,
  moduleVersions:moduleVersions,
  settings:settings,
  toggleFullscreen:toggleFullscreen,
  isFullscreen:isFullscreen,
  isForceLand:forceLandOn,
  settleWithin:settleWithin,
  rotDelta:rotDelta,
  localPoint:localPoint,
  toast:toast
};
window.MILK_UI_VERSION=MILK_UI_VERSION;
window.MILK_BUILD=MILK_BUILD;
})();
