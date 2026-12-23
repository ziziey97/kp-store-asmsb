
const SB_URL = 'https://njwiojbvkpoufgckpdgm.supabase.co';
const SB_KEY = 'sb_publishable_YFOZVuOkWdGFepW-fe09zA_HhzVXshn';
const WA = '60133729443';

const db = supabase.createClient(SB_URL, SB_KEY);

let products = [];
let cart = {};
let currentUser = null;

const $ = id => document.getElementById(id);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));

const rm = n => Number(n || 0).toFixed(2);

// TUKAR PAPARAN LOGIN / DAFTAR
function showLoginForm() {
  $('loginForm').classList.remove('hidden');
  $('registerForm').classList.add('hidden');
  $('loginMessage').textContent = '';
  $('registerMessage').textContent = '';
}

function showRegisterForm() {
  $('loginForm').classList.add('hidden');
  $('registerForm').classList.remove('hidden');
  $('loginMessage').textContent = '';
  $('registerMessage').textContent = '';
}

// PAPAR STORE SELEPAS LOGIN
function showStore(user) {
  currentUser = user;

  const metadata = user.user_metadata || {};
  const staffName = metadata.full_name || metadata.name || user.email || 'Staff';
  const staffPhone = metadata.phone || '';

  $('authSection').classList.add('hidden');
  $('storeSection').classList.remove('hidden');

  $('staffName').textContent = staffName;
  $('staffEmail').textContent = user.email || '';

  $('name').value = staffName;
  $('phone').value = staffPhone;

  load();
}

// PAPAR LOGIN JIKA TIADA SESSION
function showAuth() {
  currentUser = null;

  $('authSection').classList.remove('hidden');
  $('storeSection').classList.add('hidden');
  $('cart').classList.add('hidden');

  cart = {};
  products = [];

  $('count').textContent = '0';
  $('items').innerHTML = 'Cart kosong';
  $('total').textContent = '0.00';

  showLoginForm();
}

// DAFTAR AKAUN STAFF
$('showRegister').onclick = showRegisterForm;
$('showLogin').onclick = showLoginForm;

$('registerBtn').onclick = async () => {
  const name = $('registerName').value.trim();
  const email = $('registerEmail').value.trim().toLowerCase();
  const phone = $('registerPhone').value.trim();
  const password = $('registerPassword').value;
  const confirmPassword = $('registerConfirmPassword').value;

  const message = $('registerMessage');
  const button = $('registerBtn');

  if (!name || !email || !phone || !password || !confirmPassword) {
    message.textContent = 'Sila lengkapkan semua maklumat.';
    message.style.color = '#b5121b';
    return;
  }

  if (password.length < 6) {
    message.textContent = 'Kata laluan mesti sekurang-kurangnya 6 aksara.';
    message.style.color = '#b5121b';
    return;
  }

  if (password !== confirmPassword) {
    message.textContent = 'Kata laluan tidak sama.';
    message.style.color = '#b5121b';
    return;
  }

  button.disabled = true;
  button.textContent = 'Mendaftarkan akaun...';
  message.textContent = '';

  try {
    const r = await db.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: name,
          phone: phone,
          role: 'staff'
        }
      }
    });

    if (r.error) {
      message.textContent = 'Pendaftaran gagal: ' + r.error.message;
      message.style.color = '#b5121b';
      return;
    }

    if (r.data.session && r.data.user) {
      message.textContent = 'Akaun berjaya didaftarkan. Membuka store...';
      message.style.color = 'green';

      showStore(r.data.user);
    } else {
      message.textContent =
        'Akaun berjaya didaftarkan. Sila semak email untuk pengesahan sebelum login. ' +
        'Untuk login automatik selepas daftar, matikan Email Confirmation di Supabase.';
      message.style.color = '#b5121b';
    }

  } catch (e) {
    message.textContent = 'Ralat pendaftaran: ' + e.message;
    message.style.color = '#b5121b';
  } finally {
    button.disabled = false;
    button.textContent = 'DAFTAR & LOGIN';
  }
};

// LOGIN STAFF
$('loginBtn').onclick = async () => {
  const email = $('loginEmail').value.trim().toLowerCase();
  const password = $('loginPassword').value;

  const message = $('loginMessage');
  const button = $('loginBtn');

  if (!email || !password) {
    message.textContent = 'Sila masukkan email dan kata laluan.';
    message.style.color = '#b5121b';
    return;
  }

  button.disabled = true;
  button.textContent = 'Sedang login...';
  message.textContent = '';

  try {
    const r = await db.auth.signInWithPassword({
      email,
      password
    });

    if (r.error) {
      message.textContent = 'Login gagal: ' + r.error.message;
      message.style.color = '#b5121b';
      return;
    }

    showStore(r.data.user);

  } catch (e) {
    message.textContent = 'Ralat login: ' + e.message;
    message.style.color = '#b5121b';
  } finally {
    button.disabled = false;
    button.textContent = 'LOGIN';
  }
};

// LOGOUT
$('logoutBtn').onclick = async () => {
  const confirmed = confirm('Adakah anda pasti mahu logout?');
  if (!confirmed) return;

  const r = await db.auth.signOut();

  if (r.error) {
    alert('Logout gagal: ' + r.error.message);
    return;
  }

  showAuth();
};

// PANTAU SESSION SUPABASE
db.auth.onAuthStateChange((event, session) => {
  if (session?.user) {
    showStore(session.user);
  } else {
    showAuth();
  }
});

// LOAD PRODUK
async function load() {
  if (!currentUser) return;

  const notice = $('notice');

  try {
    const r = await db
      .from('products')
      .select('*')
      .eq('is_active', true)
      .order('name');

    if (r.error) {
      notice.textContent = 'Ralat produk: ' + r.error.message;
      return;
    }

    products = r.data || [];

    const category = $('category');
    const cats = [
      ...new Set(
        products
          .map(p => String(p.category || '').trim())
          .filter(Boolean)
      )
    ].sort((a, b) => a.localeCompare(b, 'ms'));

    const selected = category.value;

    category.innerHTML =
      '<option value="">Semua kategori</option>' +
      cats.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');

    if (cats.includes(selected)) {
      category.value = selected;
    }

    render();
    refresh();

    notice.textContent = '';

  } catch (e) {
    notice.textContent = 'Ralat: ' + e.message;
  }
}

// PAPAR PRODUK DENGAN GAMBAR
function render() {
  const container = $('products');
  const q = ($('search').value || '').toLowerCase();
  const c = $('category').value || '';

  const list = products.filter(p =>
    String(p.name || '').toLowerCase().includes(q) &&
    (!c || p.category === c)
  );

  container.innerHTML = list.map(p => `
    <article class="product">
      ${p.image_url
        ? `<img src="${esc(p.image_url)}" alt="${esc(p.name)}"
          loading="lazy"
          style="width:100%;height:190px;object-fit:contain;background:#fff;border-radius:10px;margin-bottom:10px">`
        : `<div style="width:100%;height:190px;display:flex;align-items:center;justify-content:center;background:#f1f1f1;border-radius:10px;margin-bottom:10px;color:#777;font-size:13px">Gambar belum tersedia</div>`}

      <h3>${esc(p.name)}</h3>
      <small>${esc(p.category || 'ADABI')}</small>

      <div class="price">RM ${rm(p.price)}</div>

      <div class="${p.stock <= 0 ? 'out' : ''}">
        ${p.stock <= 0 ? 'OUT OF STOCK' : 'Stok: ' + p.stock}
      </div>

      ${p.stock > 0
        ? `<button onclick="add('${p.id}')">Tambah ke Cart</button>`
        : '<button disabled>OUT OF STOCK</button>'}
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

  if (n > 0) {
    cart[id] = n;
  } else {
    delete cart[id];
  }

  refresh();
};

function refresh() {
  const entries = Object.entries(cart);

  $('count').textContent = entries.reduce((s, [, n]) => s + n, 0);

  $('items').innerHTML = entries.map(([id, n]) => {
    const p = products.find(x => x.id === id);

    if (!p) return '';

    return `
      <div class="row">
        <span>${esc(p.name)} - RM ${rm(p.price)}</span>
        <input type="number" min="0" max="${p.stock}"
          value="${n}" onchange="qty('${id}',this.value)">
      </div>
    `;
  }).join('') || 'Cart kosong';

  $('total').textContent = rm(entries.reduce((s, [id, n]) => {
    const p = products.find(x => x.id === id);
    return s + (p ? Number(p.price) * n : 0);
  }, 0));
}

// EVENT STORE
$('search').oninput = render;
$('category').onchange = render;

$('cartBtn').onclick = () => {
  $('cart').classList.toggle('hidden');
};

$('close').onclick = () => {
  $('cart').classList.add('hidden');
};

// CHECKOUT WHATSAPP
$('submit').onclick = async () => {
  if (!currentUser) {
    alert('Sila login terlebih dahulu.');
    return;
  }

  const name = $('name').value.trim();
  const phone = $('phone').value.trim();
  const entries = Object.entries(cart);

  if (!name || !phone || !entries.length) {
    alert('Isi nama, telefon dan cart.');
    return;
  }

  const button = $('submit');

  button.disabled = true;
  button.textContent = 'Memproses pesanan...';

  try {
    const payload = {
      customer_name: name,
      phone,
      items: entries.map(([product_id, quantity]) => ({
        product_id,
        quantity
      }))
    };

    const r = await db.rpc('kp_checkout', { payload });

    if (r.error) {
      alert('Pesanan tidak berjaya: ' + r.error.message);
      return;
    }

    const oid =
      r.data?.order_number ||
      r.data?.order_id ||
      r.data?.id ||
      '';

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

    window.open(
      'https://wa.me/' + WA + '?text=' + encodeURIComponent(text),
      '_blank'
    );

    cart = {};
    refresh();

    await load();

    alert('Pesanan direkodkan. Lengkapkan WhatsApp.');

  } catch (e) {
    alert('Ralat: ' + e.message);
  } finally {
    button.disabled = false;
    button.textContent = 'HANTAR PESANAN';
  }
};
