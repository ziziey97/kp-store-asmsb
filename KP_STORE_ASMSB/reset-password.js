
/* ==========================================
   KP STORE ASMSB
   RESET PASSWORD PAGE
   ========================================== */

const SB_URL =
  'https://njwiojbvkpoufgckpdgm.supabase.co';

const SB_KEY =
  'sb_publishable_YFOZVuOkWdGFepW-fe09zA_HhzVXshn';

const db = window.supabase.createClient(
  SB_URL,
  SB_KEY,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    }
  }
);

const $ = id => document.getElementById(id);

let recoveryVerified = false;


// ==========================================
// MESSAGE
// ==========================================

function showMessage(message, type = 'info') {
  const el = $('message');

  el.textContent = message;
  el.className = 'message ' + type;
}

function showLoading(message) {
  const el = $('loadingMessage');

  el.textContent = message;
  el.style.display = 'block';
}

function hideLoading() {
  $('loadingMessage').style.display = 'none';
}


// ==========================================
// SHOW RESET FORM
// ==========================================

function showResetForm() {
  recoveryVerified = true;

  hideLoading();

  $('resetForm').style.display = 'block';

  showMessage(
    'Pautan berjaya disahkan. Sila masukkan kata laluan baharu.',
    'success'
  );
}


// ==========================================
// VERIFY RECOVERY TOKEN
// ==========================================

async function verifyRecoveryLink() {
  try {
    const url = new URL(window.location.href);

    const hash = url.hash.startsWith('#')
      ? url.hash.substring(1)
      : url.hash;

    const hashParams = new URLSearchParams(hash);
    const queryParams = url.searchParams;

    // Jika Supabase memulangkan error
    const errorCode =
      hashParams.get('error_code') ||
      queryParams.get('error_code');

    const errorDescription =
      hashParams.get('error_description') ||
      queryParams.get('error_description');

    if (errorCode || errorDescription) {
      throw new Error(
        decodeURIComponent(
          String(errorDescription || errorCode)
            .replace(/\+/g, ' ')
        )
      );
    }

    // Format PKCE: ?code=...
    const code = queryParams.get('code');

    if (code) {
      const { data, error } =
        await db.auth.exchangeCodeForSession(code);

      if (error) throw error;

      if (!data.session) {
        throw new Error(
          'Sesi pemulihan tidak berjaya diwujudkan.'
        );
      }

      showResetForm();
      return;
    }

    // Format token hash
    const accessToken =
      hashParams.get('access_token');

    const refreshToken =
      hashParams.get('refresh_token');

    const tokenType =
      hashParams.get('type');

    if (
      accessToken &&
      refreshToken &&
      tokenType === 'recovery'
    ) {
      const { data, error } =
        await db.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken
        });

      if (error) throw error;

      if (!data.session) {
        throw new Error(
          'Sesi pemulihan tidak berjaya diwujudkan.'
        );
      }

      showResetForm();
      return;
    }

    // Semak sesi yang mungkin telah diwujudkan
    const { data, error } =
      await db.auth.getSession();

    if (error) throw error;

    if (data.session) {
      showResetForm();
      return;
    }

    throw new Error(
      'Pautan reset password tidak sah atau telah tamat tempoh. Sila minta pautan reset yang baharu.'
    );

  } catch (error) {
    hideLoading();

    $('resetForm').style.display = 'none';

    showMessage(
      error.message ||
      'Pautan reset password tidak sah.',
      'error'
    );
  }
}


// ==========================================
// SAVE NEW PASSWORD
// ==========================================

$('savePasswordBtn').addEventListener(
  'click',
  async () => {

    if (!recoveryVerified) {
      showMessage(
        'Pautan reset password belum disahkan.',
        'error'
      );
      return;
    }

    const password =
      $('newPassword').value;

    const confirmPassword =
      $('confirmPassword').value;

    if (!password || !confirmPassword) {
      showMessage(
        'Sila lengkapkan kedua-dua ruangan password.',
        'error'
      );
      return;
    }

    if (password.length < 6) {
      showMessage(
        'Kata laluan mesti sekurang-kurangnya 6 aksara.',
        'error'
      );
      return;
    }

    if (password !== confirmPassword) {
      showMessage(
        'Kata laluan tidak sepadan.',
        'error'
      );
      return;
    }

    const button = $('savePasswordBtn');

    button.disabled = true;
    button.textContent = 'SEDANG MENYIMPAN...';

    try {
      const { error } =
        await db.auth.updateUser({
          password: password
        });

      if (error) throw error;

      recoveryVerified = false;

      $('resetForm').style.display = 'none';

      showMessage(
        'Kata laluan berjaya ditukar! Sila log masuk menggunakan kata laluan baharu.',
        'success'
      );

      button.textContent = 'BERJAYA';

      setTimeout(() => {
        window.location.href = 'index.html';
      }, 2500);

    } catch (error) {
      showMessage(
        error.message ||
        'Gagal menyimpan kata laluan baharu.',
        'error'
      );

      button.disabled = false;
      button.textContent = 'SIMPAN PASSWORD';
    }
  }
);


// ==========================================
// INITIALIZE
// ==========================================

verifyRecoveryLink();
