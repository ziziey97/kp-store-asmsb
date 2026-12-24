
/* ==========================================
   KP STORE ASMSB - STAFF APP
   LOGIN, REGISTER, STORE, CART, CHECKOUT
   WHATSAPP & FORGOT PASSWORD
   ========================================== */

const SB_URL = 'https://njwiojbvkpoufgckpdgm.supabase.co';
const SB_KEY = 'sb_publishable_YFOZVuOkWdGFepW-fe09zA_HhzVXshn';
const WA = '60133729443';

const db = window.supabase.createClient(SB_URL, SB_KEY);

let products = [];
let cart = {};
let currentUser = null;
let recoveryMode = false;
let resetCompletedMessage = '';

const $ = id => document.getElementById(id);


// ==========================================
// DETECT PASSWORD RECOVERY URL
// ==========================================

function isRecoveryLink() {
  const hash = window.location.hash || '';
  const query = window.location.search || '';

  const hashParams = new URLSearchParams(
    hash.startsWith('#') ? hash.substring(1) : hash
  );

  const queryParams = new URLSearchParams(
    query.startsWith('?') ? query.substring(1) : query
  );

  return (
    hashParams.get('type') === 'recovery' ||
    queryParams.get('type') === 'recovery'
  );
}

// Kenal pasti pautan recovery sebelum semakan session.
recoveryMode = isRecoveryLink();


// ==========================================
// HELPER
// ==========================================

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  }[char]));
}

function money(value) {
  return Number(value || 0).toFixed(2);
}

function showMessage(id, message, type = 'info') {
  const el = $(id);
  if (!el) return;

  el.textContent = message;
  el.className = 'message ' + type;
}

function clearMessage(id) {
  const el = $(id);
  if (!el) return;

  el.textContent = '';
  el.className = 'message';
}

function setButtonLoading(id, loading, text) {
  const btn = $(id);
  if (!btn) return;

  if (loading) {
    if (!btn.dataset.originalText) {
      btn.dataset.originalText = btn.textContent;
    }

    btn.disabled = true;
    btn.textContent = text || 'Sila tunggu...';
  } else {
    btn.disabled = false;
    btn.textContent = btn.dataset.originalText || 'Hantar';
    delete btn.dataset.originalText;
  }
}


// ==========================================
// PAPARAN AUTH
// ==========================================

function showLoginForm() {
  $('loginForm').style.display = 'block';
  $('registerForm').style.display = 'none';
  $('forgotForm').style.display = 'none';
  $('resetPasswordForm').style.display = 'none';

  clearMessage('loginMessage');
  clearMessage('registerMessage');
  clearMessage('forgotMessage');
  clearMessage('resetMessage');
}

function showRegisterForm() {
  $('loginForm').style.display = 'none';
  $('registerForm').style.display = 'block';
  $('forgotForm').style.display = 'none';
  $('resetPasswordForm').style.display = 'none';

  clearMessage('registerMessage');
}

function showForgotForm() {
  $('loginForm').style.display = 'none';
  $('registerForm').style.display = 'none';
  $('forgotForm').style.display = 'block';
  $('resetPasswordForm').style.display = 'none';

  const email = $('loginEmail').value.trim();

  if (email) {
    $('forgotEmail').value = email;
  }

  clearMessage('forgotMessage');
}

function showResetForm() {
  recoveryMode = true;

  $('authSection').style.display = 'block';
  $('storeSection').style.display = 'none';

  $('loginForm').style.display = 'none';
  $('registerForm').style.display = 'none';
  $('forgotForm').style.display = 'none';
  $('resetPasswordForm').style.display = 'block';

  clearMessage('resetMessage');
}

function showAuth() {
  currentUser = null;
  cart = {};

  $('authSection').style.display = 'block';
  $('storeSection').style.display = 'none';

  showLoginForm();

  if (resetCompletedMessage) {
    showMessage(
      'loginMessage',
      resetCompletedMessage,
      'success'
    );

    resetCompletedMessage = '';
  }
}


// ==========================================
// PAPARAN STORE
// ==========================================

function showStore(user) {
  if (recoveryMode || isRecoveryLink()) {
    showResetForm();
    return;
  }

  currentUser = user;

  $('authSection').style.display = 'none';
  $('storeSection').style.display = 'block';

  const metadata = user.user_metadata || {};

  $('staffName').textContent =
    metadata.full_name ||
    metadata.name ||
    user.email ||
    'Staff';

  $('staffEmail').textContent = user.email || '';

  $('checkoutName').value =
    metadata.full_name ||
    metadata.name ||
    '';

  $('checkoutPhone').value =
    metadata.phone ||
    '';

  showStorePage();

  load();
}

function showStorePage() {
  $('storePage').style.display = 'block';
  $('cartPage').style.display = 'none';
}

function showCartPage() {
  $('storePage').style.display = 'none';
  $('cartPage').style.display = 'block';

  refresh();
}


// ==========================================
// LOGIN
// ==========================================

$('loginBtn').addEventListener('click', async () => {
  const email = $('loginEmail').value.trim();
  const password = $('loginPassword').value;

  if (!email || !password) {
    showMessage(
      'loginMessage',
      'Sila masukkan email dan kata laluan.',
      'error'
    );
    return;
  }

  setButtonLoading('loginBtn', true, 'Sedang log masuk...');

  try {
    const { data, error } = await db.auth.signInWithPassword({
      email,
      password
    });

    if (error) throw error;

    if (data.user) {
      showStore(data.user);
    }

  } catch (error) {
    showMessage(
      'loginMessage',
      error.message,
      'error'
    );
  } finally {
    setButtonLoading('loginBtn', false);
  }
});


// ==========================================
// REGISTER
// ==========================================

$('registerBtn').addEventListener('click', async () => {
  const name = $('registerName').value.trim();
  const email = $('registerEmail').value.trim();
  const phone = $('registerPhone').value.trim();
  const password = $('registerPassword').value;
  const confirmPassword = $('registerConfirmPassword').value;

  if (!name || !email || !phone || !password || !confirmPassword) {
    showMessage(
      'registerMessage',
      'Sila lengkapkan semua maklumat.',
      'error'
    );
    return;
  }

  if (password.length < 6) {
    showMessage(
      'registerMessage',
      'Kata laluan mesti sekurang-kurangnya 6 aksara.',
      'error'
    );
    return;
  }

  if (password !== confirmPassword) {
    showMessage(
      'registerMessage',
      'Kata laluan tidak sepadan.',
      'error'
    );
    return;
  }

  setButtonLoading('registerBtn', true, 'Sedang mendaftar...');

  try {
    const { data, error } = await db.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: name,
          phone: phone
        }
      }
    });

    if (error) throw error;

    if (data.session && data.user) {
      showStore(data.user);
    } else {
      showMessage(
        'registerMessage',
        'Pendaftaran berjaya. Sila semak email untuk pengesahan akaun sebelum log masuk.',
        'success'
      );
    }

  } catch (error) {
    showMessage(
      'registerMessage',
      error.message,
      'error'
    );
  } finally {
    setButtonLoading('registerBtn', false);
  }
});


// ==========================================
// LUPA KATA LALUAN
// ==========================================

$('forgotPasswordBtn').addEventListener('click', () => {
  showForgotForm();
});

$('backToLoginFromForgot').addEventListener('click', () => {
  showLoginForm();
});

$('sendResetEmailBtn').addEventListener('click', async () => {
  const email = $('forgotEmail').value.trim();

  if (!email) {
    showMessage(
      'forgotMessage',
      'Sila masukkan email akaun anda.',
      'error'
    );
    return;
  }

  setButtonLoading(
    'sendResetEmailBtn',
    true,
    'Sedang menghantar...'
  );

  try {
    const redirectUrl =
      window.location.origin + window.location.pathname;

    const { error } = await db.auth.resetPasswordForEmail(email, {
      redirectTo: redirectUrl
    });

    if (error) throw error;

    showMessage(
      'forgotMessage',
      'Pautan reset password telah dihantar jika email tersebut berdaftar. Sila semak inbox atau folder spam.',
      'success'
    );

  } catch (error) {
    showMessage(
      'forgotMessage',
      error.message,
      'error'
    );
  } finally {
    setButtonLoading('sendResetEmailBtn', false);
  }
});


// ==========================================
// SIMPAN KATA LALUAN BAHARU
// ==========================================

$('saveNewPasswordBtn').addEventListener('click', async () => {
  const password = $('newPassword').value;
  const confirmPassword = $('confirmNewPassword').value;

  if (!password || !confirmPassword) {
    showMessage(
      'resetMessage',
      'Sila masukkan dan sahkan kata laluan baharu.',
      'error'
    );
    return;
  }

  if (password.length < 6) {
    showMessage(
      'resetMessage',
      'Kata laluan mesti sekurang-kurangnya 6 aksara.',
      'error'
    );
    return;
  }

  if (password !== confirmPassword) {
    showMessage(
      'resetMessage',
      'Kata laluan tidak sepadan.',
      'error'
    );
    return;
  }

  setButtonLoading(
    'saveNewPasswordBtn',
    true,
    'Sedang menyimpan...'
  );

  try {
    const { error } = await db.auth.updateUser({
      password: password
    });

    if (error) throw error;

    $('newPassword').value = '';
    $('confirmNewPassword').value = '';

    resetCompletedMessage =
      'Kata laluan berjaya ditukar. Sila log masuk menggunakan kata laluan baharu.';

    recoveryMode = false;

    await db.auth.signOut();

    showAuth();

  } catch (error) {
    showMessage(
      'resetMessage',
      error.message,
      'error'
    );
  } finally {
    setButtonLoading('saveNewPasswordBtn', false);
  }
});


// ==========================================
// TUKAR PAPARAN LOGIN / REGISTER
// ==========================================

$('showRegister').addEventListener('click', showRegisterForm);
$('showLogin').addEventListener('click', showLoginForm);


// ==========================================
// LOG KELUAR
// ==========================================

$('logoutBtn').addEventListener('click', async () => {
  const { error } = await db.auth.signOut();

  if (error) {
    alert(error.message);
    return;
  }

  cart = {};
  recoveryMode = false;

  showAuth();
});


// ==========================================
// AUTH STATE LISTENER - RECOVERY FIX
// ==========================================

db.auth.onAuthStateChange((event, session) => {

  // Password recovery
  if (event === 'PASSWORD_RECOVERY') {
    recoveryMode = true;
    showResetForm();
    return;
  }

  // Jangan paparkan Store jika URL ialah pautan recovery
  if (isRecoveryLink()) {
    recoveryMode = true;
    showResetForm();
    return;
  }

  // Logout
  if (event === 'SIGNED_OUT') {
    if (!recoveryMode) {
      showAuth();
    }
    return;
  }

  // Login biasa
  if (event === 'SIGNED_IN' && session?.user) {
    if (!recoveryMode) {
      showStore(session.user);
    }
  }

});


// ==========================================
// SEMAK SESSION - RECOVERY FIX
// ==========================================

async function checkSession() {

  // Recovery link mesti didahulukan
  if (isRecoveryLink()) {
    recoveryMode = true;
    showResetForm();
    return;
  }

  const { data, error } = await db.auth.getSession();

  if (error) {
    showAuth();
    return;
  }

  if (data.session?.user) {
    if (!recoveryMode) {
      showStore(data.session.user);
    }
  } else {
    showAuth();
  }
}

checkSession();


// ==========================================
// LOAD PRODUK
// ==========================================

async function load() {
  $('products').innerHTML = '<p>Memuatkan produk...</p>';

  try {
    const { data, error } = await db
      .from('products')
      .select('*')
      .order('name', { ascending: true });

    if (error) throw error;

    products = data || [];

    render();
    renderCategories();

  } catch (error) {
    $('products').innerHTML =
      '<p>Gagal memuatkan produk: ' +
      esc(error.message) +
      '</p>';
  }
}


// ==========================================
// KATEGORI
// ==========================================

function renderCategories() {
  const select = $('categoryFilter');
  if (!select) return;

  const selected = select.value;

  const categories = [
    ...new Set(
      products
        .map(p => p.category)
        .filter(Boolean)
    )
  ].sort((a, b) => String(a).localeCompare(String(b)));

  select.innerHTML =
    '<option value="">Semua Kategori</option>' +
    categories.map(category =>
      `<option value="${esc(category)}">${esc(category)}</option>`
    ).join('');

  if (categories.includes(selected)) {
    select.value = selected;
  }
}


// ==========================================
// PAPAR PRODUK
// ==========================================

function render() {
  const keyword = $('searchProduct').value
    .trim()
    .toLowerCase();

  const category = $('categoryFilter').value;

  const filtered = products.filter(product => {
    const name = String(
      product.name || product.product_name || ''
    ).toLowerCase();

    const matchName = name.includes(keyword);

    const matchCategory =
      !category || product.category === category;

    return matchName && matchCategory;
  });

  if (!filtered.length) {
    $('products').innerHTML =
      '<div class="card">Tiada produk dijumpai.</div>';
    return;
  }

  $('products').innerHTML = filtered.map(product => {
    const id = product.id;
    const name = product.name || product.product_name || 'Produk';
    const price = Number(product.price || 0);
    const stock = Number(product.stock || 0);
    const image = product.image_url || product.image || '';

    const outOfStock = stock <= 0;

    return `
      <div class="product-card">

        ${
          image
            ? `<img src="${esc(image)}"
                    alt="${esc(name)}"
                    onerror="this.style.display='none'">`
            : `<div style="height:170px;background:#f5f5f5;
                         display:flex;align-items:center;
                         justify-content:center">
                 Tiada gambar
               </div>`
        }

        <h3>${esc(name)}</h3>

        <div class="product-price">
          RM ${money(price)}
        </div>

        <div class="product-stock">
          ${
            outOfStock
              ? 'Out of Stock'
              : 'Stok: ' + stock
          }
        </div>

        <button
          data-add="${esc(id)}"
          ${outOfStock ? 'disabled' : ''}
        >
          ${
            outOfStock
              ? 'HABIS STOK'
              : 'TAMBAH KE CART'
          }
        </button>

      </div>
    `;
  }).join('');
}


// ==========================================
// SEARCH & FILTER
// ==========================================

$('searchProduct').addEventListener('input', render);
$('categoryFilter').addEventListener('change', render);


// ==========================================
// TAMBAH KE CART
// ==========================================

function add(id) {
  const product = products.find(
    p => String(p.id) === String(id)
  );

  if (!product) return;

  const stock = Number(product.stock || 0);

  if (stock <= 0) {
    alert('Produk ini kehabisan stok.');
    return;
  }

  if (!cart[id]) {
    cart[id] = {
      product: product,
      quantity: 0
    };
  }

  if (cart[id].quantity >= stock) {
    alert('Kuantiti melebihi stok yang tersedia.');
    return;
  }

  cart[id].quantity++;

  refresh();

  showMessage(
    'storeMessage',
    'Produk berjaya ditambah ke cart.',
    'success'
  );
}


// ==========================================
// UBAH KUANTITI
// ==========================================

function qty(id, value) {
  if (!cart[id]) return;

  const product = cart[id].product;
  const stock = Number(product.stock || 0);

  let quantity = parseInt(value, 10);

  if (!Number.isFinite(quantity) || quantity < 1) {
    delete cart[id];
    refresh();
    return;
  }

  if (quantity > stock) {
    quantity = stock;
    alert('Kuantiti melebihi stok yang tersedia.');
  }

  if (quantity <= 0) {
    delete cart[id];
  } else {
    cart[id].quantity = quantity;
  }

  refresh();
}


// ==========================================
// BUANG PRODUK
// ==========================================

function removeItem(id) {
  delete cart[id];
  refresh();
}


// ==========================================
// PAPAR CART
// ==========================================

function refresh() {
  const entries = Object.entries(cart);

  const count = entries.reduce(
    (sum, [, item]) => sum + item.quantity,
    0
  );

  $('cartCount').textContent = count;

  if (!entries.length) {
    $('cartItems').innerHTML =
      '<p>Cart anda masih kosong.</p>';

    $('cartTotal').textContent = '0.00';
    $('checkoutBtn').disabled = true;
    return;
  }

  $('checkoutBtn').disabled = false;

  let total = 0;

  $('cartItems').innerHTML = entries.map(([id, item]) => {
    const product = item.product;
    const name = product.name || product.product_name || 'Produk';
    const price = Number(product.price || 0);
    const subtotal = price * item.quantity;

    total += subtotal;

    return `
      <div class="cart-row">

        <div>
          <strong>${esc(name)}</strong>
          <br>
          RM ${money(price)} seunit
          <br>
          <small>Subtotal: RM ${money(subtotal)}</small>
        </div>

        <input
          type="number"
          min="1"
          max="${Number(product.stock || 0)}"
          value="${item.quantity}"
          data-qty="${esc(id)}"
        >

        <div>
          RM ${money(subtotal)}
        </div>

        <button
          type="button"
          class="secondary-btn"
          data-remove="${esc(id)}"
        >
          BUANG
        </button>

      </div>
    `;
  }).join('');

  $('cartTotal').textContent = money(total);
}


// ==========================================
// EVENT CART
// ==========================================

$('products').addEventListener('click', event => {
  const button = event.target.closest('[data-add]');
  if (!button) return;

  add(button.dataset.add);
});

$('cartItems').addEventListener('change', event => {
  const input = event.target.closest('[data-qty]');
  if (!input) return;

  qty(input.dataset.qty, input.value);
});

$('cartItems').addEventListener('click', event => {
  const button = event.target.closest('[data-remove]');
  if (!button) return;

  removeItem(button.dataset.remove);
});


// ==========================================
// BUKA CART / KEMBALI STORE
// ==========================================

$('cartBtn').addEventListener('click', showCartPage);
$('closeCartBtn').addEventListener('click', showStorePage);


// ==========================================
// CHECKOUT
// ==========================================

$('checkoutBtn').addEventListener('click', async () => {

  if (!currentUser) {
    alert('Sila log masuk semula.');
    showAuth();
    return;
  }

  const name = $('checkoutName').value.trim();
  const phone = $('checkoutPhone').value.trim();

  const entries = Object.entries(cart);

  if (!entries.length) {
    showMessage(
      'checkoutMessage',
      'Cart anda masih kosong.',
      'error'
    );
    return;
  }

  if (!name || !phone) {
    showMessage(
      'checkoutMessage',
      'Sila lengkapkan nama dan nombor telefon.',
      'error'
    );
    return;
  }

  setButtonLoading(
    'checkoutBtn',
    true,
    'Menyemak stok...'
  );

  let waWindow = null;

  try {

    const { data: latestProducts, error: stockError } = await db
      .from('products')
      .select('*')
      .in('id', entries.map(([id]) => id));

    if (stockError) throw stockError;

    for (const [id, item] of entries) {
      const latest = latestProducts.find(
        p => String(p.id) === String(id)
      );

      if (!latest) {
        throw new Error(
          'Produk ' +
          (item.product.name || item.product.product_name) +
          ' tidak lagi tersedia.'
        );
      }

      if (Number(latest.stock || 0) < item.quantity) {
        throw new Error(
          'Stok tidak mencukupi untuk produk: ' +
          (latest.name || latest.product_name)
        );
      }
    }

    const orderItems = entries.map(([id, item]) => ({
      product_id: id,
      quantity: item.quantity
    }));

    const total = entries.reduce(
      (sum, [, item]) =>
        sum +
        Number(item.product.price || 0) * item.quantity,
      0
    );

    waWindow = window.open('about:blank', '_blank');

    setButtonLoading(
      'checkoutBtn',
      true,
      'Menghantar pesanan...'
    );

    const { data, error } = await db.rpc('kp_checkout', {
      customer_name: name,
      phone: phone,
      items: orderItems
    });

    if (error) throw error;

    let orderNumber = '';

    if (Array.isArray(data) && data.length) {
      orderNumber =
        data[0].order_number ||
        data[0].id ||
        '';
    } else if (data && typeof data === 'object') {
      orderNumber =
        data.order_number ||
        data.id ||
        '';
    }

    let message =
      '*KP STORE ASMSB - PESANAN STAFF*\n\n' +
      '*Nama:* ' + name + '\n' +
      '*Telefon:* ' + phone + '\n';

    if (orderNumber) {
      message += '*No. Pesanan:* ' + orderNumber + '\n';
    }

    message += '\n*Senarai Produk:*\n';

    entries.forEach(([, item], index) => {
      const product = item.product;
      const productName =
        product.name || product.product_name || 'Produk';

      const subtotal =
        Number(product.price || 0) * item.quantity;

      message +=
        (index + 1) + '. ' + productName +
        '\n   Kuantiti: ' + item.quantity +
        '\n   Harga: RM ' + money(subtotal) +
        '\n';
    });

    message +=
      '\n*Jumlah Pesanan: RM ' + money(total) + '*\n\n' +
      'Status: Pending';

    const whatsappUrl =
      'https://wa.me/' +
      WA +
      '?text=' +
      encodeURIComponent(message);

    if (waWindow) {
      waWindow.location.href = whatsappUrl;
    } else {
      window.location.href = whatsappUrl;
    }

    cart = {};
    refresh();

    showMessage(
      'checkoutMessage',
      'Pesanan berjaya dihantar. Sila teruskan melalui WhatsApp.',
      'success'
    );

    await load();

  } catch (error) {

    if (waWindow) {
      waWindow.close();
    }

    showMessage(
      'checkoutMessage',
      'Pesanan tidak berjaya: ' + error.message,
      'error'
    );

  } finally {
    setButtonLoading('checkoutBtn', false);
  }

});
