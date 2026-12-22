
const SB_URL = 'https://njwiojbvkpoufgckpdgm.supabase.co';
const SB_KEY = 'sb_publishable_YFOZVuOkWdGFepW-fe09zA_HhzVXshn';
const WA = '60133729443';

const db = supabase.createClient(SB_URL, SB_KEY);

let products = [];
let cart = {};
let admin = false;

window.allOrders = [];
window.allOrderItems = [];

const $ = x => document.getElementById(x);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));

const rm = n => Number(n || 0).toFixed(2);

// ======================================================
// TARIKH MALAYSIA
// ======================================================

function malaysiaDate(timestamp = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date(timestamp));

  const get = type => parts.find(p => p.type === type).value;

  return `${get('year')}-${get('month')}-${get('day')}`;
}

function malaysiaMonth(timestamp = new Date()) {
  return malaysiaDate(timestamp).slice(0, 7);
}

// ======================================================
// LOAD PRODUK
// ======================================================

async function load() {
  const r = await db
    .from('products')
    .select('*')
    .eq('is_active', true)
    .order('name');

  if (r.error) {
    $('notice').textContent =
      'Supabase belum disetup: ' + r.error.message;
    return;
  }

  products = r.data || [];

  const cats = [...new Set(
    products.map(p => p.category).filter(Boolean)
  )];

  $('category').innerHTML =
    '<option value="">Semua kategori</option>' +
    cats.map(c => `<option>${esc(c)}</option>`).join('');

  render();
}

// ======================================================
// PAPAR PRODUK
// ======================================================

function render() {
  const q = $('search').value.toLowerCase();
  const c = $('category').value;

  const list = products.filter(p =>
    p.name.toLowerCase().includes(q) &&
    (!c || p.category === c)
  );

  $('products').innerHTML = list.map(p => `
    <article class="product">
      <h3>${esc(p.name)}</h3>

      <small>${esc(p.category || 'ADABI')}</small>

      <div class="price">RM ${rm(p.price)}</div>

      <div class="${p.stock <= 0 ? 'out' : ''}">
        ${p.stock <= 0 ? 'OUT OF STOCK' : 'Stok: ' + p.stock}
      </div>

      ${
        p.stock > 0
          ? `<button onclick="add('${p.id}')">Tambah ke Cart</button>`
          : '<button disabled>OUT OF STOCK</button>'
      }
    </article>
  `).join('') || 'Produk belum ditambah.';
}

// ======================================================
// CART
// ======================================================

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

  n = Math.max(0, Math.min(+n || 0, p.stock));

  if (n) {
    cart[id] = n;
  } else {
    delete cart[id];
  }

  refresh();
};

function refresh() {
  const entries = Object.entries(cart);

  $('count').textContent = entries.reduce(
    (s, [, n]) => s + n,
    0
  );

  $('items').innerHTML = entries.map(([id, n]) => {
    const p = products.find(x => x.id === id);

    if (!p) return '';

    return `
      <div class="row">
        <span>${esc(p.name)} RM ${rm(p.price)}</span>

        <input
          type="number"
          min="0"
          max="${p.stock}"
          value="${n}"
          onchange="qty('${id}',this.value)"
        >
      </div>
    `;
  }).join('') || 'Cart kosong';

  $('total').textContent = rm(
    entries.reduce((s, [id, n]) => {
      const p = products.find(x => x.id === id);
      return s + (p ? Number(p.price) * n : 0);
    }, 0)
  );
}

// ======================================================
// BUTANG CART
// ======================================================

$('search').oninput = render;

$('category').onchange = render;

$('cartBtn').onclick = () =>
  $('cart').classList.toggle('hidden');

$('close').onclick = () =>
  $('cart').classList.add('hidden');

// ======================================================
// CHECKOUT
// ======================================================

$('submit').onclick = async () => {
  const name = $('name').value.trim();
  const phone = $('phone').value.trim();
  const entries = Object.entries(cart);

  if (!name || !phone || !entries.length) {
    alert('Isi nama, telefon dan cart.');
    return;
  }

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

  const oid = r.data?.order_id || r.data?.id || '';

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

  load();

  alert('Pesanan direkodkan. Lengkapkan WhatsApp.');
};

// ======================================================
// LOGIN ADMIN
// ======================================================

$('login').onclick = async () => {
  const email = $('email').value.trim();
  const password = $('password').value;

  const r = await db.auth.signInWithPassword({
    email,
    password
  });

  if (r.error) {
    alert('Login gagal: ' + r.error.message);
    return;
  }

  admin = true;

  adminView();
};

// ======================================================
// LOGOUT ADMIN
// ======================================================

$('logout').onclick = async () => {
  await db.auth.signOut();

  admin = false;

  $('admin').innerHTML = '';
};

// ======================================================
// ADMIN VIEW
// ======================================================

async function adminView() {
  const adminBox = $('admin');

  adminBox.innerHTML = `
    <h2>KP STORE ASMSB</h2>

    <h3>LAPORAN JUALAN STAFF</h3>

    <div class="product">
      <h4>Laporan Harian</h4>

      <input type="date" id="reportDate">

      <button onclick="renderSalesReport('daily')">
        Papar Laporan Harian
      </button>
    </div>

    <div class="product">
      <h4>Laporan Bulanan</h4>

      <input type="month" id="reportMonth">

      <button onclick="renderSalesReport('monthly')">
        Papar Laporan Bulanan
      </button>
    </div>

    <div id="salesReport"></div>

    <hr>

    <h3>ORDER MANAGEMENT</h3>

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

  $('reportDate').value = malaysiaDate();
  $('reportMonth').value = malaysiaMonth();

  // LOAD STOK

  const p = await db
    .from('products')
    .select('*')
    .order('name');

  if (p.error) {
    $('stockList').textContent = p.error.message;
  } else {
    $('stockList').innerHTML = (p.data || []).map(x => `
      <div class="row">
        <span>${esc(x.name)} | Stok: ${x.stock}</span>

        <button onclick="stock('${x.id}',${x.stock})">
          Edit Stok
        </button>
      </div>
    `).join('');
  }

  // LOAD PESANAN

  const o = await db
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false });

  if (o.error) {
    $('orders').textContent = 'Ralat: ' + o.error.message;
    return;
  }

  // LOAD ITEM PESANAN

  const items = await db
    .from('order_items')
    .select('*');

  if (items.error) {
    $('orders').textContent =
      'Ralat item: ' + items.error.message;
    return;
  }

  window.allOrders = o.data || [];
  window.allOrderItems = items.data || [];

  const pending = window.allOrders.filter(
    x => x.status === 'Pending'
  ).length;

  const completed = window.allOrders.filter(
    x => x.status === 'Completed'
  ).length;

  $('orderSummary').innerHTML = `
    <div class="row">
      <strong>Jumlah: ${window.allOrders.length}</strong>

      <strong>Pending: ${pending}</strong>

      <strong>Completed: ${completed}</strong>
    </div>
  `;

  filterOrders('All');

  renderSalesReport('daily');
}

// ======================================================
// LAPORAN JUALAN STAFF HARIAN DAN BULANAN
// ======================================================

window.renderSalesReport = function(mode) {
  const orders = window.allOrders || [];
  const items = window.allOrderItems || [];

  const selectedDate = $('reportDate').value;
  const selectedMonth = $('reportMonth').value;

  if (mode === 'daily' && !selectedDate) {
    alert('Sila pilih tarikh.');
    return;
  }

  if (mode === 'monthly' && !selectedMonth) {
    alert('Sila pilih bulan.');
    return;
  }

  // Pending dan Completed kedua-duanya dikira

  const filtered = orders.filter(o => {
    const date = malaysiaDate(o.created_at);

    return mode === 'daily'
      ? date === selectedDate
      : date.startsWith(selectedMonth);
  });

  let totalSales = 0;
  let pendingSales = 0;
  let completedSales = 0;
  let totalUnits = 0;

  const staffData = {};

  filtered.forEach(o => {
    const amount = Number(o.total || 0);
    const staff = o.customer_name || 'Tidak diketahui';

    totalSales += amount;

    if (o.status === 'Pending') {
      pendingSales += amount;
    }

    if (o.status === 'Completed') {
      completedSales += amount;
    }

    if (!staffData[staff]) {
      staffData[staff] = {
        orders: 0,
        sales: 0,
        units: 0,
        pending: 0,
        completed: 0
      };
    }

    staffData[staff].orders++;
    staffData[staff].sales += amount;

    if (o.status === 'Pending') {
      staffData[staff].pending += amount;
    }

    if (o.status === 'Completed') {
      staffData[staff].completed += amount;
    }

    const orderItems = items.filter(
      i => i.order_id === o.id
    );

    orderItems.forEach(i => {
      const quantity = Number(i.quantity || 0);

      staffData[staff].units += quantity;
      totalUnits += quantity;
    });
  });

  const title = mode === 'daily'
    ? 'LAPORAN JUALAN HARIAN'
    : 'LAPORAN JUALAN BULANAN';

  const period = mode === 'daily'
    ? selectedDate
    : selectedMonth;

  $('salesReport').innerHTML = `
    <div class="product">

      <h3>${title}</h3>

      <p>Tempoh: <strong>${esc(period)}</strong></p>

      <p>Jumlah Pesanan:
        <strong>${filtered.length}</strong>
      </p>

      <p>Jumlah Unit Terjual:
        <strong>${totalUnits}</strong>
      </p>

      <h2>Jumlah Jualan: RM ${rm(totalSales)}</h2>

      <p>Pending: RM ${rm(pendingSales)}</p>

      <p>Completed: RM ${rm(completedSales)}</p>

      <hr>

      <h3>JUALAN MENGIKUT STAFF</h3>

      <div style="overflow-x:auto">

        <table style="width:100%;border-collapse:collapse">

          <thead>
            <tr>
              <th>Nama Staff</th>
              <th>Pesanan</th>
              <th>Unit</th>
              <th>Pending</th>
              <th>Completed</th>
              <th>Jumlah Jualan</th>
            </tr>
          </thead>

          <tbody>
            ${
              Object.entries(staffData)
                .sort((a, b) => b[1].sales - a[1].sales)
                .map(([name, data]) => `
                  <tr>
                    <td>${esc(name)}</td>

                    <td>${data.orders}</td>

                    <td>${data.units}</td>

                    <td>RM ${rm(data.pending)}</td>

                    <td>RM ${rm(data.completed)}</td>

                    <td><strong>RM ${rm(data.sales)}</strong></td>
                  </tr>
                `).join('')
              || `
                <tr>
                  <td colspan="6">Tiada jualan.</td>
                </tr>
              `
            }
          </tbody>

        </table>

      </div>

    </div>
  `;
};

// ======================================================
// FILTER ORDER MANAGEMENT
// ======================================================

window.filterOrders = function(status) {
  let list = window.allOrders || [];

  if (status !== 'All') {
    list = list.filter(x => x.status === status);
  }

  $('orders').innerHTML = list.map(x => {
    const orderItems = (window.allOrderItems || [])
      .filter(i => i.order_id === x.id);

    const date = new Date(x.created_at).toLocaleString(
      'ms-MY',
      {
        timeZone: 'Asia/Kuala_Lumpur'
      }
    );

    return `
      <article class="product">

        <h3>Order ${esc(x.order_number || x.id)}</h3>

        <p>
          <strong>Nama:</strong>
          ${esc(x.customer_name)}
        </p>

        <p>
          <strong>Telefon:</strong>
          ${esc(x.customer_phone)}
        </p>

        <p>
          <strong>Tarikh:</strong>
          ${esc(date)}
        </p>

        <hr>

        <strong>ITEM PESANAN</strong>

        ${
          orderItems.map(i => `
            <div class="row">
              <span>
                ${esc(i.product_name)} × ${i.quantity}
              </span>

              <strong>RM ${rm(i.line_total)}</strong>
            </div>
          `).join('')
        }

        <hr>

        <h3>Jumlah RM ${rm(x.total)}</h3>

        <p>
          Status:
          <strong>${esc(x.status)}</strong>
        </p>

        ${
          x.status === 'Pending'
            ? `
              <button onclick="complete('${x.id}')">
                Tandakan Completed
              </button>
            `
            : '<span>Pesanan Selesai</span>'
        }

      </article>
    `;
  }).join('') || 'Tiada pesanan untuk status ini.';
};

// ======================================================
// TUKAR STATUS PESANAN
// ======================================================

window.complete = async function(id) {
  if (!confirm(
    'Adakah anda pasti mahu menukar status pesanan kepada Completed?'
  )) {
    return;
  }

  const r = await db
    .from('orders')
    .update({ status: 'Completed' })
    .eq('id', id);

  if (r.error) {
    alert('Gagal kemas kini: ' + r.error.message);
    return;
  }

  alert('Status pesanan berjaya dikemaskini.');

  adminView();
};

// ======================================================
// EDIT STOK
// ======================================================

window.stock = async (id, n) => {
  const v = prompt('Stok baru', n);

  if (
    v === null ||
    !Number.isInteger(+v) ||
    +v < 0
  ) {
    return;
  }

  const r = await db
    .from('products')
    .update({ stock: +v })
    .eq('id', id);

  if (r.error) {
    alert(r.error.message);
  } else {
    adminView();
    load();
  }
};

// ======================================================
// MULA SISTEM
// ======================================================

load();
