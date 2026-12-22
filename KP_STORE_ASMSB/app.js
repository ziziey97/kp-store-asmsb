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

async function adminView(){
  const adminBox = $('admin');

  adminBox.innerHTML = `
    <h2>ORDER MANAGEMENT</h2>
    <div class="row">
      <button onclick="filterOrders('All')">Semua Pesanan</button>
      <button onclick="filterOrders('Pending')">Pending</button>
      <button onclick="filterOrders('Completed')">Completed</button>
      <button onclick="adminView()">Refresh</button>
    </div>
    <div id="orderSummary"></div>
    <div id="orders">Memuatkan pesanan...</div>
    <hr>
    <h3>STOK PRODUK</h3>
    <div id="stockList">Memuatkan stok...</div>
  `;

  const p = await db.from('products')
    .select('*')
    .order('name');

  if(p.error){
    $('stockList').textContent = p.error.message;
  }else{
    $('stockList').innerHTML = (p.data||[]).map(x=>`
      <div class="row">
        <span>${esc(x.name)} | Stok: ${x.stock}</span>
        <button onclick="stock('${x.id}',${x.stock})">Edit Stok</button>
      </div>
    `).join('');
  }

  const o = await db.from('orders')
    .select('*')
    .order('created_at',{ascending:false});

  if(o.error){
    $('orders').textContent = 'Ralat: '+o.error.message;
    return;
  }

  const items = await db.from('order_items')
    .select('*');

  if(items.error){
    $('orders').textContent = 'Ralat item: '+items.error.message;
    return;
  }

  window.allOrders = o.data||[];
  window.allOrderItems = items.data||[];

  const pending = window.allOrders.filter(x=>x.status==='Pending').length;
  const completed = window.allOrders.filter(x=>x.status==='Completed').length;

  $('orderSummary').innerHTML = `
    <div class="row">
      <strong>Jumlah: ${window.allOrders.length}</strong>
      <strong>Pending: ${pending}</strong>
      <strong>Completed: ${completed}</strong>
    </div>
  `;

  window.filterOrders('All');
}

window.filterOrders = function(status){
  let list = window.allOrders||[];

  if(status!=='All'){
    list=list.filter(x=>x.status===status);
  }

  $('orders').innerHTML = list.map(x=>{
    const orderItems = (window.allOrderItems||[])
      .filter(i=>i.order_id===x.id);

    const date = new Date(x.created_at).toLocaleString('ms-MY',{
      timeZone:'Asia/Kuala_Lumpur'
    });

    return `
      <article class="product">
        <h3>Order ${esc(x.order_number||x.id)}</h3>
        <p><strong>Nama:</strong> ${esc(x.customer_name)}</p>
        <p><strong>Telefon:</strong> ${esc(x.customer_phone)}</p>
        <p><strong>Tarikh:</strong> ${esc(date)}</p>

        <hr>
        <strong>ITEM PESANAN</strong>

        ${orderItems.map(i=>`
          <div class="row">
            <span>
              ${esc(i.product_name)} × ${i.quantity}
            </span>
            <strong>RM ${rm(i.line_total)}</strong>
          </div>
        `).join('')}

        <hr>
        <h3>Jumlah RM ${rm(x.total)}</h3>

        <p>Status:
          <strong>${esc(x.status)}</strong>
        </p>

        ${x.status==='Pending'
          ? `<button onclick="complete('${x.id}')">
               Tandakan Completed
             </button>`
          : '<span>Pesanan Selesai</span>'
        }
      </article>
    `;
  }).join('')||'Tiada pesanan untuk status ini.';
};

window.complete = async function(id){
  if(!confirm('Adakah anda pasti mahu menukar status pesanan kepada Completed?')) return;

  const r = await db.from('orders')
    .update({status:'Completed'})
    .eq('id',id);

  if(r.error){
    alert('Gagal kemas kini: '+r.error.message);
    return;
  }

  alert('Status pesanan berjaya dikemaskini.');
  adminView();
};

