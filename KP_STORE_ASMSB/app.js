
const SB_URL = 'https://njwiojbvkpoufgckpdgm.supabase.co';
const SB_KEY = 'sb_publishable_YFOZVuOkWdGFepW-fe09zA_HhzVXshn';
const WA = '60133729443';

const db = supabase.createClient(SB_URL, SB_KEY);

let products = [];
let cart = {};
let admin = false;
let currentFilter = 'All';

window.allOrders = [];
window.allOrderItems = [];
window.currentSalesReport = null;

const $ = id => document.getElementById(id);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));

const rm = n => Number(n || 0).toFixed(2);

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
  const notice = $('notice');

  try {
    const r = await db
      .from('products')
      .select('*')
      .eq('is_active', true)
      .order('name');

    if (r.error) {
      if (notice) notice.textContent = 'Ralat produk: ' + r.error.message;
      return;
    }

    products = r.data || [];

    const category = $('category');

    if (category) {
      const cats = [...new Set(
        products.map(p => p.category).filter(Boolean)
      )];

      category.innerHTML =
        '<option value="">Semua kategori</option>' +
        cats.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    }

    render();
    refresh();

    if (notice) notice.textContent = '';
  } catch (e) {
    if (notice) notice.textContent = 'Ralat: ' + e.message;
  }
}

// ======================================================
// PAPAR PRODUK
// ======================================================

function render() {
  const container = $('products');
  if (!container) return;

  const q = ($('search')?.value || '').toLowerCase();
  const c = $('category')?.value || '';

  const list = products.filter(p =>
    String(p.name || '').toLowerCase().includes(q) &&
    (!c || p.category === c)
  );

  container.innerHTML = list.map(p => `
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

  $('cart')?.classList.remove('hidden');
};

window.qty = (id, n) => {
  const p = products.find(x => x.id === id);
  if (!p) return;

  n = Math.max(0, Math.min(Number(n) || 0, p.stock));

  if (n > 0) cart[id] = n;
  else delete cart[id];

  refresh();
};

function refresh() {
  const entries = Object.entries(cart);

  const countElement = $('count');
  if (countElement) {
    countElement.textContent = entries.reduce((s, [, n]) => s + n, 0);
  }

  // Sokong kedua-dua nama ID: items atau cartItems
  const itemsElement = $('items') || $('cartItems');

  if (itemsElement) {
    itemsElement.innerHTML = entries.map(([id, n]) => {
      const p = products.find(x => x.id === id);
      if (!p) return '';

      return `
        <div class="cart-item">
          <span>${esc(p.name)} - RM ${rm(p.price)}</span>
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
  }

  const totalElement = $('total');

  if (totalElement) {
    totalElement.textContent = rm(
      entries.reduce((s, [id, n]) => {
        const p = products.find(x => x.id === id);
        return s + (p ? Number(p.price) * n : 0);
      }, 0)
    );
  }
}

// ======================================================
// EVENT CART
// ======================================================

if ($('search')) $('search').oninput = render;
if ($('category')) $('category').onchange = render;

if ($('cartBtn')) {
  $('cartBtn').onclick = () => $('cart')?.classList.toggle('hidden');
}

if ($('close')) {
  $('close').onclick = () => $('cart')?.classList.add('hidden');
}

// ======================================================
// CHECKOUT WHATSAPP
// ======================================================

if ($('submit')) {
  $('submit').onclick = async () => {
    const name = $('name')?.value.trim();
    const phone = $('phone')?.value.trim();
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
Jumlah RM ${$('total')?.textContent || '0.00'}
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
}

// ======================================================
// LOGIN ADMIN
// ======================================================

if ($('login')) {
  $('login').onclick = async () => {
    const email = $('email')?.value.trim();
    const password = $('password')?.value;

    if (!email || !password) {
      alert('Sila isi email dan password Admin.');
      return;
    }

    const r = await db.auth.signInWithPassword({ email, password });

    if (r.error) {
      alert('Login gagal: ' + r.error.message);
      return;
    }

    admin = true;
    await adminView();
  };
}

// ======================================================
// LOGOUT ADMIN
// ======================================================

window.logoutAdmin = async function() {
  await db.auth.signOut();
  admin = false;
  window.allOrders = [];
  window.allOrderItems = [];

  if ($('admin')) $('admin').innerHTML = '';

  alert('Admin berjaya logout.');
};

// ======================================================
// ADMIN DASHBOARD
// ======================================================

async function adminView() {
  const adminBox = $('admin');
  if (!adminBox) return;

  adminBox.innerHTML = `
    <h2>KP STORE ASMSB</h2>

    <button class="secondary" onclick="logoutAdmin()">Logout Admin</button>

    <hr>

    <h3>LAPORAN JUALAN STAFF</h3>

    <div class="product">
      <h4>Laporan Harian</h4>
      <input type="date" id="reportDate">
      <button onclick="window.renderSalesReport('daily')">
        Papar Laporan Harian
      </button>
    </div>

    <div class="product">
      <h4>Laporan Bulanan</h4>
      <input type="month" id="reportMonth">
      <button onclick="window.renderSalesReport('monthly')">
        Papar Laporan Bulanan
      </button>
    </div>

    <div id="salesReport"></div>

    <hr>

    <h3>ORDER MANAGEMENT</h3>

    <div class="admin-tools">
      <button onclick="window.filterOrders('All')">Semua Pesanan</button>
      <button onclick="window.filterOrders('Pending')">Pending</button>
      <button onclick="window.filterOrders('Completed')">Completed</button>
      <button class="secondary" onclick="window.adminView()">Refresh</button>
    </div>

    <div id="orderSummary"></div>
    <div id="orders">Memuatkan pesanan...</div>

    <hr>

    <h3>STOK PRODUK</h3>
    <div id="stockList">Memuatkan stok...</div>
  `;

  $('reportDate').value = malaysiaDate();
  $('reportMonth').value = malaysiaMonth();

  // Load stok
  const p = await db.from('products').select('*').order('name');

  if (p.error) {
    $('stockList').textContent = 'Ralat stok: ' + p.error.message;
  } else {
    $('stockList').innerHTML = (p.data || []).map(x => `
      <div class="cart-item">
        <span>${esc(x.name)} | Stok: ${x.stock}</span>
        <button onclick="window.stock('${x.id}',${x.stock})">Edit Stok</button>
      </div>
    `).join('') || 'Tiada produk.';
  }

  // Load orders
  const o = await db
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false });

  if (o.error) {
    $('orders').innerHTML = `
      <p style="color:red">
        Ralat memuatkan pesanan: ${esc(o.error.message)}
      </p>
    `;
    $('salesReport').innerHTML = `
      <p style="color:red">
        Laporan tidak dapat dimuatkan kerana data pesanan gagal diambil.
      </p>
    `;
    return;
  }

  window.allOrders = o.data || [];

  // Load order items. Jika item query gagal, order masih dipaparkan.
  const items = await db.from('order_items').select('*');

  if (items.error) {
    window.allOrderItems = [];

    $('orders').innerHTML = `
      <p style="color:#b5121b">
        Amaran: Item pesanan tidak dapat dimuatkan.
        Ralat: ${esc(items.error.message)}
      </p>
    `;
  } else {
    window.allOrderItems = items.data || [];
  }

  const pending = window.allOrders.filter(x => x.status === 'Pending').length;
  const completed = window.allOrders.filter(x => x.status === 'Completed').length;

  $('orderSummary').innerHTML = `
    <div class="report-summary">
      <div class="summary-card">
        <small>Jumlah Pesanan</small>
        <strong>${window.allOrders.length}</strong>
      </div>
      <div class="summary-card">
        <small>Pending</small>
        <strong>${pending}</strong>
      </div>
      <div class="summary-card">
        <small>Completed</small>
        <strong>${completed}</strong>
      </div>
    </div>
  `;

  window.filterOrders(currentFilter);
  window.renderSalesReport('daily');
}

window.adminView = adminView;

// ======================================================
// LAPORAN JUALAN HARIAN / BULANAN
// ======================================================

window.renderSalesReport = function(mode) {
  if (!$('salesReport')) return;

  const orders = window.allOrders || [];
  const items = window.allOrderItems || [];

  const selectedDate = $('reportDate')?.value;
  const selectedMonth = $('reportMonth')?.value;

  if (mode === 'daily' && !selectedDate) {
    alert('Sila pilih tarikh.');
    return;
  }

  if (mode === 'monthly' && !selectedMonth) {
    alert('Sila pilih bulan.');
    return;
  }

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
  const productData = {};

  filtered.forEach(o => {
    const amount = Number(o.total || 0);
    const staff = o.customer_name || 'Tidak diketahui';

    totalSales += amount;

    if (o.status === 'Pending') pendingSales += amount;
    if (o.status === 'Completed') completedSales += amount;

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

    if (o.status === 'Pending') staffData[staff].pending += amount;
    if (o.status === 'Completed') staffData[staff].completed += amount;

    const orderItems = items.filter(i => i.order_id === o.id);

    orderItems.forEach(i => {
      const quantity = Number(i.quantity || 0);
      const productName = i.product_name || 'Produk tidak diketahui';
      const lineTotal = Number(i.line_total || 0);

      staffData[staff].units += quantity;
      totalUnits += quantity;

      if (!productData[productName]) {
        productData[productName] = {
          units: 0,
          sales: 0,
          orderIds: new Set()
        };
      }

      productData[productName].units += quantity;
      productData[productName].sales += lineTotal;
      productData[productName].orderIds.add(o.id);
    });
  });

  const staffRows = Object.entries(staffData)
    .sort((a, b) => b[1].sales - a[1].sales)
    .map(([name, d]) => [
      name,
      d.orders,
      d.units,
      rm(d.pending),
      rm(d.completed),
      rm(d.sales)
    ]);

  const productRows = Object.entries(productData)
    .sort((a, b) => b[1].units - a[1].units)
    .map(([name, d]) => [
      name,
      d.units,
      d.orderIds.size,
      rm(d.sales)
    ]);

  const title = mode === 'daily'
    ? 'LAPORAN JUALAN HARIAN'
    : 'LAPORAN JUALAN BULANAN';

  const period = mode === 'daily' ? selectedDate : selectedMonth;

  window.currentSalesReport = {
    title,
    period,
    orderCount: filtered.length,
    totalUnits,
    totalSales,
    pendingSales,
    completedSales,
    staffRows,
    productRows
  };

  const staffHtml = Object.entries(staffData)
    .sort((a, b) => b[1].sales - a[1].sales)
    .map(([name, d]) => `
      <tr>
        <td>${esc(name)}</td>
        <td>${d.orders}</td>
        <td>${d.units}</td>
        <td>RM ${rm(d.pending)}</td>
        <td>RM ${rm(d.completed)}</td>
        <td><strong>RM ${rm(d.sales)}</strong></td>
      </tr>
    `).join('');

  const productHtml = Object.entries(productData)
    .sort((a, b) => b[1].units - a[1].units)
    .map(([name, d]) => `
      <tr>
        <td>${esc(name)}</td>
        <td>${d.units}</td>
        <td>${d.orderIds.size}</td>
        <td>RM ${rm(d.sales)}</td>
      </tr>
    `).join('');

  $('salesReport').innerHTML = `
    <div class="report-section">
      <h3>${title}</h3>
      <p>Tempoh: <strong>${esc(period)}</strong></p>

      <div class="report-summary">
        <div class="summary-card">
          <small>Jumlah Pesanan</small>
          <strong>${filtered.length}</strong>
        </div>
        <div class="summary-card">
          <small>Jumlah Unit</small>
          <strong>${totalUnits}</strong>
        </div>
        <div class="summary-card">
          <small>Jumlah Jualan</small>
          <strong>RM ${rm(totalSales)}</strong>
        </div>
        <div class="summary-card">
          <small>Pending</small>
          <strong>RM ${rm(pendingSales)}</strong>
        </div>
        <div class="summary-card">
          <small>Completed</small>
          <strong>RM ${rm(completedSales)}</strong>
        </div>
      </div>

      <button onclick="window.downloadSalesPDF()">
        DOWNLOAD LAPORAN PDF
      </button>

      <h3>JUALAN MENGIKUT STAFF</h3>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Nama Staff</th>
              <th>Pesanan</th>
              <th>Unit</th>
              <th>Pending (RM)</th>
              <th>Completed (RM)</th>
              <th>Jumlah Jualan (RM)</th>
            </tr>
          </thead>
          <tbody>
            ${staffHtml || '<tr><td colspan="6">Tiada jualan bagi tempoh ini.</td></tr>'}
          </tbody>
        </table>
      </div>

      <h3>LAPORAN PRODUK DIJUAL</h3>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Nama Produk</th>
              <th>Unit Terjual</th>
              <th>Bilangan Order</th>
              <th>Jumlah Jualan (RM)</th>
            </tr>
          </thead>
          <tbody>
            ${productHtml || '<tr><td colspan="4">Tiada produk terjual.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
};

// ======================================================
// DOWNLOAD PDF
// ======================================================

window.downloadSalesPDF = function() {
  const report = window.currentSalesReport;

  if (!report) {
    alert('Sila jana laporan dahulu.');
    return;
  }

  if (!window.jspdf?.jsPDF) {
    alert('Library jsPDF belum dimuatkan. Sila semak index.html.');
    return;
  }

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF('p', 'mm', 'a4');

  doc.setFontSize(18);
  doc.text('KP STORE ASMSB', 14, 15);

  doc.setFontSize(14);
  doc.text(report.title, 14, 24);

  doc.setFontSize(10);
  doc.text('Tempoh: ' + report.period, 14, 31);
  doc.text('Jumlah Pesanan: ' + report.orderCount, 14, 37);
  doc.text('Jumlah Unit Terjual: ' + report.totalUnits, 14, 43);
  doc.text('Jumlah Jualan: RM ' + rm(report.totalSales), 14, 49);
  doc.text('Pending: RM ' + rm(report.pendingSales), 14, 55);
  doc.text('Completed: RM ' + rm(report.completedSales), 14, 61);

  if (typeof doc.autoTable !== 'function') {
    alert('Plugin AutoTable belum dimuatkan. Sila semak index.html.');
    return;
  }

  doc.autoTable({
    startY: 68,
    head: [[
      'Nama Staff', 'Pesanan', 'Unit',
      'Pending (RM)', 'Completed (RM)', 'Jumlah (RM)'
    ]],
    body: report.staffRows,
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [150, 30, 30] }
  });

  let y = doc.lastAutoTable.finalY + 10;

  if (y > 250) {
    doc.addPage();
    y = 15;
  }

  doc.setFontSize(13);
  doc.text('LAPORAN PRODUK DIJUAL', 14, y);

  doc.autoTable({
    startY: y + 5,
    head: [[
      'Nama Produk', 'Unit Terjual',
      'Bilangan Order', 'Nilai Jualan (RM)'
    ]],
    body: report.productRows,
    theme: 'grid',
    styles: { fontSize: 9, cellPadding: 2 },
    headStyles: { fillColor: [150, 30, 30] }
  });

  const pageCount = doc.internal.getNumberOfPages();

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    doc.setFontSize(8);
    doc.text(
      'KP STORE ASMSB | Halaman ' + i + ' / ' + pageCount,
      14,
      290
    );
  }

  const safePeriod = report.period.replace(/[^0-9-]/g, '_');
  doc.save('KP_STORE_Laporan_' + safePeriod + '.pdf');
};

// ======================================================
// FILTER ORDER MANAGEMENT
// ======================================================

window.filterOrders = function(status) {
  currentFilter = status;

  const container = $('orders');
  if (!container) return;

  let list = window.allOrders || [];

  if (status !== 'All') {
    list = list.filter(x => x.status === status);
  }

  container.innerHTML = list.map(x => {
    const orderItems = (window.allOrderItems || [])
      .filter(i => i.order_id === x.id);

    const date = new Date(x.created_at).toLocaleString('ms-MY', {
      timeZone: 'Asia/Kuala_Lumpur'
    });

    return `
      <article class="product">
        <h3>Order ${esc(x.order_number || x.id)}</h3>

        <p><strong>Nama:</strong> ${esc(x.customer_name)}</p>
        <p><strong>Telefon:</strong> ${esc(x.customer_phone)}</p>
        <p><strong>Tarikh:</strong> ${esc(date)}</p>

        <hr>

        <strong>ITEM PESANAN</strong>

        ${
          orderItems.map(i => `
            <div class="cart-item">
              <span>${esc(i.product_name)} × ${i.quantity}</span>
              <strong>RM ${rm(i.line_total)}</strong>
            </div>
          `).join('') || '<p>Item tidak tersedia.</p>'
        }

        <hr>

        <h3>Jumlah RM ${rm(x.total)}</h3>
        <p>Status: <strong>${esc(x.status)}</strong></p>

        ${
          x.status === 'Pending'
            ? `<button onclick="window.complete('${x.id}')">Tandakan Completed</button>`
            : '<span>Pesanan Selesai</span>'
        }
      </article>
    `;
  }).join('') || 'Tiada pesanan untuk status ini.';
};

// ======================================================
// STATUS PESANAN
// ======================================================

window.complete = async function(id) {
  if (!confirm('Tukar status pesanan kepada Completed?')) return;

  const r = await db
    .from('orders')
    .update({ status: 'Completed' })
    .eq('id', id);

  if (r.error) {
    alert('Gagal kemas kini: ' + r.error.message);
    return;
  }

  alert('Status pesanan berjaya dikemaskini.');
  await adminView();
};

// ======================================================
// EDIT STOK
// ======================================================

window.stock = async function(id, n) {
  const v = prompt('Stok baru', n);

  if (v === null || !Number.isInteger(+v) || +v < 0) return;

  const r = await db
    .from('products')
    .update({ stock: +v })
    .eq('id', id);

  if (r.error) {
    alert('Ralat stok: ' + r.error.message);
  } else {
    await adminView();
    await load();
  }
};

// ======================================================
// MULA SISTEM
// ======================================================

load();
