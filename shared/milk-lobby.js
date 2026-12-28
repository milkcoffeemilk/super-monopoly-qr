/* ============================================================
   milk-lobby.js — 掃碼多人共玩統一界面（開房間 / 加入 / 等待）
   版本 1.7.0（2026-12-28，第一層三卡：顯示端/操控端/打電腦，本地完成待部署；
   1.6.0 每次進入先選身分不記住＋操控端可單打；
   1.5.0 QR 滿員自動收合 qrAutoCollapse 共用化；
   1.4.0 顯示端/操控端分離 roleGate；1.3.0 guest 卡連線自我檢測）
   六個多人遊戲共用同一份大廳界面：大富翁/文字魔法/足球/曲棍球/
   明星格鬥大亂鬥/戰鬥陀螺。遊戲只傳標題/圖示/主題色與 callback，
   版式、QR、房間碼、邀請連結、玩家列表、狀態/錯誤、開始/加入/
   重新連線按鈕全部由本模組渲染（CSS 由模組注入，只注入一次）。
   連線邏輯仍走 shared/milk-net.js；本模組只管界面。
   載入順序：內嵌 PeerJS/QRCode → milk-net.js → 本模組 → 遊戲本體。
   戰鬥陀螺跨 repo 以絕對 URL 載入（比照 milk-net）。
   模組載入失敗時遊戲應顯示「連線元件載入失敗」，不得凍結。

   API（window.MilkLobby）：
     VERSION
     renderHost(el, opts) -> handle
       opts: {title, icon, accent, subtitle, startLabel, startHint,
              backLabel, compact, onStart, onInvite(btn), onBack}
              startLabel=null 不顯示開始鈕（如戰鬥陀螺選好自動開打）
       handle: {root, qrEl, startBtn, inviteBtn, extraEl,
                setRoom(code,url), setStatus(text,kind), setError(e),
                clearError(), updatePlayers(list), setCanStart(bool),
                setStartLabel(text), setConn(text), setNote(text), destroy(),
                addRoomOption(opt), setRoomOptions(list),
                openRoomMenu(), closeRoomMenu()}
       房間設定環狀選單：卡片右上紅點「⚙️ 房間設定」鈕，點開或按住拖曳
       展開環狀選單（多選項成環、單選項單獨在上方、滑向高亮放開執行、
       滑回中心 ✕ 取消；點按開啟時點選項執行、點中心/外面取消）。
       開始遊戲/複製邀請連結/關閉房間(離開) 內建收進選單，不再散落按鈕；
       遊戲專屬房間選項（AI 補位/人數/難度/模式）用 addRoomOption 註冊：
       opt {id,icon,label,onPick,enabled:bool|fn,visible:bool|fn,
            disabledHint,danger}。setCanStart 同步開始選項可用狀態與紅點脈動。
       players 項目: {icon, name, state, ready, connected, color, empty}
                    icon 可為 emoji 文字或 HTML 字串（頭像 SVG）
     renderGuest(el, opts) -> handle
       opts: {title, icon, accent, subtitle, codeLength=6, placeholder,
              joinLabel, backLabel, compact, showInput=true,
              onJoin(code), onRetry, onBack,
              identityCode, onResetIdentity}
              identityCode：這支手機的身分 token（字串或回傳字串的函式），
              卡上顯示前 6 碼身分碼方便兩支手機比對是否相同（與 Google
              帳號無關，是各瀏覽器 localStorage 的隨機值）；onResetIdentity
              提供時顯示「換新身分再加入」鈕，遊戲負責清 token key 重生並重試。
       handle: {root, input, joinBtn, retryBtn, extraEl,
                setStatus(text,kind), setError(e), clearError(),
                showRetry(bool), setCode(code), getCode(),
                setJoining(bool), setWaiting(text), setIdentity(code),
                destroy(),
                addRoomOption(opt), setRoomOptions(list),
                openRoomMenu(), closeRoomMenu()}
       guest 卡同樣有房間設定環狀選單（重新連線/離開內建，遊戲可再註冊）。
     roleGate(opts) -> handle（1.4.0 顯示端/操控端分離，使用者 2026-12-27 定；
       1.6.0 每次進入都先選身分、操控端也可單打；
       1.7.0 使用者 2026-12-28 定：打電腦直接放第一層）
       第一層三張卡：🖥️ 我是顯示端（平板）／🎮 我是操控端（手機）／🤖 打電腦；
       選顯示端只顯示 display 模式卡（開房間/同裝置雙人/打電腦/單人練習），
       選操控端顯示 control 模式卡（加入房間＋打電腦/單人練習，手機也能單打），
       選打電腦顯示 solo 模式卡；solo 只有一個入口時直接觸發它進單打
       （容器元素則觸發裡面的按鈕），多個入口（如文字魔法打電腦＋單人練習）
       則展開讓玩家選。第二層原選項保留不移除，第一層第三卡是捷徑。
       同一元素可同時列在 display/control/solo（共用入口只一份邏輯）。
       opts: {mount(模式卡容器,gate 插在它前面), watch(模式層元素,隱藏時 gate 一併隱藏),
              display:[el|selector], control:[el|selector], solo:[el|selector],
              soloIcon/soloLabel/soloSub(第三卡文案，預設 🤖/打電腦/不用開房間，自己一個人玩)}
       不記住身分：每次載入都先選（舊 milkRoleV1 不再讀寫）；
       選完上方留「← 重選身分」小列可改；?room= 掃碼直達操控端不問。
       handle: {setRole(role), role(), destroy()}
     guest 卡內建「🩺 連線自我檢測」鈕（1.3.0，需 MilkNet.diagnose）：
     broker/STUN/TURN/WebRTC 逐項 ✅/❌＋「📋 複製檢測報告」。
     qrAutoCollapse(target, full, scrollEl, opts) -> collapsed（1.5.0）
       QR 滿員自動收合（使用者 2026-12-27 定）：full=true 收合 QR 區
       （QR/房間碼/連結/說明/邀請鈕，CSS 由本模組注入），留座位/狀態/
       開始，並捲到 scrollEl；未滿自動再展開。target 為 renderHost
       handle（預設行為：extraEl 內建「📱 QR／重掃」小鈕、只在滿員時
       顯示、手動展開/收回、未滿清除手動狀態、捲動 block:center）或
       包住大廳卡的外層元素（足球/明星變體以 opts 指定）。
       opts: {toggleBtn（既有切換鈕元素；省略則模組在 extraEl 建立）,
              collapsedClass（預設 handle 用 "qr-auto-collapsed"、
                外層元素用 "qr-collapsed"）,
              showToggle:"full"|"always"（預設有 toggleBtn 時 always、
                否則 full）,
              manualWhenNotFull（true=未滿也可手動收合、只在滿/未滿
                轉換時自動動作；足球/明星用）,
              scrollBlock（預設 "center"，足球/明星 "start"）,
              labels:{collapsed,expanded}（預設「📱 QR／重掃」/「收合 QR」；
                足球/明星「📱 顯示 QR」/「📱 收合 QR」）}
       狀態存在 target._mlQr；target 為 null 直接回傳不動作（模組缺失
       時遊戲端仍須 guard window.MilkLobby）。
     qrAutoCollapseReset(target, opts)
       新房間/房間銷毀重置：清除滿員/手動/收合狀態、QR 恢復展開、
       切換鈕回初始標籤（常駐鈕）或隱藏（滿員才顯示的鈕）。
     qrSetCollapsed(target, on, scrollEl, opts)
       直接設定收合狀態（手動切換/測試掛鉤用）；on 且給 scrollEl 時捲動。
   ============================================================ */
(function(){
"use strict";
var MILK_LOBBY_VERSION="1.7.0";
var CSS=[
".ml-card{position:relative;--ml-accent:#f5b301;background:linear-gradient(160deg,#1b2742,#101a30 70%);color:#f4f7ff;",
"border:2px solid rgba(255,255,255,.14);border-radius:24px;padding:20px 18px 18px;text-align:center;",
"box-shadow:0 14px 36px rgba(0,0,0,.38);max-width:560px;margin:0 auto;box-sizing:border-box;",
"font-family:inherit}",
".ml-card *{box-sizing:border-box}",
".ml-head{display:flex;align-items:center;justify-content:center;gap:10px;margin:0 0 4px}",
".ml-icon{font-size:34px;line-height:1;filter:drop-shadow(0 4px 6px rgba(0,0,0,.45))}",
".ml-title{font-size:24px;font-weight:900;margin:0;letter-spacing:.02em}",
".ml-sub{margin:4px auto 12px;color:#b9c6e4;font-size:14.5px;line-height:1.55;font-weight:700;max-width:440px}",
".ml-qr{display:inline-block;background:#fff;padding:12px;border-radius:18px;line-height:0;",
"box-shadow:0 8px 22px rgba(0,0,0,.35);min-width:120px;min-height:60px;color:#334}",
".ml-qr img,.ml-qr canvas{width:min(240px,64vw);height:auto}",
".ml-qr .ml-qr-wait{line-height:1.5;font-weight:900;color:#5b6b8c;padding:28px 18px;font-size:15px}",
".ml-code{font-size:34px;font-weight:900;letter-spacing:.28em;margin:10px 0 2px;color:var(--ml-accent);",
"text-indent:.28em;font-variant-numeric:tabular-nums}",
".ml-code small{display:block;font-size:12px;letter-spacing:.3em;color:#93a5c9;text-indent:.3em}",
".ml-url{font-size:12px;color:#8fa2c6;word-break:break-all;margin:2px auto 8px;max-width:420px}",
".ml-status{font-weight:900;font-size:15.5px;line-height:1.55;margin:10px auto;max-width:460px;min-height:1.4em}",
".ml-status.ok{color:#7be495}.ml-status.err{color:#ff9d8a}.ml-status.wait{color:#ffd76a}",
".ml-error{display:none;background:rgba(255,90,70,.14);border:2px solid rgba(255,120,95,.55);",
"color:#ffc4b8;border-radius:14px;padding:10px 12px;font-weight:800;font-size:14px;line-height:1.55;",
"margin:10px auto;max-width:460px;text-align:left}",
".ml-error.show{display:block}",
".ml-conn{display:none;margin:6px auto 0;font-size:12.5px;font-weight:900;color:#9fd8ff;",
"background:rgba(80,160,255,.14);border-radius:999px;padding:4px 12px;width:fit-content}",
".ml-conn.show{display:block}",
".ml-players{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin:14px 0 6px}",
".ml-seat{min-width:104px;max-width:150px;padding:8px 10px 6px;text-align:center}",
".ml-seat .ml-ava{font-size:40px;line-height:1.15;height:52px;display:flex;align-items:center;justify-content:center;",
"filter:drop-shadow(0 5px 6px rgba(0,0,0,.45))}",
".ml-seat .ml-ava svg,.ml-seat .ml-ava img{width:52px;height:52px}",
".ml-seat .ml-nm{font-weight:900;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
".ml-seat .ml-st{font-size:12.5px;font-weight:900;color:#a9badd}",
".ml-seat.ready .ml-st{color:#7be495}",
".ml-seat.off{opacity:.42;filter:grayscale(.7)}",
".ml-seat.empty{opacity:.55}.ml-seat.empty .ml-ava{filter:grayscale(1) opacity(.6)}",
".ml-btn{display:inline-block;border:0;cursor:pointer;font-family:inherit;font-weight:900;",
"border-radius:999px;padding:13px 22px;font-size:16.5px;margin:6px 4px;min-height:48px;",
"background:rgba(255,255,255,.12);color:#f4f7ff;box-shadow:0 5px 14px rgba(0,0,0,.3)}",
".ml-btn:active{transform:translateY(1px)}",
".ml-btn.primary{background:linear-gradient(180deg,#ffd76a,#f5b301);color:#3a2a00;",
"box-shadow:0 7px 18px rgba(245,179,1,.4);font-size:18px;padding:15px 30px}",
".ml-btn.primary:disabled{opacity:.45;cursor:not-allowed;box-shadow:none}",
".ml-btn.invite{background:linear-gradient(180deg,#2dd4bf,#0d9488);color:#fff}",
".ml-btn.ghost{background:transparent;box-shadow:none;color:#b9c6e4;border:2px solid rgba(255,255,255,.22)}",
".ml-hint{color:#93a5c9;font-size:13px;font-weight:700;line-height:1.55;margin:8px auto 0;max-width:440px}",
".ml-extra{margin-top:8px}",
".ml-identity{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;justify-content:center;",
"margin:12px auto 2px;padding-top:10px;border-top:1px dashed rgba(255,255,255,.18);",
"color:#93a5c9;font-size:12.5px;font-weight:700;line-height:1.5;max-width:460px}",
".ml-identity b{color:#dbe7ff;font-size:14px;letter-spacing:.14em;font-variant-numeric:tabular-nums}",
".ml-identity .ml-btn{padding:7px 14px;font-size:13px;min-height:36px;margin:0}",
".ml-diag{display:flex;flex-direction:column;gap:6px;align-items:center;margin-top:10px}",
".ml-diag .ml-btn{padding:7px 14px;font-size:13px;min-height:36px;margin:0}",
".ml-diag-list{display:none;width:100%;text-align:left;background:rgba(255,255,255,.06);border-radius:12px;padding:10px 14px;font-size:13.5px;line-height:1.7;color:#dbe7ff}",
".ml-diag-list .fail{color:#fda4af}.ml-diag-list .ok{color:#86efac}",
".ml-joinrow{display:flex;gap:10px;justify-content:center;align-items:stretch;margin:12px auto;max-width:420px}",
".ml-input{flex:1;min-width:0;font-family:inherit;font-size:26px;font-weight:900;letter-spacing:.24em;",
"text-align:center;text-transform:uppercase;border-radius:16px;border:3px solid rgba(255,255,255,.25);",
"background:rgba(255,255,255,.94);color:#16233f;padding:10px 6px 10px 14px;min-height:56px}",
".ml-input:focus{outline:3px solid var(--ml-accent);border-color:transparent}",
".ml-wait-anim{font-size:44px;margin:8px 0 0;animation:ml-bob 1.1s ease-in-out infinite alternate}",
"@keyframes ml-bob{from{transform:translateY(0)}to{transform:translateY(-9px)}}",
".ml-card.compact{padding:14px 12px 12px;border-radius:20px}",
".ml-card.compact .ml-title{font-size:19px}.ml-card.compact .ml-icon{font-size:26px}",
".ml-card.compact .ml-qr img,.ml-card.compact .ml-qr canvas{width:min(168px,52vw)}",
".ml-card.compact .ml-code{font-size:26px}.ml-card.compact .ml-sub{font-size:13px}",
".ml-card.compact .ml-seat{min-width:82px}.ml-card.compact .ml-seat .ml-ava{font-size:30px;height:40px}",
".ml-roomset{position:absolute;top:10px;right:10px;z-index:5;border:2px solid rgba(255,255,255,.35);",
"background:rgba(15,23,42,.55);color:#fff;font-family:inherit;font-weight:900;font-size:13.5px;",
"border-radius:999px;padding:8px 12px 8px 10px;cursor:pointer;touch-action:none;user-select:none;",
"-webkit-user-select:none;-webkit-touch-callout:none;display:flex;align-items:center;gap:6px}",
".ml-roomset .ml-dot{width:11px;height:11px;border-radius:50%;background:#ff3b30;",
"box-shadow:0 0 0 2px rgba(255,255,255,.85);flex:none}",
".ml-roomset.pulse .ml-dot{animation:ml-pulse .8s ease-in-out infinite alternate}",
"@keyframes ml-pulse{from{transform:scale(1)}to{transform:scale(1.45)}}",
".ml-radial{position:fixed;inset:0;z-index:300;background:rgba(6,10,24,.55);touch-action:none}",
".ml-radial-center{position:absolute;width:58px;height:58px;border-radius:50%;",
"transform:translate(-50%,-50%);background:rgba(15,23,42,.92);color:#fff;",
"border:2.5px solid rgba(255,255,255,.6);font-size:22px;font-weight:900;",
"display:flex;align-items:center;justify-content:center;cursor:pointer;user-select:none}",
".ml-radial-opt{position:absolute;width:74px;min-height:74px;border-radius:50%;",
"transform:translate(-50%,-50%);background:rgba(27,39,66,.96);color:#f4f7ff;",
"border:2.5px solid rgba(255,255,255,.4);cursor:pointer;font-family:inherit;",
"display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;",
"padding:6px 4px;text-align:center;user-select:none;-webkit-user-select:none;",
"transition:transform .12s,border-color .12s,background .12s}",
".ml-radial-opt .ml-ro-icon{font-size:24px;line-height:1.1}",
".ml-radial-opt .ml-ro-label{font-size:12px;font-weight:900;line-height:1.25}",
".ml-radial-opt.hot{transform:translate(-50%,-50%) scale(1.18);border-color:#ffd76a;",
"background:rgba(120,84,0,.97);z-index:2}",
".ml-radial-opt.off{opacity:.42;filter:grayscale(.8)}",
".ml-radial-opt.danger{border-color:rgba(255,120,95,.7)}",
".ml-radial-hint{position:absolute;transform:translate(-50%,0);color:#ffe9a8;",
"font-weight:900;font-size:14px;text-shadow:0 2px 6px #000;white-space:nowrap}",
".ml-role-gate{max-width:760px;margin:0 auto 14px;text-align:center;font-family:inherit}",
".ml-role-gate .ml-role-q{font-weight:900;font-size:17px;margin:0 0 10px;opacity:.92}",
".ml-role-row{display:flex;gap:12px}",
".ml-role-card{flex:1;cursor:pointer;border:2px solid rgba(255,255,255,.25);border-radius:20px;",
"padding:20px 10px 16px;background:linear-gradient(160deg,#1b2742,#101a30 70%);color:#f4f7ff;",
"font-family:inherit;box-shadow:0 10px 26px rgba(0,0,0,.35)}",
".ml-role-card .ml-role-ico{font-size:40px;line-height:1.1;display:block}",
".ml-role-card .ml-role-name{font-weight:900;font-size:18px;display:block;margin-top:6px}",
".ml-role-card .ml-role-sub{font-size:13px;font-weight:700;color:#b9c6e4;display:block;margin-top:4px;line-height:1.5}",
".ml-role-card.sel{border-color:#ffd83d;box-shadow:0 0 0 2px rgba(255,216,61,.55),0 10px 26px rgba(0,0,0,.35)}",
"@media (max-width:560px){.ml-role-row{gap:8px}.ml-role-card{padding:14px 5px 12px;min-width:0}"+
".ml-role-card .ml-role-ico{font-size:30px}.ml-role-card .ml-role-name{font-size:15px}"+
".ml-role-card .ml-role-sub{font-size:12px}}",
".ml-role-bar{max-width:760px;margin:0 auto 10px;text-align:left;font-family:inherit}",
".ml-role-bar button{cursor:pointer;border:2px solid rgba(255,255,255,.3);background:rgba(20,30,55,.75);",
"color:#f4f7ff;border-radius:999px;padding:7px 14px;font-weight:900;font-size:14px;font-family:inherit}",
"/* QR 滿員自動收合（1.5.0）：藏 QR/房間碼/連結/說明/邀請鈕，留座位/狀態/開始 */",
".ml-card.qr-auto-collapsed .ml-qr,.ml-card.qr-auto-collapsed .ml-code,.ml-card.qr-auto-collapsed .ml-url,.ml-card.qr-auto-collapsed .ml-sub,.ml-card.qr-auto-collapsed .ml-btn.invite{display:none!important}",
".qr-collapsed .ml-qr,.qr-collapsed .ml-code,.qr-collapsed .ml-url,.qr-collapsed .ml-sub,.qr-collapsed .ml-btn.invite{display:none!important}",
".ml-qr-reopen{display:inline-block;margin:8px auto 2px;padding:7px 16px;min-height:36px;",
"border-radius:999px;border:2px solid rgba(255,255,255,.35);background:rgba(255,255,255,.08);",
"color:#dbe7ff;font:inherit;font-weight:900;font-size:13.5px;cursor:pointer}",
".ml-qr-toggle{display:inline-block;min-height:40px;padding:6px 16px;border-radius:999px;",
"background:rgba(255,255,255,.16);color:#fff;font-size:14px;border:2px solid rgba(255,255,255,.4)}",
"@media (max-width:480px){.ml-card{padding:16px 12px 14px;border-radius:20px}",
".ml-title{font-size:21px}.ml-code{font-size:29px}.ml-seat{min-width:88px}",
".ml-btn.primary{font-size:17px;padding:14px 24px}}"
].join("\n");
function injectCSS(){
  if(document.getElementById("milk-lobby-css"))return;
  var s=document.createElement("style");s.id="milk-lobby-css";s.textContent=CSS;
  (document.head||document.documentElement).appendChild(s);
}
function esc(t){return String(t==null?"":t).replace(/[&<>"']/g,function(c){
  return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function el(tag,cls,html){var d=document.createElement(tag);if(cls)d.className=cls;
  if(html!=null)d.innerHTML=html;return d;}
function head(opts){
  var h=el("div","ml-head");
  if(opts.icon)h.appendChild(el("span","ml-icon",esc(opts.icon)));
  h.appendChild(el("h2","ml-title",esc(opts.title||"掃碼加入")));
  return h;
}
function statusKind(kind){return kind==="ok"||kind==="err"||kind==="wait"?kind:"";}
function makeStatus(){
  var st=el("p","ml-status"),er=el("div","ml-error");
  return {status:st,error:er,
    setStatus:function(t,kind){st.textContent=t||"";st.className="ml-status "+statusKind(kind);},
    setError:function(e){
      var t=!e?"":(typeof e==="string"?e:((e.title?e.title+"：":"")+(e.message||"")));
      er.textContent=t;er.className="ml-error"+(t?" show":"");},
    clearError:function(){er.textContent="";er.className="ml-error";}};
}

/* 房間設定環狀選單引擎：getOptions() 回目前選項陣列（已含內建項），
   每項 {id,icon,label,onPick,enabled,visible,disabledHint,danger}，
   enabled/visible 可為 bool 或 function。 */
function attachRoomMenu(root,btn,getOptions){
  var overlay=null,optEls=[],centerEl=null,hintEl=null,sticky=false;
  function val(v){return typeof v==="function"?v():v;}
  function options(){
    return getOptions().filter(function(o){return val(o.visible)!==false;});
  }
  function close(){
    if(overlay){overlay.remove();overlay=null;optEls=[];sticky=false;}
  }
  function pick(o){
    if(val(o.enabled)===false){
      if(hintEl)hintEl.textContent=o.disabledHint||"現在還不能用這個選項";
      return false;
    }
    close();
    if(o.onPick)o.onPick();
    return true;
  }
  function open(){
    close();
    var opts=options();
    overlay=el("div","ml-radial");
    overlay.setAttribute("role","menu");
    overlay.setAttribute("aria-label","房間設定");
    /* 中心點：按鈕中心換算到 overlay（舞台）座標，夾在畫面內 */
    var br=btn.getBoundingClientRect();
    var cx,cy,W,H;
    if(window.MilkUI&&MilkUI.localPoint){
      var lp=MilkUI.localPoint(document.body,br.left+br.width/2,br.top+br.height/2);
      /* body 非舞台時 localPoint 以 body bbox 換算；改用 overlay 掛上後再校正 */
      cx=lp.x;cy=lp.y;W=lp.w;H=lp.h;
    }else{
      cx=br.left+br.width/2;cy=br.top+br.height/2;
      W=innerWidth;H=innerHeight;
    }
    root.appendChild(overlay);
    /* overlay 已在舞台內：以其 bbox 重新換算，旋轉時也正確 */
    if(window.MilkUI&&MilkUI.localPoint){
      var p2=MilkUI.localPoint(overlay,br.left+br.width/2,br.top+br.height/2);
      cx=p2.x;cy=p2.y;W=p2.w;H=p2.h;
    }
    var R=opts.length<=1?104:Math.min(128,Math.max(96,Math.min(W,H)*0.3));
    cx=Math.max(R+44,Math.min(W-R-44,cx));
    cy=Math.max(R+52,Math.min(H-R-44,cy));
    if(W<R*2+88)cx=W/2;
    if(H<R*2+96)cy=H/2;
    centerEl=el("button","ml-radial-center","✕");
    centerEl.type="button";centerEl.setAttribute("aria-label","取消");
    centerEl.style.left=cx+"px";centerEl.style.top=cy+"px";
    overlay.appendChild(centerEl);
    hintEl=el("div","ml-radial-hint","滑向選項放開執行・滑回中心取消");
    hintEl.style.left=cx+"px";hintEl.style.top=(cy+R+52)+"px";
    overlay.appendChild(hintEl);
    optEls=opts.map(function(o,i){
      var ang=opts.length<=1?-Math.PI/2:(-Math.PI/2+i*2*Math.PI/opts.length);
      var x=cx+Math.cos(ang)*R,y=cy+Math.sin(ang)*R;
      var b=el("button","ml-radial-opt"+(val(o.enabled)===false?" off":"")+(o.danger?" danger":""));
      b.type="button";b.dataset.roomOpt=o.id||"";
      b.innerHTML='<span class="ml-ro-icon">'+esc(o.icon||"•")+'</span>'+
        '<span class="ml-ro-label">'+esc(o.label||"")+'</span>';
      b.style.left=x+"px";b.style.top=y+"px";
      b._opt=o;b._x=x;b._y=y;
      b.addEventListener("click",function(ev){ev.stopPropagation();pick(o);});
      overlay.appendChild(b);
      return b;
    });
    centerEl.addEventListener("click",function(ev){ev.stopPropagation();close();});
    overlay.addEventListener("pointerdown",function(ev){
      if(ev.target===overlay)close();
    });
    return {cx:cx,cy:cy,R:R};
  }
  function hotAt(clientX,clientY){
    if(!overlay)return null;
    var px=clientX,py=clientY;
    if(window.MilkUI&&MilkUI.localPoint){
      var lp=MilkUI.localPoint(overlay,clientX,clientY);px=lp.x;py=lp.y;
    }
    var best=null,bestD=1e9;
    optEls.forEach(function(b){
      var d=Math.hypot(px-b._x,py-b._y);
      if(d<bestD){bestD=d;best=b;}
    });
    optEls.forEach(function(b){b.classList.toggle("hot",b===best&&bestD<86);});
    return bestD<86?best:null;
  }
  var drag=null;
  btn.addEventListener("pointerdown",function(e){
    e.preventDefault();
    var geo=open();sticky=false;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,t:Date.now(),moved:false,geo:geo};
    try{btn.setPointerCapture(e.pointerId)}catch(err){}
  });
  btn.addEventListener("pointermove",function(e){
    if(!drag||e.pointerId!==drag.id||!overlay)return;
    if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>12)drag.moved=true;
    if(drag.moved)hotAt(e.clientX,e.clientY);
  });
  btn.addEventListener("pointerup",function(e){
    if(!drag||e.pointerId!==drag.id)return;
    var d=drag;drag=null;
    if(!overlay)return;
    if(!d.moved&&Date.now()-d.t<600){sticky=true;return;} /* 點按：保持開啟 */
    var hot=hotAt(e.clientX,e.clientY);
    if(hot){if(!pick(hot._opt))sticky=true;}
    else close();
  });
  btn.addEventListener("pointercancel",function(){drag=null;if(!sticky)close();});
  btn.addEventListener("click",function(e){e.preventDefault();});
  return {open:function(){open();sticky=true;},close:close,
    isOpen:function(){return !!overlay;}};
}
function roomSetButton(){
  var b=el("button","ml-roomset",
    '<span class="ml-dot"></span><span>⚙️ 房間設定</span>');
  b.type="button";b.setAttribute("aria-label","房間設定");
  return b;
}
function renderHost(container,opts){
  injectCSS();opts=opts||{};
  container.innerHTML="";
  var root=el("div","ml-card"+(opts.compact?" compact":""));
  if(opts.accent)root.style.setProperty("--ml-accent",opts.accent);
  root.appendChild(head(opts));
  if(opts.subtitle)root.appendChild(el("p","ml-sub",opts.subtitle));
  var qr=el("div","ml-qr",'<div class="ml-qr-wait">正在開房間…</div>');
  root.appendChild(qr);
  var codeEl=el("div","ml-code","<small>房間碼</small>------");
  root.appendChild(codeEl);
  var urlEl=el("div","ml-url");root.appendChild(urlEl);
  var connEl=el("div","ml-conn");root.appendChild(connEl);
  var ss=makeStatus();root.appendChild(ss.status);root.appendChild(ss.error);
  var inviteBtn=el("button","ml-btn invite","🔗 複製邀請連結（不在同一 WiFi 也能加入）");
  inviteBtn.type="button";inviteBtn.style.display="none";root.appendChild(inviteBtn);
  var playersEl=el("div","ml-players");root.appendChild(playersEl);
  var extraEl=el("div","ml-extra");root.appendChild(extraEl);
  var startBtn=null;
  if(opts.startLabel!==null){
    startBtn=el("button","ml-btn primary",esc(opts.startLabel||"開始遊戲"));
    startBtn.type="button";startBtn.disabled=true;startBtn.style.display="none";
    if(opts.onStart)startBtn.onclick=function(){opts.onStart();};
    root.appendChild(startBtn);
  }
  if(opts.startHint)root.appendChild(el("p","ml-hint",opts.startHint));
  var backBtn=null;
  if(opts.onBack){
    backBtn=el("button","ml-btn ghost",esc(opts.backLabel||"← 返回"));
    backBtn.type="button";backBtn.style.display="none";
    backBtn.onclick=function(){opts.onBack();};
    root.appendChild(el("div",null)).appendChild(backBtn);
  }
  container.appendChild(root);
  var roomCode="",roomUrl="",canStart=false;
  var startLabelText=opts.startLabel||"開始遊戲";
  var customOpts=(opts.roomOptions||[]).slice();
  var roomBtn=roomSetButton();root.appendChild(roomBtn);
  var roomMenu=attachRoomMenu(root,roomBtn,function(){
    var list=[];
    if(opts.startLabel!==null)list.push({id:"start",icon:"▶️",
      label:startLabelText,enabled:function(){return canStart;},
      disabledHint:"人還沒齊，還不能開始",
      onPick:function(){if(opts.onStart)opts.onStart();}});
    list.push({id:"invite",icon:"🔗",label:"複製邀請連結",
      onPick:function(){inviteBtn.onclick();}});
    customOpts.forEach(function(o){list.push(o);});
    if(opts.onBack)list.push({id:"close",icon:"✕",danger:true,
      label:opts.closeLabel||opts.backLabel||"關閉房間",
      onPick:function(){opts.onBack();}});
    return list;
  });
  inviteBtn.onclick=function(){
    if(opts.onInvite){opts.onInvite(inviteBtn,roomUrl,roomCode);return;}
    if(window.MilkNet&&roomUrl)MilkNet.shareInvite(roomUrl,(opts.title||"遊戲")+"邀請",inviteBtn);
  };
  var handle={root:root,qrEl:qr,startBtn:startBtn,inviteBtn:inviteBtn,backBtn:backBtn,extraEl:extraEl,
    setRoom:function(code,url){
      roomCode=code||"";roomUrl=url||"";
      codeEl.innerHTML="<small>房間碼</small>"+esc(roomCode||"------");
      urlEl.textContent=roomUrl;
      if(roomUrl){
        qr.innerHTML="";
        if(!(window.MilkNet&&MilkNet.renderQR(qr,roomUrl,opts.compact?200:260)))
          qr.innerHTML='<div class="ml-qr-wait">QR 載入失敗<br>請輸入房間碼加入</div>';
      }
    },
    setStatus:ss.setStatus,setError:ss.setError,clearError:ss.clearError,
    setConn:function(t){connEl.textContent=t||"";connEl.className="ml-conn"+(t?" show":"");},
    setNote:function(t){urlEl.textContent=t||roomUrl;},
    updatePlayers:function(list){
      playersEl.innerHTML="";
      (list||[]).forEach(function(p){
        var seat=el("div","ml-seat"+(p.ready?" ready":"")+(p.connected===false?" off":"")+(p.empty?" empty":""));
        var ava=el("div","ml-ava");
        if(p.icon&&String(p.icon).indexOf("<")>=0)ava.innerHTML=p.icon;
        else ava.textContent=p.icon||"📱";
        seat.appendChild(ava);
        var nm=el("div","ml-nm",esc(p.name||"玩家"));
        if(p.color)nm.style.color=p.color;
        seat.appendChild(nm);
        seat.appendChild(el("div","ml-st",esc(p.state||(p.ready?"已就緒 ✓":"等待中…"))));
        playersEl.appendChild(seat);
      });
    },
    setCanStart:function(ok){canStart=!!ok;if(startBtn)startBtn.disabled=!ok;
      roomBtn.classList.toggle("pulse",canStart);},
    setStartLabel:function(t){startLabelText=t;if(startBtn)startBtn.textContent=t;},
    addRoomOption:function(o){customOpts.push(o);return handle;},
    setRoomOptions:function(list){customOpts=(list||[]).slice();return handle;},
    openRoomMenu:function(){roomMenu.open();},
    closeRoomMenu:function(){roomMenu.close();},
    roomBtn:roomBtn,
    destroy:function(){roomMenu.close();container.innerHTML="";}
  };
  if(opts.players)handle.updatePlayers(opts.players);
  if(opts.status)handle.setStatus(opts.status,opts.statusKind);
  return handle;
}
function renderGuest(container,opts){
  injectCSS();opts=opts||{};
  container.innerHTML="";
  var root=el("div","ml-card"+(opts.compact?" compact":""));
  if(opts.accent)root.style.setProperty("--ml-accent",opts.accent);
  root.appendChild(head(opts));
  if(opts.subtitle)root.appendChild(el("p","ml-sub",opts.subtitle));
  var input=null,joinBtn=null;
  if(opts.showInput!==false){
    var row=el("div","ml-joinrow");
    input=el("input","ml-input");
    input.type="text";input.maxLength=opts.codeLength||6;
    input.placeholder=opts.placeholder||"ABC123";
    input.setAttribute("aria-label","房間碼");
    input.autocomplete="off";input.autocapitalize="characters";
    joinBtn=el("button","ml-btn primary",esc(opts.joinLabel||"加入房間"));
    joinBtn.type="button";
    row.appendChild(input);row.appendChild(joinBtn);root.appendChild(row);
    var submit=function(){if(opts.onJoin)opts.onJoin(input.value.trim().toUpperCase());};
    joinBtn.onclick=submit;
    input.addEventListener("keydown",function(e){if(e.key==="Enter")submit();});
  }
  var waitAnim=el("div","ml-wait-anim",esc(opts.icon||"📱"));waitAnim.style.display="none";
  root.appendChild(waitAnim);
  var ss=makeStatus();root.appendChild(ss.status);root.appendChild(ss.error);
  var retryBtn=el("button","ml-btn primary","🔁 重新連線加入");
  retryBtn.type="button";retryBtn.style.display="none";retryBtn.dataset.hidden="1";
  if(opts.onRetry)retryBtn.onclick=function(){opts.onRetry();};
  root.appendChild(retryBtn);
  /* 身分診斷（1.2.0）：顯示短身分碼比對兩支手機是否同身分＋換新身分再加入 */
  var identityEl=null,identityCodeEl=null;
  function identityText(){
    var c=typeof opts.identityCode==="function"?opts.identityCode():opts.identityCode;
    c=String(c||"").trim();
    return c?c.slice(0,6).toUpperCase():"------";
  }
  if(opts.identityCode||opts.onResetIdentity){
    identityEl=el("div","ml-identity");
    var idLabel=el("span",null,"🪪 這支手機身分碼 ");
    identityCodeEl=el("b",null,esc(identityText()));
    idLabel.appendChild(identityCodeEl);
    idLabel.appendChild(document.createTextNode("（兩支手機應該不一樣）"));
    identityEl.appendChild(idLabel);
    if(opts.onResetIdentity){
      var resetBtn=el("button","ml-btn ghost","🔄 換新身分再加入");
      resetBtn.type="button";
      resetBtn.onclick=function(){
        opts.onResetIdentity();
        if(identityCodeEl)identityCodeEl.textContent=identityText();
      };
      identityEl.appendChild(resetBtn);
    }
    root.appendChild(identityEl);
  }
  /* 連線自我檢測（1.3.0）：broker/STUN/TURN/WebRTC 逐項 ✅/❌＋複製報告 */
  var diagEl=null;
  if(window.MilkNet&&MilkNet.diagnose){
    diagEl=el("div","ml-diag");
    var diagBtn=el("button","ml-btn ghost","🩺 連線自我檢測");
    diagBtn.type="button";
    var diagList=el("div","ml-diag-list");
    var copyBtn=el("button","ml-btn ghost","📋 複製檢測報告");
    copyBtn.type="button";copyBtn.style.display="none";
    var lastResults=null;
    diagBtn.onclick=function(){
      diagBtn.disabled=true;diagBtn.textContent="🩺 檢測中…";
      diagList.style.display="block";copyBtn.style.display="none";
      MilkNet.diagnose({onUpdate:function(results){
        lastResults=results;
        diagList.innerHTML=results.map(function(r){
          var mark=r.state==="ok"?"✅":r.state==="fail"?"❌":
            r.state==="run"?"⏳":"・";
          return '<div class="'+r.state+'">'+mark+" "+esc(r.label)+
            (r.detail?"："+esc(r.detail):"")+
            (r.ms!=null?"（"+r.ms+"ms）":"")+"</div>";
        }).join("");
      }}).then(function(results){
        lastResults=results;
        diagBtn.disabled=false;diagBtn.textContent="🩺 再測一次";
        copyBtn.style.display="";
      });
    };
    copyBtn.onclick=function(){
      var text=MilkNet.diagReport(lastResults,{game:opts.title||""});
      var done=function(){copyBtn.textContent="✅ 已複製";
        setTimeout(function(){copyBtn.textContent="📋 複製檢測報告";},2000);};
      if(navigator.clipboard&&navigator.clipboard.writeText)
        navigator.clipboard.writeText(text).then(done,function(){
          window.prompt("複製檢測報告：",text);});
      else window.prompt("複製檢測報告：",text);
    };
    diagEl.appendChild(diagBtn);diagEl.appendChild(diagList);
    diagEl.appendChild(copyBtn);root.appendChild(diagEl);
  }
  var extraEl=el("div","ml-extra");root.appendChild(extraEl);
  var backBtn=null;
  if(opts.onBack){
    backBtn=el("button","ml-btn ghost",esc(opts.backLabel||"← 返回"));
    backBtn.type="button";backBtn.style.display="none";
    backBtn.onclick=function(){opts.onBack();};
    root.appendChild(el("div",null)).appendChild(backBtn);
  }
  container.appendChild(root);
  var retryShown=false;
  var customOpts=(opts.roomOptions||[]).slice();
  var roomBtn=roomSetButton();root.appendChild(roomBtn);
  var roomMenu=attachRoomMenu(root,roomBtn,function(){
    var list=[];
    if(opts.onRetry)list.push({id:"retry",icon:"🔁",label:"重新連線加入",
      visible:function(){return retryShown;},
      onPick:function(){opts.onRetry();}});
    if(opts.onResetIdentity)list.push({id:"resetIdentity",icon:"🔄",
      label:"換新身分再加入",
      onPick:function(){opts.onResetIdentity();
        if(identityCodeEl)identityCodeEl.textContent=identityText();}});
    customOpts.forEach(function(o){list.push(o);});
    if(opts.onBack)list.push({id:"leave",icon:"✕",danger:true,
      label:opts.closeLabel||opts.backLabel||"離開房間",
      onPick:function(){opts.onBack();}});
    return list;
  });
  var handle={root:root,input:input,joinBtn:joinBtn,retryBtn:retryBtn,backBtn:backBtn,extraEl:extraEl,
    setStatus:ss.setStatus,setError:ss.setError,clearError:ss.clearError,
    showRetry:function(show){retryShown=!!show;
      roomBtn.classList.toggle("pulse",retryShown);},
    setCode:function(c){if(input)input.value=c||"";},
    getCode:function(){return input?input.value.trim().toUpperCase():"";},
    setJoining:function(joining){
      if(joinBtn)joinBtn.disabled=!!joining;
      if(input)input.disabled=!!joining;
      waitAnim.style.display=joining?"":"none";
    },
    setWaiting:function(t){waitAnim.style.display="";ss.setStatus(t||"等待房主開始…","wait");},
    setIdentity:function(c){if(identityCodeEl)
      identityCodeEl.textContent=String(c||"").trim().slice(0,6).toUpperCase()||"------";},
    addRoomOption:function(o){customOpts.push(o);return handle;},
    setRoomOptions:function(list){customOpts=(list||[]).slice();return handle;},
    openRoomMenu:function(){roomMenu.open();},
    closeRoomMenu:function(){roomMenu.close();},
    roomBtn:roomBtn,
    destroy:function(){roomMenu.close();container.innerHTML="";}
  };
  if(opts.status)handle.setStatus(opts.status,opts.statusKind);
  return handle;
}

/* 顯示端/操控端分離（1.4.0；1.6.0 每次先選身分、操控端可單打；
   1.7.0 第一層三卡，打電腦直接放第一層）：第一層先分身分/單打。 */
function roleGate(opts){
  injectCSS();opts=opts||{};
  var mount=typeof opts.mount==="string"?document.querySelector(opts.mount):opts.mount;
  if(!mount||!mount.parentNode)return null;
  var watch=typeof opts.watch==="string"?document.querySelector(opts.watch):(opts.watch||mount);
  function resolve(list){return (list||[]).map(function(x){
    return typeof x==="string"?document.querySelector(x):x;}).filter(Boolean);}
  var displayEls=resolve(opts.display), controlEls=resolve(opts.control),
      soloEls=resolve(opts.solo);
  var soloIcon=opts.soloIcon||"🤖", soloLabel=opts.soloLabel||"打電腦",
      soloSub=opts.soloSub||"不用開房間，自己一個人玩";
  /* 1.6.0：不記住身分，每次載入先選；只有 ?room= 掃碼直達操控端。 */
  var role=/[?&]room=/.test(location.search)?"control":null;
  var gate=el("div","ml-role-gate");
  gate.innerHTML='<p class="ml-role-q">怎麼玩？</p><div class="ml-role-row">'+
    '<button type="button" class="ml-role-card" data-role="display">'+
    '<span class="ml-role-ico">🖥️</span><span class="ml-role-name">我是顯示端（平板）</span>'+
    '<span class="ml-role-sub">主畫面開房間，手機掃碼加入</span></button>'+
    '<button type="button" class="ml-role-card" data-role="control">'+
    '<span class="ml-role-ico">🎮</span><span class="ml-role-name">我是操控端（手機）</span>'+
    '<span class="ml-role-sub">加入平板的房間</span></button>'+
    (soloEls.length?
    '<button type="button" class="ml-role-card" data-role="solo">'+
    '<span class="ml-role-ico">'+esc(soloIcon)+'</span><span class="ml-role-name">'+esc(soloLabel)+'</span>'+
    '<span class="ml-role-sub">'+esc(soloSub)+'</span></button>':"")+'</div>';
  var bar=el("div","ml-role-bar");
  var barBtn=el("button",null,"← 重選身分");barBtn.type="button";bar.appendChild(barBtn);
  mount.parentNode.insertBefore(gate,mount);
  mount.parentNode.insertBefore(bar,mount);
  function watchVisible(){
    if(!watch)return true;
    if(watch.classList&&(watch.classList.contains("hidden")||watch.classList.contains("fb-hidden")||watch.classList.contains("hk-hidden")))return false;
    if(watch.style&&watch.style.display==="none")return false;
    return true;
  }
  function apply(){
    var vis=watchVisible();
    gate.style.display=(vis&&!role)?"":"none";
    bar.style.display=(vis&&role)?"":"none";
    if(role)barBtn.textContent="← 重選身分（目前："+(role==="display"?"🖥️ 顯示端":
      role==="control"?"🎮 操控端":soloIcon+" "+soloLabel)+"）";
    Array.prototype.forEach.call(gate.querySelectorAll(".ml-role-card"),function(c){
      c.classList.toggle("sel",c.getAttribute("data-role")===role);});
    /* 共用入口（打電腦等）同時列在多清單：對應身分選中就顯示（去重）。 */
    var lists={display:displayEls,control:controlEls,solo:soloEls};
    displayEls.concat(controlEls,soloEls).forEach(function(e){
      e.style.display=(role&&lists[role]&&lists[role].indexOf(e)>=0)?"":"none";});
  }
  function setRole(r){
    role=r;apply();if(opts.onRole)opts.onRole(r);
  }
  Array.prototype.forEach.call(gate.querySelectorAll(".ml-role-card"),function(c){
    c.addEventListener("click",function(){
      var r=c.getAttribute("data-role");setRole(r);
      /* 1.7.0：打電腦只有一個入口時直接觸發進單打，不再多按一次；
         容器元素（如戰鬥陀螺 .solo-row）觸發裡面的按鈕。
         多個入口（文字魔法打電腦＋單人練習）則只展開讓玩家選。 */
      if(r==="solo"&&soloEls.length===1){
        var t=soloEls[0];
        if(t.tagName!=="BUTTON"&&t.querySelector)t=t.querySelector("button")||t;
        if(t&&t.click)t.click();
      }
    });});
  barBtn.addEventListener("click",function(){role=null;apply();if(opts.onRole)opts.onRole(null);});
  var obs=null;
  if(watch&&window.MutationObserver){
    obs=new MutationObserver(apply);
    obs.observe(watch,{attributes:true,attributeFilter:["class","style"]});
  }
  apply();
  return {setRole:setRole,role:function(){return role;},
    destroy:function(){if(obs)obs.disconnect();gate.remove();bar.remove();
      displayEls.concat(controlEls,soloEls).forEach(function(e){e.style.display="";});}};
}
/* QR 滿員自動收合（1.5.0）：六多人遊戲共用一份，取代各遊戲複製的
   qrAutoCollapse / fbQrCollapsed / smashQrCollapsed。兩種既有行為以
   opts 區分（見檔頭 API），預設＝大富翁/文字魔法/曲棍球/戰鬥陀螺，
   manualWhenNotFull＋常駐切換鈕＝足球/明星。 */
function qrResolve(target){
  if(!target)return null;
  if(target.root&&target.root.classList)
    return {root:target.root,mount:target.extraEl||target.root,isHandle:true};
  if(target.classList)return {root:target,mount:target,isHandle:false};
  return null;
}
function qrState(target,opts){
  var r=qrResolve(target);if(!r)return null;
  var st=target._mlQr;
  if(!st)st=target._mlQr={full:false,manual:false,collapsed:false,btn:null,opts:null};
  if(opts)st.opts=opts;
  st.root=r.root;st.mount=r.mount;st.isHandle=r.isHandle;
  var o=st.opts||{};
  st.cls=o.collapsedClass||(r.isHandle?"qr-auto-collapsed":"qr-collapsed");
  st.labels=o.labels||{collapsed:"📱 QR／重掃",expanded:"收合 QR"};
  st.showToggle=o.showToggle||(o.toggleBtn?"always":"full");
  st.manualWhenNotFull=!!o.manualWhenNotFull;
  st.scrollBlock=o.scrollBlock||"center";
  return st;
}
function qrApply(st){
  st.root.classList.toggle(st.cls,st.collapsed);
  if(!st.btn)return;
  st.btn.style.display=st.showToggle==="always"?"":(st.full?"":"none");
  st.btn.textContent=st.manualWhenNotFull
    ?(st.collapsed?st.labels.collapsed:st.labels.expanded)
    :(st.manual?st.labels.expanded:st.labels.collapsed);
  st.btn.setAttribute("aria-expanded",st.collapsed?"false":"true");
}
function qrScroll(st,scrollEl){
  if(scrollEl&&scrollEl.scrollIntoView){
    try{scrollEl.scrollIntoView({behavior:"smooth",block:st.scrollBlock});}catch(e){}
  }
}
function qrEnsureBtn(target,st){
  if(st.btn)return st.btn;
  var o=st.opts||{};
  if(o.toggleBtn)st.btn=o.toggleBtn;
  else{
    var b=el("button","ml-qr-reopen",esc(st.labels.collapsed));
    b.type="button";b.style.display="none";
    st.mount.appendChild(b);st.btn=b;
  }
  st.btn.onclick=function(){
    if(st.manualWhenNotFull){st.collapsed=!st.collapsed;qrApply(st);}
    else{st.manual=!st.manual;st.collapsed=st.full&&!st.manual;qrApply(st);}
  };
  return st.btn;
}
function qrAutoCollapse(target,full,scrollEl,opts){
  var st=qrState(target,opts);if(!st)return false;
  injectCSS();qrEnsureBtn(target,st);
  var wasFull=st.full;st.full=!!full;
  if(st.manualWhenNotFull){
    if(full&&!wasFull){st.collapsed=true;qrApply(st);qrScroll(st,scrollEl);}
    else if(!full&&wasFull){st.collapsed=false;qrApply(st);}
    else qrApply(st);
  }else{
    if(!full)st.manual=false;
    st.collapsed=!!full&&!st.manual;
    qrApply(st);
    if(full&&!wasFull&&st.collapsed)qrScroll(st,scrollEl);
  }
  return st.collapsed;
}
function qrAutoCollapseReset(target,opts){
  var st=qrState(target,opts);if(!st)return;
  st.full=false;st.manual=false;st.collapsed=false;
  st.root.classList.remove(st.cls);
  /* 常駐切換鈕（足球/明星）重置時綁定並回初始標籤；滿員才顯示的
     按鈕不因重置而建立，只隱藏既有的（比照抽模組前行為）。 */
  if((st.opts||{}).toggleBtn)qrEnsureBtn(target,st);
  if(st.btn){
    if(st.manualWhenNotFull)qrApply(st);
    else st.btn.style.display="none";
  }
}
function qrSetCollapsed(target,on,scrollEl,opts){
  var st=qrState(target,opts);if(!st)return false;
  injectCSS();qrEnsureBtn(target,st);
  st.collapsed=!!on;
  if(!st.manualWhenNotFull)st.manual=st.full&&!st.collapsed;
  qrApply(st);
  if(st.collapsed)qrScroll(st,scrollEl);
  return st.collapsed;
}
window.MilkLobby={VERSION:MILK_LOBBY_VERSION,renderHost:renderHost,renderGuest:renderGuest,roleGate:roleGate,
  qrAutoCollapse:qrAutoCollapse,qrAutoCollapseReset:qrAutoCollapseReset,qrSetCollapsed:qrSetCollapsed};
window.MILK_LOBBY_VERSION=MILK_LOBBY_VERSION;
})();
