const SB_URL = 'https://njwiojbvkpoufgckpdgm.supabase.co';
const SB_KEY = 'sb_publishable_YFOZVuOkWdGFepW-fe09zA_HhzVXshn';
const WA = '60133729443';

const db = supabase.createClient(SB_URL, SB_KEY);

let products = [];
let cart = {};

const $ = id => document.getElementById(id);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

const rm = n => Number(n || 0).toFixed(2);

// LOAD PRODUK
async function load() {
  const notice = $('notice');
  try {
    const r = await db.from('products').select('*').eq('is_active', true).order('name');
    if (r.error) { notice.textContent = 'Ralat produk: ' + r.error.message; return; }
    products = r.data || [];

    const category = $('category');
    const cats = [...new Set(products.map(p => String(p.category || '').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ms'));
    const selected = category.value;
    category.innerHTML = '<option value="">Semua kategori</option>' +
      cats.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    if (cats.includes(selected)) category.value = selected;

    render();
    refresh();
    notice.textContent = '';
  } catch (e) { notice.textContent = 'Ralat: ' + e.message; }
}

// PAPAR PRODUK DENGAN GAMBAR
function render() {
  const container = $('products');
  const q = ($('search').value || '').toLowerCase();
  const c = $('category').value || '';
  const list = products.filter(p => String(p.name || '').toLowerCase().includes(q) && (!c || p.category === c));

  container.innerHTML = list.map(p => `
    <article class="product">
      ${p.image_url
        ? `<img src="${esc(p.image_url)}" alt="${esc(p.name)}" loading="lazy" style="width:100%;height:190px;object-fit:contain;background:#fff;border-radius:10px;margin-bottom:10px">`
        : `<div style="width:100%;height:190px;display:flex;align-items:center;justify-content:center;background:#f1f1f1;border-radius:10px;margin-bottom:10px;color:#777;font-size:13px">Gambar belum tersedia</div>`}
      <h3>${esc(p.name)}</h3>
      <small>${esc(p.category || 'ADABI')}</small>
      <div class="price">RM ${rm(p.price)}</div>
      <div class="${p.stock <= 0 ? 'out' : ''}">${p.stock <= 0 ? 'OUT OF STOCK' : 'Stok: ' + p.stock}</div>
      ${p.stock > 0 ? `<button onclick="add('${p.id}')">Tambah ke Cart</button>` : '<button disabled>OUT OF STOCK</button>'}
    </article>
  `).join('') || 'Produk belum ditambah.';
}

// CART
window.add = id => {
  const p = products.find(x => x.id === id);
  if (!p || p.stock <= 0) return;
  cart[id] = Math.min((cart[id] || 0) + 1, p.stock);
  refresh();
  $('cart').classList.remove('hidden');
};

window.qty = (id, n) => {
  const p = products.find(x => x.id === id);
  if (!p) return;
  n = Math.max(0, Math.min(Number(n) || 0, p.stock));
  if (n > 0) cart[id] = n; else delete cart[id];
  refresh();
};

function refresh() {
  const entries = Object.entries(cart);
  $('count').textContent = entries.reduce((s, [, n]) => s + n, 0);
  $('items').innerHTML = entries.map(([id, n]) => {
    const p = products.find(x => x.id === id);
    if (!p) return '';
    return `<div class="row"><span>${esc(p.name)} - RM ${rm(p.price)}</span>
      <input type="number" min="0" max="${p.stock}" value="${n}" onchange="qty('${id}',this.value)"></div>`;
  }).join('') || 'Cart kosong';
  $('total').textContent = rm(entries.reduce((s, [id, n]) => {
    const p = products.find(x => x.id === id);
    return s + (p ? Number(p.price) * n : 0);
  }, 0));
}

// EVENT
$('search').oninput = render;
$('category').onchange = render;
$('cartBtn').onclick = () => $('cart').classList.toggle('hidden');
$('close').onclick = () => $('cart').classList.add('hidden');

// CHECKOUT WHATSAPP
$('submit').onclick = async () => {
  const name = $('name').value.trim();
  const phone = $('phone').value.trim();
  const entries = Object.entries(cart);
  if (!name || !phone || !entries.length) { alert('Isi nama, telefon dan cart.'); return; }

  const button = $('submit');
  button.disabled = true;
  button.textContent = 'Memproses pesanan...';
  try {
    const payload = {
      customer_name: name, phone,
      items: entries.map(([product_id, quantity]) => ({ product_id, quantity }))
    };
    const r = await db.rpc('kp_checkout', { payload });
    if (r.error) { alert('Pesanan tidak berjaya: ' + r.error.message); return; }

    const oid = r.data?.order_number || r.data?.order_id || r.data?.id || '';
    const details = entries.map(([id, n]) => {
      const p = products.find(x => x.id === id);
      return `- ${p.name} x${n} RM ${rm(p.price * n)}`;
    }).join('\n');
    const text = `KP STORE ASMSB
Order ${oid}
Nama: ${name}
Telefon: ${phone}
${details}
Jumlah RM ${$('total').textContent}
Status Pending`;

    window.open('https://wa.me/' + WA + '?text=' + encodeURIComponent(text), '_blank');
    cart = {};
    refresh();
    await load();
    alert('Pesanan direkodkan. Lengkapkan WhatsApp.');
  } catch (e) { alert('Ralat: ' + e.message); }
  finally { button.disabled = false; button.textContent = 'HANTAR PESANAN'; }
};

load();
