/* milk-char.js 1.6.0 — 共用立體人物模組（2026-12-29 本地完成待部署）
   使用者定案：所有小遊戲人物抽成同一份共用 function、從同一人物選單挑、
   人物要有立體感（不要平面 emoji）、不要整齊得像圓筒——要活潑：
   每位角色有專屬體型/不對稱姿勢/情緒臉/招牌動作，idle 呼吸律動並
   週期輪播招牌動作；選角選單最上方大預覽（動態動作＋情緒＋能力條）。
   1.6.0：picker/mountButton 支援 onlyIds 過濾（物理競技場只留 12 生肖，
   其他遊戲不受影響、LIST 不刪角色）＋noStore/current 自訂存檔；
   十二生肖代表色校正（原圖 sprite 風格/造型不變，只做飽和/對比/微色相
   校正＋選單卡底色/描邊/名字色，每隻一代表色好分辨）。
   1.5.0：十二生肖改用使用者原圖 sprite（使用者定：要原圖風格、不要程序模仿）——
   生肖 11 位八狀態＋咕咕冒險者四格由 shared/milk-zodiac.js（§1.9，懶載入）
   提供原圖切圖去背 sprite，draw/preview/svg 優先畫 sprite（移動用蓄勢格
   ＋bobbing/傾斜/翻面、跳躍 squash、picker 點圖循環＝原圖八格）；
   資料檔未載入/失敗退回下方程序繪圖、不凍結。其他 24 位維持程序繪圖。
   1.4.0：生肖冒險者系列（使用者陸續提供八狀態圖）：鼠/牛/虎/兔/龍/蛇/馬/羊/猴/狗/豬（雞由咕咕冒險者代表，十二生肖齊）
   冒險者（紅領巾＋腰帶側包統一冒險裝），情緒系統擴充八狀態——思考/疑惑、
   發呆/睡意、獲得寶物、暈眩/戰敗、挑釁/鬼臉、愛心/感謝、拜託/求求你、
   蓄勢待發（EMOTIONS 8→16，picker 點圖循環含新狀態）；冒險者演完整姿勢
   ＋道具（樹樁/寶箱/白旗/愛心/火焰），其他角色有通用臉＋符號版。
   1.3.0：新增「咕咕冒險者」（使用者提供雞冒險者四格情緒圖）：黃橙羽毛、
   紅雞冠肉垂、棕圍巾、斜背帶＋腰帶小包、橙紅尾羽；招牌動作持盾衝鋒，
   情緒姿勢對應圖面——開心歡呼雙翼舉起＋星星、憤怒握拳鼻孔噴氣、
   驚訝張翅跳起（總數 25，舊 24 位 id/順序不變）。
   1.2.0：新增 8 隻動物角色（咕咕雞/松鼠小果/小貓/小狗/小兔子/小熊/
   小狐狸/小豬仔，kind:"animal"＋species，總數 24，舊 16 位 id 不變），
   每隻有專屬體型/情緒臉/招牌動作，draw/svg/preview 同 API 支援；
   picker 大預覽點圖循環切換展示（招牌動作→開心→憤怒→驚訝→得意→
   害羞→俏皮→專注→平靜），標籤同步，換角重置；pose.emotion 覆寫
   對所有角色（含動物）真的換臉，pose.action:"none" 只呼吸不演招牌。
   API（window.MilkChar）：
     VERSION / LIST（36 位原創角色 {id,name,skin,hair,hairStyle,shirt,pants,acc,icon,
        kind?:"animal",species?,emotion,emotionLabel,move,moveName,trait,
        stats{spd,pow,jump,special:1..5},build{h,w,head},
        stance{lean,armL,armR,legL,legR,headTilt}}）/ EMOTIONS（可切換情緒清單）
     byId(id) / isValid(id) / defaultFor(i) / info(id)（能力/情緒/招牌動作摘要）
     get(slot?) / set(id,slot?) / random(slot?)  選擇存 localStorage milkCharV1（slot 附加 _p2 等）
     draw(ctx,id,x,y,size,pose,opts)  canvas 偽3D：x,y=腳底中心，size=身高 px；
        pose {face:1|-1,walk:步伐循環相位,moving,run:0..1.7速度比(跑感幅度),
              jump,squash,armSwing,slide,alpha,
              emotion:覆寫情緒,action:true=連續招牌動作|動作名,t:秒(動畫時鐘),
              idle:false=關閉呼吸與自動招牌動作,amp:動作幅度}
        opts {shirt,pants,skin,hair,number,shadow:false,night:0..1,iso:true}
     preview(id,size,opts?) -> <canvas>（DOM 預覽，招牌動作定格＋投影）
     svg(id,color) -> 立體玩偶 SVG 字串（大富翁等 DOM 場合，含姿勢/情緒臉）
     picker(opts{title,current,slot,onPick,onlyIds,noStore}) 開人物選單：
        onlyIds 只列指定角色、noStore 不寫共用存檔（遊戲自管選擇）
     mountButton(el,opts{label,slot,onPick,onlyIds,noStore,current}) 換人物鈕
     ZODIAC_IDS（12 生肖順序）/ ZODIAC_COLORS（每隻代表色＋校正 filter）
   能力數值純展示（選角預覽用），不改各遊戲平衡；smash 戰鬥數值仍以其明星資料為準。
   模組缺失時各遊戲 guard window.MilkChar、退回原繪製，不凍結。 */
(function(global){
"use strict";
var VERSION="1.6.1",KEY="milkCharV1";
/* picker 點圖循環展示的情緒（招牌動作排最前，由 picker 組合） */
var EMOTIONS=[
 {key:"happy",label:"😊 開心"},{key:"angry",label:"😠 憤怒"},
 {key:"surprised",label:"😮 驚訝"},{key:"proud",label:"😏 得意"},
 {key:"shy",label:"🥺 害羞"},{key:"wink",label:"😉 俏皮"},
 {key:"focus",label:"🎯 專注"},{key:"calm",label:"😌 平靜"},
 /* 1.4.0 八狀態（生肖冒險者圖）：思考/睡意/寶物/暈眩/鬼臉/愛心/拜託/蓄勢 */
 {key:"think",label:"🤔 思考/疑惑"},{key:"sleepy",label:"😴 發呆/睡意"},
 {key:"treasure",label:"💎 獲得寶物"},{key:"dizzy",label:"😵 暈眩/戰敗"},
 {key:"tease",label:"😜 挑釁/鬼臉"},{key:"love",label:"🥰 愛心/感謝"},
 {key:"beg",label:"🙏 拜託/求求你"},{key:"ready",label:"🔥 蓄勢待發"}];
/* stance 角度單位 rad：arm/leg 0=自然下垂、負=往後、正=往前/舉起方向；
   lean=身體傾斜、headTilt=頭歪。每位刻意不對稱，打破圓筒感。 */
var LIST=[
 {id:"astro",name:"小太空人",icon:"🧑‍🚀",skin:"#ffd9b3",hair:"#263238",hairStyle:"helmet",shirt:"#e2e8f0",pants:"#94a3b8",acc:"backpack",
  emotion:"surprised",emotionLabel:"😮 好奇驚訝",move:"float",moveName:"🛰️ 太空漂浮",trait:"在低重力裡飄來飄去，跳得比誰都高。",
  stats:{spd:2,pow:2,jump:5,special:4},build:{h:0.96,w:1.12,head:1.08},stance:{lean:-0.05,armL:-0.9,armR:0.7,legL:-0.35,legR:0.45,headTilt:0.10}},
 {id:"ninja",name:"小忍者",icon:"🥷",skin:"#f2c79b",hair:"#1e293b",hairStyle:"ninja",shirt:"#334155",pants:"#1e293b",acc:"sword",
  emotion:"focus",emotionLabel:"🎯 專注",move:"stealth",moveName:"🌑 影遁蹲伏",trait:"腳步無聲，出手只在一瞬間。",
  stats:{spd:5,pow:3,jump:5,special:3},build:{h:1.02,w:0.88,head:0.94},stance:{lean:0.14,armL:-1.5,armR:1.1,legL:-0.55,legR:0.30,headTilt:-0.06}},
 {id:"cat",name:"貓耳少女",icon:"🐱",skin:"#ffe3c2",hair:"#e5639c",hairStyle:"catears",shirt:"#f9a8d4",pants:"#8e44ad",acc:"bow",
  emotion:"happy",emotionLabel:"😊 開心",move:"wave",moveName:"🐾 貓爪揮手",trait:"尾巴搖個不停，開心全寫在臉上。",
  stats:{spd:4,pow:2,jump:4,special:3},build:{h:0.94,w:0.92,head:1.14},stance:{lean:-0.07,armL:0.25,armR:2.6,legL:-0.18,legR:0.38,headTilt:0.14}},
 {id:"fox",name:"狐狸少年",icon:"🦊",skin:"#ffd9b3",hair:"#ea580c",hairStyle:"foxears",shirt:"#f97316",pants:"#7c2d12",acc:"none",
  emotion:"proud",emotionLabel:"😏 得意",move:"spin",moveName:"🦊 狐尾旋轉",trait:"大尾巴一甩，轉身比風還快。",
  stats:{spd:5,pow:2,jump:4,special:4},build:{h:1.0,w:0.90,head:1.02},stance:{lean:0.08,armL:-0.7,armR:0.35,legL:0.42,legR:-0.22,headTilt:-0.12}},
 {id:"panda",name:"熊貓武僧",icon:"🐼",skin:"#fff7ed",hair:"#111827",hairStyle:"pandaears",shirt:"#65a30d",pants:"#365314",acc:"none",
  emotion:"calm",emotionLabel:"😌 平靜沉穩",move:"bow",moveName:"🙏 合掌鞠躬",trait:"圓滾滾卻穩如泰山，力氣深不見底。",
  stats:{spd:2,pow:5,jump:2,special:4},build:{h:0.90,w:1.28,head:1.10},stance:{lean:0.02,armL:0.55,armR:0.55,legL:-0.30,legR:0.30,headTilt:0.05}},
 {id:"wizard",name:"小魔法師",icon:"🧙",skin:"#ffe3c2",hair:"#5a3a22",hairStyle:"wizard",shirt:"#7c3aed",pants:"#4c1d95",acc:"wand",
  emotion:"focus",emotionLabel:"🔮 專注施法",move:"cast",moveName:"✨ 魔法畫圈",trait:"魔杖畫個圈，星星就掉下來。",
  stats:{spd:2,pow:3,jump:3,special:5},build:{h:1.04,w:0.94,head:1.0},stance:{lean:-0.04,armL:-0.35,armR:1.9,legL:-0.25,legR:0.20,headTilt:-0.08}},
 {id:"knight",name:"小騎士",icon:"🛡️",skin:"#f2c79b",hair:"#d9a441",hairStyle:"crown",shirt:"#cbd5e1",pants:"#64748b",acc:"sword",
  emotion:"determined",emotionLabel:"😤 堅毅",move:"slash",moveName:"⚔️ 揮劍斬擊",trait:"站姿筆挺，劍一揮絕不退後。",
  stats:{spd:3,pow:5,jump:3,special:3},build:{h:1.08,w:1.05,head:0.96},stance:{lean:0.03,armL:-0.30,armR:2.2,legL:-0.38,legR:0.28,headTilt:0.0}},
 {id:"pirate",name:"小海盜",icon:"🏴‍☠️",skin:"#d99e6a",hair:"#111827",hairStyle:"pirate",shirt:"#0ea5e9",pants:"#713f12",acc:"none",
  emotion:"laugh",emotionLabel:"🤣 豪邁大笑",move:"laugh",moveName:"🏴‍☠️ 仰頭大笑",trait:"笑聲比海浪大，膽子比船還大。",
  stats:{spd:3,pow:4,jump:3,special:3},build:{h:1.0,w:1.10,head:1.0},stance:{lean:-0.10,armL:0.85,armR:0.85,legL:-0.45,legR:0.45,headTilt:-0.10}},
 {id:"robot",name:"機器人",icon:"🤖",skin:"#cbd5e1",hair:"#64748b",hairStyle:"antenna",shirt:"#94a3b8",pants:"#475569",acc:"none",
  emotion:"cool",emotionLabel:"🤖 冷靜",move:"beep",moveName:"📡 天線嗶嗶",trait:"動作一格一格，計算從不出錯。",
  stats:{spd:3,pow:4,jump:3,special:5},build:{h:1.06,w:1.08,head:1.05},stance:{lean:0.0,armL:-0.15,armR:0.15,legL:-0.15,legR:0.15,headTilt:0.06}},
 {id:"bunny",name:"兔兔拳手",icon:"🐰",skin:"#ffe3c2",hair:"#f472b6",hairStyle:"bunnyears",shirt:"#ec4899",pants:"#fbcfe8",acc:"gloves",
  emotion:"angry",emotionLabel:"😠 鬥志憤怒",move:"punch",moveName:"🥊 連續出拳",trait:"耳朵豎直，拳頭快到看不清。",
  stats:{spd:5,pow:4,jump:5,special:2},build:{h:0.98,w:0.92,head:1.06},stance:{lean:0.12,armL:1.2,armR:1.5,legL:-0.40,legR:0.35,headTilt:0.04}},
 {id:"chef",name:"小廚神",icon:"👨‍🍳",skin:"#ffd9b3",hair:"#263238",hairStyle:"chef",shirt:"#ffffff",pants:"#334155",acc:"none",
  emotion:"happy",emotionLabel:"😋 開心",move:"toss",moveName:"🍳 拋鍋翻炒",trait:"鍋子在手裡跳舞，香味先到場。",
  stats:{spd:3,pow:3,jump:2,special:4},build:{h:0.95,w:1.16,head:1.08},stance:{lean:0.06,armL:-0.5,armR:1.3,legL:-0.28,legR:0.18,headTilt:0.10}},
 {id:"skater",name:"滑板少年",icon:"🛹",skin:"#d99e6a",hair:"#06b6d4",hairStyle:"cap",shirt:"#06b6d4",pants:"#164e63",acc:"headphones",
  emotion:"proud",emotionLabel:"😎 得意",move:"glide",moveName:"🛹 滑行平衡",trait:"身體斜斜的，平衡感天生滿點。",
  stats:{spd:5,pow:2,jump:5,special:3},build:{h:1.05,w:0.86,head:0.95},stance:{lean:0.16,armL:-1.2,armR:1.2,legL:-0.5,legR:0.55,headTilt:-0.14}},
 {id:"penguin",name:"企鵝寶寶",icon:"🐧",skin:"#ffffff",hair:"#1e293b",hairStyle:"penguin",shirt:"#1e293b",pants:"#f59e0b",acc:"scarf",
  emotion:"shy",emotionLabel:"🥺 害羞",move:"waddle",moveName:"🐧 搖搖擺擺",trait:"短短的腳一步一搖，害羞又可愛。",
  stats:{spd:2,pow:2,jump:3,special:3},build:{h:0.84,w:1.18,head:1.16},stance:{lean:-0.03,armL:-0.55,armR:0.55,legL:-0.22,legR:0.22,headTilt:0.12}},
 {id:"dino",name:"恐龍寶寶",icon:"🦖",skin:"#bbf7d0",hair:"#16a34a",hairStyle:"dino",shirt:"#22c55e",pants:"#15803d",acc:"none",
  emotion:"angry",emotionLabel:"😡 奶兇憤怒",move:"stomp",moveName:"🦖 跺腳吼叫",trait:"個子小小，吼起來地都在震。",
  stats:{spd:3,pow:5,jump:3,special:3},build:{h:0.92,w:1.14,head:1.18},stance:{lean:0.10,armL:0.9,armR:0.7,legL:-0.42,legR:0.30,headTilt:-0.05}},
 {id:"hero",name:"小英雄",icon:"🦸",skin:"#ffd9b3",hair:"#111827",hairStyle:"spiky",shirt:"#2563eb",pants:"#dc2626",acc:"cape",
  emotion:"proud",emotionLabel:"🦸 自信",move:"hero",moveName:"💪 英雄登場",trait:"披風一揚，拳頭舉向天空。",
  stats:{spd:4,pow:5,jump:5,special:4},build:{h:1.10,w:1.02,head:0.94},stance:{lean:-0.02,armL:0.45,armR:2.9,legL:-0.35,legR:0.25,headTilt:-0.04}},
 {id:"witch",name:"南瓜女巫",icon:"🧙‍♀️",skin:"#ffe3c2",hair:"#9333ea",hairStyle:"witch",shirt:"#9333ea",pants:"#581c87",acc:"wand",
  emotion:"wink",emotionLabel:"😉 俏皮",move:"twirl",moveName:"🎃 旋轉施法",trait:"轉個圈眨個眼，魔法就生效了。",
  stats:{spd:3,pow:3,jump:4,special:5},build:{h:0.97,w:0.90,head:1.10},stance:{lean:-0.08,armL:-1.0,armR:2.0,legL:0.15,legR:-0.35,headTilt:0.16}},
 /* ===== 1.2.0 新增動物角色（kind:"animal"，skin=毛色 hair=深色部 shirt=肚皮 pants=腳掌） ===== */
 {id:"chicken",name:"咕咕雞",icon:"🐔",kind:"animal",species:"chicken",skin:"#fff7e0",hair:"#ef4444",hairStyle:"chicken",shirt:"#fde68a",pants:"#f59e0b",acc:"none",
  emotion:"happy",emotionLabel:"😊 開心咕咕",move:"peck",moveName:"🐔 低頭啄米",trait:"圓滾滾的身體配小翅膀，啄米速度快到出殘影。",
  stats:{spd:3,pow:2,jump:3,special:3},build:{h:0.84,w:1.06,head:0.96},stance:{lean:0.06,armL:-0.5,armR:0.5,legL:-0.20,legR:0.28,headTilt:0.10}},
 {id:"squirrel",name:"松鼠小果",icon:"🐿️",kind:"animal",species:"squirrel",skin:"#c2703d",hair:"#7c2d12",hairStyle:"squirrel",shirt:"#fde68a",pants:"#92400e",acc:"nut",
  emotion:"focus",emotionLabel:"🎯 專注啃果",move:"gnaw",moveName:"🥜 抱堅果啃",trait:"大尾巴比身體還蓬，堅果永遠抱在胸前。",
  stats:{spd:5,pow:2,jump:5,special:3},build:{h:0.88,w:0.94,head:1.04},stance:{lean:0.08,armL:0.9,armR:0.9,legL:-0.30,legR:0.24,headTilt:-0.08}},
 {id:"kitty",name:"小貓",icon:"🐱",kind:"animal",species:"cat",skin:"#cbd5e1",hair:"#64748b",hairStyle:"cat",shirt:"#ffffff",pants:"#94a3b8",acc:"none",
  emotion:"proud",emotionLabel:"😏 得意",move:"lick",moveName:"🐾 舔爪洗臉",trait:"坐姿優雅，舔爪洗臉是每日儀式。",
  stats:{spd:4,pow:2,jump:5,special:3},build:{h:0.86,w:0.96,head:1.10},stance:{lean:-0.04,armL:0.30,armR:1.15,legL:-0.26,legR:0.30,headTilt:0.12}},
 {id:"puppy",name:"小狗",icon:"🐶",kind:"animal",species:"dog",skin:"#e7b07a",hair:"#92400e",hairStyle:"dog",shirt:"#fff7ed",pants:"#b45309",acc:"none",
  emotion:"happy",emotionLabel:"😊 開心",move:"wag",moveName:"🐕 搖尾巴",trait:"尾巴搖成電風扇，開心藏都藏不住。",
  stats:{spd:4,pow:3,jump:3,special:3},build:{h:0.88,w:1.02,head:1.08},stance:{lean:0.05,armL:-0.35,armR:0.45,legL:-0.32,legR:0.26,headTilt:-0.10}},
 {id:"rabbit",name:"小兔子",icon:"🐰",kind:"animal",species:"rabbit",skin:"#ffffff",hair:"#f9a8d4",hairStyle:"rabbit",shirt:"#fce7f3",pants:"#f472b6",acc:"none",
  emotion:"shy",emotionLabel:"🥺 害羞",move:"hop",moveName:"🐇 蹦跳抖耳朵",trait:"長耳朵一抖一抖，蹦起來像顆棉花糖。",
  stats:{spd:5,pow:2,jump:5,special:3},build:{h:0.92,w:0.92,head:1.06},stance:{lean:0.03,armL:0.55,armR:0.75,legL:-0.24,legR:0.34,headTilt:0.09}},
 {id:"bear",name:"小熊",icon:"🐻",kind:"animal",species:"bear",skin:"#9a6a35",hair:"#6b4423",hairStyle:"bear",shirt:"#e8c39a",pants:"#6b4423",acc:"none",
  emotion:"calm",emotionLabel:"😌 平靜沉穩",move:"pawwave",moveName:"🐾 揮大掌",trait:"圓耳朵大肚皮，揮起掌來又憨又猛。",
  stats:{spd:2,pow:5,jump:2,special:3},build:{h:0.94,w:1.34,head:1.02},stance:{lean:0.02,armL:-0.45,armR:1.55,legL:-0.34,legR:0.30,headTilt:0.05}},
 {id:"foxy",name:"小狐狸",icon:"🦊",kind:"animal",species:"fox",skin:"#f97316",hair:"#c2410c",hairStyle:"fox",shirt:"#fff7ed",pants:"#7c2d12",acc:"none",
  emotion:"wink",emotionLabel:"😉 俏皮",move:"tailswish",moveName:"🦊 甩大尾巴",trait:"尖耳朵配大尾巴，甩起來像一團火焰。",
  stats:{spd:5,pow:2,jump:4,special:4},build:{h:0.90,w:0.94,head:1.02},stance:{lean:0.07,armL:-0.55,armR:0.40,legL:0.36,legR:-0.24,headTilt:-0.12}},
 {id:"piglet",name:"小豬仔",icon:"🐷",kind:"animal",species:"pig",skin:"#f9a8d4",hair:"#ec4899",hairStyle:"pig",shirt:"#fce7f3",pants:"#db2777",acc:"none",
  emotion:"laugh",emotionLabel:"🤣 豪邁大笑",move:"snuffle",moveName:"🐽 拱拱鼻子",trait:"捲尾巴配大鼻子，拱到寶物就哼哼笑。",
  stats:{spd:3,pow:3,jump:3,special:4},build:{h:0.85,w:1.22,head:1.08},stance:{lean:-0.03,armL:-0.40,armR:0.55,legL:-0.28,legR:0.32,headTilt:0.11}},
 /* ===== 1.3.0 新增：咕咕冒險者（使用者提供雞冒險者四格情緒圖，skin=黃橙羽毛
    hair=紅雞冠 shirt=奶油肚皮 pants=橙腳掌；招牌持盾、情緒姿勢照圖） ===== */
 {id:"chickknight",name:"咕咕冒險者",icon:"🐓",kind:"animal",species:"chickknight",
  skin:"#f6a93b",hair:"#e5322d",hairStyle:"chickknight",shirt:"#fff3d6",pants:"#d97706",acc:"shield",
  emotion:"determined",emotionLabel:"🛡️ 堅毅冒險",move:"shieldguard",moveName:"🛡️ 持盾衝鋒",
  trait:"圍巾一甩、盾牌一舉，咕咕叫著衝在最前面。",
  stats:{spd:3,pow:4,jump:4,special:4},build:{h:0.94,w:1.08,head:1.04},
  stance:{lean:0.07,armL:-1.15,armR:1.25,legL:-0.42,legR:0.38,headTilt:-0.05}} ,
 /* ===== 1.4.0 生肖冒險者（使用者八狀態圖，紅領巾＋腰帶側包，skin=毛色
    hair=深色部 shirt=肚皮 pants=腳掌；招牌=蓄勢待發系） ===== */
 {id:"mouseadv",name:"鼠鼠冒險者",icon:"🐭",kind:"animal",species:"mouseadv",
  skin:"#d99a4e",hair:"#8a5a2b",hairStyle:"mouseadv",shirt:"#fff3d6",pants:"#b45309",acc:"scarf",
  emotion:"ready",emotionLabel:"🔥 蓄勢待發",move:"slingshot",moveName:"🎯 彈弓蓄勢",
  trait:"大耳朵長尾巴，彈弓拉滿、眼睛發亮，跑起來比風還快。",
  stats:{spd:5,pow:2,jump:4,special:4},build:{h:0.90,w:0.96,head:1.06},
  stance:{lean:0.06,armL:-0.55,armR:0.85,legL:-0.34,legR:0.30,headTilt:-0.05}},
 {id:"cowadv",name:"小牛冒險者",icon:"🐮",kind:"animal",species:"cowadv",
  skin:"#f7ead2",hair:"#a9743f",hairStyle:"cowadv",shirt:"#fffaf0",pants:"#6b4423",acc:"scarf",
  emotion:"ready",emotionLabel:"🔥 蓄勢待發",move:"flamefist",moveName:"🔥 火焰握拳",
  trait:"奶油白配棕斑，粉鼻小角，拳頭握緊地面都在震。",
  stats:{spd:2,pow:5,jump:2,special:3},build:{h:0.94,w:1.18,head:1.04},
  stance:{lean:0.05,armL:-0.65,armR:0.75,legL:-0.38,legR:0.32,headTilt:-0.04}},
 {id:"tigeradv",name:"老虎冒險者",icon:"🐯",kind:"animal",species:"tigeradv",
  skin:"#f39c2c",hair:"#20242b",hairStyle:"tigeradv",shirt:"#fff7ed",pants:"#b45309",acc:"scarf",
  emotion:"ready",emotionLabel:"🔥 蓄勢待發",move:"flameroar",moveName:"🔥 火焰怒吼",
  trait:"橙黃黑條紋，怒吼一聲火焰跟著竄，力量速度都拉滿。",
  stats:{spd:5,pow:5,jump:4,special:3},build:{h:0.95,w:1.10,head:1.05},
  stance:{lean:0.09,armL:-0.70,armR:0.90,legL:-0.42,legR:0.34,headTilt:-0.06}},
 {id:"bunnyadv",name:"小兔冒險者",icon:"🐰",kind:"animal",species:"bunnyadv",
  skin:"#e3b77e",hair:"#c98d54",hairStyle:"bunnyadv",shirt:"#fff7ed",pants:"#a9743f",acc:"scarf",
  emotion:"ready",emotionLabel:"🔥 蓄勢待發",move:"flamekick",moveName:"🔥 蓄勢飛踢",
  trait:"奶茶色長耳朵，蹲下蓄力、一跳就飛過整片草原。",
  stats:{spd:5,pow:2,jump:5,special:3},build:{h:0.92,w:0.96,head:1.04},
  stance:{lean:0.05,armL:-0.50,armR:0.70,legL:-0.36,legR:0.30,headTilt:0.05}},
 {id:"dragonadv",name:"小龍冒險者",icon:"🐲",kind:"animal",species:"dragonadv",
  skin:"#f2b63c",hair:"#b45309",hairStyle:"dragonadv",shirt:"#fff3d6",pants:"#92400e",acc:"scarf",
  emotion:"ready",emotionLabel:"🔥 蓄勢待發",move:"flamebreath",moveName:"🔥 火焰蓄勢",
  trait:"金黃小龍翅膀一張，火焰在喉嚨裡打轉，隨時噴發。",
  stats:{spd:3,pow:4,jump:4,special:5},build:{h:0.94,w:1.06,head:1.04},
  stance:{lean:0.07,armL:-0.60,armR:0.85,legL:-0.38,legR:0.32,headTilt:-0.05}},
 {id:"snakeadv",name:"小蛇冒險者",icon:"🐍",kind:"animal",species:"snakeadv",
  skin:"#e8a33d",hair:"#92400e",hairStyle:"snakeadv",shirt:"#fff3d6",pants:"#b45309",acc:"scarf",
  emotion:"ready",emotionLabel:"🔥 蓄勢待發",move:"flamecoil",moveName:"🔥 火焰盤身",
  trait:"金黃盤身一圈圈，火焰繞著身體轉，彈射只在一瞬間。",
  stats:{spd:4,pow:3,jump:3,special:5},build:{h:0.92,w:1.10,head:1.02},
  stance:{lean:0.06,armL:-0.55,armR:0.80,legL:-0.30,legR:0.28,headTilt:-0.05}},
 {id:"horseadv",name:"小馬冒險者",icon:"🐴",kind:"animal",species:"horseadv",
  skin:"#e0aa63",hair:"#6b4423",hairStyle:"horseadv",shirt:"#fff7ed",pants:"#6b4423",acc:"scarf",
  emotion:"ready",emotionLabel:"🔥 蓄勢待發",move:"flamegallop",moveName:"🔥 火焰疾馳",
  trait:"棕鬃毛甩起來像火焰，四蹄一蹬就看不到車尾燈。",
  stats:{spd:5,pow:3,jump:4,special:3},build:{h:0.98,w:1.00,head:1.02},
  stance:{lean:0.08,armL:-0.60,armR:0.85,legL:-0.44,legR:0.36,headTilt:-0.05}},
 {id:"goatadv",name:"小羊冒險者",icon:"🐑",kind:"animal",species:"goatadv",
  skin:"#f3e3c2",hair:"#a9743f",hairStyle:"goatadv",shirt:"#fffaf0",pants:"#8a5a2b",acc:"scarf",
  emotion:"ready",emotionLabel:"🔥 蓄勢待發",move:"flamebutt",moveName:"🔥 蓄勢頭槌",
  trait:"奶油羊毛捲成雲朵，小彎角一低頭，衝撞比看起來兇。",
  stats:{spd:3,pow:4,jump:4,special:3},build:{h:0.92,w:1.14,head:1.04},
  stance:{lean:0.05,armL:-0.55,armR:0.75,legL:-0.36,legR:0.30,headTilt:0.04}},
 {id:"monkeyadv",name:"小猴冒險者",icon:"🐵",kind:"animal",species:"monkeyadv",
  skin:"#d99a4e",hair:"#8a5a2b",hairStyle:"monkeyadv",shirt:"#fff3d6",pants:"#92400e",acc:"scarf",
  emotion:"ready",emotionLabel:"🔥 蓄勢待發",move:"flameswing",moveName:"🔥 火焰盪躍",
  trait:"金棕毛配捲尾巴，盪來盪去，敏捷和跳躍都是一流。",
  stats:{spd:5,pow:3,jump:5,special:4},build:{h:0.93,w:0.98,head:1.05},
  stance:{lean:0.07,armL:-0.85,armR:0.95,legL:-0.40,legR:0.32,headTilt:-0.06}},
 {id:"dogadv",name:"小狗冒險者",icon:"🐶",kind:"animal",species:"dogadv",
  skin:"#e0aa63",hair:"#8a5a2b",hairStyle:"dogadv",shirt:"#fff7ed",pants:"#92400e",acc:"scarf",
  emotion:"ready",emotionLabel:"🔥 蓄勢待發",move:"flamedash",moveName:"🔥 火焰衝刺",
  trait:"黃棕垂耳蓬尾巴，忠誠又熱血，衝刺起來火焰跟著跑。",
  stats:{spd:4,pow:3,jump:4,special:3},build:{h:0.92,w:1.02,head:1.06},
  stance:{lean:0.07,armL:-0.60,armR:0.85,legL:-0.40,legR:0.32,headTilt:-0.06}},
 {id:"pigadv",name:"小豬冒險者",icon:"🐷",kind:"animal",species:"pigadv",
  skin:"#f6c39a",hair:"#d97706",hairStyle:"pigadv",shirt:"#ffe9d6",pants:"#b45309",acc:"scarf",
  emotion:"ready",emotionLabel:"🔥 蓄勢待發",move:"flamecharge",moveName:"🔥 火焰衝撞",
  trait:"粉豬鼻配捲尾巴，體力力量都滿格，衝起來誰都擋不住。",
  stats:{spd:2,pow:5,jump:2,special:4},build:{h:0.90,w:1.20,head:1.06},
  stance:{lean:0.06,armL:-0.60,armR:0.80,legL:-0.38,legR:0.32,headTilt:-0.04}}
];
function byId(id){for(var i=0;i<LIST.length;i++)if(LIST[i].id===id)return LIST[i];return LIST[0];}
function isValid(id){return LIST.some(function(c){return c.id===id;});}
function defaultFor(i){return LIST[((i%LIST.length)+LIST.length)%LIST.length].id;}
function info(id){var c=byId(id);return{id:c.id,name:c.name,icon:c.icon,
  kind:c.kind||"human",species:c.species||null,emotion:c.emotion,
  emotionLabel:c.emotionLabel,move:c.move,moveName:c.moveName,trait:c.trait,
  stats:{spd:c.stats.spd,pow:c.stats.pow,jump:c.stats.jump,special:c.stats.special}};}
function keyOf(slot){return slot?KEY+"_"+slot:KEY;}
function get(slot){try{var v=localStorage.getItem(keyOf(slot));if(isValid(v))return v;}catch(e){}
  return slot==="p2"?LIST[1].id:LIST[0].id;}
function set(id,slot){if(!isValid(id))id=LIST[0].id;
  try{localStorage.setItem(keyOf(slot),id);}catch(e){}return id;}
function random(slot){var id=LIST[Math.floor(Math.random()*LIST.length)].id;return set(id,slot);}
function shade(hex,f){ /* f>1 變亮 <1 變暗 */
  if(!/^#[0-9a-fA-F]{6}$/.test(hex||""))return hex||"#888";
  var n=parseInt(hex.slice(1),16),r=(n>>16)&255,g=(n>>8)&255,b=n&255;
  function a(v){return Math.max(0,Math.min(255,Math.round(f>1?v+(255-v)*(f-1):v*f)));}
  return "#"+[a(r),a(g),a(b)].map(function(v){return("0"+v.toString(16)).slice(-2);}).join("");
}
function hashId(id){var h=0;for(var i=0;i<id.length;i++)h=(h*31+id.charCodeAt(i))%997;return h/997;}
function rr(ctx,x,y,w,h,r){r=Math.min(r,w/2,h/2);ctx.beginPath();
  ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);
  ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
/* 立體方塊：正面＋右側面＋頂面三面明暗（偽3D 核心，背包等配件用） */
function box(ctx,x,y,w,h,depth,color){
  var d=depth;
  ctx.fillStyle=shade(color,0.55);
  ctx.beginPath();ctx.moveTo(x+w,y);ctx.lineTo(x+w+d,y-d*0.6);ctx.lineTo(x+w+d,y+h-d*0.6);ctx.lineTo(x+w,y+h);ctx.closePath();ctx.fill();
  ctx.fillStyle=shade(color,1.35);
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+d,y-d*0.6);ctx.lineTo(x+w+d,y-d*0.6);ctx.lineTo(x+w,y);ctx.closePath();ctx.fill();
  var g=ctx.createLinearGradient(x,y,x+w,y+h);
  g.addColorStop(0,shade(color,1.18));g.addColorStop(0.55,color);g.addColorStop(1,shade(color,0.78));
  ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
  ctx.strokeStyle="rgba(0,0,0,.28)";ctx.lineWidth=Math.max(1,w*0.03);ctx.strokeRect(x,y,w,h);
  ctx.fillStyle="rgba(255,255,255,.35)";ctx.fillRect(x+w*0.08,y+h*0.05,w*0.16,h*0.5);
}
/* 肢體：從關節 (x,y) 以角度 ang（0=下垂、正=往前/上舉）伸出 len 長的圓頭粗肢，
   漸層＋側面暗邊＋高光，末端回傳座標給手/腳/武器用。 */
function limb(ctx,x,y,len,w,ang,color,s){
  var ex=x+Math.sin(ang)*len,ey=y+Math.cos(ang)*len;
  ctx.save();ctx.translate(x,y);ctx.rotate(-ang);
  var g=ctx.createLinearGradient(-w/2,0,w/2,0);
  g.addColorStop(0,shade(color,1.22));g.addColorStop(0.55,color);g.addColorStop(1,shade(color,0.62));
  ctx.fillStyle=g;rr(ctx,-w/2,-w*0.32,w,len+w*0.32,w*0.48);ctx.fill();
  ctx.strokeStyle="rgba(0,0,0,.25)";ctx.lineWidth=Math.max(1,1.4*s);ctx.stroke();
  ctx.fillStyle="rgba(255,255,255,.30)";rr(ctx,-w*0.34,2*s,w*0.22,len*0.72,w*0.11);ctx.fill();
  ctx.restore();return{x:ex,y:ey};
}
function sparkle(ctx,x,y,r,color){ctx.save();ctx.translate(x,y);ctx.fillStyle=color;
  ctx.beginPath();for(var i=0;i<8;i++){var a=i*Math.PI/4,rad=i%2?r*0.38:r;
    var px=Math.cos(a)*rad,py=Math.sin(a)*rad;i?ctx.lineTo(px,py):ctx.moveTo(px,py);}
  ctx.closePath();ctx.fill();ctx.restore();}
/* 情緒臉：以頭中心為原點（呼叫端已 translate），臉朝右前方。
   眉/眼/嘴依情緒變化，附腮紅、怒筋、汗滴等符號。 */
function drawFace(ctx,emotion,s,skin,t){
  var ex1=1*s,ex2=13*s,ey=-1*s,my=10*s;
  ctx.lineCap="round";
  function brow(x,tilt,raise){ctx.strokeStyle="#3a2a1a";ctx.lineWidth=2.6*s;ctx.beginPath();
    ctx.moveTo(x-4.5*s,ey-8*s+raise+tilt);ctx.lineTo(x+4.5*s,ey-8*s+raise-tilt);ctx.stroke();}
  function eyeDot(x,big){ctx.fillStyle="#20242b";ctx.beginPath();
    ctx.ellipse(x,ey,big?3.4*s:2.6*s,big?4.6*s:3.8*s,0,0,7);ctx.fill();
    ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(x+1*s,ey-1.6*s,1.2*s,0,7);ctx.fill();}
  function eyeArc(x,flip){ctx.strokeStyle="#20242b";ctx.lineWidth=2.8*s;ctx.beginPath();
    ctx.arc(x,ey+1*s,3.6*s,flip?0.15*Math.PI:1.15*Math.PI,flip?0.85*Math.PI:1.85*Math.PI);ctx.stroke();}
  function eyeHalf(x){ctx.fillStyle="#20242b";ctx.beginPath();
    ctx.ellipse(x,ey+1*s,2.8*s,2.2*s,0,0,7);ctx.fill();
    ctx.strokeStyle="#20242b";ctx.lineWidth=2.4*s;ctx.beginPath();
    ctx.moveTo(x-4*s,ey-2.2*s);ctx.lineTo(x+4*s,ey-2.2*s);ctx.stroke();}
  function mouthSmile(big){ctx.strokeStyle="#a34d16";ctx.lineWidth=2.6*s;ctx.beginPath();
    ctx.arc(7*s,my-2*s,(big?6.5:5)*s,0.12*Math.PI,0.88*Math.PI);ctx.stroke();}
  function mouthOpen(w,h){ctx.fillStyle="#7c2d12";ctx.beginPath();
    ctx.ellipse(7*s,my+1*s,w*s,h*s,0,0,7);ctx.fill();
    ctx.fillStyle="#f87171";ctx.beginPath();ctx.ellipse(7*s,my+1*s+h*0.45*s,w*0.6*s,h*0.4*s,0,0,7);ctx.fill();}
  function blush(a){ctx.fillStyle="rgba(255,110,110,"+(a||0.55)+")";
    ctx.beginPath();ctx.ellipse(16.5*s,6*s,4.6*s,2.8*s,-0.2,0,7);ctx.fill();
    ctx.beginPath();ctx.ellipse(-5*s,6*s,3.6*s,2.4*s,0.2,0,7);ctx.fill();}
  if(emotion==="happy"){brow(ex1,0,-2*s);brow(ex2,0,-2*s);eyeArc(ex1);eyeArc(ex2);mouthOpen(3.8,2.9);blush();}
  else if(emotion==="laugh"){eyeArc(ex1);eyeArc(ex2);mouthOpen(6,5);blush(0.65);}
  else if(emotion==="angry"){brow(ex1,-3.4*s,1*s);brow(ex2,3.4*s,1*s);eyeDot(ex1);eyeDot(ex2);
    ctx.strokeStyle="#7c2d12";ctx.lineWidth=2.8*s;ctx.beginPath();
    ctx.arc(7*s,my+7*s,5*s,1.18*Math.PI,1.82*Math.PI);ctx.stroke();
    ctx.strokeStyle="#e11d48";ctx.lineWidth=2.2*s; /* 怒筋 */
    var vx=19*s,vy=-15*s+Math.sin(t*9)*0.8*s;
    [[-3,-3],[3,-3],[-3,3],[3,3]].forEach(function(q){ctx.beginPath();
      ctx.moveTo(vx,vy);ctx.quadraticCurveTo(vx+q[0]*1.6*s,vy+q[1]*0.4*s,vx+q[0]*1.6*s,vy+q[1]*1.6*s);ctx.stroke();});}
  else if(emotion==="determined"){brow(ex1,-2.4*s,0);brow(ex2,2.4*s,0);eyeDot(ex1);eyeDot(ex2);
    ctx.strokeStyle="#7c2d12";ctx.lineWidth=2.8*s;ctx.beginPath();
    ctx.moveTo(2.5*s,my+2*s);ctx.lineTo(11.5*s,my+2*s);ctx.stroke();}
  else if(emotion==="focus"){brow(ex1,-1.4*s,0.6*s);brow(ex2,1.4*s,0.6*s);eyeHalf(ex1);eyeHalf(ex2);
    ctx.strokeStyle="#a34d16";ctx.lineWidth=2.4*s;ctx.beginPath();
    ctx.moveTo(4*s,my+2*s);ctx.lineTo(10*s,my+2*s);ctx.stroke();}
  else if(emotion==="proud"){brow(ex1,1.2*s,-1.6*s);brow(ex2,-1.2*s,-1.6*s);eyeHalf(ex1);eyeHalf(ex2);
    ctx.strokeStyle="#a34d16";ctx.lineWidth=2.6*s;ctx.beginPath(); /* 歪嘴 smirk */
    ctx.moveTo(2*s,my+1*s);ctx.quadraticCurveTo(8*s,my+4.5*s,12.5*s,my-1.5*s);ctx.stroke();blush(0.35);}
  else if(emotion==="surprised"){brow(ex1,0,-4*s);brow(ex2,0,-4*s);eyeDot(ex1,true);eyeDot(ex2,true);
    mouthOpen(3,3.8);blush(0.4);
    ctx.fillStyle="#38bdf8";ctx.beginPath(); /* 汗滴 */
    ctx.ellipse(-13*s,-9*s+Math.sin(t*6)*1.2*s,2.4*s,3.6*s,0.3,0,7);ctx.fill();}
  else if(emotion==="shy"){brow(ex1,1.6*s,-1*s);brow(ex2,-1.6*s,-1*s);
    eyeArc(ex1,true);eyeArc(ex2,true);mouthSmile(false);blush(0.85);}
  else if(emotion==="wink"){brow(ex1,0,-2.6*s);brow(ex2,0,-0.6*s);eyeDot(ex1,true);eyeArc(ex2);
    ctx.strokeStyle="#a34d16";ctx.lineWidth=2.6*s;ctx.beginPath();
    ctx.arc(7*s,my-2*s,5.4*s,0.1*Math.PI,0.8*Math.PI);ctx.stroke();
    ctx.fillStyle="#f87171";ctx.beginPath();ctx.ellipse(11*s,my+3.4*s,2.2*s,3*s,0.4,0,7);ctx.fill();blush(0.6);}
  else if(emotion==="cool"){ /* 機器人 LED 眼 */
    ctx.fillStyle="#0f172a";rr(ctx,-6*s,ey-6*s,27*s,12*s,6*s);ctx.fill();
    var blink=(t%3.4)>3.25?0.15:1;
    ctx.fillStyle="#38bdf8";
    ctx.beginPath();ctx.ellipse(ex1+1*s,ey,2.6*s,3.4*s*blink,0,0,7);ctx.fill();
    ctx.beginPath();ctx.ellipse(ex2+1*s,ey,2.6*s,3.4*s*blink,0,0,7);ctx.fill();
    ctx.strokeStyle="#38bdf8";ctx.lineWidth=2.2*s;ctx.beginPath();
    ctx.moveTo(3*s,my+2*s);ctx.lineTo(11*s,my+2*s);ctx.stroke();}
  else if(emotion==="think"){brow(ex1,1.8*s,-2.6*s);brow(ex2,-0.6*s,-0.8*s);
    eyeDot(ex1);eyeDot(ex2);
    ctx.strokeStyle="#a34d16";ctx.lineWidth=2.5*s;ctx.beginPath();
    ctx.moveTo(4*s,my+3*s);ctx.quadraticCurveTo(8*s,my+1*s,11.5*s,my+3.4*s);ctx.stroke();}
  else if(emotion==="sleepy"){eyeArc(ex1,true);eyeArc(ex2,true);
    mouthOpen(3.6,4.6);blush(0.45);}
  else if(emotion==="treasure"){brow(ex1,0,-3*s);brow(ex2,0,-3*s);
    eyeArc(ex1);eyeArc(ex2);mouthOpen(5.4,4.6);blush(0.7);}
  else if(emotion==="dizzy"){[ex1,ex2].forEach(function(x){
      ctx.strokeStyle="#20242b";ctx.lineWidth=2*s;ctx.beginPath();
      for(var i=0;i<=22;i++){var a=i/22*Math.PI*4.4,r=(0.6+i/22*3.4)*s;
        var px=x+Math.cos(a)*r,py=ey+Math.sin(a)*r;i?ctx.lineTo(px,py):ctx.moveTo(px,py);}
      ctx.stroke();});
    ctx.strokeStyle="#7c2d12";ctx.lineWidth=2.6*s;ctx.beginPath();
    ctx.moveTo(1.5*s,my+2*s);ctx.quadraticCurveTo(4.5*s,my-1*s,7*s,my+2*s);
    ctx.quadraticCurveTo(9.5*s,my+5*s,12.5*s,my+2*s);ctx.stroke();}
  else if(emotion==="tease"){brow(ex1,0,-3.2*s);brow(ex2,0,-0.4*s);
    eyeDot(ex1,true);eyeArc(ex2);mouthOpen(5,3.6);
    ctx.fillStyle="#f87171";ctx.beginPath();
    ctx.ellipse(10*s,my+6*s,3*s,4.6*s,0.35,0,7);ctx.fill();blush(0.6);}
  else if(emotion==="love"){eyeArc(ex1);eyeArc(ex2);mouthSmile(true);blush(0.9);}
  else if(emotion==="beg"){brow(ex1,2.6*s,-2.2*s);brow(ex2,-2.6*s,-2.2*s);
    eyeDot(ex1,true);eyeDot(ex2,true);
    ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(ex1-1*s,ey+1.6*s,1.3*s,0,7);ctx.fill();
    ctx.beginPath();ctx.arc(ex2-1*s,ey+1.6*s,1.3*s,0,7);ctx.fill();
    ctx.strokeStyle="#a34d16";ctx.lineWidth=2.4*s;ctx.beginPath();
    ctx.moveTo(4*s,my+3.4*s);ctx.quadraticCurveTo(7*s,my+0.6*s,10*s,my+3.4*s);ctx.stroke();blush(0.55);}
  else if(emotion==="ready"){brow(ex1,-3.8*s,0.6*s);brow(ex2,3.8*s,0.6*s);
    eyeDot(ex1);eyeDot(ex2);
    ctx.fillStyle="#fff";rr(ctx,2*s,my-0.5*s,10*s,5.4*s,1.6*s);ctx.fill();
    ctx.strokeStyle="#7c2d12";ctx.lineWidth=2*s;ctx.stroke();
    ctx.beginPath();ctx.moveTo(5.3*s,my-0.5*s);ctx.lineTo(5.3*s,my+4.9*s);
    ctx.moveTo(8.6*s,my-0.5*s);ctx.lineTo(8.6*s,my+4.9*s);ctx.stroke();}
  else{ /* calm */ brow(ex1,0,-1.4*s);brow(ex2,0,-1.4*s);eyeDot(ex1);eyeDot(ex2);mouthSmile(false);blush(0.4);}
}
/* ===== 動物角色繪製（1.2.0）：與人物同 API/座標（x,y=腳底中心，size=身高）。
   直立 Q 版但體型各異：雞圓身小翅細腳、松鼠大尾抱果、貓坐姿長尾、
   狗垂耳、兔長耳大腳、熊寬身大掌、狐尖嘴大尾、豬圓身捲尾大鼻。
   立體感比照人物：漸層＋側面暗邊＋高光＋投影。pose.emotion 換臉、
   pose.action 演招牌（"none"=只呼吸）、idle 呼吸＋週期招牌、moving 走路。 */
function ell(ctx,x,y,rx,ry,color,rot){
  var g=ctx.createLinearGradient(x-rx,y-ry,x+rx,y+ry);
  g.addColorStop(0,shade(color,1.20));g.addColorStop(0.55,color);g.addColorStop(1,shade(color,0.74));
  ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(x,y,rx,ry,rot||0,0,7);ctx.fill();
  ctx.strokeStyle="rgba(0,0,0,.24)";ctx.lineWidth=Math.max(1,rx*0.055);ctx.stroke();
  ctx.fillStyle="rgba(255,255,255,.32)";ctx.beginPath();
  ctx.ellipse(x-rx*0.38,y-ry*0.42,rx*0.30,ry*0.20,-0.5,0,7);ctx.fill();
}
/* 動物情緒臉：以頭中心為原點。mouth=false 時不畫嘴（雞喙/豬鼻另畫）。 */
function animalFace(ctx,emotion,s,t,mouth){
  var ex1=-11*s,ex2=11*s,ey=-3*s,my=11*s;
  ctx.lineCap="round";
  function brow(x,tilt,raise){ctx.strokeStyle="rgba(58,42,26,.85)";ctx.lineWidth=2.6*s;ctx.beginPath();
    ctx.moveTo(x-4.5*s,ey-9*s+raise+tilt);ctx.lineTo(x+4.5*s,ey-9*s+raise-tilt);ctx.stroke();}
  function eyeDot(x,big){ctx.fillStyle="#20242b";ctx.beginPath();
    ctx.ellipse(x,ey,big?3.8*s:3*s,big?5*s:4.2*s,0,0,7);ctx.fill();
    ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(x+1.2*s,ey-1.8*s,1.3*s,0,7);ctx.fill();}
  function eyeArc(x,flip){ctx.strokeStyle="#20242b";ctx.lineWidth=3*s;ctx.beginPath();
    ctx.arc(x,ey+1*s,4*s,flip?0.15*Math.PI:1.15*Math.PI,flip?0.85*Math.PI:1.85*Math.PI);ctx.stroke();}
  function eyeHalf(x){ctx.fillStyle="#20242b";ctx.beginPath();
    ctx.ellipse(x,ey+1*s,3.1*s,2.3*s,0,0,7);ctx.fill();
    ctx.strokeStyle="#20242b";ctx.lineWidth=2.5*s;ctx.beginPath();
    ctx.moveTo(x-4.4*s,ey-2.4*s);ctx.lineTo(x+4.4*s,ey-2.4*s);ctx.stroke();}
  function blush(a){ctx.fillStyle="rgba(255,110,110,"+(a||0.5)+")";
    ctx.beginPath();ctx.ellipse(19*s,6*s,5*s,3*s,-0.2,0,7);ctx.fill();
    ctx.beginPath();ctx.ellipse(-19*s,6*s,5*s,3*s,0.2,0,7);ctx.fill();}
  function smile(big){if(!mouth)return;ctx.strokeStyle="#8a4b16";ctx.lineWidth=2.6*s;ctx.beginPath();
    ctx.arc(0,my-2*s,(big?7:5.4)*s,0.15*Math.PI,0.85*Math.PI);ctx.stroke();}
  function openMouth(w,h){if(!mouth)return;ctx.fillStyle="#7c2d12";ctx.beginPath();
    ctx.ellipse(0,my+1*s,w*s,h*s,0,0,7);ctx.fill();
    ctx.fillStyle="#f87171";ctx.beginPath();
    ctx.ellipse(0,my+1*s+h*0.45*s,w*0.62*s,h*0.42*s,0,0,7);ctx.fill();}
  if(emotion==="happy"){brow(ex1,0,-2*s);brow(ex2,0,-2*s);eyeArc(ex1);eyeArc(ex2);openMouth(4.4,3.2);blush();}
  else if(emotion==="laugh"){eyeArc(ex1);eyeArc(ex2);openMouth(6.4,5.2);blush(0.65);}
  else if(emotion==="angry"){brow(ex1,-3.6*s,1*s);brow(ex2,3.6*s,1*s);eyeDot(ex1);eyeDot(ex2);
    if(mouth){ctx.strokeStyle="#7c2d12";ctx.lineWidth=2.9*s;ctx.beginPath();
      ctx.arc(0,my+8*s,5.4*s,1.18*Math.PI,1.82*Math.PI);ctx.stroke();}
    ctx.strokeStyle="#e11d48";ctx.lineWidth=2.3*s;
    var vx=22*s,vy=-17*s+Math.sin(t*9)*0.9*s;
    [[-3,-3],[3,-3],[-3,3],[3,3]].forEach(function(q){ctx.beginPath();
      ctx.moveTo(vx,vy);ctx.quadraticCurveTo(vx+q[0]*1.7*s,vy+q[1]*0.4*s,vx+q[0]*1.7*s,vy+q[1]*1.7*s);ctx.stroke();});}
  else if(emotion==="determined"){brow(ex1,-2.6*s,0);brow(ex2,2.6*s,0);eyeDot(ex1);eyeDot(ex2);
    if(mouth){ctx.strokeStyle="#7c2d12";ctx.lineWidth=2.9*s;ctx.beginPath();
      ctx.moveTo(-5*s,my+2*s);ctx.lineTo(5*s,my+2*s);ctx.stroke();}}
  else if(emotion==="focus"){brow(ex1,-1.5*s,0.6*s);brow(ex2,1.5*s,0.6*s);eyeHalf(ex1);eyeHalf(ex2);
    if(mouth){ctx.strokeStyle="#8a4b16";ctx.lineWidth=2.5*s;ctx.beginPath();
      ctx.moveTo(-3.4*s,my+2*s);ctx.lineTo(3.4*s,my+2*s);ctx.stroke();}}
  else if(emotion==="proud"){brow(ex1,1.3*s,-1.8*s);brow(ex2,-1.3*s,-1.8*s);eyeHalf(ex1);eyeHalf(ex2);
    if(mouth){ctx.strokeStyle="#8a4b16";ctx.lineWidth=2.7*s;ctx.beginPath();
      ctx.moveTo(-5.4*s,my+1*s);ctx.quadraticCurveTo(1*s,my+5*s,6.4*s,my-1.6*s);ctx.stroke();}
    blush(0.35);}
  else if(emotion==="surprised"){brow(ex1,0,-4.4*s);brow(ex2,0,-4.4*s);eyeDot(ex1,true);eyeDot(ex2,true);
    openMouth(3.4,4.2);blush(0.4);
    ctx.fillStyle="#38bdf8";ctx.beginPath();
    ctx.ellipse(-22*s,-10*s+Math.sin(t*6)*1.3*s,2.6*s,3.9*s,0.3,0,7);ctx.fill();}
  else if(emotion==="shy"){brow(ex1,1.7*s,-1*s);brow(ex2,-1.7*s,-1*s);
    eyeArc(ex1,true);eyeArc(ex2,true);smile(false);blush(0.85);}
  else if(emotion==="wink"){brow(ex1,0,-2.8*s);brow(ex2,0,-0.6*s);eyeDot(ex1,true);eyeArc(ex2);
    if(mouth){ctx.strokeStyle="#8a4b16";ctx.lineWidth=2.7*s;ctx.beginPath();
      ctx.arc(0,my-2*s,5.8*s,0.12*Math.PI,0.82*Math.PI);ctx.stroke();
      ctx.fillStyle="#f87171";ctx.beginPath();
      ctx.ellipse(4.4*s,my+3.6*s,2.4*s,3.2*s,0.4,0,7);ctx.fill();}
    blush(0.6);}
  else if(emotion==="cool"){ctx.fillStyle="#0f172a";
    rr(ctx,-19*s,ey-6.5*s,38*s,13*s,6.5*s);ctx.fill();
    ctx.fillStyle="rgba(255,255,255,.55)";rr(ctx,-15*s,ey-4.5*s,10*s,3.4*s,1.7*s);ctx.fill();
    smile(false);}
  else if(emotion==="think"){brow(ex1,2*s,-2.8*s);brow(ex2,-0.7*s,-0.8*s);
    eyeDot(ex1);eyeDot(ex2);
    if(mouth){ctx.strokeStyle="#8a4b16";ctx.lineWidth=2.6*s;ctx.beginPath();
      ctx.moveTo(-3.4*s,my+3.4*s);ctx.quadraticCurveTo(1*s,my+0.8*s,5.4*s,my+3.6*s);ctx.stroke();}}
  else if(emotion==="sleepy"){brow(ex1,0.8*s,-0.6*s);brow(ex2,-0.8*s,-0.6*s);
    eyeArc(ex1,true);eyeArc(ex2,true);openMouth(4.6,5.6);blush(0.45);}
  else if(emotion==="treasure"){brow(ex1,0,-3.4*s);brow(ex2,0,-3.4*s);
    eyeArc(ex1);eyeArc(ex2);openMouth(6.2,5.4);blush(0.7);}
  else if(emotion==="dizzy"){[ex1,ex2].forEach(function(x){
      ctx.strokeStyle="#20242b";ctx.lineWidth=2.1*s;ctx.beginPath();
      for(var i=0;i<=22;i++){var a=i/22*Math.PI*4.4,r=(0.7+i/22*4.6)*s;
        var px=x+Math.cos(a)*r,py=ey+Math.sin(a)*r;i?ctx.lineTo(px,py):ctx.moveTo(px,py);}
      ctx.stroke();});
    if(mouth){ctx.strokeStyle="#7c2d12";ctx.lineWidth=2.7*s;ctx.beginPath();
      ctx.moveTo(-6.5*s,my+2.4*s);ctx.quadraticCurveTo(-3*s,my-1*s,0,my+2.4*s);
      ctx.quadraticCurveTo(3*s,my+5.6*s,6.5*s,my+2.4*s);ctx.stroke();}}
  else if(emotion==="tease"){brow(ex1,0,-3.6*s);brow(ex2,0,-0.4*s);
    eyeDot(ex1,true);eyeArc(ex2);openMouth(5.8,4.2);
    if(mouth){ctx.fillStyle="#f87171";ctx.beginPath();
      ctx.ellipse(3.6*s,my+7.4*s,3.6*s,5.6*s,0.3,0,7);ctx.fill();}
    blush(0.6);}
  else if(emotion==="love"){eyeArc(ex1);eyeArc(ex2);smile(true);blush(0.9);}
  else if(emotion==="beg"){brow(ex1,2.9*s,-2.4*s);brow(ex2,-2.9*s,-2.4*s);
    eyeDot(ex1,true);eyeDot(ex2,true);
    ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(ex1-1.2*s,ey+1.8*s,1.5*s,0,7);ctx.fill();
    ctx.beginPath();ctx.arc(ex2-1.2*s,ey+1.8*s,1.5*s,0,7);ctx.fill();
    if(mouth){ctx.strokeStyle="#8a4b16";ctx.lineWidth=2.5*s;ctx.beginPath();
      ctx.moveTo(-3.6*s,my+3.8*s);ctx.quadraticCurveTo(0,my+0.8*s,3.6*s,my+3.8*s);ctx.stroke();}
    blush(0.55);}
  else if(emotion==="ready"){brow(ex1,-4.2*s,0.7*s);brow(ex2,4.2*s,0.7*s);
    eyeDot(ex1);eyeDot(ex2);
    if(mouth){ctx.fillStyle="#fff";rr(ctx,-6*s,my-0.6*s,12*s,6*s,1.8*s);ctx.fill();
      ctx.strokeStyle="#7c2d12";ctx.lineWidth=2.1*s;ctx.stroke();
      ctx.beginPath();ctx.moveTo(-2*s,my-0.6*s);ctx.lineTo(-2*s,my+5.4*s);
      ctx.moveTo(2*s,my-0.6*s);ctx.lineTo(2*s,my+5.4*s);ctx.stroke();}}
  else{/* calm */brow(ex1,0,-1.5*s);brow(ex2,0,-1.5*s);eyeDot(ex1);eyeDot(ex2);smile(false);blush(0.4);}
}

/* ===== 1.4.0 生肖冒險者共用：八狀態符號 FX（全角色通用版）＋冒險裝 ===== */
var ADV={mouseadv:1,cowadv:1,tigeradv:1,bunnyadv:1,dragonadv:1,snakeadv:1,
  horseadv:1,goatadv:1,monkeyadv:1,dogadv:1,pigadv:1};
/* ===== 1.5.0 生肖原圖 sprite（milk-zodiac.js 懶載入，§1.9） =====
   使用者定：十二生肖要用他提供的原圖風格，不要程序繪圖模仿。
   生肖 11 位＋咕咕冒險者優先畫原圖 sprite；資料檔未載入/載入失敗
   退回程序繪圖（drawAnimal），不凍結。 */
var SPRITE_IDS={chickknight:1,mouseadv:1,cowadv:1,tigeradv:1,bunnyadv:1,
  dragonadv:1,snakeadv:1,horseadv:1,goatadv:1,monkeyadv:1,dogadv:1,pigadv:1};
/* 十二生肖順序（鼠牛虎兔龍蛇馬羊猴雞狗豬） */
var ZODIAC_IDS=["mouseadv","cowadv","tigeradv","bunnyadv","dragonadv","snakeadv",
  "horseadv","goatadv","monkeyadv","chickknight","dogadv","pigadv"];
/* 代表色校正（2026-12-31 使用者定：顏色調整、風格不可以變）：
   原圖 sprite 造型/畫風完全不動，只以 canvas filter 微調飽和/對比/色相
   讓每隻主色更鮮明好分辨；color＝選單卡描邊/名字色，bg＝卡片底色。 */
var ZODIAC_COLORS={
 mouseadv:{color:"#a78bfa",bg:"rgba(139,92,246,.20)",filter:"saturate(1.35) hue-rotate(-10deg) contrast(1.05)"},
 cowadv:{color:"#38bdf8",bg:"rgba(56,189,248,.18)",filter:"saturate(1.25) hue-rotate(6deg) contrast(1.06) brightness(1.02)"},
 tigeradv:{color:"#fb923c",bg:"rgba(249,115,22,.22)",filter:"saturate(1.40) contrast(1.06)"},
 bunnyadv:{color:"#f9a8d4",bg:"rgba(244,114,182,.20)",filter:"saturate(1.32) hue-rotate(-6deg) brightness(1.04)"},
 dragonadv:{color:"#facc15",bg:"rgba(234,179,8,.20)",filter:"saturate(1.42) brightness(1.05) contrast(1.04)"},
 snakeadv:{color:"#4ade80",bg:"rgba(34,197,94,.20)",filter:"saturate(1.35) hue-rotate(30deg) contrast(1.05)"},
 horseadv:{color:"#f87171",bg:"rgba(185,28,28,.22)",filter:"saturate(1.30) hue-rotate(-8deg) contrast(1.07)"},
 goatadv:{color:"#5eead4",bg:"rgba(45,212,191,.18)",filter:"saturate(1.28) hue-rotate(12deg) brightness(1.03)"},
 monkeyadv:{color:"#a3e635",bg:"rgba(132,204,22,.18)",filter:"saturate(1.34) hue-rotate(14deg) contrast(1.05)"},
 chickknight:{color:"#ef4444",bg:"rgba(220,38,38,.20)",filter:"saturate(1.36) contrast(1.06) brightness(1.02)"},
 dogadv:{color:"#60a5fa",bg:"rgba(59,130,246,.20)",filter:"saturate(1.30) hue-rotate(10deg) contrast(1.05)"},
 pigadv:{color:"#e879f9",bg:"rgba(217,70,239,.18)",filter:"saturate(1.34) hue-rotate(-8deg) brightness(1.03)"}};
function zodiacColor(id){return ZODIAC_COLORS[id]||null;}
/* 情緒→原圖格：八狀態直對原圖八格，其餘情緒對到最接近的一格 */
var EMO2SPRITE={think:"think",sleepy:"sleepy",treasure:"treasure",dizzy:"dizzy",
  tease:"tease",love:"love",beg:"beg",ready:"ready",happy:"treasure",
  angry:"ready",surprised:"dizzy",proud:"tease",shy:"beg",wink:"tease",
  focus:"ready",calm:"sleepy",determined:"ready",laugh:"treasure",cool:"tease"};
/* 咕咕原圖只有四格：持盾衝鋒 ready／歡呼 happy／憤怒 angry／驚訝 surprised */
var CHICK2SPRITE={ready:"ready",happy:"happy",angry:"angry",surprised:"surprised",
  treasure:"happy",tease:"happy",love:"happy",proud:"happy",wink:"happy",
  laugh:"happy",calm:"happy",think:"surprised",dizzy:"surprised",beg:"surprised",
  shy:"surprised",sleepy:"angry",cool:"angry",focus:"ready",determined:"ready"};
var zodState=0,zodWaiters=[],spriteImgs={};
var SCRIPT_SRC=(typeof document!=="undefined"&&document.currentScript&&
  document.currentScript.src)||"";
function zodiacReady(){return zodState===2&&!!global.MilkZodiac;}
function flushZod(){var w=zodWaiters;zodWaiters=[];
  w.forEach(function(f){try{f(zodState===2);}catch(e){}});}
function ensureZodiac(cb){
  if(global.MilkZodiac){zodState=2;if(cb)cb(true);return;}
  if(cb)zodWaiters.push(cb);
  if(zodState===1||zodState===3)return;
  zodState=1;
  var url=SCRIPT_SRC?SCRIPT_SRC.replace(/milk-char\.js[^/]*$/,"milk-zodiac.js?v=1.0.0")
    :"shared/milk-zodiac.js?v=1.0.0";
  var sc=document.createElement("script");sc.src=url;sc.async=true;
  sc.onload=function(){zodState=global.MilkZodiac?2:3;flushZod();};
  sc.onerror=function(){zodState=3;flushZod();};
  (document.head||document.documentElement).appendChild(sc);
}
function spriteStateFor(c,pose){
  if(pose.moving||pose.slide)return "ready"; /* 移動/滑鏟用蓄勢格＋律動 */
  var map=c.id==="chickknight"?CHICK2SPRITE:EMO2SPRITE;
  if(pose.emotion)return map[pose.emotion]||"ready";
  return "ready"; /* 招牌動作/idle 預設蓄勢格（咕咕＝持盾衝鋒格） */
}
function spriteImg(id,state){
  if(!zodiacReady())return null;
  var d=global.MilkZodiac.DATA[id]&&global.MilkZodiac.DATA[id][state];
  if(!d)return null;
  var k=id+"/"+state,img=spriteImgs[k];
  if(!img){img=new Image();img.src=d[0];spriteImgs[k]=img;}
  return (img.complete&&img.naturalWidth)?img:null;
}
function drawSprite(ctx,c,x,y,size,pose,opts){
  if(!SPRITE_IDS[c.id])return false;
  ensureZodiac();
  var img=spriteImg(c.id,spriteStateFor(c,pose));
  if(!img)return false; /* 未載入完成：退回程序繪圖，下一幀自動換原圖 */
  var t=pose.t!=null?pose.t:Date.now()/1000,off=hashId(c.id)*6.5;
  var face=pose.face<0?-1:1,moving=!!pose.moving;
  var h=size*1.10,w=h*img.naturalWidth/img.naturalHeight;
  if(w>size*1.40){w=size*1.40;h=w*img.naturalHeight/img.naturalWidth;}
  var bob=0,tilt=0;
  if(moving){ /* 跑感：bob/搖擺/步伐 squash 隨速度比放大（pose.run，預設 0.7）；
       只做位移/傾斜/壓縮模擬步伐，原圖 sprite 風格與造型不變 */
    var runK=Math.max(0.25,Math.min(1.7,pose.run==null?0.7:pose.run));
    var ph=(pose.walk||0)*Math.PI*2;
    bob=Math.abs(Math.cos(ph))*size*(0.035+0.052*runK);
    tilt=Math.sin(ph)*(0.05+0.085*runK);
    pose._stepSquash=Math.sin(ph)*0.10*runK;}
  else if(pose.idle!==false){bob=Math.sin(t*2.2+off*3)*size*0.012;
    tilt=Math.sin(t*1.4+off*2)*0.02;}
  if(pose.action&&pose.action!=="none"&&!moving&&!pose.slide){
    var ph=((t+off)%2.4+2.4)%2.4;
    if(ph<1.5){var pp=ph/1.5;bob+=Math.sin(pp*Math.PI)*size*0.07;
      tilt+=Math.sin(pp*Math.PI*2)*0.05;}}
  ctx.save();ctx.translate(x,y);
  if(pose.alpha!=null)ctx.globalAlpha=pose.alpha;
  if(opts.shadow!==false){ctx.fillStyle="rgba(0,0,0,.30)";ctx.beginPath();
    ctx.ellipse(0,2,size*0.30,size*0.075,0,0,7);ctx.fill();}
  ctx.translate(0,-bob);
  if(pose.slide)ctx.rotate(-0.5);
  ctx.rotate(tilt*face);
  var squash=(pose.squash||0)+(moving?(pose._stepSquash||0):0);
  ctx.scale(face*(1+squash*0.22),1-squash*0.28);
  var zc=ZODIAC_COLORS[c.id];
  ctx.filter=((zc?zc.filter+" ":"")+(opts.night?"brightness("+(1-opts.night*0.35)+")":"")).trim()||"none";
  ctx.drawImage(img,-w/2,-h,w,h);
  ctx.filter="none";
  ctx.restore();
  if(opts.number!=null){ /* 足球背號：原圖無球衣，號碼改小徽章 */
    ctx.save();ctx.translate(x+size*0.30*face,y-size*0.16);
    ctx.fillStyle="#fff";ctx.strokeStyle="rgba(0,0,0,.45)";
    ctx.lineWidth=Math.max(1,size*0.02);ctx.beginPath();
    ctx.arc(0,0,size*0.13,0,7);ctx.fill();ctx.stroke();
    ctx.fillStyle="#1f2937";ctx.font="900 "+Math.round(size*0.17)+"px sans-serif";
    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillText(String(opts.number),0,size*0.01);ctx.restore();}
  return true;
}
function svgSprite(c,base){
  if(!SPRITE_IDS[c.id])return null;
  ensureZodiac();
  if(!zodiacReady())return null;
  var d=global.MilkZodiac.DATA[c.id]&&global.MilkZodiac.DATA[c.id].ready;
  if(!d)return null;
  var h=90,w=h*d[1]/d[2];
  if(w>96){w=96;h=w*d[2]/d[1];}
  return '<svg viewBox="0 0 100 100" style="display:block;width:100%;height:100%;overflow:visible" aria-hidden="true">'
    +'<ellipse cx="52" cy="94" rx="30" ry="6" fill="rgba(0,0,0,.35)"/>'
    +'<ellipse cx="50" cy="91" rx="30" ry="7.5" fill="'+shade(base,0.55)+'"/>'
    +'<ellipse cx="50" cy="88" rx="30" ry="7.5" fill="'+base+'"/>'
    +'<image href="'+d[0]+'" style="filter:'+(ZODIAC_COLORS[c.id]?ZODIAC_COLORS[c.id].filter:"none")+'" x="'+((100-w)/2).toFixed(1)+'" y="'+(92-h).toFixed(1)
    +'" width="'+w.toFixed(1)+'" height="'+h.toFixed(1)+'"/></svg>';
}

function heartShape(ctx,x,y,r,color){
  ctx.save();ctx.translate(x,y);ctx.fillStyle=color;ctx.beginPath();
  ctx.moveTo(0,r*0.85);
  ctx.bezierCurveTo(-r*1.25,r*0.05,-r*0.85,-r*0.95,0,-r*0.38);
  ctx.bezierCurveTo(r*0.85,-r*0.95,r*1.25,r*0.05,0,r*0.85);
  ctx.closePath();ctx.fill();
  ctx.fillStyle="rgba(255,255,255,.45)";ctx.beginPath();
  ctx.ellipse(-r*0.42,-r*0.34,r*0.26,r*0.16,-0.6,0,7);ctx.fill();ctx.restore();
}
function flameShape(ctx,x,y,r,t,ph){
  var w=Math.sin(t*11+ph)*r*0.16;
  ctx.save();ctx.translate(x,y);
  var g=ctx.createLinearGradient(0,r,0,-r*1.7);
  g.addColorStop(0,"rgba(234,88,12,.92)");g.addColorStop(0.55,"rgba(249,115,22,.88)");
  g.addColorStop(1,"rgba(250,204,21,.85)");
  ctx.fillStyle=g;ctx.beginPath();
  ctx.moveTo(-r*0.62,r);
  ctx.quadraticCurveTo(-r*0.85,-r*0.25,w,-r*1.65);
  ctx.quadraticCurveTo(r*0.85,-r*0.25,r*0.62,r);
  ctx.quadraticCurveTo(0,r*0.55,-r*0.62,r);ctx.closePath();ctx.fill();
  ctx.fillStyle="rgba(254,240,138,.9)";ctx.beginPath();
  ctx.moveTo(-r*0.30,r*0.85);
  ctx.quadraticCurveTo(-r*0.36,-r*0.05,w*0.6,-r*0.85);
  ctx.quadraticCurveTo(r*0.36,-r*0.05,r*0.30,r*0.85);
  ctx.quadraticCurveTo(0,r*0.5,-r*0.30,r*0.85);ctx.closePath();ctx.fill();ctx.restore();
}
/* 八狀態符號：以腳底中心為原點、headY=頭中心 y（負值）。
   冒險者另有道具（樹樁/寶箱/白旗/愛心），其他角色靠這層通用版。 */
function emotionFX(ctx,emo,s,t,headY){
  var bob=Math.sin(t*3.2)*2.2*s;
  ctx.save();ctx.lineCap="round";
  if(emo==="think"){
    ctx.fillStyle="#f59e0b";ctx.font="900 "+Math.round(27*s)+"px sans-serif";
    ctx.textAlign="center";ctx.fillText("?",-34*s,headY-16*s+bob);
    var bx=36*s,by=headY-26*s+bob;
    ctx.fillStyle="rgba(250,204,21,.35)";ctx.beginPath();ctx.arc(bx,by,17*s,0,7);ctx.fill();
    ctx.fillStyle="#fde047";ctx.beginPath();ctx.arc(bx,by,10.5*s,0,7);ctx.fill();
    ctx.strokeStyle="#b45309";ctx.lineWidth=1.8*s;ctx.stroke();
    ctx.strokeStyle="#f59e0b";ctx.lineWidth=2.2*s;
    for(var i=0;i<6;i++){var a=i*Math.PI/3+t*0.7;
      ctx.beginPath();ctx.moveTo(bx+Math.cos(a)*14*s,by+Math.sin(a)*14*s);
      ctx.lineTo(bx+Math.cos(a)*19*s,by+Math.sin(a)*19*s);ctx.stroke();}
    ctx.fillStyle="#64748b";ctx.fillRect(bx-4*s,by+9*s,8*s,6*s);
  }else if(emo==="sleepy"){
    ctx.fillStyle="#818cf8";ctx.textAlign="center";
    [[26,-24,17],[38,-40,22],[52,-58,28]].forEach(function(q,i){
      ctx.font="900 "+Math.round(q[2]*s)+"px sans-serif";
      ctx.globalAlpha=0.55+0.4*Math.abs(Math.sin(t*2+i));
      ctx.fillText("Z",q[0]*s,headY+q[1]*s+Math.sin(t*2.2+i*1.3)*2.4*s);});
    ctx.globalAlpha=1;
  }else if(emo==="treasure"){
    for(var j=0;j<6;j++){var a2=t*2.2+j*1.05,r2=(36+Math.sin(t*4+j)*7)*s;
      sparkle(ctx,Math.cos(a2)*r2,headY+6*s+Math.sin(a2)*r2*0.75,(4+j%3*1.6)*s,
        j%2?"#facc15":"#f9a8d4");}
  }else if(emo==="dizzy"){
    ctx.strokeStyle="rgba(100,116,139,.75)";ctx.lineWidth=2.2*s;
    ctx.beginPath();ctx.ellipse(0,headY-24*s+bob*0.5,30*s,9*s,-0.12,0,7);ctx.stroke();
    for(var k=0;k<3;k++){var a3=t*3.4+k*2.1;
      sparkle(ctx,Math.cos(a3)*30*s,headY-24*s+Math.sin(a3)*9*s,4.6*s,"#facc15");}
    ctx.fillStyle="#38bdf8";ctx.beginPath();
    ctx.ellipse(27*s,headY-2*s+Math.abs(Math.sin(t*5))*3*s,2.6*s,4*s,0.3,0,7);ctx.fill();
  }else if(emo==="tease"){
    ctx.strokeStyle="#e11d48";ctx.lineWidth=2.4*s;
    var vx=31*s,vy=headY-16*s;
    [[-4,-4],[4,-4],[-4,4],[4,4]].forEach(function(q){ctx.beginPath();
      ctx.moveTo(vx,vy);ctx.quadraticCurveTo(vx+q[0]*1.5*s,vy+q[1]*0.4*s,vx+q[0]*1.5*s,vy+q[1]*1.5*s);ctx.stroke();});
  }else if(emo==="love"){
    [[-36,-14,8],[38,-30,10],[30,2,6.5]].forEach(function(q,i){
      heartShape(ctx,q[0]*s,headY+q[1]*s+Math.sin(t*3.4+i*1.7)*3*s,q[2]*s,"#fb7185");});
  }else if(emo==="beg"){
    ctx.fillStyle="#38bdf8";
    [-1,1].forEach(function(sd){
      var ty=headY+8*s+((t*26)%15)*s;
      ctx.globalAlpha=0.95-((t*26)%15)/18;
      ctx.beginPath();ctx.ellipse(sd*17*s,ty,2.7*s,4.4*s,sd*0.25,0,7);ctx.fill();
      ctx.beginPath();ctx.ellipse(sd*24*s,ty-8*s,2.1*s,3.4*s,sd*0.25,0,7);ctx.fill();});
    ctx.globalAlpha=1;
  }else if(emo==="ready"){
    flameShape(ctx,-40*s,-16*s,13*s,t,0);flameShape(ctx,42*s,-20*s,15*s,t,2.1);
    flameShape(ctx,-33*s,-48*s,10*s,t,4.2);flameShape(ctx,36*s,-56*s,11*s,t,1.3);
  }
  ctx.restore();
}
function drawAnimal(ctx,c,x,y,size,pose,opts){
  var s=size/100,face=pose.face<0?-1:1,dim=1-(opts.night||0)*0.35;
  function col(v){return shade(v,dim);}
  var fur=col(opts.skin||c.skin),dark=col(opts.hair||c.hair),
      belly=col(opts.shirt||c.shirt),feet=col(opts.pants||c.pants),sp=c.species;
  var t=pose.t!=null?pose.t:(Date.now()/1000),off=hashId(c.id)*6.5;
  var moving=!!pose.moving,slide=!!pose.slide;
  var actName=null,actP=0,amp=pose.amp!=null?pose.amp:1;
  if(!moving&&!slide){
    if(pose.action&&pose.action!=="none"){actName=pose.action===true?c.move:pose.action;
      var ph=((t+off)%2.4+2.4)%2.4;if(ph<1.5)actP=ph/1.5;}
    else if(pose.action!=="none"&&pose.idle!==false){actName=c.move;amp*=0.65;
      var ph2=((t+off)%6.5+6.5)%6.5;if(ph2<1.5)actP=ph2/1.5;}
  }
  var acting=actName&&actP>0,env=acting?Math.sin(actP*Math.PI):0;
  var osc=acting?Math.sin(actP*Math.PI*4):0,osc2=acting?Math.sin(actP*Math.PI*2):0;
  var st=c.stance,bd=c.build,lean=st.lean,headTilt=st.headTilt;
  var armL=st.armL,armR=st.armR,legL=st.legL,legR=st.legR;
  var bodyY=0,headDx=0,headDy=0,tailAmp=1,tailSpeed=3,earFlop=0,tongue=0,beakOpen=0,snuffle=0,sparkles=0;
  var emo=pose.emotion||c.emotion,shieldEnv=0,steam=0,wingSpread=0;
  var isAdv=!!ADV[sp],advProp=null,advReady=0;
  if(!moving&&!slide&&pose.idle!==false){
    var br=Math.sin(t*2.2+off*3);
    bodyY+=br*1.5*s;lean+=Math.sin(t*1.4+off*2)*0.03;
    headTilt+=Math.sin(t*1.1+off*4)*0.045;armL+=br*0.06;armR-=br*0.06;
  }
  if(acting){
    var A=amp*env;
    if(actName==="peck"){var pk=Math.max(0,osc);headDy+=pk*17*s*A;headDx+=pk*9*s*A;
      lean+=pk*0.38*A;armL-=osc*0.55*A;armR+=osc*0.55*A;beakOpen=pk*A;}
    else if(actName==="gnaw"){headDy+=Math.abs(osc)*3.4*s*A;headTilt+=osc*0.07*A;
      armL=0.95*A+st.armL*(1-A);armR=0.95*A+st.armR*(1-A);tailAmp=1+0.7*A;}
    else if(actName==="lick"){armR=2.45*A+st.armR*(1-A)+osc*0.22*A;headTilt+=0.20*A;
      headDx+=3*s*A;tongue=Math.max(0,osc)*A;lean-=0.06*A;}
    else if(actName==="wag"){tailAmp=1+2.6*A;tailSpeed=3+9*A;lean+=osc*0.13*A;
      bodyY-=Math.abs(osc)*3.2*s*A;headTilt+=osc*0.10*A;tongue=A;}
    else if(actName==="hop"){bodyY-=Math.abs(Math.sin(actP*Math.PI*2))*21*s*A;
      earFlop=Math.cos(actP*Math.PI*2)*A;armL-=0.8*A;armR+=0.8*A;
      legL-=0.35*A;legR+=0.35*A;sparkles=A*0.6;}
    else if(actName==="pawwave"){armR=2.75*A+st.armR*(1-A)+osc*0.6*A;
      lean+=osc2*0.10*A;headTilt+=0.12*A;bodyY-=Math.abs(osc2)*2.4*s*A;}
    else if(actName==="tailswish"){tailAmp=1+2.2*A;tailSpeed=3+5*A;lean+=osc*0.17*A;
      headTilt-=osc*0.10*A;bodyY-=Math.abs(osc2)*3*s*A;}
    else if(actName==="snuffle"){var sn=Math.max(0,osc);headDy+=sn*9*s*A;headDx+=sn*5*s*A;
      lean+=sn*0.20*A;earFlop=osc*A;snuffle=A;tailSpeed=3+10*A;}
    else if(actName==="shieldguard"){ /* 持盾衝鋒：跳起張左翼、右翼舉盾前頂、張喙喊 */
      bodyY-=Math.sin(actP*Math.PI)*15*s*A;lean+=0.16*A;headTilt-=0.08*A;
      armL=-2.05*A+st.armL*(1-A)+osc*0.25*A;armR=1.35*A+st.armR*(1-A);
      legL-=0.45*A;legR+=0.45*A;shieldEnv=A;beakOpen=A;sparkles=A*0.5;wingSpread=A;}
    else if(actName==="slingshot"||actName==="flamefist"||actName==="flameroar"||
      actName==="flamekick"||actName==="flamebreath"||actName==="flamecoil"||
      actName==="flamegallop"||actName==="flamebutt"||actName==="flameswing"||
      actName==="flamedash"||actName==="flamecharge"){
      /* 蓄勢待發系招牌：寬站姿握拳前傾＋火焰，依物種微調 */
      advReady=A;emo="ready";lean+=0.15*A;headTilt-=0.05*A;
      armL=-0.95*A+st.armL*(1-A);armR=1.25*A+st.armR*(1-A)+osc*0.14*A;
      legL-=0.42*A;legR+=0.36*A;bodyY+=Math.abs(osc2)*2.2*s*A;
      if(actName==="slingshot"){armL=1.55*A+st.armL*(1-A);armR=0.85*A+st.armR*(1-A);}
      if(actName==="flameroar"||actName==="flamebreath"){headTilt-=0.16*A;lean+=0.07*A;}
      if(actName==="flamekick"){legR+=0.85*Math.abs(osc2)*A;bodyY-=Math.abs(osc2)*6*s*A;}
      if(actName==="flameswing"){bodyY-=Math.abs(Math.sin(actP*Math.PI*2))*13*s*A;
        armL-=1.5*A;armR+=1.5*A;}
      if(actName==="flamebutt"||actName==="flamecharge"){headDy+=7*s*A;lean+=0.13*A;}
      if(actName==="flamecoil"){lean+=osc*0.16*A;headDx+=osc*5*s*A;}
      sparkles=A*0.4;}
    else if(actName==="jump"){bodyY-=Math.sin(actP*Math.PI)*20*s*A;armL-=1.6*A;armR+=1.6*A;}
    else if(actName==="dance"||actName==="wave"){lean+=osc*0.15*A;armL+=osc*0.9*A;armR-=osc*0.9*A;
      bodyY-=Math.abs(osc2)*4*s*A;headTilt+=osc*0.13*A;}
    else{/* 未知動作名退回招牌姿勢幅度，避免靜止 */lean+=osc*0.10*A;bodyY-=Math.abs(osc2)*3*s*A;}
  }
  /* 咕咕冒險者情緒姿勢（照使用者四格圖；picker 點圖切情緒時 action:"none" 也演） */
  if(sp==="chickknight"&&!moving&&!slide){
    var eb=Math.abs(Math.sin(t*5.2+off));
    if(emo==="happy"||emo==="laugh"){ /* 開心歡呼：雙翼舉拳、跳起、星星 */
      armL=-2.75;armR=2.75;bodyY-=eb*9*s;lean-=0.05;headTilt+=Math.sin(t*5.2+off)*0.08;
      legL-=0.35;legR+=0.30;beakOpen=1;sparkles=1;wingSpread=0.7;}
    else if(emo==="angry"){ /* 憤怒：握拳前傾、鼻孔噴氣 */
      armL=-0.55;armR=1.18;lean+=0.15;headTilt-=0.06;legL-=0.30;legR+=0.30;steam=1;}
    else if(emo==="surprised"){ /* 驚訝：張翅跳起、張喙 */
      armL=-2.25;armR=2.25;bodyY-=eb*11*s;lean-=0.06;headTilt+=0.07;
      legL-=0.40;legR+=0.35;beakOpen=1;wingSpread=1;}
    else if(!acting){shieldEnv=Math.max(shieldEnv,0.55);} /* 平時盾在手邊 */
  }
  /* 生肖冒險者八狀態姿勢（照圖；picker 點圖 action:"none" 也演） */
  if(isAdv&&!moving&&!slide&&!acting){
    var eb2=Math.abs(Math.sin(t*5.2+off));
    advProp=emo;
    if(emo==="think"){armL=-0.95;armR=2.05;lean+=0.04;headTilt+=0.10;
      headDy+=2.5*s;legL-=0.16;legR+=0.14;}
    else if(emo==="sleepy"){armL=-0.30;armR=0.55;lean-=0.05;headTilt+=0.20;
      headDy+=4*s;bodyY-=7*s;legL=0.95;legR=0.35;earFlop=1;}
    else if(emo==="treasure"){armL=-2.95;armR=2.95;bodyY-=eb2*10*s;
      lean-=0.05;headTilt+=Math.sin(t*5.2+off)*0.08;legL-=0.38;legR+=0.34;sparkles=1;}
    else if(emo==="dizzy"){armL=-2.45;armR=2.80;bodyY+=9*s;lean-=0.04;
      headTilt+=Math.sin(t*3.4)*0.16;legL=1.05;legR=-0.55;earFlop=0.7;}
    else if(emo==="tease"){armL=-0.95;armR=2.15;lean+=0.08;headTilt+=0.13;
      legL-=0.30;legR+=0.26;tongue=1;}
    else if(emo==="love"){armL=0.95;armR=0.95;lean-=0.03;headTilt+=0.08;
      bodyY-=eb2*3*s;legL-=0.14;legR+=0.14;}
    else if(emo==="beg"){armL=1.05;armR=1.05;bodyY+=11*s;lean+=0.10;
      headTilt+=0.06;headDy+=3*s;legL=-0.12;legR=0.12;earFlop=0.85;}
    else if(emo==="ready"){advReady=1;lean+=0.15;headTilt-=0.05;
      armL=-0.95;armR=1.25;legL-=0.42;legR+=0.36;
      if(sp==="mouseadv"){armL=1.55;armR=0.85;}
      if(sp==="goatadv"||sp==="pigadv"||sp==="cowadv"){headDy+=6*s;lean+=0.10;}}
  }
  /* 物種體型參數 */
  var P={chicken:{brx:27,bry:26,by:-40,hr:19,hy:-76,legW:5,legL:19,armW:9,armL:19},
    squirrel:{brx:23,bry:27,by:-42,hr:21,hy:-79,legW:10,legL:20,armW:9,armL:20},
    cat:{brx:24,bry:26,by:-41,hr:22,hy:-79,legW:10,legL:19,armW:9,armL:21},
    dog:{brx:25,bry:26,by:-42,hr:22,hy:-80,legW:11,legL:20,armW:10,armL:21},
    rabbit:{brx:23,bry:27,by:-42,hr:21,hy:-79,legW:10,legL:19,armW:8.5,armL:19},
    bear:{brx:30,bry:29,by:-43,hr:23,hy:-83,legW:13,legL:20,armW:12,armL:23},
    fox:{brx:23,bry:27,by:-42,hr:21,hy:-80,legW:10,legL:21,armW:9,armL:21},
    pig:{brx:29,bry:27,by:-41,hr:22,hy:-79,legW:11,legL:18,armW:9.5,armL:19},
    chickknight:{brx:28,bry:27,by:-41,hr:20,hy:-78,legW:6,legL:20,armW:10,armL:20},
    mouseadv:{brx:23,bry:26,by:-41,hr:21,hy:-79,legW:9,legL:19,armW:8.5,armL:20},
    cowadv:{brx:28,bry:28,by:-42,hr:22,hy:-80,legW:12,legL:19,armW:11,armL:21},
    tigeradv:{brx:26,bry:27,by:-42,hr:22,hy:-80,legW:11,legL:20,armW:10.5,armL:21},
    bunnyadv:{brx:23,bry:26,by:-41,hr:21,hy:-78,legW:10,legL:19,armW:8.5,armL:19},
    dragonadv:{brx:25,bry:27,by:-42,hr:21,hy:-80,legW:11,legL:20,armW:9.5,armL:20},
    snakeadv:{brx:20,bry:25,by:-46,hr:20,hy:-84,legW:9,legL:16,armW:8,armL:18},
    horseadv:{brx:24,bry:27,by:-42,hr:21,hy:-81,legW:10.5,legL:21,armW:9.5,armL:20},
    goatadv:{brx:27,bry:27,by:-41,hr:21,hy:-79,legW:10,legL:19,armW:9.5,armL:19},
    monkeyadv:{brx:23,bry:26,by:-41,hr:21,hy:-79,legW:9.5,legL:20,armW:9,armL:22},
    dogadv:{brx:25,bry:26,by:-42,hr:22,hy:-80,legW:10.5,legL:20,armW:9.5,armL:20},
    pigadv:{brx:29,bry:27,by:-41,hr:22,hy:-79,legW:11,legL:18,armW:10,armL:19}}[sp]
    ||{brx:24,bry:27,by:-42,hr:21,hy:-79,legW:10,legL:20,armW:9,armL:20};
  ctx.save();ctx.translate(x,y);
  if(pose.alpha!=null)ctx.globalAlpha=pose.alpha;
  var airH=Math.max(0,-bodyY);
  if(opts.shadow!==false){ctx.fillStyle="rgba(0,0,0,.32)";
    var shw=P.brx*1.12*s*Math.max(0.45,1-airH/(70*s));
    ctx.beginPath();ctx.ellipse(4*s,2*s,shw,8*s*(shw/(30*s)),0,0,7);ctx.fill();}
  var squash=pose.squash||0;
  ctx.scale(face*(1+squash*0.25)*bd.w,(1-squash*0.3)*bd.h);
  if(slide)ctx.rotate(-0.55);
  var walk=moving?Math.sin((pose.walk||0)*Math.PI*2):0;
  var bob=moving?Math.abs(Math.cos((pose.walk||0)*Math.PI*2))*4.5*s:0;
  ctx.translate(0,-bob+bodyY);
  var sway=Math.sin(t*tailSpeed+off*5)*tailAmp,sway2=Math.sin(t*2.3+off*7);
  if(moving)earFlop+=walk*0.5;
  /* 尾巴（身體後） */
  ctx.save();
  if(sp==="squirrel"){ctx.translate(-20*s,-30*s);ctx.rotate(-0.35+sway*0.10);
    ell(ctx,-8*s,-26*s,15*s,34*s,dark,0.25);ell(ctx,-13*s,-44*s,10*s,20*s,fur,0.35);}
  else if(sp==="fox"){ctx.translate(-23*s,-34*s);ctx.rotate(0.55+sway*0.30);
    ell(ctx,-6*s,14*s,13*s,27*s,fur,0.15);ell(ctx,-8*s,33*s,9*s,12*s,col("#fff7ed"),0.15);}
  else if(sp==="cat"){ctx.translate(-20*s,-30*s);ctx.rotate(0.5+sway*0.22);
    ctx.strokeStyle=fur;ctx.lineWidth=9*s;ctx.lineCap="round";ctx.beginPath();
    ctx.moveTo(0,0);ctx.quadraticCurveTo(-16*s,10*s,-13*s,-16*s);ctx.stroke();
    ctx.strokeStyle=dark;ctx.lineWidth=9*s;ctx.beginPath();
    ctx.moveTo(-14.5*s,-6*s);ctx.quadraticCurveTo(-14*s,-12*s,-13*s,-16*s);ctx.stroke();}
  else if(sp==="dog"){ctx.translate(-21*s,-40*s);ctx.rotate(-0.7+sway*0.42);
    ell(ctx,-4*s,-12*s,6.5*s,16*s,dark,0.2);}
  else if(sp==="rabbit"){ell(ctx,-22*s,-30*s,10*s,10*s,col("#ffffff"));}
  else if(sp==="bear"){ell(ctx,-26*s,-34*s,8.5*s,8.5*s,dark);}
  else if(sp==="pig"){ctx.translate(-27*s,-46*s);ctx.rotate(sway*0.5);
    ctx.strokeStyle=dark;ctx.lineWidth=4.5*s;ctx.lineCap="round";ctx.beginPath();
    ctx.arc(0,0,8*s,Math.PI*0.2,Math.PI*2.3);ctx.stroke();
    ctx.beginPath();ctx.arc(0,0,4.4*s,Math.PI*0.2,Math.PI*2.3);ctx.stroke();}
  else if(sp==="chicken"){[-0.5,0,0.5].forEach(function(a,i){
    ctx.save();ctx.translate(-22*s,-52*s);ctx.rotate(-0.9+a+sway*0.08);
    ell(ctx,0,-13*s,6.5*s,15*s,i===1?col("#fde68a"):fur);ctx.restore();});}
  else if(sp==="chickknight"){ /* 橙紅尾羽四片扇開 */
    ["#d94f16","#e86a17","#f59e0b","#e86a17"].forEach(function(tc,i){
      ctx.save();ctx.translate(-23*s,-50*s);
      ctx.rotate(-1.15+i*0.34+sway*0.07);
      ell(ctx,0,-16*s,7*s,18*s,col(tc));ctx.restore();});}
  else if(sp==="mouseadv"){ctx.translate(-20*s,-26*s);ctx.rotate(sway*0.14);
    ctx.strokeStyle=col("#e8a0a0");ctx.lineWidth=5.5*s;ctx.lineCap="round";ctx.beginPath();
    ctx.moveTo(0,0);ctx.quadraticCurveTo(-26*s,8*s,-30*s,-26*s);ctx.stroke();}
  else if(sp==="cowadv"){ctx.translate(-24*s,-44*s);ctx.rotate(0.35+sway*0.3);
    ctx.strokeStyle=fur;ctx.lineWidth=6*s;ctx.lineCap="round";ctx.beginPath();
    ctx.moveTo(0,0);ctx.quadraticCurveTo(-8*s,20*s,-4*s,36*s);ctx.stroke();
    ell(ctx,-4*s,40*s,6*s,9*s,dark);}
  else if(sp==="tigeradv"){ctx.translate(-23*s,-34*s);ctx.rotate(0.45+sway*0.3);
    ell(ctx,-4*s,16*s,8*s,26*s,fur,0.12);
    ctx.strokeStyle=dark;ctx.lineWidth=4.6*s;ctx.lineCap="round";
    [2,16,30].forEach(function(dy){ctx.beginPath();
      ctx.moveTo(-11*s,dy*s);ctx.lineTo(3*s,(dy+3)*s);ctx.stroke();});}
  else if(sp==="bunnyadv"){ell(ctx,-22*s,-30*s,10*s,10*s,col("#ffffff"));}
  else if(sp==="dragonadv"){ /* 翅膀（雙側膜翼）＋箭尾 */
    [-1,1].forEach(function(sd){
      ctx.save();ctx.translate(sd*17*s,-58*s);
      ctx.rotate(sd*(0.25+sway*0.14+(advReady?0.35:0)));
      ctx.fillStyle=col("#e8a33d");ctx.beginPath();
      ctx.moveTo(0,0);ctx.quadraticCurveTo(sd*30*s,-24*s,sd*40*s,-6*s);
      ctx.quadraticCurveTo(sd*30*s,-2*s,sd*33*s,10*s);
      ctx.quadraticCurveTo(sd*20*s,4*s,sd*22*s,18*s);
      ctx.quadraticCurveTo(sd*10*s,10*s,0,14*s);ctx.closePath();ctx.fill();
      ctx.strokeStyle="rgba(146,64,14,.6)";ctx.lineWidth=2*s;ctx.stroke();
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(sd*38*s,-7*s);
      ctx.moveTo(0,4*s);ctx.lineTo(sd*31*s,9*s);ctx.stroke();ctx.restore();});
    ctx.translate(-22*s,-30*s);ctx.rotate(0.5+sway*0.25);
    ell(ctx,-3*s,14*s,7.5*s,20*s,fur,0.1);
    ctx.fillStyle=dark;ctx.beginPath();
    ctx.moveTo(-12*s,32*s);ctx.lineTo(-2*s,24*s);ctx.lineTo(2*s,38*s);ctx.closePath();ctx.fill();}
  else if(sp==="horseadv"){ctx.translate(-23*s,-46*s);ctx.rotate(0.4+sway*0.3);
    ell(ctx,-5*s,18*s,10*s,27*s,dark,0.15);ell(ctx,-8*s,34*s,7*s,16*s,shade(dark,1.2),0.2);}
  else if(sp==="goatadv"){ell(ctx,-25*s,-36*s,8*s,8*s,fur);}
  else if(sp==="monkeyadv"){ctx.translate(-21*s,-30*s);ctx.rotate(sway*0.2);
    ctx.strokeStyle=fur;ctx.lineWidth=7*s;ctx.lineCap="round";ctx.beginPath();
    ctx.moveTo(0,0);ctx.quadraticCurveTo(-26*s,4*s,-27*s,-24*s);
    ctx.quadraticCurveTo(-27*s,-38*s,-14*s,-36*s);ctx.stroke();}
  else if(sp==="dogadv"){ctx.translate(-23*s,-40*s);ctx.rotate(-0.55+sway*0.42);
    ell(ctx,-4*s,-13*s,8.5*s,18*s,fur,0.2);ell(ctx,-6*s,-24*s,6*s,11*s,belly,0.25);}
  else if(sp==="pigadv"){ctx.translate(-27*s,-46*s);ctx.rotate(sway*0.5);
    ctx.strokeStyle=col("#e88ca0");ctx.lineWidth=4.5*s;ctx.lineCap="round";ctx.beginPath();
    ctx.arc(0,0,8*s,Math.PI*0.2,Math.PI*2.3);ctx.stroke();
    ctx.beginPath();ctx.arc(0,0,4.4*s,Math.PI*0.2,Math.PI*2.3);ctx.stroke();}
  ctx.restore();
  if(isAdv&&advProp==="sleepy"){ /* 樹樁 */
    ctx.fillStyle=col("#8a5a2b");ctx.beginPath();
    ctx.moveTo(-26*s,-16*s);ctx.lineTo(26*s,-16*s);ctx.lineTo(21*s,2*s);ctx.lineTo(-21*s,2*s);
    ctx.closePath();ctx.fill();
    ctx.strokeStyle="rgba(60,36,12,.6)";ctx.lineWidth=2*s;
    [-14,-4,7,16].forEach(function(dx){ctx.beginPath();
      ctx.moveTo(dx*s,-14*s);ctx.lineTo((dx-2)*s,0);ctx.stroke();});
    ell(ctx,0,-16*s,27*s,7.5*s,col("#c98d54"));
    ell(ctx,0,-16*s,17*s,4.6*s,col("#e3b77e"));
    ctx.fillStyle=col("#65a30d");
    [-30,-24,24,30].forEach(function(dx){ctx.beginPath();
      ctx.moveTo(dx*s,2*s);ctx.lineTo((dx+3)*s,-7*s);ctx.lineTo((dx+6)*s,2*s);ctx.closePath();ctx.fill();});
  }
  if(sp==="snakeadv"){ /* 盤身兩圈 */
    ell(ctx,2*s,-9*s,34*s,13*s,fur);ell(ctx,0,-22*s,27*s,12*s,shade(fur,1.06));
    ctx.strokeStyle="rgba(146,64,14,.55)";ctx.lineWidth=2.4*s;
    [-20,-6,9,23].forEach(function(dx){ctx.beginPath();
      ctx.moveTo(dx*s,-19*s);ctx.quadraticCurveTo((dx+3)*s,-9*s,dx*s,-1*s);ctx.stroke();});
    ell(ctx,4*s,-24*s,17*s,8*s,belly);
  }
  /* 腿＋腳掌 */
  var lAngL=moving?walk*0.62:legL,lAngR=moving?-walk*0.62:legR,hipY=-26*s;
  var footL=limb(ctx,-10*s,hipY,P.legL*s,P.legW*s,lAngL,shade(feet,0.88),s);
  var footR=limb(ctx,10*s,hipY,P.legL*s,P.legW*s,lAngR,feet,s);
  if(sp!=="snakeadv")[[footL,lAngL],[footR,lAngR]].forEach(function(f){
    ctx.save();ctx.translate(f[0].x,f[0].y);ctx.rotate(-f[1]*0.5);
    if(sp==="chicken"||sp==="chickknight"){ctx.strokeStyle=feet;ctx.lineWidth=3.6*s;ctx.lineCap="round";
      [-0.5,0,0.5].forEach(function(a){ctx.beginPath();ctx.moveTo(0,0);
        ctx.lineTo(Math.sin(a+1.2)*12*s,Math.cos(a+1.2)*5*s+2*s);ctx.stroke();});
      if(sp==="chickknight"){ctx.strokeStyle=col("#8a5a2b");ctx.lineWidth=4.6*s;
        ctx.beginPath();ctx.moveTo(-3.4*s,-4.5*s);ctx.lineTo(3.4*s,-4.5*s);ctx.stroke();}}
    else if(sp==="cowadv"||sp==="horseadv"||sp==="goatadv"){
      ctx.fillStyle=feet;rr(ctx,-3*s,-4*s,15*s,8*s,3*s);ctx.fill();
      ctx.strokeStyle="rgba(0,0,0,.35)";ctx.lineWidth=1.6*s;
      ctx.beginPath();ctx.moveTo(5*s,-4*s);ctx.lineTo(5*s,4*s);ctx.stroke();
      ctx.fillStyle=col("#e8dcc4");rr(ctx,-3*s,-9*s,12*s,5.5*s,2.4*s);ctx.fill();}
    else if(sp==="rabbit"||sp==="bunnyadv")ell(ctx,5*s,0,14*s,6*s,feet);
    else if(sp==="bear")ell(ctx,4*s,0,11*s,7*s,feet);
    else ell(ctx,4*s,0,10*s,6*s,feet);
    ctx.restore();});
  /* 咕咕冒險者大翼：三層羽毛扇形（side -1 左 +1 右，ang=手臂角） */
  function bigWing(side,ang,shadeF){
    ctx.save();ctx.translate(side*shX+Math.sin(ang)*12*s,shY+3*s+Math.cos(ang)*12*s);ctx.rotate(side*0.45-ang*0.92);
    var cols=[shade(fur,0.82*shadeF),shade(fur,0.95*shadeF),shade(col("#ffd9a0"),shadeF)];
    for(var i=0;i<3;i++){ctx.save();ctx.rotate(side*(0.34-i*0.30));
      ell(ctx,side*(5+i*2)*s,(10-i*2)*s,(7.5-i*0.8)*s,(17-i*2.4)*s,cols[i],side*0.30);
      ctx.restore();}
    ctx.strokeStyle="rgba(146,64,14,.45)";ctx.lineWidth=1.6*s;ctx.lineCap="round";
    [-6,0,6].forEach(function(dy){ctx.beginPath();
      ctx.moveTo(side*2*s,dy*s);ctx.quadraticCurveTo(side*10*s,(dy+7)*s,side*13*s,(dy+14)*s);ctx.stroke();});
    ctx.restore();
  }
  /* 上半身傾斜 */
  ctx.save();ctx.translate(0,hipY);ctx.rotate(lean);ctx.translate(0,-hipY);
  /* 後手臂/翅膀 */
  var aAngL=moving?-walk*0.55:armL,aAngR=moving?walk*0.55:armR;
  var shY=(P.by-13)*s,shX=(P.brx-5)*s;
  if(sp==="chickknight"){bigWing(-1,aAngL,0.92);}
  else if(sp==="chicken"){
    ctx.save();ctx.translate(-shX,shY+4*s);ctx.rotate(0.5-aAngL*0.7);
    ell(ctx,-4*s,9*s,8*s,16*s,shade(fur,0.9),0.35);ctx.restore();
  }else{
    var handL=limb(ctx,-shX,shY,P.armL*s,P.armW*s,aAngL,shade(fur,0.85),s);
    ell(ctx,handL.x,handL.y,(sp==="bear"?8.5:6)*s,(sp==="bear"?8.5:6)*s,shade(fur,0.92));
  }
  /* 身體：側面暗邊＋漸層橢圓＋肚皮＋高光 */
  ctx.fillStyle=shade(fur,0.58);ctx.beginPath();
  ctx.ellipse(5*s,(P.by-3)*s,P.brx*s,P.bry*s,0,0,7);ctx.fill();
  ell(ctx,0,P.by*s,P.brx*s,P.bry*s,fur);
  ell(ctx,3*s,(P.by+7)*s,P.brx*0.58*s,P.bry*0.62*s,belly);
  if(sp==="cowadv"){ell(ctx,-16*s,(P.by-12)*s,11*s,9*s,dark,0.4);
    ell(ctx,17*s,(P.by+13)*s,9*s,7.5*s,dark,-0.3);}
  if(sp==="tigeradv"){ctx.strokeStyle=dark;ctx.lineWidth=4.4*s;ctx.lineCap="round";
    [-17,-6,6,17].forEach(function(dx,i){ctx.beginPath();
      ctx.moveTo(dx*s,(P.by-20+(i%2)*5)*s);
      ctx.quadraticCurveTo((dx+4)*s,(P.by-6)*s,dx*s,(P.by+8)*s);ctx.stroke();});}
  if(sp==="goatadv"){for(var gi=0;gi<9;gi++){var ga=gi/9*Math.PI*2;
      ell(ctx,Math.cos(ga)*P.brx*0.86*s,(P.by+Math.sin(ga)*P.bry*0.82)*s,9.5*s,8.5*s,
        gi%2?fur:shade(fur,1.08));}
    ell(ctx,3*s,(P.by+7)*s,P.brx*0.5*s,P.bry*0.54*s,belly);}
  if(sp==="dragonadv"||sp==="snakeadv"){ctx.strokeStyle="rgba(146,64,14,.5)";
    ctx.lineWidth=2.2*s;[-8,1,10].forEach(function(dy){ctx.beginPath();
      ctx.moveTo(-9*s,(P.by+dy)*s);ctx.quadraticCurveTo(3*s,(P.by+dy+4)*s,15*s,(P.by+dy)*s);
      ctx.stroke();});}
  if(sp==="cat"){ctx.strokeStyle=dark;ctx.lineWidth=3.4*s;ctx.lineCap="round";
    [-14,-4].forEach(function(dy){ctx.beginPath();
      ctx.moveTo(-P.brx*0.82*s,(P.by+dy)*s);
      ctx.quadraticCurveTo(-P.brx*0.55*s,(P.by+dy+3)*s,-P.brx*0.34*s,(P.by+dy)*s);ctx.stroke();});}
  if(sp==="chickknight"||isAdv){ /* 圍巾＋斜背帶＋腰帶小包＋側背包（照圖；冒險者紅領巾） */
    var leather=col("#8a5a2b"),leatherD=col("#6b4423"),scarfC=col(isAdv?"#dc2626":"#9a7b52");
    ctx.strokeStyle=leatherD;ctx.lineWidth=7*s;ctx.lineCap="round"; /* 斜背帶 */
    ctx.beginPath();ctx.moveTo(-15*s,-60*s);ctx.lineTo(17*s,-30*s);ctx.stroke();
    ctx.strokeStyle=shade(leather,1.15);ctx.lineWidth=2*s;
    ctx.beginPath();ctx.moveTo(-15*s,-62*s);ctx.lineTo(17*s,-32*s);ctx.stroke();
    ctx.fillStyle=leather;rr(ctx,-21*s,-31*s,42*s,8*s,3.5*s);ctx.fill(); /* 腰帶 */
    ctx.strokeStyle="rgba(0,0,0,.3)";ctx.lineWidth=1.3*s;ctx.stroke();
    ctx.fillStyle=col("#cbd5e1");rr(ctx,-4*s,-30.4*s,8.6*s,6.8*s,1.8*s);ctx.fill(); /* 帶扣 */
    ctx.fillStyle=leatherD;rr(ctx,-1.6*s,-28.6*s,4*s,3.2*s,1*s);ctx.fill();
    [-17,-8].forEach(function(px){ /* 腰帶小包 */
      ctx.fillStyle=leather;rr(ctx,px*s,-24*s,8.4*s,9.5*s,2.4*s);ctx.fill();
      ctx.fillStyle=leatherD;rr(ctx,px*s,-24*s,8.4*s,4.2*s,2.4*s);ctx.fill();
      ctx.fillStyle=col("#e7c98a");ctx.beginPath();ctx.arc((px+4.2)*s,-19.6*s,1.5*s,0,7);ctx.fill();});
    ctx.fillStyle=leather;rr(ctx,15*s,-27*s,15*s,16*s,3.5*s);ctx.fill(); /* 側背包 */
    ctx.strokeStyle="rgba(0,0,0,.3)";ctx.lineWidth=1.3*s;ctx.stroke();
    ctx.fillStyle=leatherD;rr(ctx,15*s,-27*s,15*s,6.5*s,3.5*s);ctx.fill();
    ctx.fillStyle=col("#cbd5e1");rr(ctx,20.6*s,-21.6*s,3.8*s,4.6*s,1.2*s);ctx.fill();
    /* 圍巾：頸圈＋左側結＋飄尾 */
    ctx.fillStyle=scarfC;ctx.beginPath();
    ctx.moveTo(-19*s,-63*s);ctx.quadraticCurveTo(0,-54*s,19*s,-63*s);
    ctx.lineTo(16*s,-52*s);ctx.quadraticCurveTo(0,-45*s,-16*s,-52*s);ctx.closePath();ctx.fill();
    ctx.strokeStyle="rgba(0,0,0,.28)";ctx.lineWidth=1.4*s;ctx.stroke();
    ctx.strokeStyle=shade(scarfC,0.78);ctx.lineWidth=2*s;
    ctx.beginPath();ctx.moveTo(-13*s,-57*s);ctx.quadraticCurveTo(0,-50*s,13*s,-57*s);ctx.stroke();
    ctx.save();ctx.translate(-18*s,-58*s);ctx.rotate(0.5+sway2*0.18);
    ctx.fillStyle=scarfC;ctx.beginPath();
    ctx.moveTo(0,0);ctx.lineTo(-11*s,-4*s);ctx.lineTo(-9*s,5*s);ctx.closePath();ctx.fill();
    ctx.restore();
    if(isAdv){ /* 紅領巾三角巾尖 */
      ctx.fillStyle=scarfC;ctx.beginPath();
      ctx.moveTo(-13*s,-56*s);ctx.lineTo(15*s,-56*s);ctx.lineTo(1*s,-38*s);
      ctx.closePath();ctx.fill();
      ctx.strokeStyle="rgba(0,0,0,.25)";ctx.lineWidth=1.4*s;ctx.stroke();
      ctx.fillStyle=shade(scarfC,0.78);ctx.beginPath();
      ctx.moveTo(-13*s,-56*s);ctx.lineTo(1*s,-38*s);ctx.lineTo(-4*s,-56*s);
      ctx.closePath();ctx.fill();}
  }
  if(opts.number!=null){ctx.save();ctx.scale(face,1);ctx.fillStyle="#fff";
    ctx.font="900 "+Math.round(23*s)+"px sans-serif";ctx.textAlign="center";
    ctx.strokeStyle="rgba(0,0,0,.45)";ctx.lineWidth=3*s;
    ctx.strokeText(String(opts.number),2*s,(P.by+10)*s);
    ctx.fillText(String(opts.number),2*s,(P.by+10)*s);ctx.restore();}
  /* 前手臂/翅膀＋松鼠堅果 */
  if(sp==="chickknight"){
    bigWing(1,aAngR,1);
    var showShield=!(emo==="happy"||emo==="laugh"||emo==="angry"||emo==="surprised");
    if(showShield){ /* 木盾：金屬邊＋木紋板＋中央凸飾，隨招牌動作前頂放大 */
      var shScale=0.86+shieldEnv*0.30,shCx=(33+shieldEnv*7)*s,shCy=(-50-shieldEnv*4)*s;
      ctx.save();ctx.translate(shCx,shCy);ctx.rotate(-0.10+shieldEnv*0.10);ctx.scale(shScale,shScale);
      function shieldPath(inset){ctx.beginPath();
        ctx.moveTo((-15+inset)*s,(-19+inset)*s);
        ctx.quadraticCurveTo(0,(-23+inset)*s,(15-inset)*s,(-19+inset)*s);
        ctx.quadraticCurveTo((15-inset)*s,6*s,0,(21-inset)*s);
        ctx.quadraticCurveTo((-15+inset)*s,6*s,(-15+inset)*s,(-19+inset)*s);
        ctx.closePath();}
      shieldPath(0);ctx.fillStyle=col("#94a3b8");ctx.fill();
      ctx.strokeStyle="rgba(0,0,0,.35)";ctx.lineWidth=1.6*s;ctx.stroke();
      shieldPath(3.2);var wg=ctx.createLinearGradient(-12*s,-20*s,12*s,20*s);
      wg.addColorStop(0,col("#a9743f"));wg.addColorStop(0.55,col("#8a5a2b"));wg.addColorStop(1,col("#6b4423"));
      ctx.fillStyle=wg;ctx.fill();
      ctx.strokeStyle="rgba(60,36,12,.65)";ctx.lineWidth=1.8*s;
      [-6,0,6].forEach(function(px){ctx.beginPath();
        ctx.moveTo(px*s,-17*s);ctx.lineTo(px*0.55*s,15*s);ctx.stroke();});
      ctx.fillStyle=col("#cbd5e1");
      [[-11,-15],[11,-15],[-11,2],[11,2]].forEach(function(q){
        ctx.beginPath();ctx.arc(q[0]*s,q[1]*s,1.9*s,0,7);ctx.fill();});
      ell(ctx,0,-4*s,5.2*s,6.4*s,col("#b45309"));
      ctx.restore();
    }
  }
  else if(sp==="chicken"){
    ctx.save();ctx.translate(shX,shY+4*s);ctx.rotate(-0.5+aAngR*0.7);
    ell(ctx,4*s,9*s,8.5*s,17*s,fur,-0.35);ctx.restore();
  }else{
    var handR=limb(ctx,shX,shY,P.armL*s,P.armW*s,aAngR,fur,s);
    ell(ctx,handR.x,handR.y,(sp==="bear"?9:6.4)*s,(sp==="bear"?9:6.4)*s,fur);
    if(sp==="bear"){ctx.fillStyle=belly;
      [-4,0,4].forEach(function(dx){ctx.beginPath();
        ctx.arc(handR.x+dx*s,handR.y-5.5*s,2.1*s,0,7);ctx.fill();});}
    if(sp==="squirrel"){var nutY=(P.by-6)*s+Math.abs(osc)*2*s*(acting?1:0.3);
      ell(ctx,4*s,nutY,12*s,14*s,col("#b45309"));
      ctx.fillStyle=col("#7c2d12");ctx.beginPath();
      ctx.ellipse(4*s,nutY-12*s,13*s,7*s,0,Math.PI,7);ctx.fill();
      ctx.strokeStyle=col("#7c2d12");ctx.lineWidth=3*s;ctx.lineCap="round";
      ctx.beginPath();ctx.moveTo(4*s,nutY-18*s);
      ctx.quadraticCurveTo(8*s,nutY-23*s,13*s,nutY-22*s);ctx.stroke();}
  }
  if(isAdv&&advProp==="treasure"){ /* 寶箱 */
    ctx.save();ctx.translate(-38*s,-4*s);
    ctx.fillStyle=col("#8a5a2b");rr(ctx,-19*s,-16*s,38*s,18*s,3*s);ctx.fill();
    ctx.strokeStyle="rgba(0,0,0,.35)";ctx.lineWidth=1.6*s;ctx.stroke();
    ctx.save();ctx.translate(-19*s,-16*s);ctx.rotate(-0.85);
    ctx.fillStyle=col("#a9743f");rr(ctx,0,-11*s,38*s,12*s,5*s);ctx.fill();ctx.stroke();
    ctx.restore();
    ["#facc15","#38bdf8","#fb7185","#4ade80"].forEach(function(gc,i){
      ctx.fillStyle=col(gc);ctx.beginPath();
      ctx.arc((-11+i*7.5)*s,(-17-(i%2)*3.4)*s,4.2*s,0,7);ctx.fill();});
    ctx.fillStyle=col("#f59e0b");ctx.fillRect(-19*s,-7*s,38*s,4.4*s);
    rr(ctx,-4*s,-11*s,8*s,10*s,2*s);ctx.fill();
    ctx.fillStyle=col("#facc15");
    [[-24,3],[22,4],[15,7]].forEach(function(q){
      ctx.beginPath();ctx.ellipse(q[0]*s,q[1]*s,5.4*s,2.8*s,0,0,7);ctx.fill();});
    ctx.restore();
  }
  if(isAdv&&advProp==="dizzy"){ /* 白旗 */
    ctx.save();ctx.translate(38*s,-86*s);ctx.rotate(Math.sin(t*3.4)*0.10);
    ctx.strokeStyle=col("#8a5a2b");ctx.lineWidth=3.6*s;ctx.lineCap="round";
    ctx.beginPath();ctx.moveTo(0,34*s);ctx.lineTo(0,-26*s);ctx.stroke();
    ctx.fillStyle="#ffffff";ctx.beginPath();
    ctx.moveTo(0,-26*s);
    ctx.quadraticCurveTo(13*s,-29*s+Math.sin(t*7)*2.4*s,25*s,-23*s);
    ctx.quadraticCurveTo(13*s,-18*s,0,-14*s);ctx.closePath();ctx.fill();
    ctx.strokeStyle="rgba(100,116,139,.6)";ctx.lineWidth=1.5*s;ctx.stroke();
    ctx.restore();
  }
  if(isAdv&&advProp==="love")heartShape(ctx,4*s,-44*s,17*s,col("#fb7185"));
  if(sp==="mouseadv"&&(advReady>0.05)){ /* 彈弓 */
    ctx.save();ctx.translate(37*s,-56*s);ctx.rotate(-0.25);ctx.scale(1.3,1.3);
    ctx.strokeStyle=col("#8a5a2b");ctx.lineWidth=5*s;ctx.lineCap="round";
    ctx.beginPath();ctx.moveTo(0,16*s);ctx.lineTo(0,-4*s);ctx.stroke();
    ctx.beginPath();ctx.moveTo(0,-4*s);ctx.lineTo(-11*s,-19*s);
    ctx.moveTo(0,-4*s);ctx.lineTo(11*s,-19*s);ctx.stroke();
    ctx.strokeStyle=col("#dc2626");ctx.lineWidth=2.6*s;
    var pull=(6+Math.sin(t*9)*3.4)*s;
    ctx.beginPath();ctx.moveTo(-11*s,-19*s);ctx.lineTo(0,-19*s+pull);
    ctx.lineTo(11*s,-19*s);ctx.stroke();
    ell(ctx,0,-19*s+pull,4.6*s,4.6*s,col("#94a3b8"));
    ctx.restore();
  }
  if(sparkles>0.05){for(var si=0;si<5;si++){
    var sa=t*2.6+si*1.26,sr=(32+Math.sin(t*5+si)*7)*s;
    ctx.globalAlpha=(pose.alpha!=null?pose.alpha:1)*sparkles;
    sparkle(ctx,Math.cos(sa)*sr,-66*s+Math.sin(sa)*sr*0.8,(3.5+si%3)*s,
      si%2?col("#facc15"):col("#f9a8d4"));}
    ctx.globalAlpha=pose.alpha!=null?pose.alpha:1;}
  /* 頭 */
  var hr=P.hr*s*bd.head;
  ctx.save();ctx.translate(headDx,(P.hy)*s+headDy);ctx.rotate(headTilt);
  /* 耳朵（頭後） */
  if(sp==="cat"||sp==="fox"||sp==="squirrel"){
    var eh=sp==="fox"?24:sp==="squirrel"?17:19;
    [[-13,-0.16],[13,0.16]].forEach(function(e,ei){
      ctx.save();ctx.translate(e[0]*s,-hr*0.72);ctx.rotate(e[1]+sway2*(ei?0.06:-0.06));
      ctx.fillStyle=fur;ctx.beginPath();
      ctx.moveTo(-8*s,2*s);ctx.lineTo(0,-eh*s);ctx.lineTo(9*s,2*s);ctx.closePath();ctx.fill();
      ctx.strokeStyle="rgba(0,0,0,.24)";ctx.lineWidth=Math.max(1,1.3*s);ctx.stroke();
      ctx.fillStyle=col("#ffb3a0");ctx.beginPath();
      ctx.moveTo(-3.6*s,0);ctx.lineTo(0,-(eh-7)*s);ctx.lineTo(4.4*s,0);ctx.closePath();ctx.fill();
      if(sp==="squirrel"){ctx.strokeStyle=dark;ctx.lineWidth=3*s;ctx.lineCap="round";
        ctx.beginPath();ctx.moveTo(0,-eh*s);
        ctx.quadraticCurveTo(3*s,-(eh+7)*s,7*s,-(eh+8)*s);ctx.stroke();}
      ctx.restore();});
  }else if(sp==="rabbit"){
    [[-10,-0.14],[10,0.14]].forEach(function(e,ei){
      ctx.save();ctx.translate(e[0]*s,-hr*0.78);
      ctx.rotate(e[1]+earFlop*(ei?0.42:-0.42)+sway2*0.05);
      ell(ctx,0,-19*s,7.5*s,21*s,fur);ell(ctx,0,-18*s,3.8*s,15*s,dark);ctx.restore();});
  }else if(sp==="dog"){
    [[-1],[1]].forEach(function(e){
      ctx.save();ctx.translate(e[0]*hr*0.86,-hr*0.35);
      ctx.rotate(e[0]*(0.18+earFlop*0.25)+sway2*0.06);
      ell(ctx,e[0]*3*s,11*s,8*s,17*s,dark,e[0]*0.15);ctx.restore();});
  }else if(sp==="bear"){
    [[-15],[15]].forEach(function(e){
      ell(ctx,e[0]*s,-hr*0.80,9.5*s,9.5*s,fur);
      ell(ctx,e[0]*s,-hr*0.80,4.8*s,4.8*s,belly);});
  }else if(sp==="pig"){
    [[-14,-0.5],[14,0.5]].forEach(function(e){
      ctx.save();ctx.translate(e[0]*s,-hr*0.74);ctx.rotate(e[1]+earFlop*0.3);
      ctx.fillStyle=dark;ctx.beginPath();
      ctx.moveTo(-7*s,-4*s);ctx.lineTo(8*s,-6*s);ctx.lineTo(2*s,9*s);ctx.closePath();ctx.fill();
      ctx.restore();});
  }
  if(isAdv){ /* 生肖冒險者耳/角/鬃/羊毛 */
    if(sp==="mouseadv"){[-1,1].forEach(function(sd){
      ell(ctx,sd*17*s,-hr*0.72,13.5*s,13.5*s,fur);
      ell(ctx,sd*17*s,-hr*0.72,8*s,8*s,col("#f9a8b8"));});}
    else if(sp==="cowadv"){[-1,1].forEach(function(sd){
      ell(ctx,sd*23*s,-hr*0.28,10*s,6.5*s,fur,sd*0.5);
      ell(ctx,sd*23*s,-hr*0.28,5.5*s,3.6*s,col("#f9a8b8"),sd*0.5);
      ctx.save();ctx.translate(sd*13*s,-hr*0.88);ctx.rotate(sd*0.55);
      ctx.fillStyle=col("#e8dcc4");ctx.beginPath();
      ctx.moveTo(-4.4*s,4*s);ctx.quadraticCurveTo(0,-13*s,5*s,-16*s);
      ctx.quadraticCurveTo(4*s,-4*s,4.4*s,4*s);ctx.closePath();ctx.fill();
      ctx.strokeStyle="rgba(0,0,0,.25)";ctx.lineWidth=1.3*s;ctx.stroke();ctx.restore();});
      ell(ctx,0,-hr*0.96,11*s,6.5*s,dark);}
    else if(sp==="tigeradv"){[-1,1].forEach(function(sd){
      ell(ctx,sd*15*s,-hr*0.80,9*s,9*s,fur);
      ell(ctx,sd*15*s,-hr*0.80,4.6*s,4.6*s,col("#f9a8b8"));});}
    else if(sp==="bunnyadv"){[-1,1].forEach(function(sd){
      ctx.save();ctx.translate(sd*10*s,-hr*0.80);
      ctx.rotate(sd*(0.13+earFlop*0.85)+sway2*0.05);
      ell(ctx,0,-20*s,7.5*s,22*s,fur);ell(ctx,0,-19*s,3.8*s,16*s,col("#f9a8b8"));
      ctx.restore();});}
    else if(sp==="dragonadv"){[-1,1].forEach(function(sd){
      ctx.save();ctx.translate(sd*11*s,-hr*0.90);ctx.rotate(sd*0.42);
      ctx.fillStyle=col("#e8dcc4");ctx.beginPath();
      ctx.moveTo(-4.6*s,5*s);ctx.quadraticCurveTo(-1*s,-14*s,6*s,-19*s);
      ctx.quadraticCurveTo(3*s,-5*s,4.6*s,5*s);ctx.closePath();ctx.fill();
      ctx.strokeStyle="rgba(0,0,0,.25)";ctx.lineWidth=1.3*s;ctx.stroke();ctx.restore();
      ell(ctx,sd*20*s,-hr*0.30,6*s,9*s,fur,sd*0.4);});
      [-8,0,8].forEach(function(dx){ctx.fillStyle=dark;ctx.beginPath();
        ctx.moveTo((dx-4)*s,-hr*0.92);ctx.lineTo(dx*s,-hr*0.92-9*s);
        ctx.lineTo((dx+4)*s,-hr*0.92);ctx.closePath();ctx.fill();});}
    else if(sp==="horseadv"){[-1,1].forEach(function(sd){
      ctx.save();ctx.translate(sd*11*s,-hr*0.86);ctx.rotate(sd*0.18);
      ctx.fillStyle=fur;ctx.beginPath();
      ctx.moveTo(-5.4*s,3*s);ctx.lineTo(0,-15*s);ctx.lineTo(6*s,3*s);
      ctx.closePath();ctx.fill();
      ctx.fillStyle=col("#f9a8b8");ctx.beginPath();
      ctx.moveTo(-2.4*s,1*s);ctx.lineTo(0,-9*s);ctx.lineTo(3*s,1*s);
      ctx.closePath();ctx.fill();ctx.restore();});
      ctx.fillStyle=dark;ctx.beginPath(); /* 鬃毛 */
      ctx.moveTo(-13*s,-hr*0.55);
      ctx.quadraticCurveTo(-16*s,-hr*1.28,2*s,-hr*1.30);
      ctx.quadraticCurveTo(16*s,-hr*1.24,14*s,-hr*0.72);
      ctx.quadraticCurveTo(6*s,-hr*0.98,-2*s,-hr*0.80);
      ctx.quadraticCurveTo(-9*s,-hr*0.95,-13*s,-hr*0.55);ctx.closePath();ctx.fill();
      ell(ctx,-19*s,-hr*0.30,6.5*s,15*s,dark,0.25);}
    else if(sp==="goatadv"){[-1,1].forEach(function(sd){
      ell(ctx,sd*22*s,-hr*0.30,10.5*s,6*s,fur,sd*0.55);
      ell(ctx,sd*22*s,-hr*0.30,5.6*s,3.2*s,col("#f9a8b8"),sd*0.55);
      ctx.save();ctx.translate(sd*13*s,-hr*0.86);ctx.rotate(sd*0.7);
      ctx.strokeStyle=dark;ctx.lineWidth=5.4*s;ctx.lineCap="round";ctx.beginPath();
      ctx.arc(0,0,8.6*s,-0.4,2.5);ctx.stroke();ctx.restore();});}
    else if(sp==="monkeyadv"){[-1,1].forEach(function(sd){
      ell(ctx,sd*22*s,-hr*0.18,9.5*s,10.5*s,fur);
      ell(ctx,sd*22*s,-hr*0.18,5.4*s,6.4*s,col("#f6c39a"));});
      ell(ctx,0,-hr*1.02,6*s,5*s,dark);}
    else if(sp==="dogadv"){[-1,1].forEach(function(sd){
      ctx.save();ctx.translate(sd*hr*0.86,-hr*0.42);
      ctx.rotate(sd*(0.20+earFlop*0.2)+sway2*0.06);
      ell(ctx,sd*3*s,11*s,8.5*s,17*s,dark,sd*0.15);ctx.restore();});}
    else if(sp==="pigadv"){[-1,1].forEach(function(sd){
      ctx.save();ctx.translate(sd*14*s,-hr*0.76);ctx.rotate(sd*0.55+earFlop*0.25);
      ctx.fillStyle=fur;ctx.beginPath();
      ctx.moveTo(-7*s,-5*s);ctx.lineTo(9*s,-7*s);ctx.lineTo(3*s,9*s);
      ctx.closePath();ctx.fill();
      ctx.fillStyle=col("#f9a8b8");ctx.beginPath();
      ctx.moveTo(-3*s,-3*s);ctx.lineTo(5*s,-4.4*s);ctx.lineTo(2*s,5*s);
      ctx.closePath();ctx.fill();ctx.restore();});}
  }
  /* 頭本體：側面暗邊＋漸層＋高光 */
  ctx.fillStyle=shade(fur,0.60);ctx.beginPath();
  ctx.ellipse(4.5*s,-3.5*s,hr,hr*0.94,0,0,7);ctx.fill();
  ell(ctx,0,0,hr,hr*0.94,fur);
  if(sp==="goatadv"){for(var wi=0;wi<7;wi++){var wa=Math.PI*(0.08+wi*0.14);
      ell(ctx,Math.cos(wa)*hr*0.82,-Math.sin(wa)*hr*0.86,8.6*s,7.6*s,
        wi%2?fur:shade(fur,1.08));}}
  if(sp==="tigeradv"){ctx.strokeStyle=dark;ctx.lineWidth=3.6*s;ctx.lineCap="round";
    [-9,0,9].forEach(function(dx){ctx.beginPath();
      ctx.moveTo(dx*s,-hr*0.90);ctx.lineTo(dx*s,-hr*0.58);ctx.stroke();});
    [-1,1].forEach(function(sd){ctx.beginPath();
      ctx.moveTo(sd*hr*0.94,-4*s);ctx.lineTo(sd*hr*0.66,-1*s);ctx.stroke();});}
  if(sp==="cowadv")ell(ctx,-13*s,-hr*0.52,9*s,7.5*s,dark,0.4);
  if(sp==="monkeyadv")ell(ctx,0,3*s,hr*0.74,hr*0.72,col("#f6c39a"));
  if(sp==="chicken"){ /* 雞冠＋肉垂 */
    [-9,0,9].forEach(function(dx,i){
      ell(ctx,dx*s,-hr-(4+(i===1?4:0))*s,7*s,(i===1?10:8)*s,dark);});
    ell(ctx,7*s,15*s,4.6*s,7*s,dark);
  }
  if(sp==="chickknight"){ /* 大紅雞冠四瓣＋雙肉垂＋奶油頰羽 */
    ell(ctx,-14*s,10*s,6*s,8*s,belly,0.3);ell(ctx,16*s,10*s,5.4*s,7.4*s,belly,-0.3);
    [[-11,7,9],[-3.5,8,12],[4,8,11],[11,6.5,8]].forEach(function(q){
      ell(ctx,q[0]*s,-hr-(q[2]-4)*s,q[1]*s,q[2]*s,dark);});
    ell(ctx,3*s,16*s,4.4*s,7.5*s,dark);ell(ctx,10*s,15*s,4*s,6.6*s,dark);
    if(steam>0){ /* 憤怒鼻孔噴氣：兩團白氣 puff */
      var pu=0.8+Math.abs(Math.sin(t*6))*0.45;
      [-1,1].forEach(function(sd){
        ctx.save();ctx.translate(sd*27*s,-14*s);ctx.scale(pu,pu);
        ctx.fillStyle="rgba(255,255,255,.92)";
        [[0,0,7],[-6,2,5],[6,2,5],[0,-5,5.4]].forEach(function(q){
          ctx.beginPath();ctx.arc(q[0]*s,q[1]*s,q[2]*s,0,7);ctx.fill();});
        ctx.strokeStyle="rgba(120,130,150,.5)";ctx.lineWidth=1.4*s;
        ctx.beginPath();ctx.arc(0,0,7.6*s,0.4,2.4);ctx.stroke();ctx.restore();});
    }
  }
  if(sp==="cat"){ctx.strokeStyle=dark;ctx.lineWidth=3.2*s;ctx.lineCap="round";
    [-7,0,7].forEach(function(dx){ctx.beginPath();
      ctx.moveTo(dx*s,-hr*0.92);ctx.lineTo(dx*s,-hr*0.62);ctx.stroke();});}
  /* 口鼻部 */
  var emotion=emo;
  if(sp==="chicken"||sp==="chickknight"){
    var bo=(beakOpen>0.15||emotion==="happy"||emotion==="laugh"||emotion==="surprised")?(sp==="chickknight"?8:5):0;
    ctx.fillStyle=col("#f59e0b");ctx.beginPath();
    if(sp==="chickknight"){ctx.moveTo(-1*s,3*s);ctx.lineTo(24*s,9*s);ctx.lineTo(-1*s,13.5*s);}
    else{ctx.moveTo(2*s,4*s);ctx.lineTo(24*s,9*s);ctx.lineTo(2*s,12*s);}
    ctx.closePath();ctx.fill();
    ctx.strokeStyle="rgba(0,0,0,.25)";ctx.lineWidth=Math.max(1,1.2*s);ctx.stroke();
    if(bo){ctx.fillStyle=col("#d97706");ctx.beginPath();
      ctx.moveTo(3*s,12*s);ctx.lineTo(19*s,(12+bo)*s);ctx.lineTo(3*s,(15+bo)*s);
      ctx.closePath();ctx.fill();}
    animalFace(ctx,emotion,s*bd.head,t,false);
  }else if(sp==="pig"){
    animalFace(ctx,emotion,s*bd.head,t,false);
    var sn=1+snuffle*0.14*Math.abs(osc);
    ell(ctx,0,10*s,11*s*sn,8*s*sn,dark);
    ctx.fillStyle=shade(dark,0.55);
    ctx.beginPath();ctx.ellipse(-4.4*s,10*s,2.4*s,3.6*s,0,0,7);ctx.fill();
    ctx.beginPath();ctx.ellipse(4.4*s,10*s,2.4*s,3.6*s,0,0,7);ctx.fill();
    ctx.strokeStyle="#8a4b16";ctx.lineWidth=2.5*s;ctx.lineCap="round";ctx.beginPath();
    ctx.arc(0,17*s,5*s,0.2*Math.PI,0.8*Math.PI);ctx.stroke();
  }else if(isAdv){
    animalFace(ctx,emotion,s*bd.head,t,false);
    var noseC=col("#e88ca0");
    if(sp==="mouseadv"){ell(ctx,4*s,9*s,13*s,8.5*s,belly);
      ell(ctx,16*s,7*s,4.6*s,3.8*s,noseC);
      ctx.fillStyle="#fff";rr(ctx,6*s,14*s,7.5*s,7*s,1.8*s);ctx.fill();
      ctx.strokeStyle="rgba(0,0,0,.25)";ctx.lineWidth=1.1*s;ctx.stroke();
      ctx.beginPath();ctx.moveTo(9.7*s,14*s);ctx.lineTo(9.7*s,21*s);ctx.stroke();}
    else if(sp==="cowadv"){ell(ctx,1*s,11*s,15*s,10*s,col("#f6b8c4"));
      ctx.fillStyle=shade(noseC,0.72);
      ctx.beginPath();ctx.ellipse(-5.4*s,10*s,2.9*s,4*s,0.3,0,7);ctx.fill();
      ctx.beginPath();ctx.ellipse(7.4*s,10*s,2.9*s,4*s,-0.3,0,7);ctx.fill();
      ctx.strokeStyle="#a34d5e";ctx.lineWidth=2.4*s;ctx.lineCap="round";ctx.beginPath();
      ctx.arc(1*s,15*s,6*s,0.2*Math.PI,0.8*Math.PI);ctx.stroke();}
    else if(sp==="pigadv"){ell(ctx,1*s,10*s,12*s,9*s,col("#f6a8bc"));
      ctx.fillStyle=shade(noseC,0.7);
      ctx.beginPath();ctx.ellipse(-3.6*s,10*s,2.6*s,3.9*s,0,0,7);ctx.fill();
      ctx.beginPath();ctx.ellipse(5.6*s,10*s,2.6*s,3.9*s,0,0,7);ctx.fill();}
    else if(sp==="horseadv"){ell(ctx,5*s,11*s,14*s,10*s,col("#f0c491"));
      ctx.fillStyle=shade(dark,0.8);
      ctx.beginPath();ctx.ellipse(0,9*s,2.7*s,3.8*s,0.3,0,7);ctx.fill();
      ctx.beginPath();ctx.ellipse(11*s,9*s,2.7*s,3.8*s,-0.3,0,7);ctx.fill();
      ctx.strokeStyle="#8a5a2b";ctx.lineWidth=2.4*s;ctx.lineCap="round";ctx.beginPath();
      ctx.arc(5*s,15*s,6.4*s,0.2*Math.PI,0.8*Math.PI);ctx.stroke();}
    else if(sp==="dragonadv"||sp==="snakeadv"){
      ell(ctx,5*s,10*s,13.5*s,8.6*s,belly);
      ctx.fillStyle=shade(dark,0.85);
      ctx.beginPath();ctx.arc(11*s,6.4*s,1.9*s,0,7);ctx.fill();
      ctx.beginPath();ctx.arc(16*s,8.4*s,1.7*s,0,7);ctx.fill();
      if(emotion==="tease"||emotion==="ready"||tongue>0.1){
        ctx.strokeStyle=col("#e8433f");ctx.lineWidth=3*s;ctx.lineCap="round";
        var tl=(sp==="snakeadv"?13:9)*s;
        ctx.beginPath();ctx.moveTo(13*s,14*s);ctx.lineTo(13*s+tl,17*s);
        ctx.moveTo(13*s+tl,17*s);ctx.lineTo(16*s+tl,12.6*s);
        ctx.moveTo(13*s+tl,17*s);ctx.lineTo(17*s+tl,20.6*s);ctx.stroke();}
      if(sp==="dragonadv"){ctx.fillStyle="#fff";ctx.beginPath();
        ctx.moveTo(8*s,15*s);ctx.lineTo(11*s,15*s);ctx.lineTo(9.5*s,20*s);
        ctx.closePath();ctx.fill();}}
    else{ /* 虎/兔/羊/猴/狗 圓嘴 */
      ell(ctx,1*s,10*s,12.5*s,9*s,belly);
      ctx.fillStyle=sp==="dogadv"?"#20242b":noseC;
      ctx.beginPath();ctx.ellipse(1*s,5.4*s,sp==="dogadv"?5:4*s,3.4*s,0,0,7);ctx.fill();
      ctx.fillStyle="rgba(255,255,255,.7)";ctx.beginPath();
      ctx.arc(-0.4*s,4.2*s,1.2*s,0,7);ctx.fill();
      if(sp==="bunnyadv"){ctx.fillStyle="#fff";rr(ctx,-3*s,14*s,8*s,7.5*s,1.8*s);ctx.fill();
        ctx.strokeStyle="rgba(0,0,0,.25)";ctx.lineWidth=1.1*s;ctx.stroke();
        ctx.beginPath();ctx.moveTo(1*s,14*s);ctx.lineTo(1*s,21.5*s);ctx.stroke();}
      if(tongue>0.1&&(sp==="dogadv"||sp==="tigeradv"||sp==="monkeyadv")){
        ctx.fillStyle=col("#f87171");ctx.beginPath();
        ctx.ellipse(5*s,(16+tongue*2.4)*s,4.4*s,(5.4+tongue*3.6)*s,0.15,0,7);ctx.fill();}
    }
    if(emotion==="tease"){ctx.fillStyle=col("#f87171");ctx.beginPath();
      ctx.ellipse(7*s,18*s,4.2*s,6.4*s,0.3,0,7);ctx.fill();
      ctx.strokeStyle="rgba(0,0,0,.2)";ctx.lineWidth=1.2*s;ctx.stroke();}
    if(sp==="mouseadv"||sp==="tigeradv"||sp==="bunnyadv"||sp==="monkeyadv"){
      ctx.strokeStyle="rgba(60,50,40,.5)";ctx.lineWidth=1.6*s;ctx.lineCap="round";
      [-1,1].forEach(function(sd){[-3,2].forEach(function(dy){
        ctx.beginPath();ctx.moveTo(sd*13*s,(8+dy)*s);
        ctx.lineTo(sd*26*s,(6+dy*1.8)*s);ctx.stroke();});});}
  }else{
    /* 嘴巴區（狐狸尖嘴/熊狗貓兔圓嘴） */
    if(sp==="fox"){ctx.fillStyle=belly;ctx.beginPath();
      ctx.moveTo(-13*s,5*s);ctx.quadraticCurveTo(0,26*s,17*s,9*s);
      ctx.quadraticCurveTo(6*s,3*s,-13*s,5*s);ctx.closePath();ctx.fill();
      ctx.strokeStyle="rgba(0,0,0,.18)";ctx.lineWidth=Math.max(1,1.2*s);ctx.stroke();}
    else ell(ctx,0,10*s,(sp==="bear"?13:11)*s,9*s,belly);
    animalFace(ctx,emotion,s*bd.head,t,true);
    /* 鼻子 */
    ctx.fillStyle=sp==="rabbit"||sp==="cat"?col("#f472b6"):"#20242b";
    ctx.beginPath();ctx.ellipse(sp==="fox"?13*s:0,(sp==="fox"?8:5)*s,
      (sp==="dog"||sp==="bear"?5:3.6)*s,(sp==="dog"||sp==="bear"?3.8:2.8)*s,0,0,7);ctx.fill();
    ctx.fillStyle="rgba(255,255,255,.7)";ctx.beginPath();
    ctx.arc((sp==="fox"?11.6:-1.4)*s,(sp==="fox"?6.6:3.8)*s,1.2*s,0,7);ctx.fill();
    if(sp==="rabbit"){ctx.fillStyle="#fff";ctx.strokeStyle="rgba(0,0,0,.25)";
      ctx.lineWidth=Math.max(1,1.1*s);rr(ctx,-4.5*s,14*s,9*s,8*s,2*s);ctx.fill();ctx.stroke();
      ctx.beginPath();ctx.moveTo(0,14*s);ctx.lineTo(0,22*s);ctx.stroke();}
    if(tongue>0.1&&(sp==="dog"||sp==="cat")){
      ctx.fillStyle=col("#f87171");ctx.beginPath();
      ctx.ellipse(sp==="dog"?3*s:8*s,(15+tongue*3)*s,4.4*s,(5+tongue*4)*s,0.15,0,7);ctx.fill();}
    if(sp==="cat"||sp==="fox"||sp==="squirrel"||sp==="rabbit"){
      ctx.strokeStyle="rgba(60,50,40,.55)";ctx.lineWidth=1.7*s;ctx.lineCap="round";
      [-1,1].forEach(function(sd){[-3,2].forEach(function(dy){
        ctx.beginPath();ctx.moveTo(sd*13*s,(8+dy)*s);
        ctx.lineTo(sd*25*s,(6+dy*1.8)*s);ctx.stroke();});});}
  }
  ctx.restore(); /* 頭 */
  ctx.restore(); /* 上半身 */
  if(ADV[sp]||["think","sleepy","treasure","dizzy","tease","love","beg","ready"].indexOf(emo)>=0)
    emotionFX(ctx,emo,s,t,(P.hy)*s+headDy);
  ctx.restore();
}
function draw(ctx,id,x,y,size,pose,opts){
  var c=byId(id);pose=pose||{};opts=opts||{};
  if(drawSprite(ctx,c,x,y,size,pose,opts))return; /* 生肖原圖優先 */
  if(c.kind==="animal")return drawAnimal(ctx,c,x,y,size,pose,opts);
  var s=size/100,face=pose.face<0?-1:1,night=opts.night||0;
  var dim=1-night*0.35;
  function col(v){return shade(v,dim);}
  var shirt=col(opts.shirt||c.shirt),pants=col(opts.pants||c.pants),
      skin=col(opts.skin||c.skin),hair=col(opts.hair||c.hair);
  var t=pose.t!=null?pose.t:(Date.now()/1000);
  var off=hashId(c.id)*6.5; /* 各角色相位錯開，不整齊劃一 */
  var moving=!!pose.moving,slide=!!pose.slide;
  /* 招牌動作排程：pose.action 指定→2.4s 一輪連續演；idle→6.5s 一輪演 1.5s */
  var actName=null,actP=0,amp=pose.amp!=null?pose.amp:1;
  if(!moving&&!slide){
    if(pose.action&&pose.action!=="none"){actName=pose.action===true?c.move:pose.action;
      var ph=((t+off)%2.4+2.4)%2.4;if(ph<1.5)actP=ph/1.5;}
    else if(pose.action!=="none"&&pose.idle!==false){actName=c.move;amp*=0.65;
      var ph2=((t+off)%6.5+6.5)%6.5;if(ph2<1.5)actP=ph2/1.5;}
  }
  var acting=actName&&actP>0,env=acting?Math.sin(actP*Math.PI):0;
  var osc=acting?Math.sin(actP*Math.PI*4):0,osc2=acting?Math.sin(actP*Math.PI*2):0;
  /* 姿勢參數（由 stance 出發，idle/動作再疊加） */
  var st=c.stance,bd=c.build;
  var lean=st.lean,headTilt=st.headTilt;
  var armL=st.armL,armR=st.armR,legL=st.legL,legR=st.legR;
  var bodyY=0,spinX=1,crouch=0,sparkles=0;
  if(!moving&&!slide&&pose.idle!==false){ /* idle 呼吸律動 */
    var br=Math.sin(t*2.2+off*3);
    bodyY+=br*1.6*s;lean+=Math.sin(t*1.4+off*2)*0.035;
    headTilt+=Math.sin(t*1.1+off*4)*0.05;
    armL+=br*0.07;armR-=br*0.07;
  }
  if(acting){
    var A=amp*env;
    if(actName==="wave"){armR=2.7*A+st.armR*(1-A);armR+=osc*0.55*A;headTilt+=0.14*A;bodyY-=Math.abs(osc2)*3*s*A;}
    else if(actName==="float"){bodyY-= (10+Math.sin(actP*Math.PI*2)*4)*s*A;armL-=0.45*A;armR+=0.45*A;
      legL+=osc*0.4*A;legR-=osc*0.4*A;lean+=osc2*0.12*A;}
    else if(actName==="stealth"){crouch=0.24*A;lean+=0.30*A;armL=-1.7*A+st.armL*(1-A);
      armR=1.3*A+st.armR*(1-A);legL-=0.5*A;legR+=0.5*A;}
    else if(actName==="spin"||actName==="twirl"){spinX=Math.cos(actP*Math.PI*2);
      armL-=1.3*A;armR+=1.3*A;bodyY-=Math.sin(actP*Math.PI)*7*s*A;
      if(actName==="twirl")sparkles=A;}
    else if(actName==="bow"){lean+=0.42*A;headTilt+=0.25*A;armL=0.65*A+st.armL*(1-A);armR=0.65*A+st.armR*(1-A);}
    else if(actName==="cast"){armR=2.1*A+st.armR*(1-A)+osc*0.5*A;armL-=0.6*A;sparkles=A;lean-=0.08*A;}
    else if(actName==="slash"){armR=(2.6-2.6*actP)*A+st.armR*(1-A);lean+=0.22*A;legL-=0.3*A;legR+=0.3*A;}
    else if(actName==="laugh"){lean-=0.22*A;headTilt-=0.30*A;bodyY-=Math.abs(osc)*3.5*s*A;
      armL=0.95*A+st.armL*(1-A);armR=0.95*A+st.armR*(1-A);}
    else if(actName==="beep"){armL+= (Math.floor(actP*6)%2?0.9:-0.2)*A;armR+=(Math.floor(actP*6)%2?-0.2:0.9)*A;
      headTilt+= (Math.floor(actP*4)%2?0.16:-0.16)*A;sparkles=A*0.7;}
    else if(actName==="punch"){armR=1.55*A+st.armR*(1-A)+Math.max(0,osc)*0.5*A;
      armL=1.35*A+st.armL*(1-A)+Math.max(0,-osc)*0.5*A;lean+=0.14*A;bodyY-=Math.abs(osc)*2*s*A;}
    else if(actName==="toss"){armR=1.5*A+st.armR*(1-A)+osc*0.45*A;armL-=0.4*A;
      bodyY-=Math.abs(osc2)*4*s*A;sparkles=A*0.6;}
    else if(actName==="glide"){lean+=0.20*A;armL=-1.5*A+st.armL*(1-A);armR=1.5*A+st.armR*(1-A);
      legL=-0.75*A+st.legL*(1-A);legR=0.75*A+st.legR*(1-A);bodyY-=3*s*A;}
    else if(actName==="waddle"){lean+=osc*0.20*A;bodyY-=Math.abs(osc)*3*s*A;
      armL-=osc*0.5*A;armR+=osc*0.5*A;headTilt+=osc*0.12*A;}
    else if(actName==="stomp"){legR=0.85*Math.abs(osc2)*A+st.legR*(1-A);lean+=0.16*A;
      armL+=0.7*A;armR+=0.7*A;headTilt-=0.12*A;}
    else if(actName==="hero"){armR=3.0*A+st.armR*(1-A);armL=0.5*A+st.armL*(1-A);
      bodyY-=Math.sin(actP*Math.PI)*9*s*A;lean-=0.06*A;sparkles=A*0.8;}
    else if(actName==="jump"){bodyY-=Math.sin(actP*Math.PI)*20*s*A;armL-=1.6*A;armR+=1.6*A;
      legL-=0.5*A;legR+=0.5*A;}
    else if(actName==="kick"){legR=1.35*A+st.legR*(1-A);lean-=0.18*A;armL-=0.9*A;armR+=0.6*A;}
    else if(actName==="dance"){lean+=osc*0.16*A;armL+=osc*0.9*A;armR-=osc*0.9*A;
      bodyY-=Math.abs(osc2)*4*s*A;headTilt+=osc*0.14*A;}
  }
  ctx.save();ctx.translate(x,y);
  if(pose.alpha!=null)ctx.globalAlpha=pose.alpha;
  var airH=Math.max(0,-bodyY);
  if(opts.shadow!==false){ctx.fillStyle="rgba(0,0,0,.32)";
    var shw=30*s*Math.max(0.45,1-airH/(70*s));
    ctx.beginPath();ctx.ellipse(4*s,2*s,shw,8*s*(shw/(30*s)),0,0,7);ctx.fill();}
  var squash=pose.squash||0;
  ctx.scale(face*(1+squash*0.25)*spinX*bd.w,(1-squash*0.3)*(1-crouch)*bd.h);
  if(slide)ctx.rotate(-0.55);
  var walk=moving?Math.sin((pose.walk||0)*Math.PI*2):0;
  var bob=moving?Math.abs(Math.cos((pose.walk||0)*Math.PI*2))*4*s:0;
  ctx.translate(0,-bob+bodyY);
  var d=9*s,sway=Math.sin(t*3+off*5),sway2=Math.sin(t*2.3+off*7);
  /* 尾巴（貓/狐/恐龍）先畫在身體後，左右搖 */
  if(c.id==="cat"||c.id==="fox"||c.id==="dino"){
    var tailCol=c.id==="fox"?col("#ea580c"):c.id==="dino"?col("#16a34a"):hair;
    ctx.save();ctx.translate(-15*s,-42*s);ctx.rotate(0.7+sway*0.28);
    var tg=ctx.createLinearGradient(0,0,0,34*s);
    tg.addColorStop(0,tailCol);tg.addColorStop(1,shade(tailCol,0.6));
    ctx.fillStyle=tg;ctx.beginPath();
    ctx.moveTo(-5*s,0);ctx.quadraticCurveTo(-11*s,20*s,-2*s,36*s);
    ctx.quadraticCurveTo(7*s,20*s,6*s,0);ctx.closePath();ctx.fill();
    if(c.id==="fox"){ctx.fillStyle=col("#fff7ed");ctx.beginPath();
      ctx.ellipse(-1*s,31*s,5.5*s,7*s,0.2,0,7);ctx.fill();}
    ctx.restore();
  }
  /* 腿：走路擺動；idle 用 stance 不對稱站姿（一腳前一腳後） */
  var lAngL=moving?walk*0.62:legL,lAngR=moving?-walk*0.62:legR;
  var hipY=-40*s;
  var footL=limb(ctx,-8*s,hipY,33*s,11.5*s,lAngL,shade(pants,0.88),s);
  var footR=limb(ctx,8*s,hipY,33*s,11.5*s,lAngR,pants,s);
  /* 鞋（腳尖朝前、角度各異） */
  [[footL,lAngL],[footR,lAngR]].forEach(function(f){
    ctx.save();ctx.translate(f[0].x,f[0].y);ctx.rotate(-f[1]*0.55);
    ctx.fillStyle=col("#1f2937");rr(ctx,-7*s,-3.5*s,19*s,7*s,3.5*s);ctx.fill();
    ctx.fillStyle="rgba(255,255,255,.75)";ctx.fillRect(-7*s,1.6*s,19*s,2*s);ctx.restore();});
  /* 上半身繞髖部傾斜/扭腰（腿站穩不倒，鞠躬/大笑/蹲伏才成立） */
  ctx.save();ctx.translate(0,hipY);ctx.rotate(lean);ctx.translate(0,-hipY);
  /* 披風（飄動）/背包 */
  if(c.acc==="cape"){var fl=sway*4*s+(moving?6*s:0);
    var cg=ctx.createLinearGradient(0,-76*s,0,-4*s);
    cg.addColorStop(0,col("#ef4444"));cg.addColorStop(1,col("#991b1b"));
    ctx.fillStyle=cg;ctx.beginPath();
    ctx.moveTo(-14*s,-74*s);
    ctx.quadraticCurveTo(-30*s-fl,-40*s,-32*s-fl*1.4,-4*s+Math.abs(sway)*3*s);
    ctx.quadraticCurveTo(-18*s,-10*s,-7*s,-6*s);
    ctx.lineTo(-5*s,-74*s);ctx.closePath();ctx.fill();}
  if(c.acc==="backpack")box(ctx,-31*s,-76*s+sway2*1.2*s,13*s,34*s,d*0.7,col("#f59e0b"));
  /* 後手臂 */
  var aAngL=moving?-walk*0.55:armL,aAngR=moving?walk*0.55:armR;
  var handL=limb(ctx,-17*s,-69*s,29*s,10*s,aAngL,shade(shirt,0.80),s);
  ctx.fillStyle=c.acc==="gloves"?col("#dc2626"):skin;
  ctx.beginPath();ctx.arc(handL.x,handL.y,(c.acc==="gloves"?8:5.5)*s,0,7);ctx.fill();
  /* 身體：上窄下寬梯形＋圓角＋側面暗邊，不再是直筒 */
  var tw=17*s,bw2=20*s,ty=-78*s,by=-36*s;
  ctx.fillStyle=shade(shirt,0.55); /* 右側面 */
  ctx.beginPath();ctx.moveTo(tw,ty+3*s);ctx.lineTo(tw+d,ty+3*s-d*0.6);
  ctx.lineTo(bw2+d,by-d*0.6);ctx.lineTo(bw2,by);ctx.closePath();ctx.fill();
  var bg=ctx.createLinearGradient(-tw,ty,bw2,by);
  bg.addColorStop(0,shade(shirt,1.22));bg.addColorStop(0.55,shirt);bg.addColorStop(1,shade(shirt,0.76));
  ctx.fillStyle=bg;ctx.beginPath();
  ctx.moveTo(-tw,ty+6*s);ctx.quadraticCurveTo(-tw,ty,-tw+7*s,ty);
  ctx.lineTo(tw-7*s,ty);ctx.quadraticCurveTo(tw,ty,tw,ty+6*s);
  ctx.lineTo(bw2,by-5*s);ctx.quadraticCurveTo(bw2,by,bw2-6*s,by);
  ctx.lineTo(-bw2+6*s,by);ctx.quadraticCurveTo(-bw2,by,-bw2,by-5*s);
  ctx.closePath();ctx.fill();
  ctx.strokeStyle="rgba(0,0,0,.25)";ctx.lineWidth=Math.max(1,1.4*s);ctx.stroke();
  ctx.fillStyle="rgba(255,255,255,.32)";rr(ctx,-tw+3*s,ty+5*s,5*s,30*s,2.5*s);ctx.fill();
  /* 身體細節：肚皮/胸甲/面板/腰帶 */
  if(c.id==="penguin"||c.id==="dino"||c.id==="panda"){
    ctx.fillStyle=c.id==="dino"?col("#fef9c3"):col("#ffffff");
    ctx.beginPath();ctx.ellipse(2*s,-52*s,12.5*s,15*s,0,0,7);ctx.fill();}
  else if(c.id==="robot"||c.id==="astro"){
    ctx.fillStyle=col("#334155");rr(ctx,-11*s,-70*s,22*s,17*s,4*s);ctx.fill();
    ["#ef4444","#facc15","#22c55e"].forEach(function(cc,i){
      ctx.fillStyle=col(cc);ctx.beginPath();
      ctx.arc((-6+i*6)*s,-62*s,2.6*s,0,7);ctx.fill();});
    ctx.fillStyle=col("#38bdf8");ctx.fillRect(-8*s,-57*s,16*s,3*s);}
  else if(c.id==="knight"){
    ctx.strokeStyle=shade(shirt,0.6);ctx.lineWidth=2.4*s;ctx.beginPath();
    ctx.moveTo(0,ty+4*s);ctx.lineTo(0,by-8*s);ctx.stroke();
    ctx.fillStyle=col("#facc15");sparkle(ctx,0,-60*s,6*s,col("#facc15"));}
  else if(c.id==="hero"){
    ctx.fillStyle=col("#facc15");ctx.beginPath();ctx.arc(0,-60*s,8*s,0,7);ctx.fill();
    ctx.fillStyle=col("#dc2626");ctx.font="900 "+Math.round(13*s)+"px sans-serif";
    ctx.textAlign="center";ctx.fillText("★",0,-55.5*s);}
  ctx.fillStyle="rgba(255,255,255,.5)";ctx.fillRect(-bw2+1*s,-43*s,(bw2-1*s)*2,5*s); /* 腰帶 */
  if(opts.number!=null){ctx.save();ctx.scale(face,1);ctx.fillStyle="#fff";
    ctx.font="900 "+Math.round(24*s)+"px sans-serif";ctx.textAlign="center";
    ctx.strokeStyle="rgba(0,0,0,.45)";ctx.lineWidth=3*s;
    ctx.strokeText(String(opts.number),0,-48*s);ctx.fillText(String(opts.number),0,-48*s);ctx.restore();}
  /* 前手臂＋武器（跟著手走） */
  var handR=limb(ctx,17*s,-69*s,29*s,10*s,aAngR,shirt,s);
  ctx.fillStyle=c.acc==="gloves"?col("#dc2626"):skin;
  ctx.beginPath();ctx.arc(handR.x,handR.y,(c.acc==="gloves"?8.5:5.5)*s,0,7);ctx.fill();
  if(c.acc==="sword"){ctx.save();ctx.translate(handR.x,handR.y);
    ctx.rotate(Math.PI-aAngR-0.45);
    var sg=ctx.createLinearGradient(-3*s,0,3*s,0);
    sg.addColorStop(0,col("#e2e8f0"));sg.addColorStop(1,col("#94a3b8"));
    ctx.fillStyle=sg;ctx.beginPath();
    ctx.moveTo(-3.8*s,0);ctx.lineTo(0,-48*s);ctx.lineTo(3.8*s,0);ctx.closePath();ctx.fill();
    ctx.fillStyle=col("#f59e0b");ctx.fillRect(-9*s,-3*s,18*s,5*s);
    ctx.fillStyle=col("#7a4a21");ctx.fillRect(-2.4*s,2*s,4.8*s,9*s);ctx.restore();}
  if(c.acc==="wand"){ctx.save();ctx.translate(handR.x,handR.y);ctx.rotate(Math.PI-aAngR-0.35);
    ctx.strokeStyle=col("#7a4a21");ctx.lineWidth=4*s;ctx.lineCap="round";
    ctx.beginPath();ctx.moveTo(0,6*s);ctx.lineTo(0,-32*s);ctx.stroke();
    sparkle(ctx,0,-38*s,(7+ (sparkles?Math.sin(t*14)*2:0))*s,col("#facc15"));ctx.restore();}
  if(sparkles>0.05){for(var si=0;si<5;si++){
    var sa=t*2.6+si*1.26,sr=(30+Math.sin(t*5+si)*7)*s;
    ctx.globalAlpha=(pose.alpha!=null?pose.alpha:1)*sparkles;
    sparkle(ctx,Math.cos(sa)*sr,-72*s+Math.sin(sa)*sr*0.8,(3.5+si%3)*s,
      si%2?col("#facc15"):col("#f9a8d4"));}
    ctx.globalAlpha=pose.alpha!=null?pose.alpha:1;}
  /* 頭：圓角方塊＋側面，整顆可歪頭 */
  var headS=bd.head,hw=20*s*headS,hh=19*s*headS;
  ctx.save();ctx.translate(1.5*s,-94*s);ctx.rotate(headTilt);
  ctx.fillStyle=shade(skin,0.62);rr(ctx,-hw+5*s,-hh-4*s,hw*2,hh*2,9*s*headS);ctx.fill();
  var hg=ctx.createLinearGradient(-hw,-hh,hw,hh);
  hg.addColorStop(0,shade(skin,1.14));hg.addColorStop(0.6,skin);hg.addColorStop(1,shade(skin,0.82));
  ctx.fillStyle=hg;rr(ctx,-hw,-hh,hw*2,hh*2,9*s*headS);ctx.fill();
  ctx.strokeStyle="rgba(0,0,0,.22)";ctx.lineWidth=Math.max(1,1.3*s);ctx.stroke();
  ctx.fillStyle="rgba(255,255,255,.30)";rr(ctx,-hw+3.5*s,-hh+4*s,6*s,hh*1.1,3*s);ctx.fill();
  drawFace(ctx,pose.emotion||c.emotion,s*headS,skin,t);
  /* 髮型/帽子/動物耳（耳朵/帽子跟著律動搖） */
  var hs=c.hairStyle,hy=-hh;
  ctx.fillStyle=hair;
  if(hs==="helmet"){ctx.strokeStyle=col("#e2e8f0");ctx.lineWidth=6*s;
    ctx.beginPath();ctx.arc(0,0,27*s*headS,0,7);ctx.stroke();
    ctx.fillStyle="rgba(186,230,253,.30)";ctx.beginPath();ctx.arc(0,0,27*s*headS,0,7);ctx.fill();
    ctx.strokeStyle="rgba(255,255,255,.8)";ctx.lineWidth=3.4*s;ctx.beginPath();
    ctx.arc(0,0,23*s*headS,Math.PI*1.15,Math.PI*1.5);ctx.stroke();}
  else if(hs==="ninja"){rr(ctx,-hw,hy,hw*2,13*s,5*s);ctx.fill();
    ctx.save();ctx.translate(-hw,hy+5*s);ctx.rotate(sway*0.22);
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-17*s,-9*s);ctx.lineTo(-14*s,8*s);ctx.closePath();ctx.fill();
    ctx.restore();
    ctx.fillStyle=col("#e2e8f0");ctx.beginPath();ctx.arc(6*s,hy+6.5*s,3.4*s,0,7);ctx.fill();}
  else if(hs==="catears"||hs==="foxears"||hs==="pandaears"||hs==="bunnyears"){
    var eh=hs==="bunnyears"?30:hs==="foxears"?21:17;
    [[-15,-0.14],[7,0.14]].forEach(function(e,ei){
      ctx.save();ctx.translate(e[0]*s,hy+3*s);
      ctx.rotate(e[1]+sway*(ei?0.10:-0.10)+(acting&&actName==="punch"?-0.18*env:0));
      ctx.fillStyle=hair;ctx.beginPath();
      if(hs==="pandaears")ctx.arc(6.5*s,-6*s,8.5*s,0,7);
      else{ctx.moveTo(0,0);ctx.lineTo(5*s,-eh*s);ctx.lineTo(13*s,0);ctx.closePath();}
      ctx.fill();
      ctx.fillStyle=col("#ffb3a0");ctx.beginPath();
      if(hs==="pandaears")ctx.arc(6.5*s,-6*s,4.2*s,0,7);
      else{ctx.moveTo(3.5*s,-1*s);ctx.lineTo(5.5*s,-(eh-6)*s);ctx.lineTo(9.5*s,-1*s);ctx.closePath();}
      ctx.fill();ctx.restore();});
    ctx.fillStyle=hair;rr(ctx,-hw,hy,hw*2,9*s,4*s);ctx.fill();
    if(hs==="catears"||hs==="foxears"){ /* 瀏海尖角 */
      ctx.beginPath();ctx.moveTo(-12*s,hy+8*s);ctx.lineTo(-6*s,hy+15*s);ctx.lineTo(0,hy+8*s);
      ctx.lineTo(6*s,hy+15*s);ctx.lineTo(12*s,hy+8*s);ctx.closePath();ctx.fill();}
  }
  else if(hs==="wizard"||hs==="witch"){ctx.save();ctx.rotate(sway2*0.05);ctx.fillStyle=shirt;
    ctx.beginPath();ctx.moveTo(-5*s,hy-35*s);
    ctx.quadraticCurveTo(6*s+sway*3*s,hy-18*s,22*s,hy+2*s);
    ctx.lineTo(-24*s,hy+2*s);ctx.quadraticCurveTo(-12*s,hy-16*s,-5*s,hy-35*s);
    ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.ellipse(0,hy+3*s,30*s,6*s,0,0,7);ctx.fill();
    ctx.fillStyle=col("#facc15");sparkle(ctx,-1*s,hy-15*s,5.5*s,col("#facc15"));ctx.restore();}
  else if(hs==="crown"){ctx.beginPath();
    ctx.moveTo(-18*s,hy+4*s);ctx.lineTo(-18*s,hy-14*s);ctx.lineTo(-8*s,hy-4*s);ctx.lineTo(0,hy-18*s);
    ctx.lineTo(8*s,hy-4*s);ctx.lineTo(18*s,hy-14*s);ctx.lineTo(18*s,hy+4*s);ctx.closePath();
    ctx.fillStyle=col("#facc15");ctx.fill();
    ctx.fillStyle=col("#e11d48");ctx.beginPath();ctx.arc(0,hy-5*s,3.2*s,0,7);ctx.fill();}
  else if(hs==="pirate"){ctx.save();ctx.rotate(-0.07+sway2*0.04);
    ctx.beginPath();ctx.ellipse(0,hy+2*s,28*s,11*s,0,Math.PI,7);ctx.fill();
    rr(ctx,-28*s,hy-2*s,56*s,7*s,3.5*s);ctx.fill();
    ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(0,hy-7*s,6*s,0,7);ctx.fill();
    ctx.fillStyle="#20242b";ctx.beginPath();
    ctx.arc(-2.2*s,hy-8*s,1.5*s,0,7);ctx.arc(2.2*s,hy-8*s,1.5*s,0,7);ctx.fill();ctx.restore();}
  else if(hs==="antenna"){var ab=Math.sin(t*7+off*9)*(acting?3.4:1.4)*s;
    ctx.strokeStyle=hair;ctx.lineWidth=4*s;ctx.lineCap="round";ctx.beginPath();
    ctx.moveTo(0,hy);ctx.quadraticCurveTo(ab,hy-9*s,ab*1.6,hy-16*s);ctx.stroke();
    ctx.fillStyle=col((t%1.2)<0.6?"#ef4444":"#fca5a5");
    ctx.beginPath();ctx.arc(ab*1.6,hy-20*s,6*s,0,7);ctx.fill();
    ctx.fillStyle=shade(skin,0.8);rr(ctx,-hw,hy,hw*2,6*s,3*s);ctx.fill();}
  else if(hs==="chef"){ctx.fillStyle=col("#ffffff");
    var puff=1+Math.sin(t*2.2+off*3)*0.03;
    ctx.beginPath();ctx.arc(-11*s,hy-4*s,12*s*puff,0,7);ctx.arc(11*s,hy-4*s,12*s*puff,0,7);
    ctx.arc(0,hy-12*s,14*s*puff,0,7);ctx.fill();
    rr(ctx,-hw,hy-2*s,hw*2,9*s,3*s);ctx.fill();}
  else if(hs==="cap"){ctx.save();ctx.rotate(-0.10);
    ctx.beginPath();ctx.ellipse(0,hy+3*s,21*s,13*s,0,Math.PI,7);ctx.fill();
    rr(ctx,6*s,hy-1*s,28*s,5.5*s,2.8*s);ctx.fill();ctx.restore();}
  else if(hs==="penguin"){ctx.fillStyle=col("#1e293b");
    ctx.beginPath();ctx.ellipse(0,hy+7*s,hw,13*s,0,Math.PI,7);ctx.fill();
    ctx.fillRect(-hw,hy+4*s,hw*2,5*s);
    ctx.fillStyle=col("#f59e0b");ctx.beginPath();
    ctx.moveTo(13*s,3*s);ctx.lineTo(28*s,7*s);ctx.lineTo(13*s,11*s);ctx.closePath();ctx.fill();}
  else if(hs==="dino"){for(var i=0;i<4;i++){ctx.beginPath();
      var dx=(-16+i*10)*s;ctx.moveTo(dx,hy+2*s);
      ctx.lineTo(dx+5*s+sway*1.4*s,hy-13*s);ctx.lineTo(dx+10*s,hy+2*s);
      ctx.closePath();ctx.fill();}}
  else if(hs==="spiky"){ctx.beginPath();
    ctx.moveTo(-hw,hy+9*s);ctx.lineTo(-14*s,hy-14*s);ctx.lineTo(-5*s,hy-2*s);ctx.lineTo(2*s,hy-18*s);
    ctx.lineTo(10*s,hy-3*s);ctx.lineTo(18*s,hy-13*s);ctx.lineTo(hw,hy+9*s);ctx.closePath();ctx.fill();}
  else rr(ctx,-hw,hy,hw*2,11*s,4*s),ctx.fill();
  if(c.acc==="bow"){ctx.save();ctx.translate(16*s,hy-1*s);ctx.rotate(sway*0.16);
    ctx.fillStyle=col("#e8433f");
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-14*s,-10*s);ctx.lineTo(-12*s,8*s);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(14*s,-10*s);ctx.lineTo(12*s,8*s);ctx.closePath();ctx.fill();
    ctx.fillStyle=col("#facc15");ctx.beginPath();ctx.arc(0,0,3.4*s,0,7);ctx.fill();ctx.restore();}
  if(c.acc==="headphones"){ctx.strokeStyle=col("#263238");ctx.lineWidth=5*s;
    ctx.beginPath();ctx.arc(0,2*s,24*s,Math.PI,7);ctx.stroke();
    ctx.fillStyle=col("#263238");rr(ctx,-27*s,-3*s,8*s,16*s,3*s);ctx.fill();
    rr(ctx,19*s,-3*s,8*s,16*s,3*s);ctx.fill();
    ctx.fillStyle=col("#38bdf8");ctx.beginPath();ctx.arc(23*s,5*s,2.6*s,0,7);ctx.fill();}
  ctx.restore(); /* 頭 */
  if(c.acc==="scarf"){ctx.fillStyle=col("#dc2626");rr(ctx,-18*s,-79.5*s,36*s,8*s,4*s);ctx.fill();
    ctx.save();ctx.translate(-16*s,-74*s);ctx.rotate(0.25+sway*0.30);
    rr(ctx,-4.5*s,0,9*s,23*s,4*s);ctx.fill();ctx.restore();}
  ctx.restore(); /* 上半身傾斜 */
  if(["think","sleepy","treasure","dizzy","tease","love","beg","ready"].indexOf(pose.emotion||c.emotion)>=0)
    emotionFX(ctx,pose.emotion||c.emotion,s,t,-94*s);
  ctx.restore();
}
function preview(id,size,opts){
  opts=opts||{};
  var cv=document.createElement("canvas");
  var dpr=Math.min(2,global.devicePixelRatio||1);
  cv.width=size*dpr;cv.height=size*dpr;
  cv.style.width=size+"px";cv.style.height=size+"px";cv.style.display="block";
  var ctx=cv.getContext("2d");
  /* 定格在招牌動作中段，人物牆每位姿勢都不同、不整齊 */
  var cc=byId(id);
  var t=opts.t!=null?opts.t:(-hashId(cc.id)*6.5+
    ((cc.move==="spin"||cc.move==="twirl")?0.2:0.75));
  var pose={face:opts.face||1,
    action:opts.action==null?true:(opts.action===false?"none":opts.action),
    t:t,emotion:opts.emotion};
  function render(){ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,size,size);
    draw(ctx,id,size/2,size*0.97,size*0.72,pose,{});}
  render();
  if(SPRITE_IDS[cc.id]){ /* 原圖未到先畫程序版，到貨後原地重畫換原圖 */
    ensureZodiac();
    var tries=0;
    (function again(){
      if(spriteImg(cc.id,spriteStateFor(cc,pose))){render();return;}
      if(zodState===3||tries++>60)return;
      setTimeout(again,150);})();}
  return cv;
}
/* 動物 SVG（大富翁 DOM 場合）：底座＋側面暗邊＋肚皮＋物種耳/尾/口鼻＋情緒臉 */
function svgAnimal(c,base){
  var sp=c.species,st=c.stance,lean=(st.lean*57).toFixed(1),ht=(st.headTilt*57).toFixed(1);
  var fur=c.skin,dark=c.hair,belly=c.shirt;
  var tail="",ears="",muzzle="",extra="";
  if(ADV[sp]){
    if(sp==="mouseadv")tail='<path d="M30 76 Q4 80 8 48" stroke="#e8a0a0" stroke-width="5" fill="none" stroke-linecap="round"/>';
    else if(sp==="cowadv")tail='<path d="M28 56 Q16 74 20 88" stroke="'+fur+'" stroke-width="6" fill="none" stroke-linecap="round"/><ellipse cx="20" cy="90" rx="6" ry="8" fill="'+dark+'"/>';
    else if(sp==="tigeradv")tail='<ellipse cx="20" cy="64" rx="8" ry="24" fill="'+fur+'" transform="rotate(24 20 64)"/><path d="M13 50 L27 54 M11 64 L25 68 M13 78 L26 81" stroke="'+dark+'" stroke-width="4.4" stroke-linecap="round"/>';
    else if(sp==="bunnyadv")tail='<circle cx="26" cy="72" r="9" fill="#ffffff"/>';
    else if(sp==="dragonadv")tail='<path d="M34 58 Q6 44 14 20 Q26 34 30 44 Q38 30 44 44 Q36 52 34 58 Z" fill="#e8a33d" stroke="rgba(146,64,14,.6)"/><path d="M66 58 Q92 44 86 20 Q74 34 70 44 Q62 30 56 44 Q64 52 66 58 Z" fill="#e8a33d" stroke="rgba(146,64,14,.6)"/><ellipse cx="22" cy="72" rx="7" ry="18" fill="'+fur+'" transform="rotate(30 22 72)"/>';
    else if(sp==="snakeadv")tail='<ellipse cx="50" cy="86" rx="32" ry="11" fill="'+fur+'"/><ellipse cx="50" cy="76" rx="25" ry="10" fill="'+shade(fur,1.06)+'"/>';
    else if(sp==="horseadv")tail='<ellipse cx="20" cy="66" rx="10" ry="25" fill="'+dark+'" transform="rotate(22 20 66)"/>';
    else if(sp==="goatadv")tail='<circle cx="25" cy="64" r="8" fill="'+fur+'"/>';
    else if(sp==="monkeyadv")tail='<path d="M30 74 Q4 76 8 48 Q10 34 24 38" stroke="'+fur+'" stroke-width="7" fill="none" stroke-linecap="round"/>';
    else if(sp==="dogadv")tail='<ellipse cx="22" cy="56" rx="8.5" ry="18" fill="'+fur+'" transform="rotate(36 22 56)"/>';
    else if(sp==="pigadv")tail='<path d="M26 58 a7 7 0 1 1 7 7 a4 4 0 1 0 -4 -4" stroke="#e88ca0" stroke-width="4" fill="none" stroke-linecap="round"/>';
  }
  else if(sp==="squirrel")tail='<ellipse cx="22" cy="52" rx="13" ry="30" fill="'+dark+'" transform="rotate(18 22 52)"/>'
    +'<ellipse cx="17" cy="36" rx="8" ry="17" fill="'+fur+'" transform="rotate(24 17 36)"/>';
  else if(sp==="fox")tail='<ellipse cx="20" cy="62" rx="12" ry="24" fill="'+fur+'" transform="rotate(28 20 62)"/>'
    +'<ellipse cx="13" cy="80" rx="8" ry="10" fill="#fff7ed" transform="rotate(28 13 80)"/>';
  else if(sp==="cat")tail='<path d="M30 74 Q8 78 12 52" stroke="'+fur+'" stroke-width="9" fill="none" stroke-linecap="round"/>'
    +'<path d="M11 60 Q11 55 12 52" stroke="'+dark+'" stroke-width="9" fill="none" stroke-linecap="round"/>';
  else if(sp==="dog")tail='<ellipse cx="24" cy="58" rx="6" ry="15" fill="'+dark+'" transform="rotate(38 24 58)"/>';
  else if(sp==="rabbit")tail='<circle cx="26" cy="72" r="9" fill="#ffffff"/>';
  else if(sp==="bear")tail='<circle cx="24" cy="66" r="8" fill="'+dark+'"/>';
  else if(sp==="pig")tail='<path d="M26 58 a7 7 0 1 1 7 7 a4 4 0 1 0 -4 -4" stroke="'+dark+'" stroke-width="4" fill="none" stroke-linecap="round"/>';
  else if(sp==="chicken")tail='<ellipse cx="25" cy="48" rx="6" ry="14" fill="#fde68a" transform="rotate(42 25 48)"/>'
    +'<ellipse cx="29" cy="44" rx="6" ry="15" fill="'+fur+'" transform="rotate(18 29 44)"/>';
  else if(sp==="chickknight")tail='<ellipse cx="20" cy="46" rx="6.5" ry="16" fill="#d94f16" transform="rotate(48 20 46)"/>'
    +'<ellipse cx="25" cy="42" rx="6.5" ry="17" fill="#e86a17" transform="rotate(28 25 42)"/>'
    +'<ellipse cx="30" cy="41" rx="6" ry="16" fill="#f59e0b" transform="rotate(10 30 41)"/>';
  if(ADV[sp]){
    if(sp==="mouseadv")ears='<circle cx="34" cy="12" r="13" fill="'+fur+'"/><circle cx="68" cy="12" r="13" fill="'+fur+'"/><circle cx="34" cy="12" r="7.6" fill="#f9a8b8"/><circle cx="68" cy="12" r="7.6" fill="#f9a8b8"/>';
    else if(sp==="cowadv")ears='<ellipse cx="28" cy="24" rx="10" ry="6" fill="'+fur+'" transform="rotate(-28 28 24)"/><ellipse cx="74" cy="24" rx="10" ry="6" fill="'+fur+'" transform="rotate(28 74 24)"/><path d="M38 12 Q34 0 42 -3 Q40 6 43 12 Z" fill="#e8dcc4"/><path d="M64 12 Q68 0 60 -3 Q62 6 59 12 Z" fill="#e8dcc4"/>';
    else if(sp==="tigeradv")ears='<circle cx="36" cy="12" r="9" fill="'+fur+'"/><circle cx="66" cy="12" r="9" fill="'+fur+'"/><circle cx="36" cy="12" r="4.4" fill="#f9a8b8"/><circle cx="66" cy="12" r="4.4" fill="#f9a8b8"/>';
    else if(sp==="bunnyadv")ears='<ellipse cx="40" cy="0" rx="7.4" ry="20" fill="'+fur+'" transform="rotate(-9 40 0)"/><ellipse cx="62" cy="0" rx="7.4" ry="20" fill="'+fur+'" transform="rotate(9 62 0)"/><ellipse cx="40" cy="1" rx="3.6" ry="14" fill="#f9a8b8" transform="rotate(-9 40 1)"/><ellipse cx="62" cy="1" rx="3.6" ry="14" fill="#f9a8b8" transform="rotate(9 62 1)"/>';
    else if(sp==="dragonadv")ears='<path d="M38 12 Q33 -2 42 -6 Q40 5 44 12 Z" fill="#e8dcc4"/><path d="M64 12 Q69 -2 60 -6 Q62 5 58 12 Z" fill="#e8dcc4"/>';
    else if(sp==="horseadv")ears='<polygon points="36,14 40,-2 46,13" fill="'+fur+'"/><polygon points="56,13 62,-2 66,14" fill="'+fur+'"/><path d="M38 14 Q36 0 52 -2 Q66 0 64 14 Q58 6 50 9 Q42 6 38 14 Z" fill="'+dark+'"/>';
    else if(sp==="goatadv")ears='<ellipse cx="28" cy="24" rx="10.5" ry="5.6" fill="'+fur+'" transform="rotate(-30 28 24)"/><ellipse cx="74" cy="24" rx="10.5" ry="5.6" fill="'+fur+'" transform="rotate(30 74 24)"/><path d="M40 10 a8.6 8.6 0 1 1 -7 -10" stroke="'+dark+'" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M62 10 a8.6 8.6 0 1 0 7 -10" stroke="'+dark+'" stroke-width="5" fill="none" stroke-linecap="round"/>';
    else if(sp==="monkeyadv")ears='<circle cx="29" cy="26" r="9.5" fill="'+fur+'"/><circle cx="73" cy="26" r="9.5" fill="'+fur+'"/><circle cx="29" cy="26" r="5.2" fill="#f6c39a"/><circle cx="73" cy="26" r="5.2" fill="#f6c39a"/>';
    else if(sp==="dogadv")ears='<ellipse cx="29" cy="30" rx="8.5" ry="16" fill="'+dark+'" transform="rotate(14 29 30)"/><ellipse cx="73" cy="30" rx="8.5" ry="16" fill="'+dark+'" transform="rotate(-14 73 30)"/>';
    else if(sp==="pigadv")ears='<polygon points="34,14 47,9 42,22" fill="'+fur+'"/><polygon points="68,14 55,9 60,22" fill="'+fur+'"/>';
  }
  if(sp==="cat"||sp==="fox"||sp==="squirrel"){
    var eh=sp==="fox"?22:sp==="squirrel"?15:18;
    ears='<polygon points="36,16 40,'+(16-eh)+' 48,14" fill="'+fur+'" stroke="rgba(0,0,0,.22)"/>'
      +'<polygon points="54,14 62,'+(16-eh)+' 66,16" fill="'+fur+'" stroke="rgba(0,0,0,.22)"/>'
      +'<polygon points="39,14 41,'+(18-eh+6)+' 45,13" fill="#ffb3a0"/>'
      +'<polygon points="57,13 61,'+(18-eh+6)+' 63,14" fill="#ffb3a0"/>';}
  else if(sp==="rabbit")ears='<ellipse cx="41" cy="4" rx="7" ry="19" fill="'+fur+'" transform="rotate(-10 41 4)"/>'
    +'<ellipse cx="61" cy="4" rx="7" ry="19" fill="'+fur+'" transform="rotate(10 61 4)"/>'
    +'<ellipse cx="41" cy="5" rx="3.4" ry="13" fill="'+dark+'" transform="rotate(-10 41 5)"/>'
    +'<ellipse cx="61" cy="5" rx="3.4" ry="13" fill="'+dark+'" transform="rotate(10 61 5)"/>';
  else if(sp==="dog")ears='<ellipse cx="29" cy="30" rx="8" ry="16" fill="'+dark+'" transform="rotate(14 29 30)"/>'
    +'<ellipse cx="73" cy="30" rx="8" ry="16" fill="'+dark+'" transform="rotate(-14 73 30)"/>';
  else if(sp==="bear")ears='<circle cx="35" cy="13" r="9" fill="'+fur+'"/><circle cx="67" cy="13" r="9" fill="'+fur+'"/>'
    +'<circle cx="35" cy="13" r="4.4" fill="'+belly+'"/><circle cx="67" cy="13" r="4.4" fill="'+belly+'"/>';
  else if(sp==="pig")ears='<polygon points="34,14 46,10 42,22" fill="'+dark+'"/>'
    +'<polygon points="68,14 56,10 60,22" fill="'+dark+'"/>';
  else if(sp==="chicken")ears='<circle cx="42" cy="6" r="6.4" fill="'+dark+'"/>'
    +'<circle cx="51" cy="2" r="7.4" fill="'+dark+'"/><circle cx="60" cy="6" r="6.4" fill="'+dark+'"/>';
  else if(sp==="chickknight")ears='<ellipse cx="40" cy="7" rx="6.4" ry="8.6" fill="'+dark+'"/>'
    +'<ellipse cx="48" cy="3" rx="7.2" ry="10.6" fill="'+dark+'"/>'
    +'<ellipse cx="56" cy="4" rx="7" ry="10" fill="'+dark+'"/>'
    +'<ellipse cx="63" cy="8" rx="5.8" ry="7.6" fill="'+dark+'"/>';
  var e=c.emotion,face="";
  var eyeY=27;
  if(e==="happy"||e==="laugh")face='<path d="M40 28 Q44 23 48 28 M56 28 Q60 23 64 28" stroke="#20242b" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
  else if(e==="angry"||e==="determined")face='<path d="M39 20 L48 24 M65 20 L56 24" stroke="#3a2a1a" stroke-width="2.8" stroke-linecap="round"/>'
    +'<circle cx="44" cy="'+eyeY+'" r="2.8" fill="#20242b"/><circle cx="60" cy="'+eyeY+'" r="2.8" fill="#20242b"/>';
  else if(e==="surprised")face='<circle cx="44" cy="'+eyeY+'" r="3.7" fill="#20242b"/><circle cx="60" cy="'+eyeY+'" r="3.7" fill="#20242b"/>';
  else if(e==="shy")face='<path d="M40 26 Q44 30 48 26 M56 26 Q60 30 64 26" stroke="#20242b" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
  else if(e==="wink")face='<circle cx="44" cy="'+eyeY+'" r="3.3" fill="#20242b"/>'
    +'<path d="M56 28 Q60 23 64 28" stroke="#20242b" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
  else face='<circle cx="44" cy="'+eyeY+'" r="2.9" fill="#20242b"/><circle cx="60" cy="'+eyeY+'" r="2.9" fill="#20242b"/>'
    +'<circle cx="45" cy="26" r="1" fill="#fff"/><circle cx="61" cy="26" r="1" fill="#fff"/>';
  if(ADV[sp]){
    if(sp==="cowadv")muzzle='<ellipse cx="52" cy="38" rx="15" ry="10" fill="#f6b8c4"/><ellipse cx="46" cy="37" rx="2.8" ry="3.9" fill="#c97a8c"/><ellipse cx="58" cy="37" rx="2.8" ry="3.9" fill="#c97a8c"/>';
    else if(sp==="pigadv")muzzle='<ellipse cx="52" cy="37" rx="12" ry="9" fill="#f6a8bc"/><ellipse cx="47.6" cy="37" rx="2.5" ry="3.8" fill="#c97a8c"/><ellipse cx="56.4" cy="37" rx="2.5" ry="3.8" fill="#c97a8c"/>';
    else if(sp==="mouseadv")muzzle='<ellipse cx="55" cy="37" rx="13" ry="8.4" fill="'+belly+'"/><ellipse cx="67" cy="35" rx="4.4" ry="3.7" fill="#e88ca0"/><rect x="56" y="42" width="7.5" height="7" rx="1.8" fill="#fff" stroke="rgba(0,0,0,.25)"/>';
    else if(sp==="horseadv")muzzle='<ellipse cx="56" cy="38" rx="14" ry="10" fill="#f0c491"/><ellipse cx="50" cy="36" rx="2.6" ry="3.7" fill="#6b4423"/><ellipse cx="62" cy="36" rx="2.6" ry="3.7" fill="#6b4423"/>';
    else muzzle='<ellipse cx="52" cy="38" rx="12.5" ry="9" fill="'+belly+'"/><ellipse cx="52" cy="33" rx="'+(sp==="dogadv"?5:4)+'" ry="3.4" fill="'+(sp==="dogadv"?"#20242b":"#e88ca0")+'"/>'
      +(sp==="bunnyadv"?'<rect x="48" y="42" width="8" height="7.5" rx="1.8" fill="#fff" stroke="rgba(0,0,0,.25)"/>':"")
      +(sp==="tigeradv"?'<path d="M43 12 L43 20 M52 10 L52 18 M61 12 L61 20" stroke="'+dark+'" stroke-width="3.4" stroke-linecap="round"/>':"")
      +(sp==="goatadv"?'<circle cx="40" cy="12" r="7.6" fill="'+fur+'"/><circle cx="52" cy="8" r="8.4" fill="'+fur+'"/><circle cx="64" cy="12" r="7.6" fill="'+fur+'"/>':"");
    if(e==="ready")muzzle+='<rect x="46" y="42" width="12" height="6" rx="1.8" fill="#fff" stroke="#7c2d12" stroke-width="2"/>';
  }
  else if(sp==="chicken"||sp==="chickknight"){
    muzzle='<polygon points="48,31 70,36 48,41" fill="#f59e0b" stroke="rgba(0,0,0,.22)"/>'
      +'<ellipse cx="55" cy="44" rx="4" ry="6" fill="'+dark+'"/>';
    if(sp==="chickknight")muzzle+='<ellipse cx="48" cy="43" rx="3.6" ry="5.6" fill="'+dark+'"/>'
      +'<polygon points="48,41 64,42 48,46" fill="#d97706"/>';
  }else if(sp==="pig"){
    muzzle='<ellipse cx="52" cy="37" rx="11" ry="8" fill="'+dark+'"/>'
      +'<ellipse cx="47.6" cy="37" rx="2.3" ry="3.5" fill="'+shade(dark,0.55)+'"/>'
      +'<ellipse cx="56.4" cy="37" rx="2.3" ry="3.5" fill="'+shade(dark,0.55)+'"/>'
      +'<path d="M47 47 Q52 50 57 47" stroke="#8a4b16" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
  }else{
    muzzle='<ellipse cx="52" cy="38" rx="'+(sp==="fox"?15:12)+'" ry="9" fill="'+belly+'"/>'
      +'<ellipse cx="'+(sp==="fox"?63:52)+'" cy="'+(sp==="fox"?34:33)+'" rx="'+(sp==="dog"||sp==="bear"?5:3.6)
      +'" ry="'+(sp==="dog"||sp==="bear"?3.8:2.8)+'" fill="'+(sp==="rabbit"||sp==="cat"?"#f472b6":"#20242b")+'"/>';
    if(e==="happy"||e==="laugh")muzzle+='<ellipse cx="52" cy="43" rx="5" ry="4" fill="#7c2d12"/>';
    else if(e==="angry"||e==="determined")muzzle+='<path d="M47 44 Q52 40 57 44" stroke="#7c2d12" stroke-width="2.5" fill="none" stroke-linecap="round"/>';
    else if(e==="surprised")muzzle+='<ellipse cx="52" cy="43" rx="3.2" ry="4" fill="#7c2d12"/>';
    else muzzle+='<path d="M47 41 Q52 45 57 41" stroke="#8a4b16" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
    if(sp==="rabbit")muzzle+='<rect x="47.5" y="43" width="9" height="8" rx="2" fill="#fff" stroke="rgba(0,0,0,.25)"/>';
    if(sp==="cat"||sp==="fox"||sp==="squirrel"||sp==="rabbit")
      muzzle+='<path d="M38 36 L27 33 M38 40 L27 42 M66 36 L77 33 M66 40 L77 42" stroke="rgba(60,50,40,.55)" stroke-width="1.7" stroke-linecap="round"/>';
  }
  if(ADV[sp])extra='<path d="M36 46 L66 70" stroke="#6b4423" stroke-width="6" stroke-linecap="round"/>'
    +'<rect x="30" y="68" width="40" height="7" rx="3" fill="#8a5a2b"/>'
    +'<rect x="47" y="68.6" width="8" height="5.8" rx="1.6" fill="#cbd5e1"/>'
    +'<rect x="33" y="74" width="8" height="9" rx="2.2" fill="#8a5a2b"/>'
    +'<rect x="62" y="70" width="14" height="15" rx="3.4" fill="#8a5a2b" stroke="rgba(0,0,0,.3)"/>'
    +'<rect x="62" y="70" width="14" height="6" rx="3.4" fill="#6b4423"/>'
    +'<path d="M32 42 Q50 50 68 42 L51 60 L35 50 Z" fill="#dc2626" stroke="rgba(0,0,0,.25)"/>';
  else if(sp==="squirrel")extra='<ellipse cx="54" cy="62" rx="10" ry="12" fill="#b45309"/>'
    +'<path d="M44 58 a10 6 0 0 1 20 0 Z" fill="#7c2d12"/>';
  if(sp==="chickknight")extra= /* 圍巾＋斜背帶＋腰帶小包＋側背包＋木盾 */
    '<path d="M36 46 L66 70" stroke="#6b4423" stroke-width="6" stroke-linecap="round"/>'
    +'<rect x="30" y="68" width="40" height="7" rx="3" fill="#8a5a2b"/>'
    +'<rect x="47" y="68.6" width="8" height="5.8" rx="1.6" fill="#cbd5e1"/>'
    +'<rect x="33" y="74" width="8" height="9" rx="2.2" fill="#8a5a2b"/>'
    +'<rect x="33" y="74" width="8" height="4" rx="2.2" fill="#6b4423"/>'
    +'<rect x="62" y="70" width="14" height="15" rx="3.4" fill="#8a5a2b" stroke="rgba(0,0,0,.3)"/>'
    +'<rect x="62" y="70" width="14" height="6" rx="3.4" fill="#6b4423"/>'
    +'<path d="M32 44 Q50 52 68 44 L65 52 Q50 58 35 52 Z" fill="#9a7b52" stroke="rgba(0,0,0,.28)"/>'
    +'<g transform="rotate(-6 82 58)"><path d="M70 42 Q82 37 94 42 Q94 62 82 76 Q70 62 70 42 Z" fill="#94a3b8" stroke="rgba(0,0,0,.35)"/>'
    +'<path d="M73 45 Q82 41 91 45 Q91 60 82 72 Q73 60 73 45 Z" fill="#8a5a2b"/>'
    +'<path d="M78 44 L79 68 M86 44 L85 68" stroke="rgba(60,36,12,.65)" stroke-width="1.8"/>'
    +'<ellipse cx="82" cy="54" rx="4.6" ry="5.6" fill="#b45309"/></g>';
  var armLx=50+Math.sin(st.armL)*22,armLy=58+Math.cos(st.armL)*22;
  var armRx=50+Math.sin(st.armR)*22,armRy=58+Math.cos(st.armR)*22;
  var arms=sp==="chickknight"
    ?'<ellipse cx="26" cy="58" rx="8" ry="18" fill="'+shade(fur,0.88)+'" transform="rotate(38 26 58)"/>'
     +'<ellipse cx="30" cy="54" rx="7" ry="16" fill="'+fur+'" transform="rotate(18 30 54)"/>'
     +'<ellipse cx="72" cy="56" rx="7.4" ry="16" fill="'+fur+'" transform="rotate(-30 72 56)"/>'
    :sp==="chicken"
    ?'<ellipse cx="30" cy="62" rx="8" ry="15" fill="'+shade(fur,0.9)+'" transform="rotate(24 30 62)"/>'
     +'<ellipse cx="72" cy="62" rx="8" ry="15" fill="'+fur+'" transform="rotate(-24 72 62)"/>'
    :'<line x1="32" y1="58" x2="'+(32+(armLx-50)).toFixed(1)+'" y2="'+armLy.toFixed(1)+'" stroke="'+shade(fur,0.88)+'" stroke-width="10" stroke-linecap="round"/>'
     +'<line x1="70" y1="58" x2="'+(70+(armRx-50)).toFixed(1)+'" y2="'+armRy.toFixed(1)+'" stroke="'+fur+'" stroke-width="10" stroke-linecap="round"/>';
  var feetSvg=(sp==="chicken"||sp==="chickknight")
    ?'<path d="M42 84 L36 92 M42 84 L42 93 M42 84 L49 92 M62 84 L56 92 M62 84 L62 93 M62 84 L69 92" stroke="'+c.pants+'" stroke-width="3.4" stroke-linecap="round"/>'
    :'<ellipse cx="40" cy="90" rx="'+(sp==="rabbit"?14:10)+'" ry="6" fill="'+c.pants+'"/>'
     +'<ellipse cx="64" cy="90" rx="'+(sp==="rabbit"?14:10)+'" ry="6" fill="'+c.pants+'"/>';
  return '<svg viewBox="0 0 100 100" style="display:block;width:100%;height:100%;overflow:visible" aria-hidden="true">'
    +'<ellipse cx="52" cy="94" rx="30" ry="6" fill="rgba(0,0,0,.35)"/>'
    +'<ellipse cx="50" cy="91" rx="30" ry="7.5" fill="'+shade(base,0.55)+'"/>'
    +'<ellipse cx="50" cy="88" rx="30" ry="7.5" fill="'+base+'"/>'
    +'<g transform="rotate('+lean+' 50 88)">'+tail
    +'<ellipse cx="55" cy="61" rx="25" ry="26" fill="'+shade(fur,0.58)+'"/>'
    +'<ellipse cx="50" cy="64" rx="25" ry="26" fill="'+fur+'" stroke="rgba(0,0,0,.22)"/>'
    +'<ellipse cx="53" cy="71" rx="14" ry="16" fill="'+belly+'"/>'
    +'<ellipse cx="38" cy="48" rx="8" ry="5" fill="rgba(255,255,255,.35)" transform="rotate(-32 38 48)"/>'
    +arms+extra+feetSvg
    +'<g transform="rotate('+ht+' 52 28)">'+ears
    +'<ellipse cx="56" cy="25" rx="22" ry="20" fill="'+shade(fur,0.60)+'"/>'
    +'<ellipse cx="52" cy="28" rx="22" ry="20" fill="'+fur+'" stroke="rgba(0,0,0,.22)"/>'
    +'<ellipse cx="40" cy="17" rx="7" ry="4.4" fill="rgba(255,255,255,.35)" transform="rotate(-32 40 17)"/>'
    +face+muzzle
    +'<circle cx="70" cy="35" r="4" fill="rgba(255,120,120,.5)"/>'
    +'<circle cx="34" cy="35" r="4" fill="rgba(255,120,120,.5)"/>'
    +'</g></g></svg>';
}
function svg(id,color){
  var c=byId(id),base=color||c.shirt,st=c.stance;
  var spr=svgSprite(c,base);if(spr)return spr; /* 生肖原圖優先 */
  if(c.kind==="animal")return svgAnimal(c,base);
  var lean=(st.lean*57).toFixed(1),ht=(st.headTilt*57).toFixed(1);
  function bx(x,y,w,h,col){var d=7;
    return '<polygon points="'+(x+w)+','+y+' '+(x+w+d)+','+(y-d*0.6)+' '+(x+w+d)+','+(y+h-d*0.6)+' '+(x+w)+','+(y+h)+'" fill="'+shade(col,0.55)+'"/>'
      +'<polygon points="'+x+','+y+' '+(x+d)+','+(y-d*0.6)+' '+(x+w+d)+','+(y-d*0.6)+' '+(x+w)+','+y+'" fill="'+shade(col,1.35)+'"/>'
      +'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="4" fill="'+col+'" stroke="rgba(0,0,0,.25)"/>';}
  function arm(x,y,ang,col){var ex=x+Math.sin(ang)*24,ey=y+Math.cos(ang)*24;
    return '<line x1="'+x+'" y1="'+y+'" x2="'+ex.toFixed(1)+'" y2="'+ey.toFixed(1)+
      '" stroke="'+col+'" stroke-width="10" stroke-linecap="round"/>'
      +'<circle cx="'+ex.toFixed(1)+'" cy="'+ey.toFixed(1)+'" r="5" fill="'+c.skin+'"/>';}
  function leg(x,ang){var ex=x+Math.sin(ang)*24,ey=64+Math.cos(ang)*24;
    return '<line x1="'+x+'" y1="64" x2="'+ex.toFixed(1)+'" y2="'+ey.toFixed(1)+
      '" stroke="'+c.pants+'" stroke-width="11" stroke-linecap="round"/>'
      +'<rect x="'+(ex-6).toFixed(1)+'" y="'+(ey-2).toFixed(1)+'" width="16" height="6" rx="3" fill="#1f2937"/>';}
  var face="";
  var e=c.emotion;
  if(e==="happy"||e==="laugh")face='<path d="M52 26 Q56 21 60 26 M64 26 Q68 21 72 26" stroke="#20242b" stroke-width="2.6" fill="none" stroke-linecap="round"/>'
    +'<ellipse cx="62" cy="33" rx="5" ry="4" fill="#7c2d12"/>';
  else if(e==="angry"||e==="determined")face='<path d="M51 20 L60 24 M73 20 L64 24" stroke="#3a2a1a" stroke-width="2.8" stroke-linecap="round"/>'
    +'<circle cx="56" cy="27" r="2.8" fill="#20242b"/><circle cx="68" cy="27" r="2.8" fill="#20242b"/>'
    +'<path d="M57 36 Q62 32 67 36" stroke="#7c2d12" stroke-width="2.6" fill="none" stroke-linecap="round"/>';
  else if(e==="surprised")face='<circle cx="56" cy="26" r="3.6" fill="#20242b"/><circle cx="68" cy="26" r="3.6" fill="#20242b"/>'
    +'<ellipse cx="62" cy="34" rx="3.2" ry="4" fill="#7c2d12"/>';
  else if(e==="shy")face='<path d="M52 25 Q56 29 60 25 M64 25 Q68 29 72 25" stroke="#20242b" stroke-width="2.6" fill="none" stroke-linecap="round"/>'
    +'<path d="M58 33 Q62 36 66 33" stroke="#a34d16" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
  else if(e==="wink")face='<circle cx="56" cy="26" r="3.2" fill="#20242b"/>'
    +'<path d="M64 26 Q68 21 72 26" stroke="#20242b" stroke-width="2.6" fill="none" stroke-linecap="round"/>'
    +'<path d="M57 33 Q63 37 68 32" stroke="#a34d16" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
  else if(e==="cool")face='<rect x="49" y="20" width="26" height="11" rx="5.5" fill="#0f172a"/>'
    +'<circle cx="56" cy="25.5" r="2.8" fill="#38bdf8"/><circle cx="68" cy="25.5" r="2.8" fill="#38bdf8"/>'
    +'<path d="M58 35 L66 35" stroke="#38bdf8" stroke-width="2.2" stroke-linecap="round"/>';
  else face='<circle cx="56" cy="26" r="2.8" fill="#20242b"/><circle cx="68" cy="26" r="2.8" fill="#20242b"/>'
    +'<path d="M57 33 Q62 37 67 33" stroke="#a34d16" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
  return '<svg viewBox="0 0 100 100" style="display:block;width:100%;height:100%;overflow:visible" aria-hidden="true">'
    +'<ellipse cx="52" cy="94" rx="30" ry="6" fill="rgba(0,0,0,.35)"/>'
    +'<ellipse cx="50" cy="91" rx="30" ry="7.5" fill="'+shade(base,0.55)+'"/>'
    +'<ellipse cx="50" cy="88" rx="30" ry="7.5" fill="'+base+'"/>'
    +'<g transform="rotate('+lean+' 50 88)">'
    +leg(42,st.legL)+leg(58,st.legR)
    +arm(33,48,st.armL,shade(c.shirt,0.82))
    +bx(31,38,38,32,c.shirt)
    +arm(67,48,st.armR,c.shirt)
    +'<g transform="rotate('+ht+' 50 22)">'
    +bx(30,4,40,36,c.skin)
    +'<rect x="30" y="4" width="40" height="10" rx="4" fill="'+c.hair+'"/>'
    +face
    +'<circle cx="71" cy="32" r="4" fill="rgba(255,120,120,.55)"/>'
    +'</g></g></svg>';
}
/* ===== 人物選單 UI（最上方大預覽＋人物牆） ===== */
var cssDone=false;
function injectCSS(){
  if(cssDone)return;cssDone=true;
  var st=document.createElement("style");
  st.textContent=".mc-overlay{position:fixed;inset:0;z-index:9999;background:rgba(8,12,32,.72);"
    +"display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box}"
    +".mc-box{background:linear-gradient(180deg,#1e2a5a,#141d42);border-radius:22px;max-width:560px;width:100%;"
    +"max-height:94dvh;overflow:auto;padding:14px;color:#fff;box-sizing:border-box;"
    +"box-shadow:0 18px 50px rgba(0,0,0,.5);font-family:system-ui,sans-serif}"
    +".mc-box h2{margin:0 0 8px;font-size:21px;text-align:center}"
    +".mc-preview{position:sticky;top:-14px;z-index:2;display:flex;gap:12px;align-items:center;"
    +"background:linear-gradient(180deg,#27367a,#1b2758);border:2px solid rgba(255,207,63,.45);"
    +"border-radius:18px;padding:10px 12px;margin:0 0 12px;box-sizing:border-box}"
    +".mc-stagewrap{flex:0 0 auto;display:flex;flex-direction:column;align-items:center;gap:4px}"
    +".mc-stage{flex:0 0 auto;width:138px;height:138px;border-radius:14px;cursor:pointer;"
    +"background:radial-gradient(circle at 50% 82%,rgba(255,207,63,.35),rgba(255,255,255,.07) 62%);"
    +"display:flex;align-items:flex-end;justify-content:center;overflow:hidden;"
    +"-webkit-tap-highlight-color:transparent;transition:transform .12s}"
    +".mc-stage:active{transform:scale(.96)}"
    +".mc-stage canvas{width:138px;height:138px;display:block;pointer-events:none}"
    +".mc-hint{font-size:11.5px;font-weight:900;opacity:.9;text-align:center;line-height:1.25}"
    +".mc-show{font-size:13px;font-weight:1000;color:#ffcf3f;margin:-2px 0 5px}"
    +".mc-tag.on{outline:2px solid #ffcf3f;outline-offset:1px}"
    +".mc-info{flex:1 1 auto;min-width:0}"
    +".mc-info .nm{font-size:21px;font-weight:1000;line-height:1.2;overflow-wrap:anywhere}"
    +".mc-tags{display:flex;gap:6px;flex-wrap:wrap;margin:5px 0 7px}"
    +".mc-tag{background:rgba(255,207,63,.22);border:1px solid rgba(255,207,63,.55);"
    +"border-radius:999px;padding:2px 9px;font-size:12.5px;font-weight:900;white-space:nowrap}"
    +".mc-tag.move{background:rgba(56,189,248,.20);border-color:rgba(56,189,248,.55)}"
    +".mc-stat{display:flex;align-items:center;gap:7px;margin:3px 0;font-size:13px;font-weight:900}"
    +".mc-stat .lb{flex:0 0 34px}"
    +".mc-bar{flex:1 1 auto;display:flex;gap:3px;min-width:0}"
    +".mc-bar i{flex:1;height:9px;border-radius:5px;background:rgba(255,255,255,.16)}"
    +".mc-bar i.on{background:linear-gradient(90deg,#ffcf3f,#ff9f43)}"
    +".mc-trait{font-size:13.5px;line-height:1.45;opacity:.92;margin-top:6px}"
    +".mc-wall{display:grid;grid-template-columns:repeat(auto-fill,minmax(74px,1fr));gap:9px}"
    +".mc-cell{border:3px solid transparent;border-radius:16px;background:rgba(255,255,255,.10);"
    +"color:#fff;padding:6px 2px 4px;cursor:pointer;display:flex;flex-direction:column;align-items:center;"
    +"font-weight:800;font-size:13px;min-height:44px;box-sizing:border-box}"
    +".mc-cell .emo{font-size:11px;font-weight:700;opacity:.85}"
    +".mc-cell.sel{border-color:#ffcf3f;background:rgba(255,207,63,.22)}"
    +".mc-btns{display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap}"
    +".mc-btn{border:0;border-radius:999px;padding:11px 22px;font-weight:1000;font-size:16px;cursor:pointer;min-height:44px}"
    +".mc-ok{background:#ffcf3f;color:#122}.mc-rand{background:#38bdf8;color:#082f49}"
    +".mc-cancel{background:rgba(255,255,255,.16);color:#fff}"
    +".mc-mount{display:inline-flex;align-items:center;gap:8px;border:0;border-radius:999px;"
    +"background:rgba(255,255,255,.16);color:#fff;padding:5px 16px 5px 6px;font-weight:1000;"
    +"font-size:15px;cursor:pointer;min-height:44px}"
    +"@media (max-width:430px){.mc-stage{width:112px;height:112px}.mc-stage canvas{width:112px;height:112px}"
    +".mc-info .nm{font-size:18px}}"
    +"@media (max-height:500px){.mc-stage{width:104px;height:104px}.mc-stage canvas{width:104px;height:104px}"
    +".mc-trait{display:none}}";
  document.head.appendChild(st);
}
var STAT_ROWS=[["spd","速度"],["pow","力量"],["jump","跳躍"],["special","特殊"]];
function picker(opts){
  opts=opts||{};injectCSS();ensureZodiac(); /* 人物牆含生肖，先懶載原圖 */
  var slot=opts.slot||"";
  var pool=(opts.onlyIds&&opts.onlyIds.length)
    ?opts.onlyIds.map(byId).filter(function(c,i,a){return a.indexOf(c)===i;})
    :LIST;
  var cur=(isValid(opts.current)&&pool.some(function(c){return c.id===opts.current;}))
    ?opts.current:(pool.some(function(c){return c.id===get(slot);})?get(slot):pool[0].id);
  /* 大預覽展示循環：0=招牌動作，1..=EMOTIONS 情緒；點圖切換、換角重置 */
  var showIdx=0;
  function showOf(){return showIdx===0?{key:"action",label:byId(cur).moveName}
    :EMOTIONS[(showIdx-1)%EMOTIONS.length];}
  var ov=document.createElement("div");ov.className="mc-overlay";
  var box=document.createElement("div");box.className="mc-box";
  box.innerHTML="<h2>"+(opts.title||"🧑 選人物")+"</h2>";
  /* 最上方大預覽：動態招牌動作 canvas＋名字/情緒/招牌動作/能力條/特性 */
  var prev=document.createElement("div");prev.className="mc-preview";prev.setAttribute("data-mc-preview","");
  var stageWrap=document.createElement("div");stageWrap.className="mc-stagewrap";
  var stage=document.createElement("div");stage.className="mc-stage";
  stage.setAttribute("data-mc-stage","");stage.setAttribute("role","button");
  stage.setAttribute("tabindex","0");stage.title="點圖切換情緒/動作";
  var bigCv=document.createElement("canvas");
  var dpr=Math.min(2,global.devicePixelRatio||1),BS=138;
  bigCv.width=BS*dpr;bigCv.height=BS*dpr;
  stage.appendChild(bigCv);stageWrap.appendChild(stage);
  var hint=document.createElement("div");hint.className="mc-hint";
  hint.textContent="👆 點圖切換情緒/動作";stageWrap.appendChild(hint);
  prev.appendChild(stageWrap);
  function cycleShow(){showIdx=(showIdx+1)%(EMOTIONS.length+1);renderInfo();}
  stage.addEventListener("click",cycleShow);
  stage.addEventListener("keydown",function(e){
    if(e.key==="Enter"||e.key===" "){e.preventDefault();cycleShow();}});
  var infoEl=document.createElement("div");infoEl.className="mc-info";prev.appendChild(infoEl);
  box.appendChild(prev);
  var wall=document.createElement("div");wall.className="mc-wall";box.appendChild(wall);
  var cells={};
  function renderInfo(){
    var c=byId(cur),show=showOf(),isAct=show.key==="action";
    var html='<div class="nm" data-mc-name>'+c.icon+" "+c.name+"</div>"
      +'<div class="mc-tags"><span class="mc-tag'+(isAct?"":" on")+'" data-mc-emotion>'
      +(isAct?c.emotionLabel:show.label)+"</span>"
      +'<span class="mc-tag move'+(isAct?" on":"")+'" data-mc-move>'+c.moveName+"</span></div>"
      +'<div class="mc-show" data-mc-show>目前展示：'+show.label+"</div>";
    STAT_ROWS.forEach(function(r){
      html+='<div class="mc-stat" data-mc-stat="'+r[0]+'"><span class="lb">'+r[1]+'</span><span class="mc-bar">';
      for(var i=1;i<=5;i++)html+='<i class="'+(i<=c.stats[r[0]]?"on":"")+'"></i>';
      html+="</span></div>";});
    html+='<div class="mc-trait" data-mc-trait>'+c.trait+"</div>";
    infoEl.innerHTML=html;
    pool.forEach(function(cc){if(cells[cc.id])cells[cc.id].classList.toggle("sel",cc.id===cur);});
    var zc=ZODIAC_COLORS[cur];
    prev.style.borderColor=zc?zc.color:"";
    stage.style.background=zc?("radial-gradient(circle at 50% 82%,"+zc.bg+",rgba(255,255,255,.07) 62%)"):"";
    var nmEl=infoEl.querySelector("[data-mc-name]");if(nmEl&&zc)nmEl.style.color=zc.color;
  }
  pool.forEach(function(c){
    var b=document.createElement("button");b.type="button";b.className="mc-cell";
    b.setAttribute("data-mc-id",c.id);
    var zc=ZODIAC_COLORS[c.id];
    if(zc){b.style.background=zc.bg;b.style.boxShadow="inset 0 0 0 2px "+zc.color;}
    b.appendChild(preview(c.id,58));
    var t=document.createElement("span");t.textContent=c.name;
    if(zc)t.style.color=zc.color;b.appendChild(t);
    var em=document.createElement("span");em.className="emo";
    em.textContent=c.emotionLabel;b.appendChild(em);
    b.onclick=function(){cur=c.id;showIdx=0;renderInfo();};
    cells[c.id]=b;wall.appendChild(b);
  });
  var btns=document.createElement("div");btns.className="mc-btns";
  function mkBtn(cls,label,fn){var b=document.createElement("button");b.type="button";
    b.className="mc-btn "+cls;b.textContent=label;b.onclick=fn;btns.appendChild(b);return b;}
  mkBtn("mc-rand","🎲 隨機",function(){
    var id=cur;while(pool.length>1&&id===cur)id=pool[Math.floor(Math.random()*pool.length)].id;
    cur=id;showIdx=0;renderInfo();});
  mkBtn("mc-ok","✓ 就選他",function(){if(!opts.noStore)set(cur,slot);close();if(opts.onPick)opts.onPick(cur);});
  mkBtn("mc-cancel","取消",function(){close();});
  box.appendChild(btns);ov.appendChild(box);document.body.appendChild(ov);
  /* 大預覽動畫迴圈（招牌動作＋情緒臉律動），關閉時取消 */
  var raf=0,alive=true,bctx=bigCv.getContext("2d");
  function loop(){
    if(!alive)return;
    bctx.setTransform(dpr,0,0,dpr,0,0);bctx.clearRect(0,0,BS,BS);
    var show=showOf();
    draw(bctx,cur,BS/2,BS*0.98,BS*0.74,show.key==="action"
      ?{face:1,action:true,t:Date.now()/1000}
      :{face:1,action:"none",emotion:show.key,t:Date.now()/1000},{});
    raf=global.requestAnimationFrame?global.requestAnimationFrame(loop):0;
  }
  loop();
  function close(){alive=false;if(raf&&global.cancelAnimationFrame)global.cancelAnimationFrame(raf);
    if(ov.parentNode)ov.parentNode.removeChild(ov);}
  ov.addEventListener("click",function(e){if(e.target===ov)close();});
  renderInfo();
  return{close:close,cycleShow:cycleShow,
    get current(){return cur;},get show(){return showOf();}};
}
function mountButton(el,opts){
  opts=opts||{};injectCSS();
  if(!el)return null;
  var slot=opts.slot||"";
  var b=document.createElement("button");b.type="button";b.className="mc-mount";
  function curId(){
    var v=typeof opts.current==="function"?opts.current():opts.current;
    if(isValid(v))return v;
    v=get(slot);
    if(opts.onlyIds&&opts.onlyIds.indexOf(v)<0)return opts.onlyIds[0];
    return v;}
  function render(){
    var id=curId(),zc=ZODIAC_COLORS[id];
    b.innerHTML="";b.appendChild(preview(id,38));
    var t=document.createElement("span");
    t.textContent=(opts.label||"🧑 人物")+"："+byId(id).name+"（換）";
    if(zc){t.style.color=zc.color;b.style.boxShadow="inset 0 0 0 2px "+zc.color;}
    b.appendChild(t);
  }
  b.onclick=function(){picker({title:opts.title||"🧑 選人物",slot:slot,
    onlyIds:opts.onlyIds,noStore:opts.noStore,current:curId(),
    onPick:function(id){render();if(opts.onPick)opts.onPick(id);}});};
  el.appendChild(b);render();
  return{el:b,refresh:render};
}
global.MilkChar={VERSION:VERSION,MILK_CHAR_VERSION:VERSION,LIST:LIST,EMOTIONS:EMOTIONS,byId:byId,
  isValid:isValid,defaultFor:defaultFor,info:info,get:get,set:set,random:random,
  draw:draw,preview:preview,svg:svg,picker:picker,mountButton:mountButton,shade:shade,
  ensureZodiac:ensureZodiac,zodiacReady:zodiacReady,
  ZODIAC_IDS:ZODIAC_IDS,ZODIAC_COLORS:ZODIAC_COLORS,zodiacColor:zodiacColor};
})(typeof window!=="undefined"?window:this);
