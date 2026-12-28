/* milk-char.js 1.0.0 — 共用立體人物模組（2026-12-28 本地完成待部署）
   使用者定案：所有小遊戲人物抽成同一份共用 function、從同一人物選單挑、
   人物要有立體感（不要平面 emoji）。
   API（window.MilkChar）：
     VERSION / LIST（16 位原創人物 {id,name,skin,hair,hairStyle,shirt,pants,acc,icon}）
     byId(id) / isValid(id) / defaultFor(i)
     get(slot?) / set(id,slot?) / random(slot?)  選擇存 localStorage milkCharV1（slot 附加 _p2 等）
     draw(ctx,id,x,y,size,pose,opts)  canvas 偽3D：x,y=腳底中心，size=身高 px；
        pose {face:1|-1,walk:0..1相位,moving,jump,squash,armSwing,slide,alpha}
        opts {shirt,pants,skin,hair,number,shadow:false,night:0..1,iso:true}
     preview(id,size) -> <canvas>（DOM 預覽，含投影）
     svg(id,color) -> 立體玩偶 SVG 字串（大富翁等 DOM 場合）
     picker(opts{title,current,slot,onPick}) 開人物牆選單（大圖預覽＋隨機＋確定）
     mountButton(el,opts{label,slot,onPick}) 在 el 放「換人物」鈕＋目前人物預覽
   模組缺失時各遊戲 guard window.MilkChar、退回原繪製，不凍結。 */
(function(global){
"use strict";
var VERSION="1.0.0",KEY="milkCharV1";
var LIST=[
 {id:"astro",name:"小太空人",icon:"🧑‍🚀",skin:"#ffd9b3",hair:"#263238",hairStyle:"helmet",shirt:"#e2e8f0",pants:"#94a3b8",acc:"backpack"},
 {id:"ninja",name:"小忍者",icon:"🥷",skin:"#f2c79b",hair:"#1e293b",hairStyle:"ninja",shirt:"#334155",pants:"#1e293b",acc:"sword"},
 {id:"cat",name:"貓耳少女",icon:"🐱",skin:"#ffe3c2",hair:"#e5639c",hairStyle:"catears",shirt:"#f9a8d4",pants:"#8e44ad",acc:"bow"},
 {id:"fox",name:"狐狸少年",icon:"🦊",skin:"#ffd9b3",hair:"#ea580c",hairStyle:"foxears",shirt:"#f97316",pants:"#7c2d12",acc:"none"},
 {id:"panda",name:"熊貓武僧",icon:"🐼",skin:"#fff7ed",hair:"#111827",hairStyle:"pandaears",shirt:"#65a30d",pants:"#365314",acc:"none"},
 {id:"wizard",name:"小魔法師",icon:"🧙",skin:"#ffe3c2",hair:"#5a3a22",hairStyle:"wizard",shirt:"#7c3aed",pants:"#4c1d95",acc:"wand"},
 {id:"knight",name:"小騎士",icon:"🛡️",skin:"#f2c79b",hair:"#d9a441",hairStyle:"crown",shirt:"#cbd5e1",pants:"#64748b",acc:"sword"},
 {id:"pirate",name:"小海盜",icon:"🏴‍☠️",skin:"#d99e6a",hair:"#111827",hairStyle:"pirate",shirt:"#0ea5e9",pants:"#713f12",acc:"none"},
 {id:"robot",name:"機器人",icon:"🤖",skin:"#cbd5e1",hair:"#64748b",hairStyle:"antenna",shirt:"#94a3b8",pants:"#475569",acc:"none"},
 {id:"bunny",name:"兔兔拳手",icon:"🐰",skin:"#ffe3c2",hair:"#f472b6",hairStyle:"bunnyears",shirt:"#ec4899",pants:"#fbcfe8",acc:"gloves"},
 {id:"chef",name:"小廚神",icon:"👨‍🍳",skin:"#ffd9b3",hair:"#263238",hairStyle:"chef",shirt:"#ffffff",pants:"#334155",acc:"none"},
 {id:"skater",name:"滑板少年",icon:"🛹",skin:"#d99e6a",hair:"#06b6d4",hairStyle:"cap",shirt:"#06b6d4",pants:"#164e63",acc:"headphones"},
 {id:"penguin",name:"企鵝寶寶",icon:"🐧",skin:"#ffffff",hair:"#1e293b",hairStyle:"penguin",shirt:"#1e293b",pants:"#f59e0b",acc:"scarf"},
 {id:"dino",name:"恐龍寶寶",icon:"🦖",skin:"#bbf7d0",hair:"#16a34a",hairStyle:"dino",shirt:"#22c55e",pants:"#15803d",acc:"none"},
 {id:"hero",name:"小英雄",icon:"🦸",skin:"#ffd9b3",hair:"#111827",hairStyle:"spiky",shirt:"#2563eb",pants:"#dc2626",acc:"cape"},
 {id:"witch",name:"南瓜女巫",icon:"🧙‍♀️",skin:"#ffe3c2",hair:"#9333ea",hairStyle:"witch",shirt:"#9333ea",pants:"#581c87",acc:"wand"}
];
function byId(id){for(var i=0;i<LIST.length;i++)if(LIST[i].id===id)return LIST[i];return LIST[0];}
function isValid(id){return LIST.some(function(c){return c.id===id;});}
function defaultFor(i){return LIST[((i%LIST.length)+LIST.length)%LIST.length].id;}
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
/* 立體方塊：正面＋右側面＋頂面三面明暗（偽3D 核心） */
function box(ctx,x,y,w,h,depth,color){
  var d=depth;
  ctx.fillStyle=shade(color,0.55); /* 右側 */
  ctx.beginPath();ctx.moveTo(x+w,y);ctx.lineTo(x+w+d,y-d*0.6);ctx.lineTo(x+w+d,y+h-d*0.6);ctx.lineTo(x+w,y+h);ctx.closePath();ctx.fill();
  ctx.fillStyle=shade(color,1.35); /* 頂面 */
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+d,y-d*0.6);ctx.lineTo(x+w+d,y-d*0.6);ctx.lineTo(x+w,y);ctx.closePath();ctx.fill();
  var g=ctx.createLinearGradient(x,y,x+w,y+h); /* 正面漸層 */
  g.addColorStop(0,shade(color,1.18));g.addColorStop(0.55,color);g.addColorStop(1,shade(color,0.78));
  ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
  ctx.strokeStyle="rgba(0,0,0,.28)";ctx.lineWidth=Math.max(1,w*0.03);ctx.strokeRect(x,y,w,h);
  ctx.fillStyle="rgba(255,255,255,.35)";ctx.fillRect(x+w*0.08,y+h*0.05,w*0.16,h*0.5); /* 高光 */
}
function draw(ctx,id,x,y,size,pose,opts){
  var c=byId(id);pose=pose||{};opts=opts||{};
  var s=size/100,face=pose.face<0?-1:1,night=opts.night||0;
  var dim=1-night*0.35;
  function col(v){return shade(v,dim);}
  var shirt=col(opts.shirt||c.shirt),pants=col(opts.pants||c.pants),
      skin=col(opts.skin||c.skin),hair=col(opts.hair||c.hair);
  ctx.save();ctx.translate(x,y);
  if(pose.alpha!=null)ctx.globalAlpha=pose.alpha;
  if(opts.shadow!==false){ctx.fillStyle="rgba(0,0,0,.32)";
    ctx.beginPath();ctx.ellipse(4*s,2*s,30*s,8*s,0,0,7);ctx.fill();}
  var squash=pose.squash||0; /* 跳躍壓扁/拉長 */
  ctx.scale(face*(1+squash*0.25),1-squash*0.3);
  if(pose.slide)ctx.rotate(-0.55);
  var walk=pose.moving?Math.sin((pose.walk||0)*Math.PI*2):0;
  var bob=pose.moving?Math.abs(Math.cos((pose.walk||0)*Math.PI*2))*4*s:0;
  ctx.translate(0,-bob);
  var d=9*s; /* 厚度 */
  /* 披風/背包（身體後） */
  if(c.acc==="cape"){ctx.fillStyle=col("#dc2626");
    ctx.beginPath();ctx.moveTo(-16*s,-72*s);ctx.lineTo(-34*s,-6*s);ctx.lineTo(-8*s,-6*s);ctx.lineTo(-6*s,-72*s);ctx.closePath();ctx.fill();}
  if(c.acc==="backpack")box(ctx,-30*s,-74*s,13*s,34*s,d*0.7,col("#f59e0b"));
  /* 腿（前後擺） */
  var legSwing=walk*13*s,legLift=Math.max(0,walk)*7*s,legLift2=Math.max(0,-walk)*7*s;
  box(ctx,-15*s+legSwing*0.4,-34*s-legLift2,12*s,32*s,d*0.8,pants);
  box(ctx,3*s-legSwing*0.4,-34*s-legLift,12*s,32*s,d*0.8,shade(pants,1.08));
  /* 鞋 */
  ctx.fillStyle=col("#1f2937");
  ctx.fillRect(-17*s+legSwing*0.4,-5*s-legLift2,17*s,6*s);
  ctx.fillRect(1*s-legSwing*0.4,-5*s-legLift,17*s,6*s);
  /* 後手臂 */
  var armSwing=walk*11*s;
  box(ctx,-27*s+armSwing*0.5,-70*s,10*s,30*s,d*0.7,shade(shirt,0.82));
  ctx.fillStyle=skin;ctx.fillRect(-26*s+armSwing*0.5,-42*s,9*s,9*s);
  /* 身體 */
  box(ctx,-19*s,-76*s,38*s,44*s,d,shirt);
  ctx.fillStyle="rgba(255,255,255,.5)";ctx.fillRect(-19*s,-40*s,38*s,5*s);
  if(opts.number!=null){ctx.save();ctx.scale(face,1);ctx.fillStyle="#fff";
    ctx.font="900 "+Math.round(24*s)+"px sans-serif";ctx.textAlign="center";
    ctx.strokeStyle="rgba(0,0,0,.45)";ctx.lineWidth=3*s;
    ctx.strokeText(String(opts.number),0,-46*s);ctx.fillText(String(opts.number),0,-46*s);ctx.restore();}
  /* 前手臂 */
  box(ctx,17*s-armSwing*0.5,-70*s,10*s,30*s,d*0.7,shirt);
  ctx.fillStyle=c.acc==="gloves"?col("#dc2626"):skin;
  ctx.beginPath();ctx.arc(22*s-armSwing*0.5,-36*s,(c.acc==="gloves"?8:5.5)*s,0,7);ctx.fill();
  if(c.acc==="sword"){ctx.save();ctx.translate(24*s,-38*s);ctx.rotate(-0.7);
    ctx.fillStyle=col("#d7e3ea");ctx.fillRect(-2.5*s,-42*s,5*s,42*s);
    ctx.fillStyle=col("#f59e0b");ctx.fillRect(-9*s,-4*s,18*s,5*s);ctx.restore();}
  if(c.acc==="wand"){ctx.save();ctx.translate(24*s,-38*s);ctx.rotate(0.5);
    ctx.strokeStyle=col("#7a4a21");ctx.lineWidth=4*s;ctx.beginPath();
    ctx.moveTo(0,0);ctx.lineTo(10*s,-34*s);ctx.stroke();
    ctx.fillStyle=col("#facc15");ctx.beginPath();ctx.arc(11*s,-38*s,7*s,0,7);ctx.fill();ctx.restore();}
  /* 頭（立方體） */
  var hy=-116*s;
  box(ctx,-20*s,hy,40*s,40*s,d*1.1,skin);
  /* 臉：眼睛朝向、腮紅、嘴 */
  ctx.fillStyle="#20242b";
  ctx.fillRect(2*s,hy+17*s,5*s,7*s);ctx.fillRect(13*s,hy+17*s,5*s,7*s);
  ctx.fillStyle="#fff";ctx.fillRect(3.5*s,hy+18.5*s,2*s,2*s);ctx.fillRect(14.5*s,hy+18.5*s,2*s,2*s);
  ctx.fillStyle="rgba(255,120,120,.6)";ctx.fillRect(12*s,hy+27*s,8*s,4*s);
  ctx.strokeStyle="#b5651d";ctx.lineWidth=2.4*s;ctx.beginPath();
  ctx.arc(10*s,hy+28*s,5*s,0.15*Math.PI,0.85*Math.PI);ctx.stroke();
  /* 髮型/帽子/動物耳 */
  var hs=c.hairStyle;
  ctx.fillStyle=hair;
  if(hs==="helmet"){ctx.strokeStyle=col("#e2e8f0");ctx.lineWidth=6*s;
    ctx.beginPath();ctx.arc(0,hy+20*s,27*s,0,7);ctx.stroke();
    ctx.fillStyle="rgba(186,230,253,.35)";ctx.beginPath();ctx.arc(0,hy+20*s,27*s,0,7);ctx.fill();}
  else if(hs==="ninja"){ctx.fillRect(-20*s,hy,40*s,13*s);
    ctx.beginPath();ctx.moveTo(-20*s,hy+4*s);ctx.lineTo(-36*s,hy-6*s);ctx.lineTo(-33*s,hy+12*s);ctx.closePath();ctx.fill();}
  else if(hs==="catears"||hs==="foxears"||hs==="pandaears"||hs==="bunnyears"){
    var eh=hs==="bunnyears"?30:17;
    [[-15],[7]].forEach(function(e){var ex=e[0]*s;
      ctx.beginPath();ctx.moveTo(ex,hy+2*s);ctx.lineTo(ex+5*s,hy-eh*s);ctx.lineTo(ex+13*s,hy+2*s);ctx.closePath();ctx.fill();
      ctx.fillStyle=col("#ffb3a0");ctx.beginPath();
      ctx.moveTo(ex+3.5*s,hy);ctx.lineTo(ex+5.5*s,hy-(eh-6)*s);ctx.lineTo(ex+9.5*s,hy);ctx.closePath();ctx.fill();
      ctx.fillStyle=hair;});
    ctx.fillRect(-20*s,hy,40*s,9*s);
  }
  else if(hs==="wizard"||hs==="witch"){ctx.beginPath();
    ctx.moveTo(-4*s,hy-34*s);ctx.lineTo(22*s,hy+2*s);ctx.lineTo(-24*s,hy+2*s);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.ellipse(0,hy+3*s,30*s,6*s,0,0,7);ctx.fill();
    ctx.fillStyle=col("#facc15");ctx.beginPath();ctx.arc(-2*s,hy-14*s,5*s,0,7);ctx.fill();}
  else if(hs==="crown"){ctx.beginPath();
    ctx.moveTo(-18*s,hy+4*s);ctx.lineTo(-18*s,hy-14*s);ctx.lineTo(-8*s,hy-4*s);ctx.lineTo(0,hy-18*s);
    ctx.lineTo(8*s,hy-4*s);ctx.lineTo(18*s,hy-14*s);ctx.lineTo(18*s,hy+4*s);ctx.closePath();
    ctx.fillStyle=col("#facc15");ctx.fill();}
  else if(hs==="pirate"){ctx.beginPath();ctx.ellipse(0,hy+2*s,28*s,10*s,0,Math.PI,7);ctx.fill();
    ctx.fillRect(-28*s,hy-2*s,56*s,7*s);
    ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(0,hy-6*s,6*s,0,7);ctx.fill();}
  else if(hs==="antenna"){ctx.strokeStyle=hair;ctx.lineWidth=4*s;ctx.beginPath();
    ctx.moveTo(0,hy);ctx.lineTo(0,hy-16*s);ctx.stroke();
    ctx.fillStyle=col("#ef4444");ctx.beginPath();ctx.arc(0,hy-20*s,6*s,0,7);ctx.fill();
    ctx.fillStyle=col("#38bdf8");ctx.fillRect(0,hy+15*s,20*s,9*s);}
  else if(hs==="chef"){ctx.fillStyle=col("#ffffff");
    ctx.beginPath();ctx.arc(-11*s,hy-4*s,12*s,0,7);ctx.arc(11*s,hy-4*s,12*s,0,7);ctx.arc(0,hy-12*s,14*s,0,7);ctx.fill();
    ctx.fillRect(-20*s,hy-2*s,40*s,9*s);}
  else if(hs==="cap"){ctx.beginPath();ctx.ellipse(0,hy+3*s,21*s,13*s,0,Math.PI,7);ctx.fill();
    ctx.fillRect(8*s,hy,26*s,5*s);}
  else if(hs==="penguin"){ctx.fillStyle=col("#1e293b");ctx.fillRect(-20*s,hy,40*s,16*s);
    ctx.fillStyle=col("#f59e0b");ctx.beginPath();
    ctx.moveTo(14*s,hy+24*s);ctx.lineTo(28*s,hy+28*s);ctx.lineTo(14*s,hy+32*s);ctx.closePath();ctx.fill();}
  else if(hs==="dino"){for(var i=0;i<4;i++){ctx.beginPath();
      var dx=(-16+i*10)*s;ctx.moveTo(dx,hy+2*s);ctx.lineTo(dx+5*s,hy-13*s);ctx.lineTo(dx+10*s,hy+2*s);
      ctx.closePath();ctx.fill();}}
  else if(hs==="spiky"){ctx.beginPath();
    ctx.moveTo(-20*s,hy+8*s);ctx.lineTo(-14*s,hy-14*s);ctx.lineTo(-5*s,hy-2*s);ctx.lineTo(2*s,hy-18*s);
    ctx.lineTo(10*s,hy-3*s);ctx.lineTo(18*s,hy-13*s);ctx.lineTo(20*s,hy+8*s);ctx.closePath();ctx.fill();}
  else ctx.fillRect(-20*s,hy,40*s,11*s);
  if(c.acc==="bow"){ctx.fillStyle=col("#e8433f");
    ctx.beginPath();ctx.moveTo(16*s,hy-2*s);ctx.lineTo(2*s,hy-12*s);ctx.lineTo(4*s,hy+6*s);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(16*s,hy-2*s);ctx.lineTo(30*s,hy-12*s);ctx.lineTo(28*s,hy+6*s);ctx.closePath();ctx.fill();}
  if(c.acc==="headphones"){ctx.strokeStyle=col("#263238");ctx.lineWidth=5*s;
    ctx.beginPath();ctx.arc(0,hy+18*s,24*s,Math.PI,7);ctx.stroke();
    ctx.fillStyle=col("#263238");ctx.fillRect(-27*s,hy+14*s,8*s,16*s);ctx.fillRect(19*s,hy+14*s,8*s,16*s);}
  if(c.acc==="scarf"){ctx.fillStyle=col("#dc2626");ctx.fillRect(-18*s,-80*s,36*s,9*s);
    ctx.fillRect(-22*s,-74*s,9*s,22*s);}
  ctx.restore();
}
function preview(id,size){
  var cv=document.createElement("canvas");
  var dpr=Math.min(2,global.devicePixelRatio||1);
  cv.width=size*dpr;cv.height=size*dpr;
  cv.style.width=size+"px";cv.style.height=size+"px";cv.style.display="block";
  var ctx=cv.getContext("2d");ctx.scale(dpr,dpr);
  draw(ctx,id,size/2,size*0.94,size*0.82,{face:1},{});
  return cv;
}
function svg(id,color){
  var c=byId(id),base=color||c.shirt;
  function bx(x,y,w,h,col){var d=7;
    return '<polygon points="'+(x+w)+','+y+' '+(x+w+d)+','+(y-d*0.6)+' '+(x+w+d)+','+(y+h-d*0.6)+' '+(x+w)+','+(y+h)+'" fill="'+shade(col,0.55)+'"/>'
      +'<polygon points="'+x+','+y+' '+(x+d)+','+(y-d*0.6)+' '+(x+w+d)+','+(y-d*0.6)+' '+(x+w)+','+y+'" fill="'+shade(col,1.35)+'"/>'
      +'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+col+'" stroke="rgba(0,0,0,.25)"/>';}
  return '<svg viewBox="0 0 100 100" style="display:block;width:100%;height:100%;overflow:visible" aria-hidden="true">'
    +'<ellipse cx="52" cy="94" rx="30" ry="6" fill="rgba(0,0,0,.35)"/>'
    +'<ellipse cx="50" cy="91" rx="30" ry="7.5" fill="'+shade(base,0.55)+'"/>'
    +'<ellipse cx="50" cy="88" rx="30" ry="7.5" fill="'+base+'"/>'
    +bx(33,62,12,26,c.pants)+bx(52,62,12,26,shade(c.pants,1.08))
    +bx(24,44,10,26,shade(c.shirt,0.82))+bx(66,44,10,26,c.shirt)
    +bx(31,38,38,34,c.shirt)+bx(30,4,40,36,c.skin)
    +'<rect x="30" y="4" width="40" height="10" fill="'+c.hair+'"/>'
    +'<circle cx="58" cy="24" r="3" fill="#20242b"/><circle cx="68" cy="24" r="3" fill="#20242b"/>'
    +'<circle cx="66" cy="32" r="4" fill="rgba(255,120,120,.6)"/>'
    +'<path d="M56 32 Q61 37 66 32" stroke="#b5651d" stroke-width="2.4" fill="none" stroke-linecap="round"/>'
    +'<text x="50" y="20" font-size="17" text-anchor="middle">'+c.icon+'</text></svg>';
}
/* ===== 人物選單 UI（牆面格狀＋大圖預覽＋隨機） ===== */
var cssDone=false;
function injectCSS(){
  if(cssDone)return;cssDone=true;
  var st=document.createElement("style");
  st.textContent=".mc-overlay{position:fixed;inset:0;z-index:9999;background:rgba(8,12,32,.72);"
    +"display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box}"
    +".mc-box{background:linear-gradient(180deg,#1e2a5a,#141d42);border-radius:22px;max-width:560px;width:100%;"
    +"max-height:92dvh;overflow:auto;padding:16px;color:#fff;box-sizing:border-box;"
    +"box-shadow:0 18px 50px rgba(0,0,0,.5);font-family:system-ui,sans-serif}"
    +".mc-box h2{margin:2px 0 8px;font-size:22px;text-align:center}"
    +".mc-big{display:flex;align-items:center;justify-content:center;gap:12px;margin:4px 0 10px}"
    +".mc-big .nm{font-size:20px;font-weight:1000}"
    +".mc-wall{display:grid;grid-template-columns:repeat(auto-fill,minmax(76px,1fr));gap:9px}"
    +".mc-cell{border:3px solid transparent;border-radius:16px;background:rgba(255,255,255,.10);"
    +"color:#fff;padding:6px 2px 4px;cursor:pointer;display:flex;flex-direction:column;align-items:center;"
    +"font-weight:800;font-size:13px;min-height:44px}"
    +".mc-cell.sel{border-color:#ffcf3f;background:rgba(255,207,63,.22)}"
    +".mc-btns{display:flex;gap:10px;justify-content:center;margin-top:14px;flex-wrap:wrap}"
    +".mc-btn{border:0;border-radius:999px;padding:11px 22px;font-weight:1000;font-size:16px;cursor:pointer;min-height:44px}"
    +".mc-ok{background:#ffcf3f;color:#122}.mc-rand{background:#38bdf8;color:#082f49}"
    +".mc-cancel{background:rgba(255,255,255,.16);color:#fff}"
    +".mc-mount{display:inline-flex;align-items:center;gap:8px;border:0;border-radius:999px;"
    +"background:rgba(255,255,255,.16);color:#fff;padding:5px 16px 5px 6px;font-weight:1000;"
    +"font-size:15px;cursor:pointer;min-height:44px}";
  document.head.appendChild(st);
}
function picker(opts){
  opts=opts||{};injectCSS();
  var slot=opts.slot||"",cur=isValid(opts.current)?opts.current:get(slot);
  var ov=document.createElement("div");ov.className="mc-overlay";
  var box=document.createElement("div");box.className="mc-box";
  box.innerHTML="<h2>"+(opts.title||"🧑 選人物")+"</h2>";
  var big=document.createElement("div");big.className="mc-big";box.appendChild(big);
  var wall=document.createElement("div");wall.className="mc-wall";box.appendChild(wall);
  var cells={};
  function renderBig(){
    big.innerHTML="";big.appendChild(preview(cur,110));
    var nm=document.createElement("div");nm.className="nm";
    nm.textContent=byId(cur).icon+" "+byId(cur).name;big.appendChild(nm);
    LIST.forEach(function(c){if(cells[c.id])cells[c.id].classList.toggle("sel",c.id===cur);});
  }
  LIST.forEach(function(c){
    var b=document.createElement("button");b.type="button";b.className="mc-cell";
    b.appendChild(preview(c.id,58));
    var t=document.createElement("span");t.textContent=c.name;b.appendChild(t);
    b.onclick=function(){cur=c.id;renderBig();};
    cells[c.id]=b;wall.appendChild(b);
  });
  var btns=document.createElement("div");btns.className="mc-btns";
  function mkBtn(cls,label,fn){var b=document.createElement("button");b.type="button";
    b.className="mc-btn "+cls;b.textContent=label;b.onclick=fn;btns.appendChild(b);return b;}
  mkBtn("mc-rand","🎲 隨機",function(){cur=LIST[Math.floor(Math.random()*LIST.length)].id;renderBig();});
  mkBtn("mc-ok","✓ 就選他",function(){set(cur,slot);close();if(opts.onPick)opts.onPick(cur);});
  mkBtn("mc-cancel","取消",function(){close();});
  box.appendChild(btns);ov.appendChild(box);document.body.appendChild(ov);
  function close(){if(ov.parentNode)ov.parentNode.removeChild(ov);}
  ov.addEventListener("click",function(e){if(e.target===ov)close();});
  renderBig();
  return{close:close};
}
function mountButton(el,opts){
  opts=opts||{};injectCSS();
  if(!el)return null;
  var slot=opts.slot||"";
  var b=document.createElement("button");b.type="button";b.className="mc-mount";
  function render(){
    b.innerHTML="";b.appendChild(preview(get(slot),38));
    var t=document.createElement("span");
    t.textContent=(opts.label||"🧑 人物")+"："+byId(get(slot)).name+"（換）";
    b.appendChild(t);
  }
  b.onclick=function(){picker({title:opts.title||"🧑 選人物",slot:slot,
    onPick:function(id){render();if(opts.onPick)opts.onPick(id);}});};
  el.appendChild(b);render();
  return{el:b,refresh:render};
}
global.MilkChar={VERSION:VERSION,MILK_CHAR_VERSION:VERSION,LIST:LIST,byId:byId,
  isValid:isValid,defaultFor:defaultFor,get:get,set:set,random:random,
  draw:draw,preview:preview,svg:svg,picker:picker,mountButton:mountButton,shade:shade};
})(typeof window!=="undefined"?window:this);
