/* milk-radial.js — 共用環狀選單（類別環＋旁邊放射扇形）v1.1.0
   用途：道具/物件分門別類的環狀選單。第一層類別排成一圈圓環；
   選中某類別後，第二層項目不是擴散成包住整個畫面的大外圈，
   而是在該類別圓鈕旁邊、朝外側放射出小扇形（貼著該圓展開，
   使用者 2026-12-31 澄清）。中央圓顯示目前指向項目的
   名稱＋說明＋徽章（剩餘配額等）。
   操作：點類別在它旁邊展開扇形、點項目選取；也可按住滑動——
   從中央滑到類別扇形出現、滑到項目放開即選取、滑回中央放開取消；
   點選單外或中央 ✕ 關閉、Esc 關閉。扇形角度依類別位置朝外，
   靠近畫面邊緣時整組扇形自動收斂平移、不溢出畫面。
   API：window.MilkRadial
     VERSION / MILK_RADIAL_VERSION
     open(opts) -> handle {close(), isOpen(), el}
       opts {title, categories:[{id,icon,label,color,items:[{id,icon,label,desc,badge,disabled}]}],
             selectedId, activeCategoryId, centerHint, onPick(item,category), onClose()}
     layout(vw,vh,catCount,activeIdx,itemCount) -> 純函式版面座標（測試/重用）
   模組缺失時遊戲應 guard window.MilkRadial 退回原選單，不得凍結。
   CSS 由模組注入（只注入一次，class 前綴 mr-）。 */
(function(){
"use strict";
var MILK_RADIAL_VERSION="1.1.0";
var cssInjected=false,openHandle=null;

function clamp(v,lo,hi){return v<lo?lo:(v>hi?hi:v);}

/* 純函式版面：類別環＋選中類別旁邊放射扇形。
   回傳座標皆為 viewport 座標（原點左上）。 */
function layout(vw,vh,catCount,activeIdx,itemCount){
  var base=Math.min(vw*0.98,vh*0.98,520);
  var cx=vw/2,cy=vh/2;
  var twoArc=itemCount>6; /* 10 件級：雙層扇形（內弧＋外弧），仍貼著類別圓鈕放射 */
  var rCat=base*(twoArc?0.20:0.262);
  var catSize=twoArc?clamp(base*0.14,48,62):clamp(base*0.157,50,68);
  var itemSize=twoArc?clamp(base*0.11,38,58):clamp(base*0.136,46,62);
  var fanR=base*(twoArc?0.131:0.178);      /* 內弧半徑（單層時即扇形半徑） */
  var fanR2=base*0.246;                    /* 外弧半徑（雙層用） */
  var centerSize=clamp(base*(twoArc?0.33:0.36),118,180); /* 中央橢圓高 */
  var centerW=clamp(base*(twoArc?0.40:0.44),132,210);
  var cats=[],i,ang;
  for(i=0;i<catCount;i++){
    ang=-Math.PI/2+i*(Math.PI*2/Math.max(1,catCount));
    cats.push({x:cx+Math.cos(ang)*rCat,y:cy+Math.sin(ang)*rCat,angle:ang});
  }
  var active=cats[clamp(activeIdx,0,Math.max(0,catCount-1))]||{x:cx,y:cy,angle:-Math.PI/2};
  var axis=active.angle; /* 扇形朝外：由中央指向該類別的方向 */
  var n=Math.max(0,itemCount),step=0,span=0;
  var items=[];
  if(twoArc){
    /* 雙層扇形：前半內弧、後半外弧，兩弧角距各自算到不重疊、總張角收斂 */
    var nIn=Math.ceil(n/2),nOut=n-nIn;
    function arcStep(cnt,r,maxSpan){
      if(cnt<2)return 0;
      var need=2*Math.asin(clamp((itemSize+4)/(2*r),0,0.98));
      return Math.min(need,maxSpan/(cnt-1));
    }
    var stepIn=arcStep(nIn,fanR,196*Math.PI/180);
    var stepOut=arcStep(nOut,fanR2,150*Math.PI/180);
    step=stepIn;span=stepIn*(nIn-1);
    for(i=0;i<n;i++){
      var inner=i<nIn,cnt=inner?nIn:nOut,idx=inner?i:i-nIn;
      var st=inner?stepIn:stepOut,rr=inner?fanR:fanR2;
      var a2=axis+(idx-(cnt-1)/2)*st;
      items.push({x:active.x+Math.cos(a2)*rr,y:active.y+Math.sin(a2)*rr,
        angle:a2,arc:inner?0:1,radius:rr});
    }
  }else{
    if(n>1){
      /* 相鄰項目不重疊所需的角距；扇形總張角上限 196°，再多件就收斂 */
      var need2=2*Math.asin(clamp((itemSize+5)/(2*fanR),0,0.98));
      step=Math.min(need2,(196*Math.PI/180)/(n-1));
      span=step*(n-1);
    }
    for(i=0;i<n;i++){
      var a=axis+(i-(n-1)/2)*step;
      items.push({x:active.x+Math.cos(a)*fanR,y:active.y+Math.sin(a)*fanR,
        angle:a,arc:0,radius:fanR});
    }
  }
  /* 邊緣收斂：整組扇形平移進畫面（保留形狀與朝外方向） */
  var margin=4,dx=0,dy=0;
  if(n){
    var minX=1e9,maxX=-1e9,minY=1e9,maxY=-1e9,r=itemSize/2;
    items.forEach(function(p){
      minX=Math.min(minX,p.x-r);maxX=Math.max(maxX,p.x+r);
      minY=Math.min(minY,p.y-r);maxY=Math.max(maxY,p.y+r);
    });
    if(minX<margin)dx=margin-minX;
    if(maxX+dx>vw-margin)dx=vw-margin-maxX;
    if(minX+dx<margin)dx=(vw-(maxX-minX))/2-minX; /* 扇形比畫面寬：置中 */
    if(minY<margin)dy=margin-minY;
    if(maxY+dy>vh-margin)dy=vh-margin-maxY;
    if(minY+dy<margin)dy=(vh-(maxY-minY))/2-minY;
    items.forEach(function(p){p.x+=dx;p.y+=dy;});
  }
  return{base:base,cx:cx,cy:cy,rCat:rCat,catSize:catSize,itemSize:itemSize,
    fanR:fanR,fanR2:fanR2,twoArc:twoArc,centerSize:centerSize,centerW:centerW,cats:cats,active:active,axis:axis,
    step:step,span:span,items:items,shift:{x:dx,y:dy},
    fanOrigin:{x:active.x+dx,y:active.y+dy}};
}

function injectCss(){
  if(cssInjected)return;cssInjected=true;
  var s=document.createElement("style");
  s.textContent=
  ".mr-overlay{position:fixed;inset:0;z-index:900;background:rgba(4,8,24,.55);"+
    "touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;"+
    "font-family:\"PingFang TC\",\"Microsoft JhengHei\",system-ui,sans-serif}"+
  ".mr-wheel{position:absolute;inset:0}"+
  ".mr-fan{position:absolute;inset:0;pointer-events:none;z-index:0}"+
  ".mr-ring{position:absolute;border-radius:50%;border:2px dashed rgba(255,255,255,.28);pointer-events:none;z-index:0}"+
  ".mr-center{position:absolute;transform:translate(-50%,-50%);border-radius:50%;z-index:1;"+
    "background:rgba(10,18,48,.94);border:3px solid rgba(255,207,63,.85);color:#fff;"+
    "display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;"+
    "padding:8px;box-shadow:0 10px 34px rgba(0,0,0,.55);overflow:hidden}"+
  ".mr-center>*{flex:0 0 auto;max-width:80%}"+
  ".mr-center.mr-compact .mr-cicon{font-size:16px}"+
  ".mr-center.mr-compact .mr-cname{font-size:13px}"+
  ".mr-center.mr-compact .mr-cdesc{font-size:10px;-webkit-line-clamp:3}"+
  ".mr-center.mr-compact .mr-cbadge{font-size:10px;padding:1px 7px}"+
  ".mr-center.mr-compact .mr-cclose{font-size:11px;padding:2px 9px;min-height:23px}"+
  ".mr-center .mr-cicon{font-size:22px;line-height:1.05}"+
  ".mr-center .mr-cname{font-weight:1000;font-size:15px;line-height:1.25;margin-top:2px}"+
  ".mr-center .mr-cdesc{font-size:11px;font-weight:700;line-height:1.35;opacity:.92;margin-top:3px;"+
    "display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}"+
  ".mr-center .mr-crow{display:flex;gap:6px;align-items:center;justify-content:center;margin-top:4px;max-width:96%}"+
  ".mr-center .mr-chead{display:flex;gap:6px;align-items:center;justify-content:center;max-width:86%}"+
  ".mr-center .mr-chead .mr-cname{margin-top:0}"+
  ".mr-center .mr-cbadge{flex:0 0 auto;font-size:11.5px;white-space:nowrap;font-weight:1000;color:#7dd3fc;"+
    "background:rgba(125,211,252,.16);border-radius:999px;padding:2px 10px}"+
  ".mr-center .mr-cclose{flex:0 0 auto;white-space:nowrap;border:0;border-radius:999px;background:rgba(255,255,255,.2);"+
    "color:#fff;font-weight:1000;font-size:12px;padding:3px 12px;cursor:pointer;min-height:26px}"+
  ".mr-node{position:absolute;transform:translate(-50%,-50%);border-radius:50%;border:3px solid rgba(255,255,255,.4);"+
    "background:rgba(20,34,77,.95);color:#fff;display:flex;flex-direction:column;align-items:center;"+
    "justify-content:center;text-align:center;padding:2px;cursor:pointer;box-shadow:0 5px 16px rgba(0,0,0,.5);"+
    "transition:transform .12s,border-color .12s,background .12s}"+
  "@keyframes mr-pop{0%{transform:translate(-50%,-50%) scale(.35);opacity:0}70%{transform:translate(-50%,-50%) scale(1.1);opacity:1}100%{transform:translate(-50%,-50%) scale(1);opacity:1}}"+
  ".mr-node.mr-pop{animation:mr-pop .22s ease backwards}"+
  ".mr-node .mr-nicon{line-height:1.05;pointer-events:none}"+
  ".mr-node .mr-nlabel{font-weight:900;line-height:1.1;pointer-events:none;white-space:nowrap}"+
  ".mr-node .mr-nbadge{position:absolute;right:-4px;top:-4px;background:#0284c7;color:#fff;border-radius:999px;"+
    "font-size:11px;font-weight:1000;padding:1px 7px;pointer-events:none;box-shadow:0 2px 6px rgba(0,0,0,.45)}"+
  ".mr-node.mr-cat{z-index:2}"+
  ".mr-node.mr-item{z-index:3}"+
  ".mr-node.mr-active{border-color:#ffcf3f;background:rgba(146,64,14,.96);z-index:5}"+
  ".mr-node.mr-hot{border-color:#ffcf3f;background:rgba(255,207,63,.92);color:#122;"+
    "transform:translate(-50%,-50%) scale(1.16);z-index:6}"+
  ".mr-node.mr-sel{outline:3px solid #22c55e;outline-offset:1px}"+
  ".mr-node.mr-disabled{opacity:.38;filter:grayscale(.9)}"+
  ".mr-title{position:absolute;left:10px;top:8px;color:#ffe9a8;"+
    "font-weight:1000;font-size:15px;white-space:nowrap;pointer-events:none;"+
    "background:rgba(8,16,40,.92);border-radius:999px;padding:5px 14px;z-index:7}";
  document.head.appendChild(s);
}
function el(tag,cls,html){var e=document.createElement(tag);if(cls)e.className=cls;
  if(html!=null)e.innerHTML=html;return e;}
function esc(t){return String(t==null?"":t).replace(/[&<>"']/g,function(c){
  return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
var SVGNS="http://www.w3.org/2000/svg";
function svgEl(tag,attrs){
  var e=document.createElementNS(SVGNS,tag);
  for(var k in attrs)e.setAttribute(k,attrs[k]);
  return e;
}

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
  var closed=false,dragging=false,dragMoved=false;
  var L=null;

  var overlay=el("div","mr-overlay");
  overlay.setAttribute("role","dialog");
  overlay.setAttribute("aria-label",opts.title||"環狀選單");
  if(opts.title)overlay.appendChild(el("div","mr-title",esc(opts.title)));
  var wheel=el("div","mr-wheel");
  overlay.appendChild(wheel);
  var fanSvg=svgEl("svg",{"class":"mr-fan"});
  wheel.appendChild(fanSvg);
  var ring=el("div","mr-ring");
  wheel.appendChild(ring);

  var center=el("div","mr-center");
  var cIcon=el("div","mr-cicon"),cName=el("div","mr-cname"),
      cDesc=el("div","mr-cdesc"),cBadge=el("div","mr-cbadge"),
      cClose=el("button","mr-cclose","✕ 取消");
  cClose.type="button";
  var cHead=el("div","mr-chead");
  cHead.appendChild(cIcon);cHead.appendChild(cName);
  var cRow=el("div","mr-crow");
  cRow.appendChild(cBadge);cRow.appendChild(cClose);
  center.appendChild(cHead);center.appendChild(cDesc);
  center.appendChild(cRow);
  wheel.appendChild(center);

  var catNodes=[],itemNodes=[];
  function nodeHtml(icon,label,badge,iconPx,labelPx){
    return '<span class="mr-nicon" style="font-size:'+iconPx+'px">'+esc(icon||"")+'</span>'+
      '<span class="mr-nlabel" style="font-size:'+labelPx+'px">'+esc(label||"")+"</span>"+
      (badge!=null&&badge!==""?'<span class="mr-nbadge">'+esc(badge)+"</span>":"");
  }
  cats.forEach(function(c,i){
    var n=el("button","mr-node mr-cat");
    n.type="button";
    if(c.color)n.style.borderColor=c.color;
    n.setAttribute("aria-label",c.label||"");
    n._mr={kind:"cat",catIdx:i};
    wheel.appendChild(n);catNodes.push(n);
  });

  function drawFan(){
    while(fanSvg.firstChild)fanSvg.removeChild(fanSvg.firstChild);
    fanSvg.setAttribute("width",innerWidth);
    fanSvg.setAttribute("height",innerHeight);
    fanSvg.setAttribute("viewBox","0 0 "+innerWidth+" "+innerHeight);
    var c=cats[activeIdx],color=c.color||"#ffcf3f";
    var o=L.fanOrigin,cat=L.active;
    var R=(L.twoArc?L.fanR2:L.fanR)+L.itemSize/2+9;
    var half=L.span/2+L.step*0.45+0.12;
    var a0=L.axis-half,a1=L.axis+half;
    var p0={x:o.x+Math.cos(a0)*R,y:o.y+Math.sin(a0)*R};
    var p1={x:o.x+Math.cos(a1)*R,y:o.y+Math.sin(a1)*R};
    var large=(a1-a0)>Math.PI?1:0;
    fanSvg.appendChild(svgEl("path",{
      d:"M "+o.x.toFixed(1)+" "+o.y.toFixed(1)+
        " L "+p0.x.toFixed(1)+" "+p0.y.toFixed(1)+
        " A "+R.toFixed(1)+" "+R.toFixed(1)+" 0 "+large+" 1 "+
        p1.x.toFixed(1)+" "+p1.y.toFixed(1)+" Z",
      fill:color,"fill-opacity":"0.16",stroke:color,"stroke-opacity":"0.45",
      "stroke-width":"2","stroke-linejoin":"round"}));
    L.items.forEach(function(p){
      fanSvg.appendChild(svgEl("line",{
        x1:cat.x.toFixed(1),y1:cat.y.toFixed(1),
        x2:p.x.toFixed(1),y2:p.y.toFixed(1),
        stroke:color,"stroke-opacity":"0.55","stroke-width":"2"}));
    });
  }
  function renderItems(animate){
    itemNodes.forEach(function(n){n.remove();});
    itemNodes=[];
    var items=cats[activeIdx].items;
    items.forEach(function(it,j){
      var p=L.items[j];
      var n=el("button","mr-node mr-item"+(it.disabled?" mr-disabled":"")+
        (opts.selectedId&&it.id===opts.selectedId?" mr-sel":""),
        nodeHtml(it.icon,it.label,it.badge,Math.round(L.itemSize*0.38),
          Math.max(9,Math.round(L.itemSize*0.19))));
      n.type="button";
      n.setAttribute("aria-label",it.label||"");
      n.style.width=n.style.height=L.itemSize+"px";
      /* 位置立即到位（滑動命中連貫），放射感由 pop 縮放動畫呈現 */
      n.style.left=p.x+"px";n.style.top=p.y+"px";
      if(animate){n.classList.add("mr-pop");n.style.animationDelay=(j*22)+"ms";}
      n._mr={kind:"item",catIdx:activeIdx,item:it};
      wheel.appendChild(n);itemNodes.push(n);
    });
    catNodes.forEach(function(n,i){n.classList.toggle("mr-active",i===activeIdx);});
    drawFan();
  }
  function applyLayout(animateItems){
    L=layout(innerWidth,innerHeight,cats.length,activeIdx,cats[activeIdx].items.length);
    ring.style.width=ring.style.height=(L.rCat*2)+"px";
    ring.style.left=(L.cx-L.rCat)+"px";ring.style.top=(L.cy-L.rCat)+"px";
    center.style.width=L.centerW+"px";center.style.height=L.centerSize+"px";
    center.classList.toggle("mr-compact",L.base<345);
    center.style.left=L.cx+"px";center.style.top=L.cy+"px";
    catNodes.forEach(function(n,i){
      var c=cats[i],p=L.cats[i];
      n.style.width=n.style.height=L.catSize+"px";
      n.style.left=p.x+"px";n.style.top=p.y+"px";
      n.innerHTML=nodeHtml(c.icon,c.label,null,Math.round(L.catSize*0.36),
        Math.max(9,Math.round(L.catSize*0.155)));
    });
    renderItems(animateItems);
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
    showCenter(c.icon,c.label,
      opts.centerHint||"點類別，道具會在它旁邊放射展開；滑到道具放開選取",
      opts.centerBadge||"");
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
      showCenter(c.icon,c.label,c.desc||("共 "+c.items.length+" 件，在旁邊放射展開"),"");
    }else{
      var it=h.item;
      showCenter(it.icon,it.label,it.desc||"",
        it.disabled?(it.disabledHint||"已用完"):(it.badge!=null&&it.badge!==""?("剩餘 "+it.badge):""));
    }
  }
  function switchCat(i){
    if(i===activeIdx)return;
    activeIdx=i;
    L=layout(innerWidth,innerHeight,cats.length,activeIdx,cats[activeIdx].items.length);
    renderItems(true);
  }
  function pick(h){
    if(!h||h.kind!=="item"||h.item.disabled)return false;
    var item=h.item,cat=cats[h.catIdx];
    close(true);
    if(opts.onPick)opts.onPick(item,cat);
    return true;
  }
  function onResize(){if(!closed)applyLayout(false);}
  function close(silent){
    if(closed)return;closed=true;
    document.removeEventListener("keydown",onKey,true);
    window.removeEventListener("resize",onResize);
    overlay.remove();
    if(openHandle&&openHandle.el===overlay)openHandle=null;
    if(!silent&&opts.onClose)opts.onClose();
  }
  function onKey(e){if(e.key==="Escape"){e.preventDefault();close();}}
  document.addEventListener("keydown",onKey,true);
  window.addEventListener("resize",onResize);
  cClose.addEventListener("click",function(e){e.stopPropagation();close();});

  function hitAt(x,y){
    var t=document.elementFromPoint(x,y);
    while(t&&t!==overlay){if(t._mr)return t._mr;t=t.parentNode;}
    return null;
  }
  overlay.addEventListener("contextmenu",function(e){e.preventDefault();});
  overlay.addEventListener("pointerdown",function(e){
    e.preventDefault();
    dragging=true;dragMoved=false;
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
    var dx=e.clientX-L.cx,dy=e.clientY-L.cy;
    var dist=Math.hypot(dx,dy);
    if(!cancelled&&(dist>L.base*0.56||(dragMoved&&dist<L.centerSize/2)))close();
    else setHot(null);
  }
  overlay.addEventListener("pointerup",function(e){endPointer(e,false);});
  overlay.addEventListener("pointercancel",function(e){endPointer(e,true);});

  document.body.appendChild(overlay);
  applyLayout(true);
  showDefault();
  var handle={el:overlay,close:function(){close();},
    isOpen:function(){return !closed;}};
  openHandle=handle;
  return handle;
}

window.MilkRadial={VERSION:MILK_RADIAL_VERSION,open:open,layout:layout,
  close:function(){if(openHandle)openHandle.close();}};
window.MILK_RADIAL_VERSION=MILK_RADIAL_VERSION;
})();
