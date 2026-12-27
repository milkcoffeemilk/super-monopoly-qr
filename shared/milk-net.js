/* =====================================================================
 * milk-net.js — 五個掃碼多人遊戲共用連線模組（單一真相來源）
 * 版本：改版時同步 bump MILK_NET_VERSION 與各遊戲 <script src="...?v=">
 *
 * 前提：PeerJS 與 QRCode 函式庫維持各遊戲檔內嵌（CDN 曾在使用者裝置
 * 失敗），本模組只抽我們自己的連線邏輯，假設全域 Peer / QRCode 已存在。
 * 載入順序：內嵌 PeerJS、QRCode 之後，本模組，之後才是遊戲本體。
 *
 * API 一覽（window.MilkNet）：
 *   VERSION / MILK_NET_VERSION   版本字串
 *   ICE_SERVERS / PEER_OPTS      ICE/TURN 設定（自架 TURN 第一順位＋專屬
 *                                Metered TURN 備援＋PeerJS TURN 再備援＋
 *                                STUN）與 Peer 建構選項（自架 signaling）
 *   makeRoomCode(len)            房間碼（預設 6 碼，去易混淆字元）
 *   inviteUrl(publicUrl, code)   公開網址 + ?room=房間碼（QR/邀請共用）
 *   renderQR(el, url, size)      畫 QR；失敗回 false 並把網址寫進 el
 *   shareInvite(url,title,btn)   分享邀請連結（share→clipboard→prompt）
 *   connType(conn, cb)           直連/中繼偵測，cb("⚡ 直連"|"🔁 中繼…")
 *   showConnBadge(conn)          左下角直連/中繼徽章
 *   watchPeerReconnect(peer,fn)  broker 斷線自動 peer.reconnect()
 *   send(conn,msg)               安全送訊息（conn 未 open 就略過）
 *   diagnose(opts)               連線自我檢測（1.1.0）：依序測 broker/
 *                                STUN/TURN/WebRTC，onUpdate(results)
 *                                逐項回報 {id,label,state,detail,ms}
 *                                state: wait|run|ok|fail；回傳 Promise
 *   diagReport(results,meta)     檢測報告純文字（不含身分 token 全文）
 *   stagedError(stage)           分級錯誤 {stage,title,message}
 *                                stage: broker|direct|room|unknown
 *   createHost(opts)             開房（見下）→ handle
 *   joinRoom(opts)               加入房間（見下）→ handle
 *
 * createHost({
 *   prefix,                 // Peer id 前綴，如 "super-monopoly-"
 *   code, codeLength,       // 指定房間碼，或自動產生 codeLength 碼
 *   openTimeoutMs=12000,    // 註冊逾時（broker 沒回應）
 *   brokerRetries=3,        // broker 失敗自動重試（保留房間碼、退避）
 *   maxCodeRetries=6,       // 房間碼撞號（unavailable-id）換碼上限
 *   onCode(code),           // 房間碼確定/更換時（更新 QR 與畫面）
 *   onBuild(peer),          // 每次（重）建 Peer 時（同步遊戲舊變數）
 *   onOpen(code, peer),     // 房間註冊成功
 *   onConnection(conn),     // 手機連進來（座位邏輯由遊戲處理）
 *   onRetry({stage,attempt,max,code}),   // 自動重試中（更新狀態列）
 *   onStagedError({stage,title,message,error}),
 *   onDisconnected()        // broker 瞬斷（模組已自動 reconnect）
 * }) → { get peer(), get code(), get open(), restart(keepCode), destroy() }
 *
 * joinRoom({
 *   prefix, room,           // 房間碼（大小寫不拘）
 *   timeoutMs=10000,        // 單次加入逾時
 *   maxTimeoutRetries=3,    // 逾時自動重試次數（銷毀舊 Peer 重建）
 *   unavailableRetries=3,   // 房間還沒註冊好（peer-unavailable）重試
 *   unavailableDelayMs=2500,
 *   brokerRetries=0,        // broker 錯誤立即重試（不等逾時）；0=交給逾時
 *   directRetries=0,        // conn 協商錯誤立即重試；0=交給逾時
 *   reconnectRetries=8,     // 連上後斷線自動重連原座位；0=不自動
 *   reconnectDelayMs=1800,  // 數字或 function(attempt)->ms
 *   requireJoinedMessage,   // true：conn open 不算成功，等 handle.markJoined()
 *   onBuild(peer), onPeerOpen(peer), onOpen(conn,peer), onData(data),
 *   onClose(info),
 *   onRetry({stage,attempt,max,delayMs}),  // stage: timeout|room|broker|
 *                                          //        direct|disconnect
 *   onStagedError({stage,title,message,error}),
 *   onDisconnected()        // broker 瞬斷（模組已自動 reconnect）
 * }) → { get peer(), get conn(), get connected(), markJoined(),
 *        retryNow(), destroy() }
 *   onClose(info) 回傳 false 可阻止自動重連（手動離開/房間已滿）。
 *   身分 token 由遊戲自己保管（localStorage/hash），重連時原樣送出
 *   即可回原座位；token 衝突處理也在遊戲訊息層。
 * ===================================================================== */
(function (global) {
  "use strict";
  var MILK_NET_VERSION = "1.3.0";

  /* ICE：STUN 幫忙穿透 NAT 直連；直連失敗（對稱 NAT／行動網路 CGNAT／
     WiFi 裝置隔離）時改走 TURN 中繼。1.3.0（2026-12-27）：signaling 與
     TURN 改自架伺服器 milk-games.duckdns.org（Oracle VM，coturn＋
     PeerJS server），自架 TURN 第一順位，憑證為短效 HMAC、模組載入時
     非同步向 /turn-credentials 取得（來源檢查只允許遊戲站台），拿到後
     插入 ICE_SERVERS；fetch 失敗不凍結、沿用備援。專屬 Metered TURN
     降為備援（免費 20GB/月，到期 2027-01-10），PeerJS 官方 TURN 再
     備援。改中繼只改這裡，六個遊戲一起生效。 */
  var ICE_SERVERS = [
    { urls: "stun:stun.relay.metered.ca:80" },
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun.cloudflare.com:3478" },
    { urls: ["turn:global.relay.metered.ca:80",
             "turn:global.relay.metered.ca:80?transport=tcp",
             "turn:global.relay.metered.ca:443",
             "turns:global.relay.metered.ca:443?transport=tcp"],
      username: "e29700ca87078c511b6786ac", credential: "4LES3bXJuaGU+H1I" },
    { urls: ["turn:eu-0.turn.peerjs.com:3478", "turn:us-0.turn.peerjs.com:3478"],
      username: "peerjs", credential: "peerjsp" }
  ];
  var PEER_OPTS = {
    host: "milk-games.duckdns.org", port: 443, path: "/peerjs/",
    secure: true, key: "peerjs",
    config: { iceServers: ICE_SERVERS, sdpSemantics: "unified-plan" }
  };

  /* 自架 TURN 短效憑證：載入時非同步取得，成功後插入 ICE_SERVERS 的
     TURN 第一順位（STUN 之後、Metered 之前）。ICE_SERVERS 是同一陣列
     參照，PEER_OPTS.config.iceServers 會自動看到最新內容；開房/加入
     不等憑證，沒回來就先用備援 TURN。到期前自動刷新。 */
  var TURN_CRED_URL = "https://milk-games.duckdns.org/turn-credentials";
  var selfTurnEntry = null, turnCredPromise = null;
  function applyTurnCredentials(data) {
    if (!data || !data.username || !data.credential ||
        !data.urls || !data.urls.length) return false;
    var entry = { urls: data.urls, username: data.username,
      credential: data.credential };
    var idx = selfTurnEntry ? ICE_SERVERS.indexOf(selfTurnEntry) : -1;
    if (idx >= 0) ICE_SERVERS[idx] = entry;
    else {
      var insertAt = ICE_SERVERS.findIndex(function (x) {
        return String(x.urls).indexOf("turn") >= 0; });
      if (insertAt < 0) insertAt = ICE_SERVERS.length;
      ICE_SERVERS.splice(insertAt, 0, entry);
    }
    selfTurnEntry = entry;
    var ttl = Number(data.ttl) || 7200;
    setTimeout(function () { turnCredPromise = null; fetchTurnCredentials(); },
      Math.max(60000, (ttl - 600) * 1000));
    return true;
  }
  function fetchTurnCredentials() {
    if (turnCredPromise) return turnCredPromise;
    if (!global.fetch) { turnCredPromise = Promise.resolve(false);
      return turnCredPromise; }
    var ctrl = null, timer = null;
    try { ctrl = new AbortController();
      timer = setTimeout(function () { ctrl.abort(); }, 5000); } catch (e) {}
    turnCredPromise = global.fetch(TURN_CRED_URL,
        ctrl ? { signal: ctrl.signal } : undefined)
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json(); })
      .then(function (data) { return applyTurnCredentials(data); })
      .catch(function () { return false; })
      .then(function (ok) { clearTimeout(timer); return ok; });
    return turnCredPromise;
  }
  fetchTurnCredentials();
  var BROKER_ERRORS = { network: 1, "server-error": 1, "socket-error": 1, "socket-closed": 1 };

  function makeRoomCode(len) {
    var chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", out = "";
    len = len || 6;
    for (var i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
    return out;
  }
  function inviteUrl(publicUrl, code) {
    return publicUrl + "?room=" + encodeURIComponent(code);
  }
  function renderQR(el, url, size) {
    if (!el) return false;
    el.innerHTML = "";
    try {
      if (!global.QRCode) throw new Error("QRCode missing");
      new global.QRCode(el, { text: url, width: size || 260, height: size || 260,
        correctLevel: global.QRCode.CorrectLevel.M });
      return true;
    } catch (e) {
      el.textContent = url;
      return false;
    }
  }
  function shareInvite(url, title, btn) {
    var done = function (msg) {
      if (!btn) return;
      var old = btn.textContent; btn.textContent = msg;
      setTimeout(function () { btn.textContent = old; }, 2200);
    };
    var copy = function () {
      if (global.navigator && navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(
          function () { done("✅ 邀請連結已複製！"); },
          function () { global.prompt("複製這個邀請連結傳給朋友：", url); });
      } else global.prompt("複製這個邀請連結傳給朋友：", url);
    };
    if (global.navigator && navigator.share) {
      navigator.share({ title: title || "一起玩",
        text: "不在同一 WiFi 也能玩，點連結直接加入房間：", url: url })
        .then(function () { done("✅ 已分享邀請連結！"); })
        .catch(function (e) { if (!e || e.name !== "AbortError") copy(); });
    } else copy();
  }
  function connType(conn, cb, tries) {
    tries = tries || 0;
    try {
      var pc = conn && conn.peerConnection;
      if (!pc || !pc.getStats) {
        if (tries < 5) setTimeout(function () { connType(conn, cb, tries + 1); }, 1200);
        return;
      }
      pc.getStats().then(function (stats) {
        var pair = null, cands = {};
        stats.forEach(function (r) {
          if (r.type === "local-candidate" || r.type === "remote-candidate") cands[r.id] = r;
          if (r.type === "candidate-pair" && (r.selected || r.nominated) && r.state === "succeeded") pair = r;
        });
        if (!pair) stats.forEach(function (r) {
          if (r.type === "candidate-pair" && r.state === "succeeded" && r.bytesReceived > 0) pair = r;
        });
        var local = pair && cands[pair.localCandidateId];
        var remote = pair && cands[pair.remoteCandidateId];
        var type = (local && local.candidateType) || (remote && remote.candidateType) || "";
        if (type) cb(type === "relay" ? "🔁 中繼連線（跨網路）" : "⚡ 直連");
        else if (tries < 5) setTimeout(function () { connType(conn, cb, tries + 1); }, 1500);
      }).catch(function () {});
    } catch (e) {}
  }
  function showConnBadge(conn) {
    connType(conn, function (label) {
      var el = document.getElementById("connTypeBadge");
      if (!el) {
        el = document.createElement("div"); el.id = "connTypeBadge";
        el.style.cssText = "position:fixed;left:10px;bottom:10px;z-index:9999;background:rgba(20,16,48,.82);color:#fff;font-size:12px;font-weight:800;padding:5px 10px;border-radius:999px;pointer-events:none";
        document.body.appendChild(el);
      }
      el.textContent = label;
    });
  }
  function watchPeerReconnect(peer, onStatus) {
    if (!peer || peer._milkNetWatch) return;
    peer._milkNetWatch = true;
    peer.on("disconnected", function () {
      if (onStatus) onStatus("⚠️ 與連線伺服器斷線，正在自動重連…");
      var n = 0, t = setInterval(function () {
        n++;
        try { if (peer.destroyed || peer.open) { clearInterval(t); return; } peer.reconnect(); } catch (e) {}
        if (n > 10) clearInterval(t);
      }, 2500);
      try { peer.reconnect(); } catch (e) {}
    });
  }
  function send(conn, msg) {
    try { if (conn && conn.open) conn.send(msg); } catch (e) {}
  }

  /* 分級錯誤：分清「連不上連線伺服器」與「伺服器通、和平板直連失敗」，
     不然玩家會去修錯的網路（2026-12-24 戰鬥陀螺實測教訓）。 */
  function stagedError(stage, error) {
    var map = {
      broker: { title: "連不上連線伺服器",
        message: "手機還沒連到連線伺服器（WiFi 擋住、VPN 或私人 DNS 常見）。關 VPN／私人 DNS，或把手機 WiFi 關掉改用行動數據再加入。" },
      direct: { title: "和平板連不上（直連失敗）",
        message: "連線伺服器是通的，是手機和平板之間通不了（同 WiFi 裝置隔離或頻段不同常見）。把手機 WiFi 關掉改用行動數據再加入，或切到跟平板同頻段、關 VPN。" },
      room: { title: "找不到這個房間",
        message: "代碼可能打錯，或平板還沒開房間。確認平板已開房間、房間碼正確後再按重新連線。" },
      unknown: { title: "連線失敗",
        message: "請確認網路後再試一次，或換 Chrome／Safari 開連結。" }
    };
    var m = map[stage] || map.unknown;
    return { stage: stage, title: m.title, message: m.message, error: error || null };
  }


  /* 連線自我檢測（1.1.0）：一支手機同 WiFi 加入不了、身分也排除後，
     逐段驗證是哪一段斷的：broker（連線伺服器）→ STUN（公開位址）
     → TURN（中繼）→ WebRTC 支援。結果給玩家截圖/複製回報。 */
  function iceGather(servers, policy, wantType, timeoutMs) {
    return new Promise(function (resolve) {
      var RTC = global.RTCPeerConnection || global.webkitRTCPeerConnection;
      if (!RTC) { resolve({ ok: false, detail: "瀏覽器沒有 RTCPeerConnection" }); return; }
      var pc, done = false, types = {};
      var finish = function (ok, detail) {
        if (done) return; done = true;
        try { pc && pc.close(); } catch (e) {}
        resolve({ ok: ok, detail: detail });
      };
      try {
        pc = new RTC({ iceServers: servers, iceTransportPolicy: policy || "all" });
        pc.createDataChannel("diag");
        pc.onicecandidate = function (e) {
          if (!e.candidate) {
            finish(!!types[wantType],
              types[wantType] ? "拿到 " + wantType + " 位址" :
              "收集完成但沒有 " + wantType + " 位址（只有 " +
              (Object.keys(types).join("/") || "無") + "）");
            return;
          }
          var m = / typ (\w+)/.exec(e.candidate.candidate || "");
          var t = m ? m[1] : (e.candidate.type || "?");
          types[t] = 1;
          if (t === wantType) finish(true, "拿到 " + wantType + " 位址");
        };
        pc.onicecandidateerror = function () {};
        pc.createOffer().then(function (o) { return pc.setLocalDescription(o); })
          .catch(function (e) { finish(false, "建立連線失敗：" + (e && e.message || e)); });
        setTimeout(function () {
          finish(!!types[wantType],
            types[wantType] ? "拿到 " + wantType + " 位址" :
            "逾時，沒有 " + wantType + " 位址（只有 " +
            (Object.keys(types).join("/") || "無") + "）");
        }, timeoutMs || 7000);
      } catch (e) { finish(false, "建立連線失敗：" + (e && e.message || e)); }
    });
  }
  function brokerTest(timeoutMs) {
    return new Promise(function (resolve) {
      if (!global.Peer) { resolve({ ok: false, detail: "PeerJS 元件未載入" }); return; }
      var done = false, p = null;
      var finish = function (ok, detail) {
        if (done) return; done = true;
        try { p && p.destroy(); } catch (e) {}
        resolve({ ok: ok, detail: detail });
      };
      try {
        p = new global.Peer(undefined, PEER_OPTS);
        p.on("open", function () { finish(true, "自架連線伺服器 milk-games.duckdns.org 連得上"); });
        p.on("error", function (err) {
          finish(false, "連線伺服器錯誤：" + (err && err.type || "unknown"));
        });
        setTimeout(function () { finish(false, "逾時，連線伺服器沒回應（可能被 WiFi/DNS 擋住）"); },
          timeoutMs || 8000);
      } catch (e) { finish(false, "建立連線失敗：" + (e && e.message || e)); }
    });
  }
  function diagnose(opts) {
    opts = opts || {};
    var stun = ICE_SERVERS.filter(function (x) {
      return String(x.urls).indexOf("stun:") >= 0; });
    var turn = ICE_SERVERS.filter(function (x) {
      return String(x.urls).indexOf("turn") >= 0; });
    var steps = [
      { id: "broker", label: "連線伺服器（broker）",
        run: function () { return brokerTest(opts.brokerTimeoutMs); } },
      { id: "stun", label: "STUN 公開位址",
        run: function () { return iceGather(stun, "all", "srflx", opts.iceTimeoutMs); } },
      { id: "turn", label: "TURN 中繼",
        run: function () {
          var wait = Promise.race([fetchTurnCredentials(),
            new Promise(function (r) { setTimeout(r, 3000); })]);
          return wait.then(function () {
            var servers = selfTurnEntry ? [selfTurnEntry] : turn;
            return iceGather(servers, "relay", "relay", opts.iceTimeoutMs);
          });
        } },
      { id: "webrtc", label: "瀏覽器 WebRTC 支援",
        run: function () {
          var RTC = global.RTCPeerConnection || global.webkitRTCPeerConnection;
          if (!RTC) return Promise.resolve({ ok: false,
            detail: "此瀏覽器不支援 WebRTC，請換 Chrome/Safari" });
          try {
            var pc = new RTC({ iceServers: [] });
            pc.createDataChannel("diag"); pc.close();
            return Promise.resolve({ ok: true, detail: "WebRTC 與 DataChannel 可用" });
          } catch (e) {
            return Promise.resolve({ ok: false,
              detail: "WebRTC 建立失敗：" + (e && e.message || e) });
          }
        } }
    ];
    var results = steps.map(function (st) {
      return { id: st.id, label: st.label, state: "wait", detail: "", ms: null };
    });
    var emit = function () { if (opts.onUpdate) opts.onUpdate(results.slice()); };
    emit();
    var chain = Promise.resolve();
    steps.forEach(function (st, i) {
      chain = chain.then(function () {
        results[i].state = "run"; emit();
        var t0 = Date.now();
        return st.run().then(function (r) {
          results[i].state = r.ok ? "ok" : "fail";
          results[i].detail = r.detail || "";
          results[i].ms = Date.now() - t0;
          emit();
        }, function (e) {
          results[i].state = "fail";
          results[i].detail = String(e && e.message || e);
          results[i].ms = Date.now() - t0;
          emit();
        });
      });
    });
    return chain.then(function () { return results; });
  }
  function diagReport(results, meta) {
    meta = meta || {};
    var lines = ["🩺 連線自我檢測報告（milk-net " + MILK_NET_VERSION + "）"];
    if (meta.game) lines.push("遊戲：" + meta.game);
    lines.push("時間：" + new Date().toLocaleString("zh-TW"));
    (results || []).forEach(function (r) {
      var mark = r.state === "ok" ? "✅" : r.state === "fail" ? "❌" : "⏳";
      lines.push(mark + " " + r.label + "：" + (r.detail || r.state) +
        (r.ms != null ? "（" + r.ms + "ms）" : ""));
    });
    try {
      lines.push("網路：" + (navigator.onLine ? "在線" : "離線") +
        (navigator.connection && navigator.connection.effectiveType ?
          " / " + navigator.connection.effectiveType : ""));
      lines.push("瀏覽器：" + navigator.userAgent);
    } catch (e) {}
    return lines.join("\n");
  }

  function createHost(opts) {
    opts = opts || {};
    var prefix = opts.prefix || "";
    var codeLength = opts.codeLength || 6;
    var openTimeoutMs = opts.openTimeoutMs || 12000;
    var brokerRetries = opts.brokerRetries == null ? 3 : opts.brokerRetries;
    var maxCodeRetries = opts.maxCodeRetries == null ? 6 : opts.maxCodeRetries;
    var code = opts.code || makeRoomCode(codeLength);
    var peer = null, open = false, destroyed = false;
    var brokerAttempts = 0, codeAttempts = 0, timer = null, retryTimer = null;

    function clearTimers() { clearTimeout(timer); clearTimeout(retryTimer); timer = retryTimer = null; }
    function failBroker(err) {
      if (destroyed || open) return;
      clearTimeout(timer);
      if (brokerAttempts < brokerRetries) {
        brokerAttempts++;
        if (opts.onRetry) opts.onRetry({ stage: "broker", attempt: brokerAttempts,
          max: brokerRetries, code: code });
        retryTimer = setTimeout(function () { if (!destroyed) build(); },
          2000 * brokerAttempts);
        return;
      }
      if (opts.onStagedError) opts.onStagedError(stagedError("broker", err));
    }
    function build() {
      if (destroyed) return;
      if (peer) { try { peer.destroy(); } catch (e) {} }
      open = false;
      if (opts.onCode) opts.onCode(code);
      var p = new global.Peer(prefix + code.toLowerCase(), PEER_OPTS);
      peer = p;
      if (opts.onBuild) opts.onBuild(p);
      watchPeerReconnect(p, opts.onDisconnected &&
        function () { opts.onDisconnected(); });
      clearTimeout(timer);
      timer = setTimeout(function () {
        if (!destroyed && peer === p && !open) failBroker(null);
      }, openTimeoutMs);
      p.on("open", function () {
        if (peer !== p) return;
        open = true; brokerAttempts = 0; clearTimeout(timer);
        if (opts.onOpen) opts.onOpen(code, p);
      });
      p.on("connection", function (conn) {
        if (peer === p && opts.onConnection) opts.onConnection(conn);
      });
      p.on("error", function (err) {
        if (peer !== p || destroyed) return;
        if (err && err.type === "unavailable-id") {
          if (codeAttempts < maxCodeRetries) {
            codeAttempts++;
            code = makeRoomCode(codeLength);
            build();
          } else if (opts.onStagedError) opts.onStagedError(stagedError("unknown", err));
          return;
        }
        if (err && BROKER_ERRORS[err.type]) {
          if (open) return; /* 已註冊後的瞬斷交給 watchPeerReconnect */
          failBroker(err);
          return;
        }
        if (!open && opts.onStagedError) opts.onStagedError(stagedError("unknown", err));
      });
    }
    build();
    return {
      get peer() { return peer; },
      get code() { return code; },
      get open() { return open; },
      restart: function (keepCode) {
        destroyed = false; brokerAttempts = 0; codeAttempts = 0;
        if (!keepCode) code = makeRoomCode(codeLength);
        clearTimers(); build();
      },
      destroy: function () {
        destroyed = true; clearTimers();
        if (peer) { try { peer.destroy(); } catch (e) {} peer = null; }
        open = false;
      }
    };
  }

  function joinRoom(opts) {
    opts = opts || {};
    var prefix = opts.prefix || "";
    var room = String(opts.room || "").trim().toUpperCase();
    var timeoutMs = opts.timeoutMs || 10000;
    var maxTimeoutRetries = opts.maxTimeoutRetries == null ? 3 : opts.maxTimeoutRetries;
    var unavailableRetries = opts.unavailableRetries == null ? 3 : opts.unavailableRetries;
    var unavailableDelayMs = opts.unavailableDelayMs || 2500;
    var brokerRetries = opts.brokerRetries || 0;
    var directRetries = opts.directRetries || 0;
    var reconnectRetries = opts.reconnectRetries == null ? 8 : opts.reconnectRetries;
    var peer = null, conn = null, destroyed = false;
    var peerOpened = false, connOpened = false, joined = false;
    var counts = { timeout: 0, room: 0, broker: 0, direct: 0, disconnect: 0 };
    var timer = null, retryTimer = null;

    function clearTimers() { clearTimeout(timer); clearTimeout(retryTimer); timer = retryTimer = null; }
    function schedule(stage, attempt, max, delay) {
      clearTimers();
      if (opts.onRetry) opts.onRetry({ stage: stage, attempt: attempt, max: max, delayMs: delay });
      retryTimer = setTimeout(function () { if (!destroyed) build(); }, delay);
    }
    function fail(stage, err) {
      clearTimers();
      if (opts.onStagedError) opts.onStagedError(stagedError(stage, err));
    }
    function onTimeout() {
      if (destroyed || joined) return;
      var stage = peerOpened ? "direct" : "broker";
      if (counts.timeout < maxTimeoutRetries) {
        counts.timeout++;
        schedule("timeout", counts.timeout, maxTimeoutRetries, 0);
      } else fail(stage, null);
    }
    function build() {
      if (destroyed) return;
      clearTimers();
      if (peer) { try { peer.destroy(); } catch (e) {} }
      peerOpened = false; connOpened = false; joined = false; conn = null;
      var p = new global.Peer(undefined, PEER_OPTS);
      peer = p;
      if (opts.onBuild) opts.onBuild(p);
      watchPeerReconnect(p, opts.onDisconnected &&
        function () { opts.onDisconnected(); });
      timer = setTimeout(onTimeout, timeoutMs);
      p.on("open", function () {
        if (peer !== p || destroyed) return;
        peerOpened = true;
        if (opts.onPeerOpen) opts.onPeerOpen(p);
        var c = p.connect(prefix + room.toLowerCase(), { reliable: true });
        conn = c;
        c.on("open", function () {
          if (conn !== c || destroyed) return;
          connOpened = true;
          counts.disconnect = 0;
          if (!opts.requireJoinedMessage) { joined = true; clearTimeout(timer); }
          if (opts.onOpen) opts.onOpen(c, p);
        });
        c.on("data", function (data) {
          if (conn === c && opts.onData) opts.onData(data);
        });
        c.on("close", function () {
          if (conn !== c || destroyed) return;
          var wasJoined = joined || connOpened;
          connOpened = false; joined = false;
          if (!wasJoined) return; /* 還沒連上就關：交給逾時/錯誤處理 */
          var info = { attempt: counts.disconnect + 1, max: reconnectRetries };
          var verdict = opts.onClose ? opts.onClose(info) : undefined;
          if (verdict === false) { clearTimers(); return; }
          if (counts.disconnect < reconnectRetries) {
            counts.disconnect++;
            var delay = typeof opts.reconnectDelayMs === "function"
              ? opts.reconnectDelayMs(counts.disconnect)
              : (opts.reconnectDelayMs || 1800);
            schedule("disconnect", counts.disconnect, reconnectRetries, delay);
          } else fail("direct", null);
        });
        c.on("error", function (err) {
          if (conn !== c || destroyed || connOpened) return;
          if (counts.direct < directRetries) {
            counts.direct++;
            schedule("direct", counts.direct, directRetries, 1500);
          }
          /* directRetries=0：不搶先報錯，等逾時分級（舊行為） */
        });
      });
      p.on("error", function (err) {
        if (peer !== p || destroyed || joined) return;
        if (err && err.type === "peer-unavailable") {
          if (counts.room < unavailableRetries) {
            counts.room++;
            schedule("room", counts.room, unavailableRetries, unavailableDelayMs);
          } else fail("room", err);
          return;
        }
        if (err && BROKER_ERRORS[err.type]) {
          if (peerOpened) return; /* 已連上伺服器後的瞬斷交給 reconnect */
          if (counts.broker < brokerRetries) {
            counts.broker++;
            schedule("broker", counts.broker, brokerRetries,
              2000 * counts.broker);
          }
          /* brokerRetries=0：等逾時分級（舊行為） */
          return;
        }
        fail("unknown", err);
      });
    }
    build();
    return {
      get peer() { return peer; },
      get conn() { return conn; },
      get connected() { return connOpened; },
      markJoined: function () {
        joined = true; counts.timeout = 0; counts.room = 0;
        counts.broker = 0; counts.direct = 0;
        clearTimeout(timer);
      },
      retryNow: function () {
        destroyed = false;
        counts = { timeout: 0, room: 0, broker: 0, direct: 0, disconnect: 0 };
        build();
      },
      destroy: function () {
        destroyed = true; clearTimers();
        if (peer) { try { peer.destroy(); } catch (e) {} peer = null; }
        conn = null; connOpened = false; joined = false;
      }
    };
  }

  global.MilkNet = {
    VERSION: MILK_NET_VERSION,
    MILK_NET_VERSION: MILK_NET_VERSION,
    ICE_SERVERS: ICE_SERVERS,
    PEER_OPTS: PEER_OPTS,
    makeRoomCode: makeRoomCode,
    inviteUrl: inviteUrl,
    renderQR: renderQR,
    shareInvite: shareInvite,
    connType: connType,
    showConnBadge: showConnBadge,
    watchPeerReconnect: watchPeerReconnect,
    send: send,
    stagedError: stagedError,
    diagnose: diagnose,
    diagReport: diagReport,
    createHost: createHost,
    joinRoom: joinRoom
  };
})(window);
