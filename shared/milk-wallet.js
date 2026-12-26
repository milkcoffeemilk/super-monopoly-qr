/* =====================================================================
 * milk-wallet.js — 掃碼遊戲共用金幣錢包模組（單一真相來源）
 * 版本：改版時同步 bump MILK_WALLET_VERSION 與各遊戲 <script src="...?v=">
 *
 * 所有遊戲同網域（milkcoffeemilk.github.io）共用 localStorage 錢包；
 * 手機控制器是別台裝置，不共享錢包，host 畫面的錢包為準。
 * 載入方式：遊戲本體 script 之前
 *   <script src="shared/milk-wallet.js?v=1.0.0"></script>
 * 模組載入失敗時各遊戲以安全 fallback（預設值/no-op）繼續運作，
 * 不得凍結；發幣時機/金額/結算防重複/postMessage 協議仍由各遊戲負責，
 * 本模組只管錢包讀寫、每日上限、魔力等級、永久升級存取。
 *
 * 存檔格式（與抽模組前完全相同，舊存檔直接相容）：
 *   milkGamesCoinWalletV1  {balance,lifetimeEarned,lifetimeSpent,
 *                           ledger:[{t,delta,game,reason}]}（最新 50 筆）
 *   textMagicCoinDailyV1   {date:"YYYY-MM-DD",earned}（每日上限 500，
 *                           歷史命名勿改名，以免上限重置）
 *   milkGamesUpgradesV1    {upgradeId:true,...}（舊格式陣列亦可讀）
 *
 * API 一覽（window.MilkWallet）：
 *   VERSION / MILK_WALLET_VERSION  版本字串
 *   WALLET_KEY / DAILY_KEY / UPGRADES_KEY  localStorage key
 *   DAILY_CAP=500 / LEDGER_MAX=50  每日賺幣上限 / ledger 保留筆數
 *   MAGIC_LEVELS            魔力等級門檻（lifetimeEarned）
 *   num(v)                  非負整數正規化（金額一律先過這關）
 *   emptyWallet()           空錢包 {balance:0,...,ledger:[]}
 *   normalize(w)            錢包正規化（損壞/缺欄位/負數一律修回合法值）
 *   load()                  讀錢包（損壞 JSON 重置並寫回空錢包）
 *   save(w)                 正規化後寫入，回傳正規化後的錢包
 *   balance()               目前餘額
 *   earn(amount, opts)      發幣，回傳實際入帳明細（見下）
 *   spend(amount, opts)     花幣，餘額不足回 false 且不動帳
 *   today()                 本地日期字串 "YYYY-MM-DD"
 *   dailyLoad()             今日已賺 {date,earned}（跨日自動歸零）
 *   dailySave(d)            寫入每日計數
 *   dailyEarned()           今日已賺金幣數
 *   dailyRemaining()        今日還可賺金幣數
 *   levelInfo(lifetime?)    魔力等級與進度（見下）；省略參數讀錢包
 *   upgradesOwned()         永久升級擁有表 {id:true}
 *   hasUpgrade(id)          是否擁有某永久升級
 *   saveUpgrades(owned)     寫入永久升級擁有表
 *
 * earn(amount, {game, reason, defaultReason, dailyCap})
 *   game          ledger 的 game 欄位（"text-magic"|"monopoly"，預設
 *                 "monopoly"；其他值正規化時歸為 "monopoly"）
 *   reason        ledger 原因（截 120 字）；省略用 defaultReason，
 *                 再省略用「金幣獎勵」
 *   dailyCap      預設 true：受每日上限 500 截斷，只發剩餘額度。
 *                 false：不計每日上限（大富翁繞圈充能/同格獎勵等
 *                 母體內部發幣比照抽模組前行為）
 *   → {requested, awarded, capped, balance, dailyEarned, dailyRemaining,
 *      levelBefore, levelAfter}
 *     awarded 為實際入帳；capped 表示被每日上限截斷。
 *
 * spend(amount, {game, reason, defaultReason}) → true/false
 *   成功時 balance 扣款、lifetimeSpent 累加、ledger 記負 delta。
 *
 * levelInfo(lifetime?) → {level, earned, cur, next, toNext, progress,
 *                         powerPct, lapBonus}
 *   魔力等級由 lifetimeEarned 決定、花幣不降級；門檻 MAGIC_LEVELS。
 *   powerPct=(Lv-1)*3（文字魔法召喚威力 +%）、lapBonus=20*Lv
 *   （大富翁每圈獎金 $）；next 為 null 表示已達最高等級。
 * ===================================================================== */
(function (global) {
  "use strict";
  var MILK_WALLET_VERSION = "1.0.0";
  var WALLET_KEY = "milkGamesCoinWalletV1";
  var DAILY_KEY = "textMagicCoinDailyV1";
  var UPGRADES_KEY = "milkGamesUpgradesV1";
  var DAILY_CAP = 500;
  var LEDGER_MAX = 50;
  var MAGIC_LEVELS = [0, 100, 250, 500, 900, 1500, 2400, 3600, 5200, 7500];

  function num(v) {
    v = Math.floor(Number(v));
    return isFinite(v) && v > 0 ? v : 0;
  }
  function emptyWallet() {
    return { balance: 0, lifetimeEarned: 0, lifetimeSpent: 0, ledger: [] };
  }
  /* 正規化：欄位缺失/型別錯誤/負數修回 0；ledger 只留合法筆
     （t/delta 為有限數字、delta 非 0），game 非 "text-magic" 一律
     歸 "monopoly"（保留舊筆不丟棄），reason 截 120 字，留最新 50 筆。 */
  function normalize(w) {
    if (!w || typeof w !== "object" || Array.isArray(w)) w = {};
    var ledger = Array.isArray(w.ledger) ? w.ledger.filter(function (e) {
      return e && typeof e === "object" && isFinite(Number(e.t)) &&
        isFinite(Number(e.delta)) && Number(e.delta) !== 0;
    }).map(function (e) {
      return { t: Number(e.t), delta: Math.trunc(Number(e.delta)),
        game: (e.game === "text-magic" ? "text-magic" : "monopoly"),
        reason: String(e.reason || "").slice(0, 120) };
    }).slice(-LEDGER_MAX) : [];
    return { balance: num(w.balance), lifetimeEarned: num(w.lifetimeEarned),
      lifetimeSpent: num(w.lifetimeSpent), ledger: ledger };
  }
  function load() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(WALLET_KEY) || "null"); }
    catch (e) { raw = null; }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      var empty = emptyWallet();
      try { localStorage.setItem(WALLET_KEY, JSON.stringify(empty)); } catch (e) {}
      return empty;
    }
    return normalize(raw);
  }
  function save(w) {
    w = normalize(w);
    try { localStorage.setItem(WALLET_KEY, JSON.stringify(w)); } catch (e) {}
    return w;
  }
  function balance() { return load().balance; }

  function today() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") +
      "-" + String(d.getDate()).padStart(2, "0");
  }
  function dailyLoad() {
    var t = today(), raw = null;
    try { raw = JSON.parse(localStorage.getItem(DAILY_KEY) || "null"); } catch (e) {}
    if (!raw || typeof raw !== "object" || raw.date !== t)
      return { date: t, earned: 0 };
    return { date: t, earned: Math.min(DAILY_CAP, num(raw.earned)) };
  }
  function dailySave(d) {
    try { localStorage.setItem(DAILY_KEY, JSON.stringify(d)); } catch (e) {}
  }
  function dailyEarned() { return dailyLoad().earned; }
  function dailyRemaining() {
    return Math.max(0, DAILY_CAP - dailyLoad().earned);
  }

  function levelInfo(lifetime) {
    var earned = (lifetime == null) ? load().lifetimeEarned : num(lifetime);
    var lv = 1;
    for (var i = 0; i < MAGIC_LEVELS.length; i++)
      if (earned >= MAGIC_LEVELS[i]) lv = i + 1;
    var cur = MAGIC_LEVELS[lv - 1],
        next = (lv < MAGIC_LEVELS.length) ? MAGIC_LEVELS[lv] : null;
    return { level: lv, earned: earned, cur: cur, next: next,
      toNext: next == null ? 0 : next - earned,
      progress: next == null ? 1 :
        Math.max(0, Math.min(1, (earned - cur) / (next - cur))),
      powerPct: (lv - 1) * 3, lapBonus: 20 * lv };
  }

  function earn(amount, opts) {
    opts = opts || {};
    amount = num(amount);
    var useCap = opts.dailyCap !== false;
    var daily = dailyLoad();
    var awarded = useCap ?
      Math.min(amount, Math.max(0, DAILY_CAP - daily.earned)) : amount;
    var w = load();
    var levelBefore = levelInfo(w.lifetimeEarned).level;
    if (awarded > 0) {
      w.balance += awarded;
      w.lifetimeEarned += awarded;
      w.ledger.push({ t: Date.now(), delta: awarded,
        game: (opts.game === "text-magic" ? "text-magic" : "monopoly"),
        reason: String(opts.reason || opts.defaultReason || "金幣獎勵").slice(0, 120) });
      w = save(w);
      if (useCap) {
        daily.earned += awarded;
        dailySave(daily);
      }
    }
    return { requested: amount, awarded: awarded, capped: awarded < amount,
      balance: w.balance, dailyEarned: daily.earned,
      dailyRemaining: Math.max(0, DAILY_CAP - daily.earned),
      levelBefore: levelBefore,
      levelAfter: levelInfo(w.lifetimeEarned).level };
  }

  function spend(amount, opts) {
    opts = opts || {};
    amount = num(amount);
    if (!amount) return false;
    var w = load();
    if (w.balance < amount) return false;
    w.balance -= amount;
    w.lifetimeSpent += amount;
    w.ledger.push({ t: Date.now(), delta: -amount,
      game: (opts.game === "text-magic" ? "text-magic" : "monopoly"),
      reason: String(opts.reason || opts.defaultReason || "金幣消費").slice(0, 120) });
    save(w);
    return true;
  }

  function upgradesOwned() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(UPGRADES_KEY) || "null"); }
    catch (e) {}
    var out = {};
    if (Array.isArray(raw)) raw.forEach(function (id) { out[id] = true; });
    else if (raw && typeof raw === "object")
      Object.keys(raw).forEach(function (k) { if (raw[k]) out[k] = true; });
    return out;
  }
  function hasUpgrade(id) { return !!upgradesOwned()[id]; }
  function saveUpgrades(owned) {
    try { localStorage.setItem(UPGRADES_KEY, JSON.stringify(owned)); }
    catch (e) {}
  }

  global.MilkWallet = {
    VERSION: MILK_WALLET_VERSION,
    MILK_WALLET_VERSION: MILK_WALLET_VERSION,
    WALLET_KEY: WALLET_KEY,
    DAILY_KEY: DAILY_KEY,
    UPGRADES_KEY: UPGRADES_KEY,
    DAILY_CAP: DAILY_CAP,
    LEDGER_MAX: LEDGER_MAX,
    MAGIC_LEVELS: MAGIC_LEVELS,
    num: num,
    emptyWallet: emptyWallet,
    normalize: normalize,
    load: load,
    save: save,
    balance: balance,
    earn: earn,
    spend: spend,
    today: today,
    dailyLoad: dailyLoad,
    dailySave: dailySave,
    dailyEarned: dailyEarned,
    dailyRemaining: dailyRemaining,
    levelInfo: levelInfo,
    upgradesOwned: upgradesOwned,
    hasUpgrade: hasUpgrade,
    saveUpgrades: saveUpgrades
  };
})(window);
