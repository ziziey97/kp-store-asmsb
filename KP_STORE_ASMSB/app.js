const SB_URL='https://njwiojbvkpoufgckpdgm.supabase.co';const SB_KEY='sb_publishable_YFOZVuOkWdGFepW-fe09zA_HhzVXshn';const WA='60133729443';const db= supabase.createClient(SB_URL,SB_KEY);let products=[],cart={},admin=false;const $=x=>document.getElementById(x);const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const rm=n=>Number(n||0).toFixed(2);
async function load(){let r=await db.from('products').select('*').eq('is_active',true).order('name');if(r.error){$('notice').textContent='Supabase belum disetup: '+r.error.message;return}products=r.data||[];let cats=[...new Set(products.map(p=>p.category).filter(Boolean))];$('category').innerHTML='<option value="">Semua kategori</option>'+cats.map(c=>`<option>${esc(c)}</option>`).join('');render()}
function render(){let q=$('search').value.toLowerCase(),c=$('category').value;let list=products.filter(p=>p.name.toLowerCase().includes(q)&&(!c||p.category===c));$('products').innerHTML=list.map(p=>`<article class="product"><h3>${esc(p.name)}</h3><small>${esc(p.category||'ADABI')}</small><div class="price">RM ${rm(p.price)}</div><div class="${p.stock<=0?'out':''}">${p.stock<=0?'OUT OF STOCK':'Stok: '+p.stock}</div>${p.stock>0?`<button onclick="add('${p.id}')">Tambah ke Cart</button>`:'<button disabled>OUT OF STOCK</button>'}</article>`).join('')||'Produk belum ditambah.'}
window.add=id=>{let p=products.find(x=>x.id===id);cart[id]=Math.min((cart[id]||0)+1,p.stock);refresh();$('cart').classList.remove('hidden')};
window.qty=(id,n)=>{let p=products.find(x=>x.id===id);n=Math.max(0,Math.min(+n||0,p.stock));if(n)cart[id]=n;else delete cart[id];refresh()};
function refresh(){
  let entries=Object.entries(cart);

  $('count').textContent=entries.reduce((s,[,n])=>s+n,0);

  $('items').innerHTML=entries.map(([id,n])=>{
    let p=products.find(x=>x.id===id);

    return `<div class="row">
      <span>${esc(p.name)} RM ${rm(p.price)}</span>
      <input type="number" min="0" max="${p.stock}" value="${n}"
      onchange="qty('${id}',this.value)">
    </div>`;
  }).join('')||'Cart kosong';

  $('total').textContent=rm(
    entries.reduce((s,[id,n])=>s+products.find(p=>p.id===id).price*n,0)
  );
}
$('search').oninput=render;$('category').onchange=render;$('cartBtn').onclick=()=>$('cart').classList.toggle('hidden');$('close').onclick=()=>$('cart').classList.add('hidden');
$('submit').onclick=async()=>{let name=$('name').value.trim(),phone=$('phone').value.trim(),entries=Object.entries(cart);if(!name||!phone||!entries.length){alert('Isi nama, telefon dan cart.');return}let payload={customer_name:name,phone,items:entries.map(([product_id,quantity])=>({product_id,quantity}))};let r=await db.rpc('kp_checkout',{payload});if(r.error){alert('Pesanan tidak berjaya: '+r.error.message);return}let oid=r.data?.order_id||r.data?.id||'';let details=entries.map(([id,n])=>{let p=products.find(x=>x.id===id);return `- ${p.name} x${n} RM ${rm(p.price*n)}`}).join('\n');let text=`KP STORE ASMSB\nOrder ${oid}\nNama: ${name}\nTelefon: ${phone}\n${details}\nJumlah RM ${$('total').textContent}\nStatus Pending`;window.open('https://wa.me/'+WA+'?text='+encodeURIComponent(text),'_blank');cart={};refresh();load();alert('Pesanan direkodkan. Lengkapkan WhatsApp.')};
$('login').onclick=async()=>{let r=await db.auth.signInWithPassword({email:$('email').value,password:$('password').value});if(r.error){alert(r.error.message);return}admin=true;adminView()};
$('logout').onclick=async()=>{await db.auth.signOut();admin=false;$('admin').innerHTML=''};
async function adminView(){let r=await db.from('products').select('*').order('name');$('admin').innerHTML='<h3>Stok produk</h3>'+r.data.map(p=>`<div class="row">${esc(p.name)} | stok ${p.stock}<button onclick="stock('${p.id}',${p.stock})">Edit</button></div>`).join('')+'<h3>Pesanan</h3><div id="orders"></div>';let o=await db.from('orders').select('*').order('created_at',{ascending:false});$('orders').innerHTML=(o.data||[]).map(x=>`<div class="row">${esc(x.customer_name)} RM ${rm(x.total)} ${esc(x.status)} <button onclick="complete('${x.id}')">Completed</button></div>`).join('')}
window.stock=async(id,n)=>{let v=prompt('Stok baru',n);if(v===null||!Number.isInteger(+v)||+v<0)return;let r=await db.from('products').update({stock:+v}).eq('id',id);if(r.error)alert(r.error.message);else{adminView();load()}};
window.complete=async id=>{let r=await db.from('orders').update({status:'Completed'}).eq('id',id);if(r.error)alert(r.error.message);else adminView()};load();
