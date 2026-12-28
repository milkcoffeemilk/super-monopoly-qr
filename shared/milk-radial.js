/* milk-radial.js — 共用環狀選單（分類雙環）v1.0.0
   用途：道具/物件分門別類的完整環狀選單。內環選類別、外環選該類項目，
   中央圓顯示目前指向項目的名稱＋說明＋徽章（剩餘配額等）。
   操作：點類別切換外環、點項目選取；也可按住滑動——滑過類別自動切換、
   滑到項目放開即選取、滑回中央放開取消；點選單外或中央 ✕ 關閉、Esc 關閉。
   API：window.MilkRadial
     VERSION / MILK_RADIAL_VERSION
     open(opts) -> handle {close(), isOpen(), el}
       opts {title, categories:[{id,icon,label,color,items:[{id,icon,label,desc,badge,disabled}]}],
             selectedId, activeCategoryId, centerHint, onPick(item,category), onClose()}
   模組缺失時遊戲應 guard window.MilkRadial 退回原選單，不得凍結。
   CSS 由模組注入（只注入一次，class 前綴 mr-）。 */
(function(){
"use strict";
var MILK_RADIAL_VERSION="1.0.0";
var cssInjected=false,openHandle=null;

function injectCss(){
  if(cssInjected)return;cssInjected=true;
  var s=document.createElement("style");
  s.textContent=
  ".mr-overlay{position:fixed;inset:0;z-index:900;background:rgba(4,8,24,.55);"+
    "display:flex;align-items:center;justify-content:center;touch-action:none;"+
    "-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;"+
    "font-family:\"PingFang TC\",\"Microsoft JhengHei\",system-ui,sans-serif}"+
  ".mr-wheel{position:relative;flex:0 0 auto}"+
  ".mr-ring{position:absolute;border-radius:50%;border:2px dashed rgba(255,255,255,.28);pointer-events:none}"+
  ".mr-center{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);border-radius:50%;"+
    "background:rgba(10,18,48,.94);border:3px solid rgba(255,207,63,.85);color:#fff;"+
    "display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;"+
    "padding:8px;box-shadow:0 10px 34px rgba(0,0,0,.55)}"+
  ".mr-center>*{flex:0 0 auto}"+
  ".mr-center .mr-cicon{font-size:24px;line-height:1.05}"+
  ".mr-center .mr-cname{font-weight:1000;font-size:15px;line-height:1.25;margin-top:2px}"+
  ".mr-center .mr-cdesc{font-size:11px;font-weight:700;line-height:1.4;opacity:.92;margin-top:3px;"+
    "display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}"+
  ".mr-center .mr-cbadge{margin-top:4px;font-size:11.5px;white-space:nowrap;font-weight:1000;color:#7dd3fc;"+
    "background:rgba(125,211,252,.16);border-radius:999px;padding:2px 10px}"+
  ".mr-center .mr-cclose{margin-top:4px;border:0;border-radius:999px;background:rgba(255,255,255,.2);"+
    "color:#fff;font-weight:1000;font-size:13px;padding:5px 14px;cursor:pointer;min-height:30px}"+
  ".mr-node{position:absolute;transform:translate(-50%,-50%);border-radius:50%;border:3px solid rgba(255,255,255,.4);"+
    "background:rgba(20,34,77,.95);color:#fff;display:flex;flex-direction:column;align-items:center;"+
    "justify-content:center;text-align:center;padding:2px;cursor:pointer;box-shadow:0 5px 16px rgba(0,0,0,.5);"+
    "transition:transform .12s,border-color .12s,background .12s}"+
  ".mr-node .mr-nicon{line-height:1.05;pointer-events:none}"+
  ".mr-node .mr-nlabel{font-weight:900;line-height:1.1;pointer-events:none;white-space:nowrap}"+
  ".mr-node .mr-nbadge{position:absolute;right:-4px;top:-4px;background:#0284c7;color:#fff;border-radius:999px;"+
    "font-size:11px;font-weight:1000;padding:1px 7px;pointer-events:none;box-shadow:0 2px 6px rgba(0,0,0,.45)}"+
  ".mr-node.mr-cat{border-width:3px}"+
  ".mr-node.mr-active{border-color:#ffcf3f;background:rgba(146,64,14,.96)}"+
  ".mr-node.mr-hot{border-color:#ffcf3f;background:rgba(255,207,63,.92);color:#122;"+
    "transform:translate(-50%,-50%) scale(1.16);z-index:3}"+
  ".mr-node.mr-sel{outline:3px solid #22c55e;outline-offset:1px}"+
  ".mr-node.mr-disabled{opacity:.38;filter:grayscale(.9)}"+
  ".mr-title{position:absolute;left:50%;top:8px;transform:translateX(-50%);color:#ffe9a8;"+
    "font-weight:1000;font-size:16px;white-space:nowrap;pointer-events:none;"+
    "background:rgba(8,16,40,.92);border-radius:999px;padding:5px 16px;z-index:5}";
  document.head.appendChild(s);
}
function el(tag,cls,html){var e=document.createElement(tag);if(cls)e.className=cls;
  if(html!=null)e.innerHTML=html;return e;}
function esc(t){return String(t==null?"":t).replace(/[&<>"']/g,function(c){
  return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}

function open(opts){
  opts=opts||{};
  var cats=(opts.categories||[]).filter(function(c){return c&&c.items&&c.items.length;});
  if(!cats.length)return null;
  injectCss();
  if(openHandle)openHandle.close(true);

  var activeIdx=0;
  cats.forEach(function(c,i){
    if(opts.activeCategoryId&&c.id===opts.activeCategoryId)activeIdx=i;
    c.items.forEach(function(it){if(opts.selectedId&&it.id===opts.selectedId)activeIdx=i;});
  });
  var hot=null; /* {kind:'cat'|'item',catIdx,item} 目前指向 */
  var closed=false,dragging=false,dragMoved=false,downAt=0;

  var overlay=el("div","mr-overlay");
  overlay.setAttribute("role","dialog");
  overlay.setAttribute("aria-label",opts.title||"環狀選單");
  if(opts.title)overlay.appendChild(el("div","mr-title",esc(opts.title)));
  var wheel=el("div","mr-wheel");
  overlay.appendChild(wheel);

  /* 尺寸：吃滿短邊但留邊，矮橫式以高度為準 */
  var D=Math.max(280,Math.min(innerWidth*0.96,innerHeight*0.94,480));
  wheel.style.width=D+"px";wheel.style.height=D+"px";
  var cx=D/2,cy=D/2;
  var rCat=D*0.255,rItem=D*0.415;
  var catSize=Math.max(56,Math.min(72,D*0.155));
  var itemSize=Math.max(56,Math.min(70,D*0.15));
  var centerSize=Math.max(140,Math.min(192,D*0.40));

  [rCat,rItem].forEach(function(r){
    var ring=el("div","mr-ring");
    ring.style.width=ring.style.height=(r*2)+"px";
    ring.style.left=(cx-r)+"px";ring.style.top=(cy-r)+"px";
    wheel.appendChild(ring);
  });

  var center=el("div","mr-center");
  center.style.width=center.style.height=centerSize+"px";
  var cIcon=el("div","mr-cicon"),cName=el("div","mr-cname"),
      cDesc=el("div","mr-cdesc"),cBadge=el("div","mr-cbadge"),
      cClose=el("button","mr-cclose","✕ 取消");
  cClose.type="button";
  center.appendChild(cIcon);center.appendChild(cName);center.appendChild(cDesc);
  center.appendChild(cBadge);center.appendChild(cClose);
  wheel.appendChild(center);

  var catNodes=[],itemNodes=[];
  function place(node,ang,r,size){
    node.style.width=node.style.height=size+"px";
    node.style.left=(cx+Math.cos(ang)*r)+"px";
    node.style.top=(cy+Math.sin(ang)*r)+"px";
  }
  function nodeHtml(icon,label,badge,iconPx,labelPx){
    return '<span class="mr-nicon" style="font-size:'+iconPx+'px">'+esc(icon||"")+'</span>'+
      '<span class="mr-nlabel" style="font-size:'+labelPx+'px">'+esc(label||"")+"</span>"+
      (badge!=null&&badge!==""?'<span class="mr-nbadge">'+esc(badge)+"</span>":"");
  }
  cats.forEach(function(c,i){
    var ang=-Math.PI/2+i*(Math.PI*2/cats.length);
    var n=el("button","mr-node mr-cat",
      nodeHtml(c.icon,c.label,null,Math.round(catSize*0.36),Math.max(9,Math.round(catSize*0.155))));
    n.type="button";
    if(c.color)n.style.borderColor=c.color;
    n.setAttribute("aria-label",c.label||"");
    place(n,ang,rCat,catSize);
    n._mr={kind:"cat",catIdx:i};
    wheel.appendChild(n);catNodes.push(n);
  });

  function renderItems(){
    itemNodes.forEach(function(n){n.remove();});
    itemNodes=[];
    var items=cats[activeIdx].items;
    items.forEach(function(it,j){
      var ang=-Math.PI/2+j*(Math.PI*2/items.length);
      var n=el("button","mr-node mr-item"+(it.disabled?" mr-disabled":"")+
        (opts.selectedId&&it.id===opts.selectedId?" mr-sel":""),
        nodeHtml(it.icon,it.label,it.badge,Math.round(itemSize*0.38),
          Math.max(10,Math.round(itemSize*0.18))));
      n.type="button";
      n.setAttribute("aria-label",it.label||"");
      place(n,ang,rItem,itemSize);
      n._mr={kind:"item",catIdx:activeIdx,item:it};
      wheel.appendChild(n);itemNodes.push(n);
    });
    catNodes.forEach(function(n,i){n.classList.toggle("mr-active",i===activeIdx);});
  }
  function showCenter(icon,name,desc,badge){
    cIcon.textContent=icon||"🎡";
    cName.textContent=name||"";
    cDesc.textContent=desc||"";
    cDesc.style.display=desc?"":"none";
    cBadge.textContent=badge||"";
    cBadge.style.display=badge?"":"none";
  }
  function showDefault(){
    var c=cats[activeIdx];
    showCenter(c.icon,c.label,opts.centerHint||"點外環選項目，或按住滑到項目放開",opts.centerBadge||"");
  }
  function setHot(h){
    hot=h;
    catNodes.concat(itemNodes).forEach(function(n){
      var m=n._mr,on=!!h&&m.kind===h.kind&&m.catIdx===h.catIdx&&
        (h.kind==="cat"||m.item===h.item);
      n.classList.toggle("mr-hot",on);
    });
    if(!h){showDefault();return;}
    if(h.kind==="cat"){
      var c=cats[h.catIdx];
      showCenter(c.icon,c.label,c.desc||("共 "+c.items.length+" 件，點一下或滑過去展開"),"");
    }else{
      var it=h.item;
      showCenter(it.icon,it.label,it.desc||"",
        it.disabled?(it.disabledHint||"已用完"):(it.badge!=null&&it.badge!==""?("剩餘 "+it.badge):""));
    }
  }
  function switchCat(i){
    if(i===activeIdx)return;
    activeIdx=i;renderItems();
  }
  function pick(h){
    if(!h||h.kind!=="item"||h.item.disabled)return false;
    var item=h.item,cat=cats[h.catIdx];
    close(true);
    if(opts.onPick)opts.onPick(item,cat);
    return true;
  }
  function close(silent){
    if(closed)return;closed=true;
    document.removeEventListener("keydown",onKey,true);
    overlay.remove();
    if(openHandle&&openHandle.el===overlay)openHandle=null;
    if(!silent&&opts.onClose)opts.onClose();
  }
  function onKey(e){if(e.key==="Escape"){e.preventDefault();close();}}
  document.addEventListener("keydown",onKey,true);
  cClose.addEventListener("click",function(e){e.stopPropagation();close();});

  function hitAt(x,y){
    var t=document.elementFromPoint(x,y);
    while(t&&t!==overlay){if(t._mr)return t._mr;t=t.parentNode;}
    return null;
  }
  overlay.addEventListener("contextmenu",function(e){e.preventDefault();});
  overlay.addEventListener("pointerdown",function(e){
    e.preventDefault();
    dragging=true;dragMoved=false;downAt=Date.now();
    try{overlay.setPointerCapture(e.pointerId);}catch(err){}
    var h=hitAt(e.clientX,e.clientY);
    if(h&&h.kind==="cat"){switchCat(h.catIdx);setHot(h);}
    else setHot(h);
  });
  overlay.addEventListener("pointermove",function(e){
    if(!dragging)return;
    dragMoved=true;
    var h=hitAt(e.clientX,e.clientY);
    if(h&&h.kind==="cat"&&h.catIdx!==activeIdx)switchCat(h.catIdx);
    setHot(h);
  });
  function endPointer(e,cancelled){
    if(!dragging)return;dragging=false;
    var h=cancelled?null:hitAt(e.clientX,e.clientY);
    if(!cancelled&&h&&h.kind==="item"){
      if(pick(h))return;
      setHot(h);return; /* 已用完：留在選單看說明 */
    }
    if(!cancelled&&h&&h.kind==="cat"){switchCat(h.catIdx);setHot(h);return;}
    /* 點選單外（非拖曳）或滑回中央放開 → 取消關閉；
       快速點中央區不關（中央有 ✕ 鈕），避免誤觸 */
    var r=wheel.getBoundingClientRect();
    var dx=e.clientX-(r.left+cx),dy=e.clientY-(r.top+cy);
    var dist=Math.hypot(dx,dy);
    if(!cancelled&&(dist>D*0.52||(dragMoved&&dist<centerSize/2)))close();
    else setHot(null);
  }
  overlay.addEventListener("pointerup",function(e){endPointer(e,false);});
  overlay.addEventListener("pointercancel",function(e){endPointer(e,true);});

  renderItems();showDefault();
  document.body.appendChild(overlay);
  var handle={el:overlay,close:function(){close();},
    isOpen:function(){return !closed;}};
  openHandle=handle;
  return handle;
}

window.MilkRadial={VERSION:MILK_RADIAL_VERSION,open:open,
  close:function(){if(openHandle)openHandle.close();}};
window.MILK_RADIAL_VERSION=MILK_RADIAL_VERSION;
})();
