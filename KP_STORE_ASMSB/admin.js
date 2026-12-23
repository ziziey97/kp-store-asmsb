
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
      <h3>IMPORT PRODUK SECARA PUKAL (CSV / EXCEL)</h3>
      <p>Gunakan fail CSV dengan lajur: <strong>name, category, price, stock</strong>. Untuk Excel, simpan dahulu sebagai CSV UTF-8.</p>
      <div class="admin-tools">
        <button class="secondary" onclick="window.downloadProductImportTemplate()">Download Template CSV</button>
        <input type="file" id="productImportFile" accept=".csv,text/csv">
        <button onclick="window.importProductsCSV()">Import Produk</button>
      </div>
      <div id="productImportNotice"></div>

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
      <article class="product">
        <div class="row" style="align-items:center;gap:12px;flex-wrap:wrap">
          ${x.image_url
            ? `<img src="${esc(x.image_url)}" alt="${esc(x.name)}" style="width:72px;height:72px;object-fit:contain;background:#fff;border:1px solid #ddd;border-radius:8px;padding:4px">`
            : `<div style="width:72px;height:72px;display:flex;align-items:center;justify-content:center;background:#f1f1f1;border:1px solid #ddd;border-radius:8px;font-size:11px;color:#777">Tiada gambar</div>`}
          <div style="flex:1;min-width:180px">
            <strong>${esc(x.name)}</strong><br>
            <span>RM ${rm(x.price)} | Stok: ${x.stock}</span><br>
            <small>${esc(x.category || 'Tiada kategori')}</small>
          </div>
          <button onclick="window.stock('${x.id}',${x.stock})">Edit Stok</button>
        </div>
        <div class="admin-tools" style="margin-top:10px">
          <label style="font-weight:bold">Gambar produk:
            <input type="file" accept="image/*" onchange="window.uploadProductImage('${x.id}',this)">
          </label>
          ${x.image_url ? `<button class="secondary" onclick="window.removeProductImage('${x.id}')">Buang Gambar</button>` : ''}
        </div>
      </article>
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


// ======================================================
// UPLOAD / REMOVE GAMBAR PRODUK (SUPABASE STORAGE)
// Bucket awam yang digunakan: product-images
// Ruangan products.image_url menyimpan URL gambar.
// ======================================================

window.uploadProductImage = async function(productId, input) {
  const file = input?.files?.[0];
  if (!file) return;

  if (!file.type || !file.type.startsWith('image/')) {
    alert('Sila pilih fail gambar sahaja.');
    input.value = '';
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    alert('Saiz gambar maksimum ialah 5MB.');
    input.value = '';
    return;
  }

  input.disabled = true;
  try {
    const extFromName = file.name.split('.').pop()?.toLowerCase();
    const ext = ['jpg','jpeg','png','webp','gif'].includes(extFromName) ? extFromName : 'jpg';
    const filePath = `${productId}/${Date.now()}.${ext}`;

    const uploadResult = await db.storage
      .from('product-images')
      .upload(filePath, file, { upsert: true, contentType: file.type });

    if (uploadResult.error) {
      throw new Error('Upload Storage gagal: ' + uploadResult.error.message + '. Semak bucket product-images dan polisi Storage.');
    }

    const publicResult = db.storage.from('product-images').getPublicUrl(filePath);
    const imageUrl = publicResult?.data?.publicUrl;
    if (!imageUrl) throw new Error('URL gambar tidak dapat diperoleh. Pastikan bucket ialah Public.');

    const updateResult = await db.from('products').update({ image_url: imageUrl }).eq('id', productId);
    if (updateResult.error) {
      throw new Error('Gambar sudah diupload tetapi ruangan image_url gagal disimpan: ' + updateResult.error.message + '. Jalankan SQL tambah image_url.');
    }

    alert('Gambar produk berjaya dimuat naik.');
    await adminView();
  } catch (e) {
    alert('Upload gambar gagal: ' + e.message);
  } finally {
    input.disabled = false;
    input.value = '';
  }
};

window.removeProductImage = async function(productId) {
  if (!confirm('Buang pautan gambar produk ini?')) return;
  const result = await db.from('products').update({ image_url: null }).eq('id', productId);
  if (result.error) {
    alert('Gagal buang gambar: ' + result.error.message);
    return;
  }
  alert('Gambar produk dibuang daripada paparan.');
  await adminView();
};

// ======================================================
// IMPORT PRODUK SECARA PUKAL DARI CSV
// Format header: name, category, price, stock
// Produk sedia ada dikemas kini berdasarkan nama; produk baharu ditambah.
// ======================================================

window.downloadProductImportTemplate = function() {
  const csv = 'name,category,price,stock\n"Contoh Produk","Kategori Contoh",12.50,100\n';
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'KP_STORE_Template_Import_Produk.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

function parseProductCSV(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  text = String(text || '').replace(/^\uFEFF/, '');

  for (let i = 0; i < text.length; i++) {
    const ch = text[i], next = text[i + 1];
    if (ch === '"' && quoted && next === '"') {
      field += '"'; i++;
    } else if (ch === '"') {
      quoted = !quoted;
    } else if ((ch === ',' || ch === ';' || ch === '\t') && !quoted) {
      row.push(field.trim()); field = '';
    } else if ((ch === '\n' || ch === '\r') && !quoted) {
      if (ch === '\r' && next === '\n') i++;
      row.push(field.trim());
      if (row.some(v => v !== '')) rows.push(row);
      row = []; field = '';
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some(v => v !== '')) rows.push(row);
  if (quoted) throw new Error('Format CSV tidak sah: tanda petik tidak ditutup.');
  return rows;
}

window.importProductsCSV = async function() {
  const fileInput = $('productImportFile');
  const notice = $('productImportNotice');
  const file = fileInput?.files?.[0];
  if (!file) {
    alert('Sila pilih fail CSV untuk diimport.');
    return;
  }

  const button = [...document.querySelectorAll('#admin button')]
    .find(b => b.textContent.trim() === 'Import Produk');
  if (button) { button.disabled = true; button.textContent = 'Sedang Import...'; }
  if (notice) notice.textContent = 'Membaca fail dan menyemak produk...';

  try {
    const rows = parseProductCSV(await file.text());
    if (rows.length < 2) throw new Error('Fail CSV kosong atau tiada baris produk.');

    const headers = rows[0].map(h => h.toLowerCase().trim().replace(/\s+/g, '_'));
    const findCol = (...names) => names.map(n => headers.indexOf(n)).find(i => i >= 0);
    const nameIdx = findCol('name', 'nama', 'product_name', 'nama_produk');
    const categoryIdx = findCol('category', 'kategori', 'product_category');
    const priceIdx = findCol('price', 'harga');
    const stockIdx = findCol('stock', 'stok', 'quantity', 'kuantiti');

    if ([nameIdx, priceIdx, stockIdx].some(i => i === undefined)) {
      throw new Error('Header wajib: name, price, stock. Category adalah pilihan.');
    }

    const parsed = rows.slice(1).map((r, index) => {
      const name = String(r[nameIdx] || '').trim();
      const category = categoryIdx === undefined ? '' : String(r[categoryIdx] || '').trim();
      const priceRaw = String(r[priceIdx] || '').replace(/RM\s?/gi, '').replace(/,/g, '').trim();
      const stockRaw = String(r[stockIdx] || '').replace(/,/g, '').trim();
      const price = Number(priceRaw), stock = Number(stockRaw);
      if (!name) throw new Error(`Baris ${index + 2}: Nama produk kosong.`);
      if (!priceRaw || !Number.isFinite(price) || price < 0) {
        throw new Error(`Baris ${index + 2}: Harga tidak sah.`);
      }
      if (!stockRaw || !Number.isInteger(stock) || stock < 0) {
        throw new Error(`Baris ${index + 2}: Stok mesti nombor bulat >= 0.`);
      }
      return { name, category: category || null, price, stock };
    });

    // Prevent a duplicate product name in the CSV from creating duplicate records.
    const csvNames = new Set();
    for (const product of parsed) {
      const key = product.name.toLocaleLowerCase();
      if (csvNames.has(key)) throw new Error(`Nama produk berulang dalam CSV: ${product.name}`);
      csvNames.add(key);
    }

    const existingResult = await db.from('products').select('id,name');
    if (existingResult.error) {
      throw new Error('Gagal menyemak produk sedia ada: ' + existingResult.error.message);
    }

    const existingByName = new Map((existingResult.data || []).map(p => [
      String(p.name || '').trim().toLocaleLowerCase(), p
    ]));
    let added = 0, updated = 0;
    const failed = [];

    for (const product of parsed) {
      const key = product.name.toLocaleLowerCase();
      const old = existingByName.get(key);
      let result;

      if (old) {
        // Do not modify is_active for existing products; retain their current active state.
        result = await db.from('products').update({
          category: product.category,
          price: product.price,
          stock: product.stock
        }).eq('id', old.id);
      } else {
        result = await db.from('products').insert({
          ...product,
          is_active: true
        }).select('id,name').single();
      }

      if (result.error) {
        failed.push(`${product.name}: ${result.error.message}`);
      } else if (old) {
        updated++;
      } else {
        added++;
        if (result.data?.id) existingByName.set(key, result.data);
      }
    }

    const summary = `Import selesai. Produk baharu: ${added}. Produk dikemas kini: ${updated}. Gagal: ${failed.length}.`;
    if (notice) {
      notice.innerHTML = `<p><strong>${esc(summary)}</strong></p>` +
        (failed.length ? `<details><summary>Senarai ralat</summary><ul>${failed.map(e => `<li>${esc(e)}</li>`).join('')}</ul></details>` : '');
    }
    alert(summary);
    await adminView();
  } catch (e) {
    if (notice) notice.textContent = 'Import gagal: ' + e.message;
    alert('Import gagal: ' + e.message);
  } finally {
    if (button) { button.disabled = false; button.textContent = 'Import Produk'; }
  }
};
