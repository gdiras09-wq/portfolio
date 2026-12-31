'use strict';
const $ = selector=>document.querySelector(selector);
const dialog=$('dialog'),panel=$('#panel');
const cash=n=>'₱'+n.toLocaleString('en-PH');
const icon=name=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>';
const product=id=>products.find(p=>p.id===id);
const photo=p=>'<span class="photo" role="img" aria-label="'+p.flowers+'" style="background-position:'+((p.id-1)%3*50)+'% '+(p.id>3?100:0)+'%"></span>';
const heading=t=>'<h2 id="heading">'+t+'</h2>';
const read=k=>{try{const value=JSON.parse(localStorage.getItem(k));return Array.isArray(value)?value:[]}catch{return []}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
let products=[],tags=[],filter='All',favorites=[],bag=[],draft={date:'',note:''},busy=false;
let chosen,size,qty;
function modal(html,detail=false){
 dialog.classList.toggle('detail',detail);
 panel.innerHTML=html;
 if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0;
 const target=panel.querySelector('[autofocus]')||$('#heading');
 if(target){target.tabIndex=target.tagName==='H2'?-1:0;target.focus({preventScroll:true})}
}
function primary(action,text){return '<button class="primary" data-action="'+action+'">'+text+icon('arrow')+'</button>'}
function menuItem(action,label){return '<button class="menu" data-action="'+action+'">'+label+icon('arrow')+'</button>'}
function like(p){return '<button class="heart" aria-label="Favorite '+p.name+'" aria-pressed="'+favorites.includes(p.id)+'" data-action="like" data-id="'+p.id+'">'+icon('heart')+'</button>'}
function draw(){
 $('#filters').innerHTML=tags.map(tag=>'<button data-action="filter" data-tag="'+tag+'" aria-pressed="'+(tag===filter)+'">'+tag+'</button>').join('');
 $('#catalog').innerHTML=products.filter(p=>filter==='All'||p.tags.includes(filter)).map(p=>
 '<article><button class="product" data-action="detail" data-id="'+p.id+'">'+photo(p)+'<strong>'+p.name+'</strong><span class="price">From '+cash(p.prices.Classic)+'</span></button>'+like(p)+'<button class="circle" data-action="detail" data-id="'+p.id+'" aria-label="Choose '+p.name+'">'+icon('plus')+'</button></article>').join('');
}
function list(items){
 return items.map(p=>'<button class="line" data-action="detail" data-id="'+p.id+'">'+photo(p)+'<span>'+p.name+'<small>'+p.flowers+'</small></span>'+cash(p.prices.Classic)+'</button>').join('');
}
function search(){
 const query=$('#query').value.trim().toLowerCase();
 $('#matches').innerHTML=list(products.filter(p=>[p.name,p.flowers,...p.tags].join(' ').toLowerCase().includes(query)))||'<p class="empty">No bouquets found. Try roses or tulips.</p>';
}
function counter(n,i,max=10){
 return '<div class="qty"><button aria-label="Decrease quantity" data-action="minus" data-index="'+i+'" '+(n<=1?'disabled':'')+'>−</button>'+n+'<button aria-label="Increase quantity" data-action="plus" data-index="'+i+'" '+(n>=max?'disabled':'')+'>+</button></div>';
}
function inBag(){return bag.find(line=>line.id===chosen.id&&line.size===size)}
function options(){
 const remaining=10-(inBag()?.qty||0);
 qty=Math.min(qty||1,remaining);
 $('#options').innerHTML='<div class="sizes">'+Object.entries(chosen.prices).map(([label,price])=>'<button aria-pressed="'+(size===label)+'" data-action="size" data-size="'+label+'">'+label+'<br>'+cash(price)+'</button>').join('')+'</div><small>Deluxe includes extra stems for a fuller bouquet.</small>'+
 (remaining?'<div class="between" style="margin-top:18px">Quantity'+counter(qty,-1,remaining)+'</div>'+primary('add','Add to bag · '+cash(qty*chosen.prices[size])):'<p>Maximum of 10 in your bag.</p>'+primary('cart','View bag'));
}
function details(p){
 chosen=p;size='Classic';qty=1;
 modal(photo(p)+'<div>'+heading(p.name)+'<p>'+p.description+'</p><div id="options"></div></div>',true);
 options();
}
function saveBag(){
 write('tribea.bag',bag);
 const items=bag.reduce((sum,l)=>sum+l.qty,0);
 $('#count').textContent=items;
 $('.tools [data-action=cart]').setAttribute('aria-label','Shopping bag, '+items+(items===1?' item':' items'));
 ;
}
const lineTotal=l=>product(l.id).prices[l.size]*l.qty;
const total=()=>'<div class="between totals"><strong>Total</strong><strong>'+cash(bag.reduce((sum,l)=>sum+lineTotal(l),0))+'</strong></div>';
function cart(){
 modal(heading('Your bag')+(bag.length?bag.map((l,i)=>{
  const p=product(l.id);
  return '<div class="line">'+photo(p)+'<div class="info">'+p.name+'<small>'+l.size+'</small>'+counter(l.qty,i)+'<button class="delete" data-action="remove" data-index="'+i+'">Remove</button></div>'+cash(lineTotal(l))+'</div>';
 }).join('')+total()+primary('checkout','Checkout'):'<p>Your bag is empty.</p>')+'<button class="back" data-action="continue">Continue shopping</button>');
}
function checkout(){
 const today=new Date(Date.now()+8*3600000).toISOString().slice(0,10);
 modal(heading('Checkout')+'<p>Local demo only. No payment, reservation or delivery will be made.</p><form><label>Preferred date (Philippines)<input type="date" name="date" required min="'+today+'"></label><label>Gift message (optional)<textarea name="note" rows="3" placeholder="Write a sample message…" maxlength="240"></textarea></label><small>Preview only. Please leave out personal details.</small>'+total()+'<p role="alert"></p><button class="primary" type="submit">Finish demo checkout</button><button class="back" type="button" data-action="cart">Back to bag</button></form>');
 const f=$('form');f.elements.date.value=draft.date;f.elements.note.value=draft.note;
 f.oninput=()=>{draft={date:f.elements.date.value,note:f.elements.note.value};};
 f.onsubmit=async e=>{
  e.preventDefault();if(busy||!bag.length)return;
  busy=true;f.querySelector('button').disabled=true;
  f.elements.date.disabled=f.elements.note.disabled=true;
  try{
   const result={total:bag.reduce((sum,line)=>sum+lineTotal(line),0)};
   bag=[];saveBag();draft={date:'',note:''};
   modal(heading('Checkout preview')+'<p>Sample total · '+cash(result.total)+'</p><p>Nothing was sent or saved. No money was charged and no flowers will be sent.</p>'+primary('continue','Back to bouquets'));
  }catch{f.querySelector('[role=alert]').textContent='Could not confirm your order. Check your connection and try again.'}
  finally{busy=false;f.querySelector('button').disabled=false;f.elements.date.disabled=f.elements.note.disabled=false}
 };
}
dialog.oncancel=e=>{if(busy)e.preventDefault()};
dialog.addEventListener('click',e=>{if(e.target===dialog&&!busy)dialog.close()});
document.addEventListener('click',e=>{
 const btn=e.target.closest('[data-action]');if(!btn)return;
 if(busy){e.preventDefault();return}
 const {action,id,tag,index}=btn.dataset;
 const i=Number(index),n=Number(id);
 switch(action){
 case 'menu':modal(heading('Tribea')+menuItem('continue','Shop all')+menuItem('occasions','Occasions')+menuItem('about','Our story'));break;
 case 'about':dialog.close();location.hash='about';break;
 case 'all':case 'continue':case 'filter':{
  const fromDialog=dialog.open;dialog.close();filter=tag||'All';draw();
  if(fromDialog||action!=='filter')$('#shop').scrollIntoView();
  else $('#filters [aria-pressed=true]')?.focus({preventScroll:true});
  break;
 }
 case 'occasions':modal(heading('Shop by occasion')+tags.map(t=>'<button class="menu" data-tag="'+t+'" data-action="filter">'+t+icon('arrow')+'</button>').join(''));break;
 case 'favorites':modal(heading('Your favorites')+(list(products.filter(p=>favorites.includes(p.id)))||'<p>Tap a heart to save a bouquet here.</p>')+primary('continue','Shop bouquets'));break;
 case 'like':
  favorites=favorites.includes(n)?favorites.filter(x=>x!==n):[...favorites,n];write('tribea.favorites',favorites);
  btn.setAttribute('aria-pressed',String(favorites.includes(n)));
  $('.tools [data-action=favorites]').setAttribute('aria-pressed',String(!!favorites.length));break;
 case 'search':modal(heading('Search bouquets')+'<input type="search" id="query" autofocus aria-label="Search flowers" placeholder="Flower, bouquet or occasion"><div id="matches" aria-live="polite"></div>');$('#query').oninput=search;search();break;
 case 'detail':details(product(n));break;
 case 'size':size=btn.dataset.size;qty=1;options();$('#options [aria-pressed=true]').focus();break;
 case 'plus':case 'minus':{
  const delta=action==='plus'?1:-1;
  if(i===-1){qty+=delta;options()}else{bag[i].qty+=delta;saveBag();cart()}
  panel.querySelector('[data-index="'+i+'"][data-action="'+action+'"]:not(:disabled)')?.focus({preventScroll:true});break;
 }
 case 'add':if(inBag())inBag().qty+=qty;else bag.push({id:chosen.id,size,qty});saveBag();cart();break;
 case 'remove':bag.splice(i,1);saveBag();cart();break;
 case 'cart':cart();break;
 case 'checkout':checkout();break;
 case 'close':dialog.close();break;

 }
});
function load(){
  products=[
 ['Blush No. 1','Pink roses & peonies',1890,['Romance','Birthday'],'Blush garden roses nestle among ruffled peonies, wrapped in soft pink and tied with a satin bow.'],
 ['Ivory Muse','White tulips',1650,['Thank you','Just because'],'Ivory tulips and fresh green leaves in a simple cream wrap. Let the stems bend naturally toward the light.'],
 ['Love Letter','Deep red roses',1990,['Romance'],'Velvety red roses, berry accents and a wine-colored ribbon for a classic declaration of love.'],
 ['Peach Parfait','Apricot roses & ranunculus',1750,['Birthday','Thank you'],'Peach garden roses, layers of apricot ranunculus and a scattering of eucalyptus.'],
 ['Lilac Hour','Lisianthus & lavender',1790,['Romance','Just because'],'A dreamy mix of lilac lisianthus and delicate lavender sprigs in a matching paper wrap.'],
 ['Hello Sunshine','Sunflowers & daisies',1450,['Birthday','Just because','Thank you'],'Golden sunflowers, little white daisies and a cheerful yellow ribbon for a burst of sunshine.']
].map(([name,flowers,price,tags,description],i)=>({id:i+1,name,flowers,tags,description,prices:{Classic:price,Deluxe:price+650}}));
  tags=['All',...new Set(products.flatMap(p=>p.tags))];
  favorites=read('tribea.favorites').filter(product);
  bag=read('tribea.bag').filter(l=>product(l?.id)&&['Classic','Deluxe'].includes(l.size)&&Number.isInteger(l.qty)&&l.qty>0&&l.qty<=10);
  $('.tools [data-action=favorites]').setAttribute('aria-pressed',String(!!favorites.length));
  saveBag();draw();
 }
load();
