
const SB_URL = 'https://njwiojbvkpoufgckpdgm.supabase.co';
const SB_KEY = 'sb_publishable_YFOZVuOkWdGFepW-fe09zA_HhzVXshn';
const ADMIN_EMAIL = 'ziziey900@gmail.com';

const db = supabase.createClient(SB_URL, SB_KEY);

window.allOrders = [];
window.allOrderItems = [];
window.allProducts = [];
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

async function verifyAdminSession() {
  const { data, error } = await db.auth.getSession();

  if (error || !data?.session) {
    return false;
  }

  return String(data.session.user.email || '').toLowerCase() === ADMIN_EMAIL;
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

    if (
      String(r.data.user.email || '').toLowerCase() !== ADMIN_EMAIL
    ) {
      await db.auth.signOut();
      alert('Akses ditolak. Akaun ini bukan akaun Admin KP STORE.');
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
  window.allProducts = [];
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
  if (!(await verifyAdminSession())) {
    await db.auth.signOut();
    $('loginPanel').classList.remove('hidden');
    $('admin').innerHTML = '';
    alert('Akses ditolak. Sila login menggunakan akaun Admin KP STORE.');
    return;
  }

  const adminBox = $('admin');

  adminBox.innerHTML = `
    <section class="panel">
      <h2>KP STORE ASMSB ADMIN</h2>
      <button class="secondary" onclick="logoutAdmin()">Logout Admin</button>

      <hr>

      <h3>STAFF MANAGEMENT</h3>
      <p>Urus akaun staff KP STORE ASMSB dan reset kata laluan staff yang terlupa.</p>
      <div class="admin-tools">
        <button onclick="window.renderStaffManagement()">REFRESH SENARAI STAFF</button>
      </div>
      <div id="staffManagement">Memuatkan senarai staff...</div>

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

      <h3>➕ TAMBAH PRODUK BAHARU</h3>

      <div class="product">
        <label>Nama Produk</label>
        <input id="newProductName" type="text"
          placeholder="Nama produk" style="width:100%;margin:6px 0 12px;">

        <label>Kategori</label>
        <input id="newProductCategory" type="text"
          placeholder="Kategori produk" style="width:100%;margin:6px 0 12px;">

        <label>Harga (RM)</label>
        <input id="newProductPrice" type="number"
          min="0" step="0.01" placeholder="0.00"
          style="width:100%;margin:6px 0 12px;">

        <label>Stok Permulaan</label>
        <input id="newProductStock" type="number"
          min="0" step="1" placeholder="0"
          style="width:100%;margin:6px 0 12px;">

        <label>Penerangan Produk</label>
        <input id="newProductDescription" type="text"
          placeholder="Penerangan produk (jika ada)"
          style="width:100%;margin:6px 0 12px;">

        <label>Gambar Produk</label>
        <input id="newProductImage" type="file"
          accept="image/*"
          onchange="window.previewNewProductImage()"
          style="width:100%;margin:6px 0 12px;">

        <div id="newProductImagePreview"
          style="margin:10px 0;"></div>

        <button onclick="window.addNewProduct()">
          SIMPAN PRODUK
        </button>

        <div id="newProductNotice"
          style="margin-top:12px;"></div>
      </div>

      <hr>

      <h3>STOK PRODUK</h3>
      <div id="stockList">Memuatkan stok...</div>

      <hr>
      <h3>IMPORT PRODUK SECARA PUKAL (CSV / EXCEL)</h3>
      <p>
        Gunakan fail CSV dengan lajur:
        <strong>name, category, price, stock</strong>.
        Untuk Excel, simpan dahulu sebagai CSV UTF-8.
      </p>

      <div class="admin-tools">
        <button class="secondary" onclick="window.downloadProductImportTemplate()">
          Download Template CSV
        </button>
        <input type="file" id="productImportFile" accept=".csv,text/csv">
        <button onclick="window.importProductsCSV()">Import Produk</button>
      </div>

      <div id="productImportNotice"></div>

      <hr>
      <h3>URUS KATEGORI PRODUK</h3>
      <p>
        Tambah kategori, ubah nama kategori, padam kategori,
        dan tetapkan kategori untuk produk.
      </p>

      <div class="admin-tools">
        <input id="newCategoryName" placeholder="Nama kategori baharu">
        <button onclick="window.addCategory()">+ Tambah Kategori</button>
      </div>

      <div id="categoryList">Memuatkan kategori...</div>
    </section>
  `;

  $('reportDate').value = malaysiaDate();
  $('reportMonth').value = malaysiaMonth();

  window.renderStaffManagement();

  // LOAD PRODUK DAN STOK
  const p = await db.from('products').select('*').order('name');

  if (p.error) {
    $('stockList').textContent = 'Ralat stok: ' + p.error.message;
    window.allProducts = [];
  } else {
    window.allProducts = p.data || [];

    // PAPAR PRODUK + FUNGSI TAMBAH / TUKAR GAMBAR
    $('stockList').innerHTML = window.allProducts.map(x => `
      <div class="row" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px;border-bottom:1px solid #ddd;">

        <div style="width:75px;flex-shrink:0;">
          ${
            x.image_url
              ? `<img src="${esc(x.image_url)}"
                   alt="${esc(x.name)}"
                   style="width:70px;height:70px;object-fit:contain;border-radius:8px;background:white;border:1px solid #ddd;">`
              : `<div style="width:70px;height:70px;background:#eee;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:11px;text-align:center;">Tiada gambar</div>`
          }
        </div>

        <div style="flex:1;min-width:160px;">
          <strong>${esc(x.name)}</strong><br>
          Stok: ${x.stock}<br>
          RM ${rm(x.price)}

          <input
            type="file"
            id="productImageFile-${x.id}"
            accept="image/png,image/jpeg,image/webp"
            onchange="window.previewExistingProductImage('${x.id}')"
            style="display:block;margin-top:8px;max-width:100%;"
          >

          <div id="productImagePreview-${x.id}" style="margin-top:8px;"></div>
        </div>

        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button onclick="window.updateExistingProductImage('${x.id}')">
            ${x.image_url ? 'TUKAR GAMBAR' : 'TAMBAH GAMBAR'}
          </button>

          <button onclick="window.stock('${x.id}',${x.stock})">
            Edit Stok
          </button>
        </div>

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
      <div class="error">
        Laporan tidak dapat dimuatkan kerana data pesanan gagal diambil.
      </div>
    `;
    return;
  }

  window.allOrders = o.data || [];

  // LOAD ITEM PESANAN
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
        total: 0,
        pending: 0,
        completed: 0
      };
    }

    staffData[staff].orders++;
    staffData[staff].total += amount;

    if (o.status === 'Pending') staffData[staff].pending += amount;
    if (o.status === 'Completed') staffData[staff].completed += amount;

    const orderItems = items.filter(i => i.order_id === o.id);

    orderItems.forEach(i => {
      const productName = i.product_name || i.name || 'Produk';
      const qty = Number(i.quantity || 0);
      const lineTotal = Number(
        i.line_total ?? (Number(i.unit_price || 0) * qty)
      );

      totalUnits += qty;

      if (!productData[productName]) {
        productData[productName] = {
          quantity: 0,
          total: 0
        };
      }

      productData[productName].quantity += qty;
      productData[productName].total += lineTotal;
    });
  });

  const staffRows = Object.entries(staffData).map(([name, data]) => `
    <tr>
      <td>${esc(name)}</td>
      <td>${data.orders}</td>
      <td>RM ${rm(data.total)}</td>
      <td>RM ${rm(data.pending)}</td>
      <td>RM ${rm(data.completed)}</td>
    </tr>
  `).join('');

  const productRows = Object.entries(productData).map(([name, data]) => `
    <tr>
      <td>${esc(name)}</td>
      <td>${data.quantity}</td>
      <td>RM ${rm(data.total)}</td>
    </tr>
  `).join('');

  $('salesReport').innerHTML = `
    <div class="summary">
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
      <div class="summary-card">
        <small>Jumlah Unit</small>
        <strong>${totalUnits}</strong>
      </div>
    </div>

    <h4>Jualan Mengikut Staff</h4>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Nama Staff</th>
            <th>Pesanan</th>
            <th>Jumlah</th>
            <th>Pending</th>
            <th>Completed</th>
          </tr>
        </thead>
        <tbody>${staffRows || '<tr><td colspan="5">Tiada rekod.</td></tr>'}</tbody>
      </table>
    </div>

    <h4>Jualan Mengikut Produk</h4>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Nama Produk</th>
            <th>Jumlah Unit</th>
            <th>Jumlah Jualan</th>
          </tr>
        </thead>
        <tbody>${productRows || '<tr><td colspan="3">Tiada rekod.</td></tr>'}</tbody>
      </table>
    </div>

    <button onclick="window.downloadSalesPDF('${mode}')">
      Download PDF Laporan
    </button>
  `;

  window.currentSalesReport = {
    mode,
    filtered,
    totalSales,
    pendingSales,
    completedSales,
    totalUnits,
    staffData,
    productData
  };
};

// ======================================================
// ORDER MANAGEMENT
// ======================================================

window.filterOrders = function(status) {
  currentFilter = status;

  const orders = window.allOrders || [];

  const filtered = status === 'All'
    ? orders
    : orders.filter(o => o.status === status);

  const container = $('orders');
  if (!container) return;

  if (!filtered.length) {
    container.innerHTML = '<p>Tiada pesanan dijumpai.</p>';
    return;
  }

  container.innerHTML = filtered.map(order => {
    const orderItems = (window.allOrderItems || [])
      .filter(i => i.order_id === order.id);

    const itemsHTML = orderItems.map(item => {
      const lineTotal = Number(
        item.line_total ??
        (Number(item.unit_price || 0) * Number(item.quantity || 0))
      );

      return `
        <div class="order-item">
          ${esc(item.product_name || item.name || 'Produk')}
          × ${Number(item.quantity || 0)}
          — RM ${rm(lineTotal)}
        </div>
      `;
    }).join('');

    const statusClass = order.status === 'Completed'
      ? 'completed'
      : 'pending';

    return `
      <div class="order-card">
        <div class="order-header">
          <div>
            <h4>${esc(order.customer_name || 'Staff')}</h4>
            <small>${esc(order.customer_phone || '')}</small>
          </div>
          <span class="status ${statusClass}">
            ${esc(order.status || 'Pending')}
          </span>
        </div>

        <p>
          <strong>No. Pesanan:</strong>
          ${esc(order.order_number || order.id)}
        </p>

        <p>
          <strong>Tarikh:</strong>
          ${esc(malaysiaDate(order.created_at))}
        </p>

        <div class="order-items">
          ${itemsHTML || '<p>Item pesanan tidak dijumpai.</p>'}
        </div>

        <div class="order-total">
          Jumlah: RM ${rm(order.total)}
        </div>

        ${String(order.payment_method || '').toUpperCase().includes('QR') && order.payment_slip_url
          ? `
            <div class="payment-slip-box" style="margin:12px 0;padding:12px;border:1px solid #d7d7d7;border-radius:10px;background:#fffaf5;">
              <p><strong>Kaedah Pembayaran:</strong> DuitNow QR</p>
              <p><strong>Status Pembayaran:</strong> ${esc(order.payment_status || 'Pending Verification')}</p>
              <button type="button" onclick="window.downloadPaymentSlip('${order.id}')">
                ⬇ DOWNLOAD SLIP PEMBAYARAN QR
              </button>
            </div>
          `
          : `<p><strong>Kaedah Pembayaran:</strong> ${esc(order.payment_method || 'Tidak dinyatakan')}</p>`
        }

        <div class="admin-tools">
          ${
            order.status !== 'Completed'
              ? `<button onclick="window.updateOrderStatus('${order.id}','Completed')">
                   Tandakan Completed
                 </button>`
              : `<button class="secondary" onclick="window.updateOrderStatus('${order.id}','Pending')">
                   Tukar kepada Pending
                 </button>`
          }

          <button class="secondary" onclick="window.viewOrderDetails('${order.id}')">
            Lihat Detail
          </button>

          <button onclick="window.editOrder('${order.id}')">
            EDIT PESANAN
          </button>

          <button class="danger" onclick="window.deleteOrder('${order.id}')">
            HAPUS PESANAN
          </button>
        </div>
      </div>
    `;
  }).join('');
};

// ======================================================
// DOWNLOAD SLIP PEMBAYARAN QR - ADMIN SAHAJA
// Slip berada dalam bucket private Supabase Storage.
// ======================================================

window.downloadPaymentSlip = async function(orderId) {
  if (!(await verifyAdminSession())) {
    alert('Akses ditolak. Admin sahaja dibenarkan.');
    return;
  }

  const order = (window.allOrders || []).find(
    item => String(item.id) === String(orderId)
  );

  if (!order || !order.payment_slip_url) {
    alert('Slip pembayaran untuk pesanan ini tidak dijumpai.');
    return;
  }

  try {
    // Stored value is the object path within payment-slips bucket.
    const { data, error } = await db.storage
      .from('payment-slips')
      .createSignedUrl(order.payment_slip_url, 120);

    if (error || !data?.signedUrl) {
      alert('Gagal mendapatkan pautan slip: ' + (error?.message || 'Pautan tidak tersedia.'));
      return;
    }

    const response = await fetch(data.signedUrl);
    if (!response.ok) {
      alert('Gagal memuat turun slip. Sila cuba semula.');
      return;
    }

    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const extension = String(order.payment_slip_url).split('.').pop().split('?')[0] || 'file';
    const orderLabel = String(order.order_number || order.id).replace(/[^a-zA-Z0-9_-]/g, '_');
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = `KP_STORE_QR_SLIP_${orderLabel}.${extension}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(objectUrl);
  } catch (error) {
    alert('Ralat download slip: ' + error.message);
  }
};

// ======================================================
// UPDATE STATUS PESANAN
// ======================================================


window.updateOrderStatus = async function(orderId, newStatus) {
  if (!(await verifyAdminSession())) {
    alert('Akses ditolak. Admin sahaja dibenarkan.');
    return;
  }

  if (!['Pending', 'Completed'].includes(newStatus)) {
    alert('Status tidak sah.');
    return;
  }

  const confirmation = confirm(
    newStatus === 'Completed'
      ? 'Adakah anda pasti mahu menandakan pesanan ini sebagai Completed? Stok produk akan ditolak.'
      : 'Adakah anda pasti mahu menukar status pesanan kepada Pending?'
  );

  if (!confirmation) return;

  try {
    const { data, error } = await db.rpc(
      'kp_admin_update_order_status',
      {
        p_order_id: orderId,
        p_new_status: newStatus
      }
    );

    if (error) {
      alert('Gagal mengemaskini pesanan: ' + error.message);
      return;
    }

    alert(data || 'Status pesanan berjaya dikemaskini.');

    await window.adminView();

  } catch (error) {
    alert('Ralat: ' + error.message);
  }
};


// ======================================================
// VIEW ORDER DETAILS
// ======================================================

window.viewOrderDetails = function(orderId) {
  const order = (window.allOrders || [])
    .find(o => String(o.id) === String(orderId));

  if (!order) {
    alert('Pesanan tidak dijumpai.');
    return;
  }

  const items = (window.allOrderItems || [])
    .filter(i => String(i.order_id) === String(orderId));

  let message = `
DETAIL PESANAN KP STORE

Nama Staff: ${order.customer_name || '-'}
Telefon: ${order.customer_phone || '-'}
Tarikh: ${malaysiaDate(order.created_at)}
Status: ${order.status || 'Pending'}

ITEM PESANAN:
`;

  items.forEach(item => {
    message += `
${item.product_name || item.name || 'Produk'}
Kuantiti: ${item.quantity || 0}
Harga Seunit: RM ${rm(item.unit_price)}
Jumlah: RM ${rm(item.line_total)}
`;
  });

  message += `
JUMLAH: RM ${rm(order.total)}
`;

  alert(message);
};

// ======================================================
// EDIT PESANAN - ADMIN SAHAJA
// ======================================================

window.editOrder = async function(orderId) {
  if (!(await verifyAdminSession())) {
    alert('Akses ditolak. Admin sahaja dibenarkan.');
    return;
  }

  const order = (window.allOrders || []).find(
    x => String(x.id) === String(orderId)
  );

  if (!order) {
    alert('Pesanan tidak dijumpai.');
    return;
  }

  const existingItems = (window.allOrderItems || [])
    .filter(x => String(x.order_id) === String(orderId));

  if (!window.allProducts || !window.allProducts.length) {
    alert('Senarai produk belum dimuatkan.');
    return;
  }

  if (!existingItems.length) {
    alert('Tiada item pesanan untuk diedit.');
    return;
  }

  const oldEditor = document.getElementById('kpOrderEditor');
  if (oldEditor) oldEditor.remove();

  const productOptions = (selectedId = '') => {
    return window.allProducts
      .filter(p => p.is_active || String(p.id) === String(selectedId))
      .map(p => `
        <option value="${esc(p.id)}"
          ${String(p.id) === String(selectedId) ? 'selected' : ''}>
          ${esc(p.name)} — RM ${rm(p.price)} (Stok: ${p.stock})
        </option>
      `).join('');
  };

  const editor = document.createElement('div');
  editor.id = 'kpOrderEditor';

  editor.style.cssText = `
    position:fixed;
    inset:0;
    z-index:99999;
    background:rgba(0,0,0,.65);
    display:flex;
    align-items:center;
    justify-content:center;
    padding:15px;
    overflow:auto;
  `;

  editor.innerHTML = `
    <div style="
      background:white;
      color:#222;
      width:100%;
      max-width:650px;
      max-height:90vh;
      overflow:auto;
      border-radius:12px;
      padding:20px;
    ">
      <h2>EDIT PESANAN</h2>

      <p><strong>Nama Staff:</strong> ${esc(order.customer_name)}</p>
      <p><strong>No. Pesanan:</strong> ${esc(order.order_number || order.id)}</p>

      <hr>

      <div id="kpEditOrderRows">
        ${existingItems.map(item => `
          <div class="kp-edit-row"
            style="border:1px solid #ddd;padding:12px;margin-bottom:10px;border-radius:8px;">

            <label>Produk</label>

            <select class="kp-edit-product"
              style="width:100%;padding:10px;margin:5px 0 10px;">
              ${productOptions(item.product_id)}
            </select>

            <label>Kuantiti</label>

            <input
              class="kp-edit-quantity"
              type="number"
              min="1"
              step="1"
              value="${Number(item.quantity)}"
              style="width:100%;padding:10px;margin:5px 0 10px;"
            >

            <button type="button" class="danger"
              onclick="this.closest('.kp-edit-row').remove();window.updateEditOrderTotal();">
              Buang Produk
            </button>
          </div>
        `).join('')}
      </div>

      <button type="button" class="secondary"
        onclick="window.addEditOrderProduct()">
        + TAMBAH PRODUK
      </button>

      <hr>

      <h3 id="kpEditOrderTotal">Jumlah: RM 0.00</h3>

      <div class="admin-tools">
        <button onclick="window.saveEditOrder('${esc(orderId)}')">
          SIMPAN PERUBAHAN
        </button>

        <button class="secondary"
          onclick="document.getElementById('kpOrderEditor').remove()">
          BATAL
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(editor);

  editor.querySelectorAll(
    '.kp-edit-product, .kp-edit-quantity'
  ).forEach(input => {
    input.addEventListener('change', window.updateEditOrderTotal);
    input.addEventListener('input', window.updateEditOrderTotal);
  });

  window.updateEditOrderTotal();
};

// ======================================================
// TAMBAH PRODUK DALAM EDIT PESANAN
// ======================================================

window.addEditOrderProduct = function() {
  const container = $('kpEditOrderRows');
  if (!container) return;

  const availableProducts = (window.allProducts || [])
    .filter(p => p.is_active);

  if (!availableProducts.length) {
    alert('Tiada produk aktif tersedia.');
    return;
  }

  const row = document.createElement('div');
  row.className = 'kp-edit-row';

  row.style.cssText = `
    border:1px solid #ddd;
    padding:12px;
    margin-bottom:10px;
    border-radius:8px;
  `;

  row.innerHTML = `
    <label>Produk</label>

    <select class="kp-edit-product"
      style="width:100%;padding:10px;margin:5px 0 10px;">
      ${availableProducts.map(p => `
        <option value="${esc(p.id)}">
          ${esc(p.name)} — RM ${rm(p.price)} (Stok: ${p.stock})
        </option>
      `).join('')}
    </select>

    <label>Kuantiti</label>

    <input
      class="kp-edit-quantity"
      type="number"
      min="1"
      step="1"
      value="1"
      style="width:100%;padding:10px;margin:5px 0 10px;"
    >

    <button type="button" class="danger"
      onclick="this.closest('.kp-edit-row').remove();window.updateEditOrderTotal();">
      Buang Produk
    </button>
  `;

  container.appendChild(row);

  row.querySelectorAll(
    '.kp-edit-product, .kp-edit-quantity'
  ).forEach(input => {
    input.addEventListener('change', window.updateEditOrderTotal);
    input.addEventListener('input', window.updateEditOrderTotal);
  });

  window.updateEditOrderTotal();
};

// ======================================================
// KIRA JUMLAH EDIT PESANAN
// ======================================================

window.updateEditOrderTotal = function() {
  const rows = document.querySelectorAll('.kp-edit-row');
  let total = 0;

  rows.forEach(row => {
    const productId = row.querySelector('.kp-edit-product')?.value;
    const quantity = Number(
      row.querySelector('.kp-edit-quantity')?.value || 0
    );

    const product = (window.allProducts || []).find(
      p => String(p.id) === String(productId)
    );

    if (product && quantity > 0) {
      total += Number(product.price) * quantity;
    }
  });

  const totalBox = $('kpEditOrderTotal');

  if (totalBox) {
    totalBox.textContent = 'Jumlah: RM ' + rm(total);
  }
};

// ======================================================
// SIMPAN EDIT PESANAN
// ======================================================

window.saveEditOrder = async function(orderId) {
  if (!(await verifyAdminSession())) {
    alert('Akses ditolak. Admin sahaja dibenarkan.');
    return;
  }

  const rows = document.querySelectorAll('.kp-edit-row');

  if (!rows.length) {
    alert('Pesanan mesti mempunyai sekurang-kurangnya satu produk.');
    return;
  }

  const items = [];
  const usedProducts = new Set();

  for (const row of rows) {
    const productId = row.querySelector('.kp-edit-product')?.value;
    const quantityText = row.querySelector('.kp-edit-quantity')?.value;
    const quantity = Number(quantityText);

    if (!productId || !Number.isInteger(quantity) || quantity < 1) {
      alert('Sila semak produk dan kuantiti. Kuantiti mestilah nombor bulat sekurang-kurangnya 1.');
      return;
    }

    if (usedProducts.has(productId)) {
      alert('Produk yang sama dipilih lebih daripada sekali. Sila gabungkan kuantitinya.');
      return;
    }

    usedProducts.add(productId);

    items.push({
      product_id: productId,
      quantity
    });
  }

  const confirmation = confirm(
    'Simpan perubahan pesanan ini?\n\n' +
    'Stok lama akan dipulangkan dan stok baharu akan dikira semula.'
  );

  if (!confirmation) return;

  try {
    const result = await db.rpc('kp_admin_edit_order', {
      p_order_id: orderId,
      p_items: items
    });

    if (result.error) {
      alert('Gagal edit pesanan: ' + result.error.message);
      return;
    }

    alert('Pesanan berjaya dikemaskini.');

    const editor = $('kpOrderEditor');
    if (editor) editor.remove();

    await window.adminView();

  } catch (error) {
    alert('Ralat edit pesanan: ' + error.message);
  }
};

// ======================================================
// HAPUS PESANAN - ADMIN SAHAJA
// ======================================================

window.deleteOrder = async function(orderId) {
  if (!(await verifyAdminSession())) {
    alert('Akses ditolak. Admin sahaja dibenarkan.');
    return;
  }

  const order = (window.allOrders || []).find(
    x => String(x.id) === String(orderId)
  );

  if (!order) {
    alert('Pesanan tidak dijumpai.');
    return;
  }

  const confirmation = confirm(
    'AMARAN: HAPUS PESANAN\n\n' +
    'Nama Staff: ' + (order.customer_name || '-') + '\n' +
    'No. Pesanan: ' + (order.order_number || order.id) + '\n' +
    'Jumlah: RM ' + rm(order.total) + '\n\n' +
    'Pesanan ini akan dipadam secara kekal.\n' +
    'Stok produk akan dipulangkan secara automatik.\n\n' +
    'Adakah anda pasti mahu meneruskan?'
  );

  if (!confirmation) return;

  try {
    const result = await db.rpc('kp_admin_delete_order', {
      p_order_id: orderId
    });

    if (result.error) {
      alert('Gagal hapus pesanan: ' + result.error.message);
      return;
    }

    alert(
      'Pesanan berjaya dihapuskan.\n\n' +
      'Stok produk telah dipulangkan.'
    );

    await window.adminView();

  } catch (error) {
    alert('Ralat hapus pesanan: ' + error.message);
  }
};

// ======================================================
// EDIT STOK PRODUK
// ======================================================

window.stock = async function(productId, currentStock) {
  if (!(await verifyAdminSession())) {
    alert('Akses ditolak. Admin sahaja dibenarkan.');
    return;
  }

  const newStock = prompt('Masukkan stok baharu:', currentStock);
  if (newStock === null) return;

  const stockValue = Number(newStock);

  if (
    newStock.trim() === '' ||
    !Number.isFinite(stockValue) ||
    stockValue < 0
  ) {
    alert('Sila masukkan nilai stok yang sah.');
    return;
  }

  try {
    const result = await db
      .from('products')
      .update({ stock: stockValue })
      .eq('id', productId);

    if (result.error) {
      alert('Gagal kemaskini stok: ' + result.error.message);
      return;
    }

    alert('Stok berjaya dikemaskini.');
    await window.adminView();

  } catch (error) {
    alert('Ralat: ' + error.message);
  }
};

// ======================================================
// DOWNLOAD TEMPLATE IMPORT PRODUK
// ======================================================

window.downloadProductImportTemplate = function() {
  const csv = [
    'name,category,price,stock',
    '"Contoh Produk","Bahan Masakan",5.50,100',
    '"Contoh Produk 2","Sos",3.20,50'
  ].join('\r\n');

  const blob = new Blob(
    ['\uFEFF' + csv],
    { type: 'text/csv;charset=utf-8;' }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = 'KP_STORE_TEMPLATE_PRODUK.csv';

  document.body.appendChild(link);
  link.click();
  link.remove();

  URL.revokeObjectURL(url);
};

// ======================================================
// IMPORT PRODUK CSV
// ======================================================

window.importProductsCSV = async function() {
  if (!(await verifyAdminSession())) {
    alert('Akses ditolak. Admin sahaja dibenarkan.');
    return;
  }

  const fileInput = $('productImportFile');
  const notice = $('productImportNotice');

  if (!fileInput || !fileInput.files.length) {
    alert('Sila pilih fail CSV.');
    return;
  }

  const file = fileInput.files[0];

  if (!file.name.toLowerCase().endsWith('.csv')) {
    alert('Sila gunakan fail CSV.');
    return;
  }

  const textContent = await file.text();

  const rows = textContent
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter(row => row.trim() !== '');

  if (rows.length < 2) {
    alert('Fail CSV tiada data produk.');
    return;
  }

  const parseCSVLine = function(line) {
    const result = [];
    let current = '';
    let insideQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const char = line[i];

      if (char === '"') {
        if (insideQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          insideQuotes = !insideQuotes;
        }
      } else if (char === ',' && !insideQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }

    result.push(current.trim());
    return result;
  };

  const headers = parseCSVLine(rows[0])
    .map(h => h.toLowerCase().trim());

  const nameIndex = headers.indexOf('name');
  const categoryIndex = headers.indexOf('category');
  const priceIndex = headers.indexOf('price');
  const stockIndex = headers.indexOf('stock');

  if (
    nameIndex === -1 ||
    categoryIndex === -1 ||
    priceIndex === -1 ||
    stockIndex === -1
  ) {
    alert('CSV mesti mempunyai lajur name, category, price, stock.');
    return;
  }

  const products = [];

  for (let i = 1; i < rows.length; i++) {
    const columns = parseCSVLine(rows[i]);

    const name = columns[nameIndex];
    const category = columns[categoryIndex];
    const price = Number(columns[priceIndex]);
    const stock = Number(columns[stockIndex]);

    if (!name) continue;

    if (
      !Number.isFinite(price) ||
      price < 0 ||
      !Number.isFinite(stock) ||
      stock < 0
    ) {
      alert(`Data tidak sah pada baris ${i + 1}.`);
      return;
    }

    products.push({ name, category, price, stock });
  }

  if (!products.length) {
    alert('Tiada produk untuk diimport.');
    return;
  }

  const confirmation = confirm(
    `Anda akan mengimport ${products.length} produk. Teruskan?`
  );

  if (!confirmation) return;

  notice.textContent = 'Sedang mengimport produk...';

  try {
    const result = await db
      .from('products')
      .insert(products);

    if (result.error) {
      notice.textContent = 'Import gagal: ' + result.error.message;
      alert('Import gagal: ' + result.error.message);
      return;
    }

    notice.textContent = `${products.length} produk berjaya diimport.`;
    alert(`${products.length} produk berjaya diimport.`);

    fileInput.value = '';
    await window.adminView();

  } catch (error) {
    notice.textContent = 'Ralat import: ' + error.message;
    alert('Ralat: ' + error.message);
  }
};

// ======================================================
// CATEGORY MANAGEMENT
// ======================================================

window.loadCategories = async function() {
  const container = $('categoryList');
  if (!container) return;

  const result = await db
    .from('categories')
    .select('*')
    .order('name');

  if (result.error) {
    container.innerHTML = `
      <p class="error">
        Gagal memuatkan kategori:
        ${esc(result.error.message)}
      </p>
    `;
    return;
  }

  const categories = result.data || [];

  if (!categories.length) {
    container.innerHTML = '<p>Tiada kategori tersedia.</p>';
    return;
  }

  container.innerHTML = categories.map(category => `
    <div class="row">
      <span>${esc(category.name)}</span>
      <div class="admin-tools">
        <button class="secondary"
          onclick="window.editCategory('${category.id}','${esc(category.name)}')">
          Edit
        </button>
        <button class="danger"
          onclick="window.deleteCategory('${category.id}','${esc(category.name)}')">
          Padam
        </button>
      </div>
    </div>
  `).join('');
};

// ======================================================
// ADD CATEGORY
// ======================================================

window.addCategory = async function() {
  if (!(await verifyAdminSession())) {
    alert('Akses ditolak. Admin sahaja dibenarkan.');
    return;
  }

  const input = $('newCategoryName');
  if (!input) return;

  const name = input.value.trim();

  if (!name) {
    alert('Sila masukkan nama kategori.');
    return;
  }

  if (!confirm(`Tambah kategori "${name}"?`)) return;

  try {
    const result = await db
      .from('categories')
      .insert([{ name }]);

    if (result.error) {
      alert('Gagal tambah kategori: ' + result.error.message);
      return;
    }

    alert('Kategori berjaya ditambah.');
    input.value = '';

    await window.loadCategories();

  } catch (error) {
    alert('Ralat: ' + error.message);
  }
};

// ======================================================
// EDIT CATEGORY
// ======================================================

window.editCategory = async function(categoryId, oldName) {
  if (!(await verifyAdminSession())) {
    alert('Akses ditolak. Admin sahaja dibenarkan.');
    return;
  }

  const newName = prompt('Masukkan nama kategori baharu:', oldName);
  if (newName === null) return;

  const cleanName = newName.trim();

  if (!cleanName) {
    alert('Nama kategori tidak boleh kosong.');
    return;
  }

  if (cleanName === oldName) return;

  if (!confirm(`Tukar nama kategori "${oldName}" kepada "${cleanName}"?`)) {
    return;
  }

  try {
    const result = await db
      .from('categories')
      .update({ name: cleanName })
      .eq('id', categoryId);

    if (result.error) {
      alert('Gagal mengubah kategori: ' + result.error.message);
      return;
    }

    alert(
      'Kategori dikemaskini. Sila semak produk yang menggunakan kategori lama.'
    );

    await window.loadCategories();

  } catch (error) {
    alert('Ralat: ' + error.message);
  }
};

// ======================================================
// DELETE CATEGORY
// ======================================================

window.deleteCategory = async function(categoryId, categoryName) {
  if (!(await verifyAdminSession())) {
    alert('Akses ditolak. Admin sahaja dibenarkan.');
    return;
  }

  if (!confirm(`Adakah anda pasti mahu memadam kategori "${categoryName}"?`)) {
    return;
  }

  try {
    const result = await db
      .from('categories')
      .delete()
      .eq('id', categoryId);

    if (result.error) {
      alert('Gagal memadam kategori: ' + result.error.message);
      return;
    }

    alert('Kategori berjaya dipadam.');
    await window.loadCategories();

  } catch (error) {
    alert('Ralat: ' + error.message);
  }
};

// ======================================================
// SALES REPORT PDF
// ======================================================

window.downloadSalesPDF = function(mode) {
  const report = window.currentSalesReport;

  if (!report) {
    alert('Sila paparkan laporan terlebih dahulu.');
    return;
  }

  if (typeof window.jspdf === 'undefined') {
    alert('Library PDF tidak dijumpai. Pastikan jsPDF dimuatkan dalam HTML Admin.');
    return;
  }

  const { jsPDF } = window.jspdf;

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });

  const dateLabel = mode === 'daily'
    ? $('reportDate').value
    : $('reportMonth').value;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);

  doc.text('KP STORE ASMSB', 148, 15, { align: 'center' });

  doc.setFontSize(13);
  doc.text('LAPORAN JUALAN STAFF', 148, 23, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);

  doc.text(`Tempoh Laporan: ${dateLabel}`, 14, 32);
  doc.text(`Tarikh Cetakan: ${malaysiaDate()}`, 14, 38);
  doc.text(`Jumlah Jualan: RM ${rm(report.totalSales)}`, 14, 46);
  doc.text(`Jumlah Pending: RM ${rm(report.pendingSales)}`, 14, 52);
  doc.text(`Jumlah Completed: RM ${rm(report.completedSales)}`, 14, 58);
  doc.text(`Jumlah Unit: ${report.totalUnits}`, 14, 64);

  if (typeof doc.autoTable !== 'function') {
    alert('Plugin AutoTable tidak dijumpai. Pastikan jspdf-autotable dimuatkan dalam HTML Admin.');
    return;
  }

  const staffRows = Object.entries(report.staffData).map(
    ([name, data]) => [
      name,
      data.orders,
      `RM ${rm(data.total)}`,
      `RM ${rm(data.pending)}`,
      `RM ${rm(data.completed)}`
    ]
  );

  doc.autoTable({
    startY: 72,
    head: [[
      'Nama Staff',
      'Jumlah Pesanan',
      'Jumlah Jualan',
      'Pending',
      'Completed'
    ]],
    body: staffRows,
    theme: 'grid',
    styles: {
      fontSize: 9,
      cellPadding: 3
    },
    headStyles: {
      fillColor: [181, 18, 27],
      textColor: 255
    }
  });

  const nextY = doc.lastAutoTable
    ? doc.lastAutoTable.finalY + 10
    : 100;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('RINGKASAN JUALAN PRODUK', 14, nextY);

  const productRows = Object.entries(report.productData).map(
    ([name, data]) => [
      name,
      data.quantity,
      `RM ${rm(data.total)}`
    ]
  );

  doc.autoTable({
    startY: nextY + 5,
    head: [[
      'Nama Produk',
      'Jumlah Unit',
      'Jumlah Jualan'
    ]],
    body: productRows,
    theme: 'grid',
    styles: {
      fontSize: 9,
      cellPadding: 3
    },
    headStyles: {
      fillColor: [181, 18, 27],
      textColor: 255
    }
  });

  const filename = mode === 'daily'
    ? `KP_STORE_LAPORAN_HARIAN_${dateLabel}.pdf`
    : `KP_STORE_LAPORAN_BULANAN_${dateLabel}.pdf`;

  doc.save(filename);
};

// ======================================================
// STAFF MANAGEMENT
// ======================================================

window.renderStaffManagement = async function() {
  const container = $('staffManagement');
  if (!container) return;

  if (!(await verifyAdminSession())) {
    container.innerHTML = '<p class="error">Sesi Admin tamat. Sila login semula.</p>';
    return;
  }

  container.innerHTML = `
    <div class="product">
      <p>Sedang memuatkan senarai staff...</p>
    </div>
  `;

  try {
    const result = await db.functions.invoke(
      'kp-admin-reset-password',
      {
        body: {
          action: 'list_users'
        }
      }
    );

    if (result.error) {
      container.innerHTML = `
        <div class="error">
          Gagal memuatkan staff.<br>
          ${esc(result.error.message)}
        </div>
      `;
      return;
    }

    const response = result.data;

    if (!response || response.error) {
      container.innerHTML = `
        <div class="error">
          ${esc(response?.error || 'Respons server tidak sah.')}
        </div>
      `;
      return;
    }

    const users = response.users || [];

    if (!users.length) {
      container.innerHTML = '<p>Tiada akaun staff dijumpai.</p>';
      return;
    }

    container.innerHTML = `
      <div class="admin-tools">
        <input
          type="text"
          id="staffSearch"
          placeholder="Cari nama atau email staff..."
          oninput="window.searchStaff()"
        >
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Nama Staff</th>
              <th>Email</th>
              <th>Status Akaun</th>
              <th>Tindakan</th>
            </tr>
          </thead>

          <tbody id="staffTableBody">
            ${users.map(user => `
              <tr class="staff-row">
                <td>${esc(user.name || user.full_name || '-')}</td>
                <td>${esc(user.email || '-')}</td>
                <td>
                  ${
                    user.confirmed_at || user.email_confirmed_at
                      ? '<span class="status completed">Aktif</span>'
                      : '<span class="status pending">Belum Disahkan</span>'
                  }
                </td>
                <td>
                  <button onclick="window.resetStaffPassword('${esc(user.id)}','${esc(user.email || '')}')">
                    Reset Password
                  </button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>

      <p>
        Jumlah akaun staff:
        <strong>${users.length}</strong>
      </p>
    `;

  } catch (error) {
    container.innerHTML = `
      <div class="error">
        Ralat Staff Management: ${esc(error.message)}
      </div>
    `;
  }
};

// ======================================================
// STAFF SEARCH
// ======================================================

window.searchStaff = function() {
  const input = $('staffSearch');
  const rows = document.querySelectorAll('.staff-row');

  if (!input) return;

  const searchText = input.value.toLowerCase().trim();

  rows.forEach(row => {
    const text = row.textContent.toLowerCase();
    row.style.display = text.includes(searchText) ? '' : 'none';
  });
};

// ======================================================
// RESET STAFF PASSWORD
// ======================================================

window.resetStaffPassword = async function(userId, email) {
  if (!(await verifyAdminSession())) {
    alert('Akses ditolak. Admin sahaja dibenarkan.');
    return;
  }

  if (!userId || !email) {
    alert('Maklumat staff tidak lengkap.');
    return;
  }

  const newPassword = prompt(
    `RESET PASSWORD STAFF\n\nEmail: ${email}\n\nMasukkan kata laluan baharu (minimum 6 aksara):`
  );

  if (newPassword === null) return;

  if (newPassword.length < 6) {
    alert('Kata laluan minimum 6 aksara.');
    return;
  }

  const confirmPassword = prompt(
    'Masukkan semula kata laluan baharu untuk pengesahan:'
  );

  if (confirmPassword === null) return;

  if (newPassword !== confirmPassword) {
    alert('Kata laluan tidak sama. Sila cuba semula.');
    return;
  }

  if (!confirm(`Adakah anda pasti mahu reset password untuk ${email}?`)) {
    return;
  }

  try {
    const result = await db.functions.invoke(
      'kp-admin-reset-password',
      {
        body: {
          action: 'reset_password',
          user_id: userId,
          new_password: newPassword
        }
      }
    );

    if (result.error) {
      alert('Reset password gagal: ' + result.error.message);
      return;
    }

    if (result.data?.error) {
      alert('Reset password gagal: ' + result.data.error);
      return;
    }

    alert(`Password staff ${email} berjaya direset.`);

  } catch (error) {
    alert('Ralat reset password: ' + error.message);
  }
};

// ======================================================
// INITIALIZATION
// ======================================================

document.addEventListener('DOMContentLoaded', async function() {
  try {
    const { data, error } = await db.auth.getSession();

    if (error) {
      console.error('Session error:', error.message);
      return;
    }

    const session = data?.session;

    if (session) {
      if (
        String(session.user.email || '').toLowerCase() !== ADMIN_EMAIL
      ) {
        await db.auth.signOut();
        $('loginPanel').classList.remove('hidden');
        alert('Akses ditolak. Sila gunakan akaun Admin KP STORE.');
        return;
      }

      $('loginPanel').classList.add('hidden');
      await window.adminView();

    } else {
      $('loginPanel').classList.remove('hidden');
    }

  } catch (error) {
    console.error('Initialization error:', error.message);
  }
});

// ======================================================
// AUTH STATE CHANGE
// ======================================================

db.auth.onAuthStateChange(async function(event, session) {
  if (event === 'SIGNED_OUT') {
    if ($('admin')) {
      $('admin').innerHTML = '';
    }

    if ($('loginPanel')) {
      $('loginPanel').classList.remove('hidden');
    }
  }
});

// ======================================================
// GLOBAL ERROR HANDLER
// ======================================================

window.addEventListener('error', function(event) {
  console.error(
    'KP STORE Admin JavaScript Error:',
    event.message
  );
});

// ======================================================
// TAMBAH PRODUK BAHARU + UPLOAD GAMBAR
// ======================================================

window.previewNewProductImage = function() {
  const input = $('newProductImage');
  const preview = $('newProductImagePreview');

  if (!input || !preview) return;

  const file = input.files?.[0];

  if (!file) {
    preview.innerHTML = '';
    return;
  }

  if (!file.type.startsWith('image/')) {
    alert('Sila pilih fail gambar sahaja.');
    input.value = '';
    preview.innerHTML = '';
    return;
  }

  const imageURL = URL.createObjectURL(file);

  preview.innerHTML = `
    <p><strong>Preview Gambar Produk:</strong></p>
    <img src="${imageURL}"
      alt="Preview produk"
      style="
        width:160px;
        height:160px;
        object-fit:contain;
        border:1px solid #ddd;
        border-radius:10px;
        padding:5px;
        background:white;
      ">
  `;
};


window.addNewProduct = async function() {
  if (!(await verifyAdminSession())) {
    alert('Akses ditolak. Admin sahaja dibenarkan.');
    return;
  }

  const name = $('newProductName')?.value.trim();
  const category = $('newProductCategory')?.value.trim();
  const price = Number($('newProductPrice')?.value);
  const stock = Number($('newProductStock')?.value);
  const description = $('newProductDescription')?.value.trim();
  const file = $('newProductImage')?.files?.[0];
  const notice = $('newProductNotice');

  if (!name || !category) {
    alert('Sila isi nama produk dan kategori.');
    return;
  }

  if (
    $('newProductPrice').value.trim() === '' ||
    !Number.isFinite(price) ||
    price < 0
  ) {
    alert('Sila masukkan harga produk yang sah.');
    return;
  }

  if (
    $('newProductStock').value.trim() === '' ||
    !Number.isInteger(stock) ||
    stock < 0
  ) {
    alert('Sila masukkan stok dalam nombor bulat yang sah.');
    return;
  }

  if (!file) {
    alert('Sila pilih gambar produk.');
    return;
  }

  if (!file.type.startsWith('image/')) {
    alert('Fail yang dipilih bukan gambar.');
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    alert('Saiz gambar tidak boleh melebihi 5MB.');
    return;
  }

  if (!confirm(
    `Tambah produk baharu?\n\n` +
    `Nama: ${name}\n` +
    `Kategori: ${category}\n` +
    `Harga: RM ${rm(price)}\n` +
    `Stok: ${stock}`
  )) {
    return;
  }

  const button = document.querySelector(
    '#newProductNotice'
  );

  notice.innerHTML = 'Sedang memuat naik gambar dan menyimpan produk...';

  const saveButton = document.querySelector(
    'button[onclick="window.addNewProduct()"]'
  );

  if (saveButton) {
    saveButton.disabled = true;
    saveButton.textContent = 'SEDANG MENYIMPAN...';
  }

  let uploadedPath = null;

  try {
    const extension = file.name.split('.').pop().toLowerCase();
    const safeExtension = /^[a-z0-9]+$/.test(extension)
      ? extension
      : 'jpg';

    const filePath =
      'products/' + Date.now() + '-' +
      Math.random().toString(36).slice(2) +
      '.' + safeExtension;

    // UPLOAD GAMBAR KE SUPABASE STORAGE
    const uploadResult = await db.storage
      .from('product-images')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type
      });

    if (uploadResult.error) {
      throw new Error(
        'Upload gambar gagal: ' + uploadResult.error.message
      );
    }

    uploadedPath = filePath;

    // DAPATKAN PUBLIC URL GAMBAR
    const imageResult = db.storage
      .from('product-images')
      .getPublicUrl(filePath);

    const imageURL = imageResult.data?.publicUrl;

    if (!imageURL) {
      throw new Error('URL gambar tidak dapat diperoleh.');
    }

    // SIMPAN PRODUK KE DATABASE
    const insertResult = await db
      .from('products')
      .insert([{
        name: name,
        category: category,
        description: description || null,
        price: price,
        stock: stock,
        image_url: imageURL,
        is_active: true
      }]);

    if (insertResult.error) {
      throw new Error(
        'Gagal menyimpan produk: ' +
        insertResult.error.message
      );
    }

    notice.innerHTML = `
      <p style="color:green;font-weight:bold;">
        Produk berjaya ditambah!
      </p>
    `;

    alert('Produk dan gambar berjaya disimpan.');

    $('newProductName').value = '';
    $('newProductCategory').value = '';
    $('newProductPrice').value = '';
    $('newProductStock').value = '';
    $('newProductDescription').value = '';
    $('newProductImage').value = '';
    $('newProductImagePreview').innerHTML = '';

    await window.adminView();

  } catch (error) {
    // Jika upload berjaya tetapi simpan produk gagal,
    // cuba padam gambar yang telah dimuat naik.
    if (uploadedPath) {
      await db.storage
        .from('product-images')
        .remove([uploadedPath]);
    }

    notice.innerHTML = `
      <div class="error">
        ${esc(error.message)}
      </div>
    `;

    alert('Tambah produk gagal: ' + error.message);

  } finally {
    const currentButton = document.querySelector(
      'button[onclick="window.addNewProduct()"]'
    );

    if (currentButton) {
      currentButton.disabled = false;
      currentButton.textContent = 'SIMPAN PRODUK';
    }
  }
};

// ======================================================
// TAMBAH / TUKAR GAMBAR PRODUK SEDIA ADA
// ======================================================

window.previewExistingProductImage = function(productId) {
  const input = $('productImageFile-' + productId);
  const preview = $('productImagePreview-' + productId);

  if (!input || !preview) return;

  const file = input.files?.[0];

  if (!file) {
    preview.innerHTML = '';
    return;
  }

  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    alert('Sila pilih gambar PNG, JPG atau WEBP sahaja.');
    input.value = '';
    preview.innerHTML = '';
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    alert('Saiz gambar maksimum ialah 5MB.');
    input.value = '';
    preview.innerHTML = '';
    return;
  }

  if (preview.dataset.objectUrl) {
    URL.revokeObjectURL(preview.dataset.objectUrl);
  }

  const imageURL = URL.createObjectURL(file);
  preview.dataset.objectUrl = imageURL;

  preview.innerHTML = `
    <p style="font-size:12px;">Pratonton gambar baharu:</p>
    <img src="${imageURL}"
      style="width:120px;height:120px;object-fit:contain;border:1px solid #ddd;border-radius:8px;background:white;">
  `;
};


// SIMPAN GAMBAR PRODUK SEDIA ADA

window.updateExistingProductImage = async function(productId) {
  if (!(await verifyAdminSession())) {
    alert('Akses ditolak. Admin sahaja dibenarkan.');
    return;
  }

  const input = $('productImageFile-' + productId);
  const file = input?.files?.[0];

  if (!file) {
    alert('Sila pilih gambar terlebih dahulu.');
    return;
  }

  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    alert('Format gambar tidak dibenarkan.');
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    alert('Saiz gambar maksimum ialah 5MB.');
    return;
  }

  const product = (window.allProducts || []).find(
    p => String(p.id) === String(productId)
  );

  if (!product) {
    alert('Produk tidak dijumpai.');
    return;
  }

  if (!confirm(
    `Simpan gambar baharu untuk produk "${product.name}"?`
  )) return;

  const extensionMap = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'image/webp': 'webp'
  };

  const extension = extensionMap[file.type];

  const filePath =
    `products/${productId}-${Date.now()}.${extension}`;

  let uploadedPath = null;

  try {
    // UPLOAD GAMBAR BAHARU

    const uploadResult = await db.storage
      .from('product-images')
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type
      });

    if (uploadResult.error) {
      throw uploadResult.error;
    }

    uploadedPath = filePath;

    // DAPATKAN URL GAMBAR

    const publicResult = db.storage
      .from('product-images')
      .getPublicUrl(filePath);

    const imageURL = publicResult.data?.publicUrl;

    if (!imageURL) {
      throw new Error('URL gambar tidak dapat diperoleh.');
    }

    // KEMASKINI IMAGE_URL SAHAJA

    const updateResult = await db
      .from('products')
      .update({ image_url: imageURL })
      .eq('id', productId);

    if (updateResult.error) {
      throw updateResult.error;
    }

    // Gambar lama tidak dipadam.
    // Hanya URL gambar produk dikemaskini.

    alert('Gambar produk berjaya dikemaskini!');

    await window.adminView();

  } catch (error) {
    // Jika kemas kini database gagal, padam gambar baharu
    // yang baru dimuat naik supaya tiada fail yatim.

    if (uploadedPath) {
      await db.storage
        .from('product-images')
        .remove([uploadedPath]);
    }

    console.error('Ralat gambar produk:', error);

    alert(
      'Gagal mengemaskini gambar: ' +
      (error.message || 'Ralat tidak diketahui.')
    );
  }
};

// ======================================================
// END OF KP STORE ASMSB ADMIN.JS
// ======================================================
