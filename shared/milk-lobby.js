/* ============================================================
   milk-lobby.js — 掃碼多人共玩統一界面（開房間 / 加入 / 等待）
   版本 1.0.0（2026-12-26）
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
                setStartLabel(text), setConn(text), setNote(text), destroy()}
       players 項目: {icon, name, state, ready, connected, color, empty}
                    icon 可為 emoji 文字或 HTML 字串（頭像 SVG）
     renderGuest(el, opts) -> handle
       opts: {title, icon, accent, subtitle, codeLength=6, placeholder,
              joinLabel, backLabel, compact, showInput=true,
              onJoin(code), onRetry, onBack}
       handle: {root, input, joinBtn, retryBtn, extraEl,
                setStatus(text,kind), setError(e), clearError(),
                showRetry(bool), setCode(code), getCode(),
                setJoining(bool), setWaiting(text), destroy()}
   ============================================================ */
(function(){
"use strict";
var MILK_LOBBY_VERSION="1.0.0";
var CSS=[
".ml-card{--ml-accent:#f5b301;background:linear-gradient(160deg,#1b2742,#101a30 70%);color:#f4f7ff;",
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
  inviteBtn.type="button";root.appendChild(inviteBtn);
  var playersEl=el("div","ml-players");root.appendChild(playersEl);
  var extraEl=el("div","ml-extra");root.appendChild(extraEl);
  var startBtn=null;
  if(opts.startLabel!==null){
    startBtn=el("button","ml-btn primary",esc(opts.startLabel||"開始遊戲"));
    startBtn.type="button";startBtn.disabled=true;
    if(opts.onStart)startBtn.onclick=function(){opts.onStart();};
    root.appendChild(startBtn);
  }
  if(opts.startHint)root.appendChild(el("p","ml-hint",opts.startHint));
  var backBtn=null;
  if(opts.onBack){
    backBtn=el("button","ml-btn ghost",esc(opts.backLabel||"← 返回"));
    backBtn.type="button";backBtn.onclick=function(){opts.onBack();};
    root.appendChild(el("div",null)).appendChild(backBtn);
  }
  container.appendChild(root);
  var roomCode="",roomUrl="";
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
    setCanStart:function(ok){if(startBtn)startBtn.disabled=!ok;},
    setStartLabel:function(t){if(startBtn)startBtn.textContent=t;},
    destroy:function(){container.innerHTML="";}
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
  retryBtn.type="button";retryBtn.style.display="none";
  if(opts.onRetry)retryBtn.onclick=function(){opts.onRetry();};
  root.appendChild(retryBtn);
  var extraEl=el("div","ml-extra");root.appendChild(extraEl);
  var backBtn=null;
  if(opts.onBack){
    backBtn=el("button","ml-btn ghost",esc(opts.backLabel||"← 返回"));
    backBtn.type="button";backBtn.onclick=function(){opts.onBack();};
    root.appendChild(el("div",null)).appendChild(backBtn);
  }
  container.appendChild(root);
  var handle={root:root,input:input,joinBtn:joinBtn,retryBtn:retryBtn,backBtn:backBtn,extraEl:extraEl,
    setStatus:ss.setStatus,setError:ss.setError,clearError:ss.clearError,
    showRetry:function(show){retryBtn.style.display=show?"":"none";},
    setCode:function(c){if(input)input.value=c||"";},
    getCode:function(){return input?input.value.trim().toUpperCase():"";},
    setJoining:function(joining){
      if(joinBtn)joinBtn.disabled=!!joining;
      if(input)input.disabled=!!joining;
      waitAnim.style.display=joining?"":"none";
    },
    setWaiting:function(t){waitAnim.style.display="";ss.setStatus(t||"等待房主開始…","wait");},
    destroy:function(){container.innerHTML="";}
  };
  if(opts.status)handle.setStatus(opts.status,opts.statusKind);
  return handle;
}
window.MilkLobby={VERSION:MILK_LOBBY_VERSION,renderHost:renderHost,renderGuest:renderGuest};
window.MILK_LOBBY_VERSION=MILK_LOBBY_VERSION;
})();
