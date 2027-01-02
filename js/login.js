/* VIJAYA DATABASE · login (isi lama v_login_kode.html) */
'use strict';

      // "Ingat saya": hanya username yang disimpan di perangkat ini. Password tidak pernah disimpan.
      const REMEMBER_USER_KEY = 'vijaya_remembered_username';
      function loadRememberedUsername() {
        try {
          const saved = window.localStorage.getItem(REMEMBER_USER_KEY);
          if (!saved) return;
          const userEl = document.getElementById('login-user');
          const checkEl = document.getElementById('login-remember');
          if (userEl) userEl.value = saved;
          if (checkEl) checkEl.checked = true;
        } catch (e) {}
      }
      function saveRememberedUsername(username) {
        try {
          const checkEl = document.getElementById('login-remember');
          if (checkEl && checkEl.checked) window.localStorage.setItem(REMEMBER_USER_KEY, username);
          else window.localStorage.removeItem(REMEMBER_USER_KEY);
        } catch (e) {}
      }

      // Setelah logout / sesi habis: username dikosongkan kecuali "Ingat saya" dicentang.
      function clearUsernameUnlessRemembered() {
        const checkEl = document.getElementById('login-remember');
        const userEl = document.getElementById('login-user');
        if (userEl && !(checkEl && checkEl.checked)) userEl.value = '';
      }

      function handleLogin() {
        const u = document.getElementById('login-user').value.trim();
        const p = document.getElementById('login-pass').value.trim();

        if (!u || !p) {
          showActionError("Gagal Masuk", "Username dan password wajib diisi untuk masuk ke database.");
          return;
        }

        if (!lockActionButton('btn-login', '⏳ MEMERIKSA...')) return;
        showActionLoading("Memeriksa akun...", "Sedang memeriksa username dan password.");

        runReadAction({
          method: 'apiLogin',
          args: [u, p],
          failMsg: "Data gagal dimuat atau server tidak merespons. Silakan coba lagi.",
          onResult: res => {
            if (res.success) {
              saveRememberedUsername(u);
              // Tampilkan dulu polaroid Happy + hati berjatuhan, baru masuk aplikasi
              try { closeActionNotification(); } catch (e) {}
              lgPol(0); lgHati();
              setTimeout(() => {
                lgPol(-1);
                onLoginSuccess(res.user);
                const loginDesc = (res.user.role === 'ADMIN / OWNER')
                  ? 'Selamat datang kembali di Database VIJAYA\nAdmin • Semua Cabang'
                  : `Selamat datang kembali di Database VIJAYA\nCabang ${res.user.cabang}`;
                unlockActionButton('btn-login');
                showActionSuccess("Login Berhasil", loginDesc);
              }, 1400);
            } else {
              unlockActionButton('btn-login');
              lgGeleng();
              showActionError("Gagal Masuk", res.message || "Username atau password tidak valid.");
            }
          },
          onFailure: msg => {
            unlockActionButton('btn-login');
            showActionError("Gagal Masuk", msg);
          }
        });
      }

      /* ===== Login page: video taman + polaroid bergerak ===== */
      const LG_ASET = 'https://vijaya-database.github.io/aset-login/';
      function lgVideo(play) {
        const v = document.getElementById('lg-video');
        if (!v) return;
        if (!play) { try { v.pause(); } catch (e) {} return; }
        // Layar tegak (HP atau iPad berdiri) pakai video tegak; layar mendatar pakai video mendatar
        const hp = window.matchMedia('(orientation: portrait)').matches, c = navigator.connection;
        v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
        const pos = LG_ASET + (hp ? 'poster-9x16.jpg' : 'poster-16x9.jpg');
        if (v.dataset.mode !== (hp ? 'hp' : 'pc')) {
          v.dataset.mode = hp ? 'hp' : 'pc';
          v.poster = pos;
          const hemat = !!(c && c.saveData);
          if (!hemat) v.src = LG_ASET + (hp ? 'taman-9x16.mp4' : 'taman-16x9.mp4'); else v.removeAttribute('src');
        }
        if (v.getAttribute('src')) { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
      }
      function lgHati() {
        const pol = document.querySelector('.lg-pol');
        if (!pol) return;
        const r = pol.getBoundingClientRect();
        for (let i = 0; i < 8; i++) {
          const h = document.createElement('div');
          h.className = 'lg-hati'; h.textContent = '♥';
          h.style.left = (r.left + Math.random() * r.width) + 'px';
          h.style.top = (r.top + r.height * 0.3) + 'px';
          h.style.animationDelay = (i * 0.1) + 's';
          document.body.appendChild(h);
          setTimeout(() => h.remove(), 2200);
        }
      }
      function lgGeleng() {
        const q = document.querySelectorAll('.lg-pol')[1];
        if (!q) return; q.classList.remove('geleng'); void q.offsetWidth; q.classList.add('geleng');
        setTimeout(() => q.classList.remove('geleng'), 700);
      }
      function lgPol(i) { document.querySelectorAll('.lg-pol').forEach((x, j) => x.classList.toggle('aktif', j === i)); }
      (function initLoginFx() {
        const go = () => {
          const lv = document.getElementById('login-view'), u = document.getElementById('login-user'), p = document.getElementById('login-pass');
          if (!lv) return;
          if (u) { u.addEventListener('focus', () => lgPol(1)); u.addEventListener('blur', () => lgPol(-1)); }
          if (p) { p.addEventListener('focus', () => lgPol(2)); p.addEventListener('blur', () => lgPol(-1)); }
          const sync = () => lgVideo(lv.style.display !== 'none');
          new MutationObserver(sync).observe(lv, { attributes: true, attributeFilter: ['style'] });
          // iPhone/iPad (mode hemat daya) kadang menahan video: putar saat layar pertama kali disentuh
          const tap = () => { if (lv.style.display !== 'none') lgVideo(true); };
          ['touchstart', 'pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, tap, { passive: true }));
          const v0 = document.getElementById('lg-video');
          if (v0) v0.addEventListener('loadeddata', tap);
          window.addEventListener('resize', () => { if (lv.style.display !== 'none') lgVideo(true); });
          sync();
        };
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
      })();

      function onLoginSuccess(user) {
        currentUser = user;
        sessionLoginTime = Date.now();

        document.getElementById('login-view').style.display = 'none';
        document.getElementById('main-layout').style.display = 'flex';

        document.getElementById('u-display-name').textContent = user.nama;
        document.getElementById('u-display-role').textContent = `${user.role} • ${user.cabang}`;
        document.getElementById('badge-user-branch').textContent = `CABANG: ${user.cabang}`;

        const isAdmin = (user.role === 'ADMIN / OWNER');
        document.getElementById('nav-accounts').style.display = isAdmin ? 'flex' : 'none';
        document.getElementById('nav-arsip').style.display = isAdmin ? 'flex' : 'none';

        setupRoleWorkspaces();
        navigateMenu(ambilMenuNotif() || 'pindah-barang');
        refreshData(true);
      }

      function setupRoleWorkspaces() {
        // Tiap menu menyiapkan dirinya sendiri untuk pengguna ini (form staf / antrean admin); menu yang belum dimuat disiapkan saat dibuka
        menuSiapkanSemua();
      }

      function togglePasswordVisibility() {
        const passInput = document.getElementById('login-pass');
        const eyeIcon = document.getElementById('eye-icon');
        const eyeSlashIcon = document.getElementById('eye-slash-icon');
        if (!passInput) return;

        if (passInput.type === 'password') {
          passInput.type = 'text';
          eyeIcon.style.display = 'none';
          eyeSlashIcon.style.display = 'block';
        } else {
          passInput.type = 'password';
          eyeIcon.style.display = 'block';
          eyeSlashIcon.style.display = 'none';
        }
      }

      window.handleLogin = handleLogin;
      window.togglePasswordVisibility = togglePasswordVisibility;

      // Ketuk notifikasi HP: buka menu terkait (?menu=... saat aplikasi baru dibuka, atau pesan dari sw.js bila sudah terbuka)
      const MENU_NOTIF = ['pindah-barang', 'assembling', 'closing', 'arsip'];
      let menuNotif = new URLSearchParams(location.search).get('menu');
      if (menuNotif) history.replaceState(null, '', location.pathname);
      function ambilMenuNotif() { const m = MENU_NOTIF.includes(menuNotif) ? menuNotif : null; menuNotif = null; return m; }
      if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => {
        const m = e.data && e.data.vdMenu;
        if (!MENU_NOTIF.includes(m)) return;
        if (currentUser && document.getElementById('main-layout').style.display !== 'none') { navigateMenu(m); refreshData('notif'); } else menuNotif = m;
      });
