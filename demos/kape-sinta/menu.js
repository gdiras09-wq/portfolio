const drinks = [
  ['Barako Latte',125,'barako','Coffee','Bold roast with a silky milk finish.'],
  ['Iced Matcha',145,'matcha','Non-coffee','Earthy green tea over cold milk.'],
  ['Ube Milk',135,'ube','Non-coffee','Purple yam with a hint of vanilla.'],
  ['Spanish Latte',140,'spanish','Coffee','Espresso and sweet condensed milk.'],
  ['Tablea Cocoa',130,'cocoa','Non-coffee','Rich cacao and dark chocolate curls.'],
  ['Cold Brew',110,'cold','Coffee','Slow-steeped coffee with a clean finish.']
].map(([name,price,image,type,notes])=>({name,price,image,type,notes}));
const $ = selector => document.querySelector(selector);
const bag = [];
let pickup = 'In 15 minutes';
const panel = $('dialog');
function menu(filter) {
  $('#drinks').replaceChildren();
  for (const drink of drinks) {
    if(filter !== 'All' && drink.type !== filter) continue;
    const button = document.createElement('button');
    button.className = 'drink';
    button.setAttribute('aria-haspopup','dialog');
    button.innerHTML = `<img src="${drink.image}.webp" alt="">
      <span class="drink-info">
        <span class="row"><b>${drink.name}</b><strong>₱${drink.price}</strong></span>
        <span class="notes">${drink.notes}</span>
        <span class="add">+ Customize</span>
      </span>`;
    button.onclick = () => customize(drink);
    $('#drinks').append(button);
  }
}
$('#filters').onclick = e => {
  if(!e.target.matches('button')) return;
  for(const b of $('#filters').children) b.setAttribute('aria-pressed',String(b===e.target));
  menu(e.target.textContent);
};
function show(title,html,action,callback) {
  $('#title').textContent = title;
  $('#content').innerHTML = html + '<button id="action"></button>';
  $('#action').textContent = action;
  $('#action').onclick = callback;
  if(!panel.open) panel.showModal();
  $('#title').focus();
}
function customize(drink) {
  const total = () => drink.price + Number($('#size').value);
  show(drink.name,`<label>Size<select id="size"><option value="0">Regular · 12 oz</option><option value="25">Large · 16 oz (+₱25)</option></select></label>
    <label>Sweetness<select id="sweet"><option>Regular sugar</option><option>Half sugar</option><option>No added sugar</option></select></label>`,
    'Add to bag · ₱'+drink.price, () => {
      const name = drink.name+' · '+($('#size').value==='0'?'12':'16')+' oz · '+$('#sweet').value;
      const existing = bag.find(item=>item.name===name);
      if(existing) existing.qty++;
      else bag.push({name,price:total(),qty:1});
      cart();
    });
  $('#size').onchange = () => $('#action').textContent = 'Add to bag · ₱'+total();
}
function updateCount() {
  if(!bag.length) pickup = 'In 15 minutes';
  $('#bag').textContent = 'Bag ('+bag.reduce((n,item)=>n+item.qty,0)+')';
}
function cart() {
  updateCount();
  if(!bag.length) return show('Your bag','<p>Your bag is empty.</p>','Browse drinks',()=>{panel.close();location.hash='menu'});
  const rows = bag.map((item,i)=>`<p>${item.name}</p><div class="row"><div>
    <button class="qty" data-index="${i}" data-step="-1" aria-label="Decrease ${item.name}">−</button>
    &nbsp; ${item.qty} &nbsp;
    <button class="qty" data-index="${i}" data-step="1" aria-label="Increase ${item.name}">+</button></div>
    <strong>₱${item.price*item.qty}</strong></div>`).join('');
  const total = bag.reduce((n,item)=>n+item.price*item.qty,0);
  show('Your bag',rows+`<label>Pickup time<select id="pickup"><option>In 15 minutes</option><option>In 30 minutes</option><option>In 1 hour</option></select></label>
  <p>Demo only. Nothing will be sent or charged.</p>`,'Preview pickup · ₱'+total,()=>{
    show('Pickup preview',bag.map(item=>`<p>${item.qty} × ${item.name}</p>`).join('')+
      `<strong>${$('#pickup').value} · ₱${total}</strong><p>Sample order only. No payment or order was processed.</p>`,'Finish demo',()=>{
      bag.length=0;updateCount();panel.close();
    });
  });
  $('#pickup').value = pickup;
  $('#pickup').onchange = event => { pickup = event.target.value; };
  for(const button of panel.querySelectorAll('.qty')) button.onclick = () => {
    const i = Number(button.dataset.index);
    if((bag[i].qty += Number(button.dataset.step))===0) bag.splice(i,1);
    cart();
    const replacement = panel.querySelector(`[data-index="${Math.min(i,bag.length-1)}"][data-step="${button.dataset.step}"]`);
    (replacement || $('#action')).focus();
  };
}
$('#featured').onclick = () => customize(drinks[0]);
$('#bag').onclick = cart;
$('#close').onclick = () => panel.close();
menu('All');
