/* =====================================================================
 * milk-voice.js — 掃碼多人遊戲共用語音通話模組（操控端手機之間）
 * 版本：改版時同步 bump MILK_VOICE_VERSION 與各遊戲 <script src="...?v=">
 *
 * 設計（2026-12-27 使用者/徐徐明哲定案）：
 *   - 語音只在操控端（手機）之間 mesh 互撥；顯示端（平板/host）
 *     不發聲、不開麥克風，防回授。host 只負責用既有 data 連線
 *     廣播語音名單（各手機 peer id＋名字），不接 media call。
 *   - 沿用既有 PeerJS Peer（MilkNet.createHost/joinRoom 建的），
 *     ICE/TURN 走 MilkNet.PEER_OPTS（自架 TURN 第一順位），
 *     本模組不自己 new Peer、不自己寫 ICE 設定。
 *   - 按「🎤 加入語音」才開麥克風（getUserMedia audio，
 *     echoCancellation/noiseSuppression/autoGainControl 開）；
 *     靜音開關、離開語音、說話中指示（本地音量偵測＋連通人數）。
 *   - 主撥規則：peer id 較小者主撥、較大者接聽，避免同時互撥
 *     glare；名單更新自動補撥新進、掛掉已離開的通話。
 *   - 模組載入失敗/麥克風被拒/不支援：顯示中文提示，絕不凍結遊戲。
 *   - UI：左上角小 pill、半透明（比照 milk-ui 設定鈕風格），
 *     不擋控制器操作區；CSS 由模組注入（class 前綴 mv-）。
 *
 * 載入順序：內嵌 PeerJS → milk-net → 本模組 → 遊戲本體。
 * 大富翁系列：<script src="shared/milk-voice.js?v=1.0.0">
 * 戰鬥陀螺（跨 repo）：絕對 URL .../shared/milk-voice.js?v=1.0.0
 * 部署順序：先上本模組確認公開網址載得到，再上六個遊戲檔。
 *
 * API（window.MilkVoice）：
 *   VERSION / MILK_VOICE_VERSION   版本字串
 *   hostMessage(roster)            host 廣播用訊息物件；
 *                                  roster=[{id:peerId,name},...]
 *                                  （只放已連線的操控端座位）
 *                                  回 {t:"voice-roster",type:"voice-roster",
 *                                  peers:roster}（t/type 兩種協議都吃）
 *   guest(opts)                    操控端建立語音 → handle
 *     opts { name, accent }        name 顯示名（可後改 setName）
 *   handle：
 *     setPeer(peer)      joinRoom onBuild 時呼叫（Peer 重建也呼叫，
 *                        模組會重綁 call 監聽、已加入語音則重撥）
 *     setRoster(list)    host 名單更新（或經 handleMessage 自動）
 *     handleMessage(m)   guest onData 開頭呼叫；是語音訊息回 true
 *                        （遊戲直接 return），否則回 false
 *     setName(name) / show() / hide() / leave() / destroy()
 *     joined()           是否已加入語音（麥克風已開）
 *
 * 遊戲薄封裝範例：
 *   host：座位變動/廣播大廳時
 *     var roster=seats.filter(已連線).map(s=>({id:s.conn.peer,name:s.name}));
 *     broadcast(MilkVoice.hostMessage(roster));   // guard window.MilkVoice
 *   guest：
 *     var voice = window.MilkVoice ? MilkVoice.guest({}) : null;
 *     joinRoom onBuild: if(voice) voice.setPeer(peer);
 *     onData 開頭: if(voice && voice.handleMessage(data)) return;
 * ===================================================================== */
(function (global) {
  "use strict";
  var MILK_VOICE_VERSION = "1.0.0";

  function hostMessage(roster) {
    var peers = (roster || []).filter(function (p) { return p && p.id; })
      .map(function (p) { return { id: String(p.id), name: String(p.name || "玩家") }; });
    return { t: "voice-roster", type: "voice-roster", peers: peers };
  }

  var cssInjected = false;
  function injectCss() {
    if (cssInjected || typeof document === "undefined") return;
    cssInjected = true;
    var st = document.createElement("style");
    st.textContent =
      ".mv-wrap{position:fixed;left:10px;top:10px;z-index:9990;display:none;" +
      "font-family:system-ui,-apple-system,'PingFang TC','Microsoft JhengHei',sans-serif}" +
      ".mv-wrap.mv-on{display:block}" +
      ".mv-row{display:flex;gap:6px;align-items:center}" +
      ".mv-btn{border:1px solid rgba(255,255,255,.35);background:rgba(15,23,42,.45);" +
      "color:#fff;border-radius:999px;padding:7px 12px;font-size:13px;font-weight:700;" +
      "cursor:pointer;backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);" +
      "min-height:36px;touch-action:manipulation}" +
      ".mv-btn:active{transform:scale(.96)}" +
      ".mv-btn.mv-live{background:rgba(22,163,74,.55)}" +
      ".mv-btn.mv-muted{background:rgba(185,28,28,.55)}" +
      ".mv-leave{padding:7px 9px}" +
      ".mv-dot{display:inline-block;width:8px;height:8px;border-radius:50%;" +
      "background:#94a3b8;margin-right:5px;vertical-align:1px;transition:background .12s}" +
      ".mv-dot.mv-talk{background:#4ade80;box-shadow:0 0 8px #4ade80}" +
      ".mv-status{margin-top:6px;max-width:230px;background:rgba(15,23,42,.72);" +
      "color:#fff;border-radius:10px;padding:7px 10px;font-size:12px;line-height:1.5;display:none}" +
      ".mv-status.mv-show{display:block}";
    (document.head || document.documentElement).appendChild(st);
  }

  function guest(opts) {
    opts = opts || {};
    injectCss();
    var peer = null, roster = [], stream = null, muted = false;
    var calls = {};        /* peerId -> MediaConnection */
    var audios = {};       /* peerId -> <audio> */
    var joining = false, destroyed = false, forceShow = false;
    var audioCtx = null, analyser = null, talkTimer = null;

    var wrap = null, mainBtn = null, leaveBtn = null, statusEl = null, dotEl = null;
    if (typeof document !== "undefined" && document.body) {
      wrap = document.createElement("div");
      wrap.className = "mv-wrap";
      var row = document.createElement("div"); row.className = "mv-row";
      mainBtn = document.createElement("button");
      mainBtn.type = "button"; mainBtn.className = "mv-btn";
      leaveBtn = document.createElement("button");
      leaveBtn.type = "button"; leaveBtn.className = "mv-btn mv-leave";
      leaveBtn.textContent = "✕"; leaveBtn.title = "離開語音";
      leaveBtn.style.display = "none";
      statusEl = document.createElement("div"); statusEl.className = "mv-status";
      row.appendChild(mainBtn); row.appendChild(leaveBtn);
      wrap.appendChild(row); wrap.appendChild(statusEl);
      document.body.appendChild(wrap);
      mainBtn.addEventListener("click", function () {
        if (!stream) joinVoice();
        else setMuted(!muted);
      });
      leaveBtn.addEventListener("click", function () { leaveVoice(); });
    }

    function myId() { return peer && peer.id ? String(peer.id) : ""; }
    function inRoster() {
      var id = myId(); if (!id) return false;
      return roster.some(function (p) { return p.id === id; });
    }
    function connectedCount() {
      return Object.keys(calls).filter(function (id) {
        return calls[id] && audios[id] && audios[id].srcObject;
      }).length;
    }
    function setStatus(text) {
      if (!statusEl) return;
      if (text) { statusEl.textContent = text; statusEl.classList.add("mv-show"); }
      else statusEl.classList.remove("mv-show");
    }
    function render() {
      if (!wrap) return;
      var show = !destroyed && (forceShow || inRoster() || !!stream);
      wrap.classList.toggle("mv-on", !!show);
      if (!mainBtn) return;
      if (joining) {
        mainBtn.innerHTML = "🎤 開麥克風中…";
        mainBtn.className = "mv-btn"; leaveBtn.style.display = "none";
      } else if (!stream) {
        mainBtn.innerHTML = "🎤 加入語音";
        mainBtn.className = "mv-btn"; leaveBtn.style.display = "none";
      } else {
        var n = connectedCount();
        mainBtn.innerHTML = "<span class=\"mv-dot\"></span>" +
          (muted ? "🔇 已靜音" : "🎤 語音中") + (n ? "・" + n + " 人連通" : "・等其他人加入");
        mainBtn.className = "mv-btn " + (muted ? "mv-muted" : "mv-live");
        dotEl = mainBtn.querySelector(".mv-dot");
        leaveBtn.style.display = "";
      }
    }

    function attachRemote(id, remoteStream) {
      var el = audios[id];
      if (!el) {
        el = document.createElement("audio");
        el.autoplay = true; el.playsInline = true;
        el.setAttribute("playsinline", "");
        el.style.display = "none";
        document.body.appendChild(el);
        audios[id] = el;
      }
      el.srcObject = remoteStream;
      var p = el.play && el.play();
      if (p && p.catch) p.catch(function () {
        setStatus("🔊 瀏覽器擋住語音播放，點一下畫面或語音鈕再試。");
      });
      render();
    }
    function dropCall(id) {
      if (calls[id]) { try { calls[id].close(); } catch (e) {} delete calls[id]; }
      if (audios[id]) {
        try { audios[id].srcObject = null; audios[id].remove(); } catch (e) {}
        delete audios[id];
      }
    }
    function wireCall(id, call) {
      calls[id] = call;
      call.on("stream", function (rs) { attachRemote(id, rs); });
      call.on("close", function () { dropCall(id); render(); });
      call.on("error", function () { dropCall(id); render(); });
    }
    function callPeer(id) {
      if (!peer || !stream || calls[id] || id === myId()) return;
      var call = null;
      try {
        call = peer.call(id, stream,
          { metadata: { voice: true, name: opts.name || "" } });
      } catch (e) { call = null; }
      if (call) wireCall(id, call);
    }
    function syncCalls() {
      if (!stream) return;
      var ids = {};
      roster.forEach(function (p) { ids[p.id] = true; });
      Object.keys(calls).forEach(function (id) {
        if (!ids[id]) dropCall(id);
      });
      roster.forEach(function (p) {
        /* 主撥規則：id 較小者撥出，較大者等接聽，避免 glare */
        if (p.id !== myId() && myId() < p.id) callPeer(p.id);
      });
      render();
    }

    function startTalkMeter() {
      stopTalkMeter();
      try {
        var AC = global.AudioContext || global.webkitAudioContext;
        if (!AC || !stream) return;
        audioCtx = new AC();
        var src = audioCtx.createMediaStreamSource(stream);
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 512;
        src.connect(analyser);
        var buf = new Uint8Array(analyser.frequencyBinCount);
        talkTimer = setInterval(function () {
          if (!analyser || !dotEl) return;
          analyser.getByteTimeDomainData(buf);
          var peak = 0;
          for (var i = 0; i < buf.length; i++) {
            var v = Math.abs(buf[i] - 128); if (v > peak) peak = v;
          }
          dotEl.classList.toggle("mv-talk", !muted && peak > 14);
        }, 140);
      } catch (e) { /* 音量偵測失敗不影響通話 */ }
    }
    function stopTalkMeter() {
      if (talkTimer) { clearInterval(talkTimer); talkTimer = null; }
      if (audioCtx) { try { audioCtx.close(); } catch (e) {} audioCtx = null; }
      analyser = null;
    }

    function joinVoice() {
      if (joining || stream || destroyed) return;
      var md = global.navigator && navigator.mediaDevices;
      if (!md || !md.getUserMedia) {
        setStatus("🎤 這台裝置/瀏覽器不支援語音通話（需 HTTPS 與麥克風權限），遊戲照常玩。");
        return;
      }
      joining = true; setStatus(""); render();
      md.getUserMedia({ audio: {
          echoCancellation: true, noiseSuppression: true,
          autoGainControl: true },
        video: false })
        .then(function (s) {
          joining = false;
          if (destroyed) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
          stream = s; muted = false;
          render(); startTalkMeter(); syncCalls();
        })
        .catch(function (err) {
          joining = false; render();
          var name = err && err.name;
          if (name === "NotAllowedError" || name === "SecurityError")
            setStatus("🎤 麥克風權限被拒，語音沒開。請在瀏覽器允許麥克風後再按一次；若在空間裡被擋，複製網址到瀏覽器開。");
          else if (name === "NotFoundError" || name === "OverconstrainedError")
            setStatus("🎤 找不到麥克風，語音沒開，遊戲照常玩。");
          else
            setStatus("🎤 麥克風開啟失敗，語音沒開，遊戲照常玩。");
        });
    }
    function setMuted(m) {
      muted = !!m;
      if (stream) stream.getAudioTracks().forEach(function (t) { t.enabled = !muted; });
      render();
    }
    function leaveVoice() {
      Object.keys(calls).forEach(dropCall);
      stopTalkMeter();
      if (stream) {
        stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} });
        stream = null;
      }
      muted = false; setStatus(""); render();
    }

    /* 離開頁面/切走關閉時關麥克風，不留殘留串流 */
    if (typeof global.addEventListener === "function")
      global.addEventListener("pagehide", function () { leaveVoice(); });

    function onIncomingCall(call) {
      var md = call && call.metadata;
      if (!md || !md.voice) return;          /* 非語音 call 不接 */
      if (!stream) { try { call.close(); } catch (e) {} return; }
      var id = String(call.peer || "");
      if (calls[id]) { try { call.close(); } catch (e) {} return; }
      try { call.answer(stream); } catch (e) { return; }
      wireCall(id, call);
      render();
    }

    return {
      setPeer: function (p) {
        if (peer === p) return;
        peer = p || null;
        /* Peer 重建：舊通話已斷，加入中則依新 id 重撥 */
        Object.keys(calls).forEach(dropCall);
        if (peer && peer.on) peer.on("call", onIncomingCall);
        if (stream) syncCalls(); else render();
      },
      setRoster: function (list) {
        roster = (list || []).filter(function (x) { return x && x.id; })
          .map(function (x) { return { id: String(x.id), name: String(x.name || "玩家") }; });
        /* 名單已不含自己（被移出座位/房間重開）：自動離開語音關麥克風，
           避免人已不在房間麥克風還開著。重連換新 peer id 時 host 會
           廣播含新 id 的名單，不會誤觸。 */
        if (stream && myId() && !inRoster()) { leaveVoice(); return; }
        if (stream) syncCalls(); else render();
      },
      handleMessage: function (m) {
        if (!m || (m.t !== "voice-roster" && m.type !== "voice-roster")) return false;
        this.setRoster(m.peers || []);
        return true;
      },
      setName: function (name) { opts.name = String(name || ""); },
      show: function () { forceShow = true; render(); },
      hide: function () { forceShow = false; render(); },
      joined: function () { return !!stream; },
      leave: function () { leaveVoice(); },
      destroy: function () {
        destroyed = true;
        leaveVoice();
        if (wrap && wrap.remove) wrap.remove();
        wrap = null;
      }
    };
  }

  global.MilkVoice = {
    VERSION: MILK_VOICE_VERSION,
    MILK_VOICE_VERSION: MILK_VOICE_VERSION,
    hostMessage: hostMessage,
    guest: guest
  };
})(typeof window !== "undefined" ? window : this);
