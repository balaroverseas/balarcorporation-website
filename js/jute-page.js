(function(){
"use strict";
const reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
const $=id=>document.getElementById(id);
const lerp=(a,b,t)=>a+(b-a)*t;

/* headline: split into rising words */
(function(){
  const h=$("h1"); let i=0;
  try{if(localStorage.getItem("balar_lang"))return}catch(e){}
  const wrap=node=>{[...node.childNodes].forEach(n=>{if(n.nodeType===3){const f=document.createDocumentFragment();n.textContent.split(/(\s+)/).forEach(t=>{if(!t)return;if(/^\s+$/.test(t)){f.appendChild(document.createTextNode(" "));return}const w=document.createElement("span");w.className="w";const b=document.createElement("b");b.textContent=t;b.style.transitionDelay=(.12+i++*.08)+"s";w.appendChild(b);f.appendChild(w)});node.replaceChild(f,n)}else wrap(n)})};
  wrap(h);
})();
setTimeout(()=>document.body.classList.add("go"),60);

/* ticker */
{const items=["Jute sacks from India","Sacking and hessian bags","Food grade on request","Made to your specification","Orders of 500 to 2,500 bags","FOB / CIF","Replies within one working day"];const one=items.map(t=>"<span>"+t+"</span>").join("");$("tk").innerHTML=one+one}

const head=()=>$("hd").classList.toggle("solid",scrollY>40);
addEventListener("scroll",head,{passive:true});head();

/* reveals */
const io=new IntersectionObserver(es=>es.forEach(e=>{if(!e.isIntersecting)return;e.target.classList.add("in");io.unobserve(e.target)}),{threshold:.2});
document.querySelectorAll(".rv").forEach(e=>io.observe(e));

/* cursor */
const curEl=$("cur");
if(matchMedia("(pointer:fine)").matches&&!reduce){
  let mx=0,my=0,x=0,y=0;
  addEventListener("pointermove",e=>{mx=e.clientX;my=e.clientY;curEl.style.opacity=1;curEl.classList.toggle("big",!!e.target.closest("a,button"))});
  (function m(){x=lerp(x,mx,.2);y=lerp(y,my,.2);curEl.style.transform="translate("+x+"px,"+y+"px)";requestAnimationFrame(m)})();
}
})();
