
const SB_URL = 'https://njwiojbvkpoufgckpdgm.supabase.co';
const SB_KEY = 'sb_publishable_YFOZVuOkWdGFepW-fe09zA_HhzVXshn';

const db = supabase.createClient(SB_URL, SB_KEY);

window.allOrders = [];
window.allOrderItems = [];
window.currentSalesReport = null;

let currentFilter = 'All';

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
// LOGIN ADMIN
// ======================================================

$('login').onclick = async () => {
  const email = $('email').value.trim();
  const password = $('password').value;

  if (!email || !password) {
    alert('Sila isi email dan password Admin.');
    return;
  }

  const button = $('login');
  button.disabled = true;
  button.textContent = 'Logging in...';

  try {
    const r = await db.auth.signInWithPassword({ email, password });

    if (r.error) {
      alert('Login gagal: ' + r.error.message);
      return;
    }

    $('loginNotice').textContent = 'Login berjaya.';
    $('loginPanel').classList.add('hidden');

    await adminView();

  } catch (e) {
    alert('Ralat login: ' + e.message);
  } finally {
    button.disabled = false;
    button.textContent = 'Login Admin';
  }
};

// ======================================================
// LOGOUT ADMIN
// ======================================================

window.logoutAdmin = async function() {
  await db.auth.signOut();

  window.allOrders = [];
  window.allOrderItems = [];
  window.currentSalesReport = null;

  $('admin').innerHTML = '';
  $('loginPanel').classList.remove('hidden');
  $('loginNotice').textContent = '';

  $('email').value = '';
  $('password').value = '';

  alert('Admin berjaya logout.');
};

// ======================================================
// ADMIN DASHBOARD
// ======================================================

async function adminView() {
  const adminBox = $('admin');

  adminBox.innerHTML = `
    <section class="panel">
      <h2>KP STORE ASMSB ADMIN</h2>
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

      <hr>
      <h3>URUS KATEGORI PRODUK</h3>
      <p>Tambah kategori, ubah nama kategori, padam kategori, dan tetapkan kategori untuk produk.</p>
      <div class="admin-tools">
        <input id="newCategoryName" placeholder="Nama kategori baharu">
        <button onclick="window.addCategory()">+ Tambah Kategori</button>
      </div>
      <div id="categoryList">Memuatkan kategori...</div>
    </section>
  `;

  $('reportDate').value = malaysiaDate();
  $('reportMonth').value = malaysiaMonth();

  // LOAD STOK
  const p = await db.from('products').select('*').order('name');

  if (p.error) {
    $('stockList').textContent = 'Ralat stok: ' + p.error.message;
  } else {
    $('stockList').innerHTML = (p.data || []).map(x => `
      <div class="row">
        <span>${esc(x.name)} | Stok: ${x.stock}</span>
        <button onclick="window.stock('${x.id}',${x.stock})">Edit Stok</button>
      </div>
    `).join('') || 'Tiada produk.';
  }

  // LOAD PESANAN
  const o = await db
    .from('orders')
    .select('*')
    .order('created_at', { ascending: false });

  if (o.error) {
    $('orders').innerHTML = `
      <div class="error">Ralat memuatkan pesanan: ${esc(o.error.message)}</div>
    `;
    $('salesReport').innerHTML = `
      <div class="error">Laporan tidak dapat dimuatkan kerana data pesanan gagal diambil.</div>
    `;
    return;
  }

  window.allOrders = o.data || [];

  // LOAD ORDER ITEMS
  const items = await db.from('order_items').select('*');

  if (items.error) {
    window.allOrderItems = [];

    $('orders').innerHTML = `
      <div class="error">
        Amaran: Item pesanan tidak dapat dimuatkan.
        ${esc(items.error.message)}
      </div>
    `;
  } else {
    window.allOrderItems = items.data || [];
  }

  const pending = window.allOrders.filter(x => x.status === 'Pending').length;
  const completed = window.allOrders.filter(x => x.status === 'Completed').length;

  $('orderSummary').innerHTML = `
    <div class="summary">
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
  await window.loadCategories();
}

window.adminView = adminView;

// ======================================================
// LAPORAN JUALAN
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

      <div class="summary">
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

      <button onclick="window.downloadSalesPDF()">DOWNLOAD LAPORAN PDF</button>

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
    alert('Library jsPDF belum dimuatkan. Sila semak admin.html.');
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
    alert('Plugin AutoTable belum dimuatkan. Sila semak admin.html.');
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
            <div class="row">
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
  }
};

// ======================================================
// URUS KATEGORI PRODUK
// Data kategori disimpan dalam jadual Supabase "categories".
// products.category kekal sebagai ruangan kategori Staff.
// ======================================================

window.loadCategories = async function() {
  const box = $('categoryList');
  if (!box) return;

  const [catsResult, productsResult] = await Promise.all([
    db.from('categories').select('*').order('name'),
    db.from('products').select('id,name,category').order('name')
  ]);

  if (catsResult.error) {
    box.innerHTML = `<div class="error">Ralat kategori: ${esc(catsResult.error.message)}<br>
      Pastikan SQL setup kategori telah dijalankan.</div>`;
    return;
  }
  if (productsResult.error) {
    box.innerHTML = `<div class="error">Ralat produk: ${esc(productsResult.error.message)}</div>`;
    return;
  }

  const categories = catsResult.data || [];
  const products = productsResult.data || [];

  box.innerHTML = categories.map(cat => {
    const count = products.filter(p => p.category === cat.name).length;
    const options = `<option value="">-- Tiada kategori --</option>` +
      categories.map(c => `<option value="${esc(c.name)}" ${pCategorySelected(c.name, products, cat.id) ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
    return `
      <article class="product">
        <div class="row">
          <span><strong>${esc(cat.name)}</strong> <small>(${count} produk)</small></span>
          <div class="admin-tools">
            <button class="secondary" onclick="window.editCategory('${cat.id}','${esc(cat.name).replace(/'/g, '&#39;')}')">Edit Nama</button>
            <button onclick="window.deleteCategory('${cat.id}','${esc(cat.name).replace(/'/g, '&#39;')}')">Padam</button>
          </div>
        </div>
        <div class="row">
          <label for="assign-${cat.id}">Tetapkan kategori kepada produk:</label>
          <select id="assign-${cat.id}" onchange="window.assignProductCategory(this.value,'${cat.id}')" style="min-width:220px">
            <option value="">Pilih produk</option>
            ${products.map(p => `<option value="${p.id}">${esc(p.name)}${p.category ? ' — ' + esc(p.category) : ''}</option>`).join('')}
          </select>
        </div>
      </article>`;
  }).join('') || '<p>Belum ada kategori. Tambah kategori baharu di atas.</p>';

  // Also provide a straightforward product-to-category assignment list
  box.innerHTML += `
    <div class="report-section">
      <h4>TETAPKAN KATEGORI PRODUK</h4>
      ${products.map(p => `
        <div class="row">
          <span>${esc(p.name)}</span>
          <select onchange="window.setProductCategory('${p.id}',this.value)" style="min-width:190px">
            <option value="">-- Tiada kategori --</option>
            ${categories.map(c => `<option value="${esc(c.name)}" ${p.category === c.name ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
          </select>
        </div>
      `).join('') || '<p>Tiada produk.</p>'}
    </div>`;
};

// Helper left intentionally simple; category display assignment uses the full product dropdown below.
function pCategorySelected(categoryName, products, categoryId) {
  return false;
}

window.addCategory = async function() {
  const input = $('newCategoryName');
  const name = (input?.value || '').trim();
  if (!name) {
    alert('Sila masukkan nama kategori.');
    return;
  }

  const result = await db.from('categories').insert({ name });
  if (result.error) {
    alert('Kategori gagal ditambah: ' + result.error.message);
    return;
  }

  input.value = '';
  alert('Kategori berjaya ditambah.');
  await window.loadCategories();
};

window.editCategory = async function(id, oldName) {
  const name = prompt('Nama kategori baharu:', oldName);
  if (name === null) return;
  const newName = name.trim();
  if (!newName) {
    alert('Nama kategori tidak boleh kosong.');
    return;
  }
  if (newName === oldName) return;

  // Update category table, then synchronize products.category so Staff filter follows.
  const catResult = await db.from('categories').update({ name: newName }).eq('id', id);
  if (catResult.error) {
    alert('Kategori gagal dikemaskini: ' + catResult.error.message);
    return;
  }

  const productResult = await db.from('products').update({ category: newName }).eq('category', oldName);
  if (productResult.error) {
    alert('Nama kategori dikemas kini tetapi produk gagal diselaraskan: ' + productResult.error.message);
    return;
  }

  alert('Nama kategori dan kategori produk berjaya dikemaskini.');
  await window.loadCategories();
  await adminView();
};

window.deleteCategory = async function(id, name) {
  if (!confirm(`Padam kategori "${name}"? Produk dalam kategori ini akan ditetapkan kepada tiada kategori.`)) return;

  const productResult = await db.from('products').update({ category: null }).eq('category', name);
  if (productResult.error) {
    alert('Gagal kosongkan kategori pada produk: ' + productResult.error.message);
    return;
  }

  const catResult = await db.from('categories').delete().eq('id', id);
  if (catResult.error) {
    alert('Produk sudah dikosongkan kategorinya tetapi kategori gagal dipadam: ' + catResult.error.message);
    return;
  }

  alert('Kategori berjaya dipadam.');
  await window.loadCategories();
  await adminView();
};

window.setProductCategory = async function(productId, categoryName) {
  const value = categoryName || null;
  const result = await db.from('products').update({ category: value }).eq('id', productId);
  if (result.error) {
    alert('Gagal menetapkan kategori produk: ' + result.error.message);
    return;
  }
  alert('Kategori produk berjaya ditetapkan.');
  await window.loadCategories();
};

window.assignProductCategory = async function(productId, categoryId) {
  // Optional category-to-product selector on each category card.
  if (!productId) return;
  const cats = await db.from('categories').select('name').eq('id', categoryId).single();
  if (cats.error) {
    alert('Gagal mendapatkan kategori: ' + cats.error.message);
    return;
  }
  await window.setProductCategory(productId, cats.data.name);
};
