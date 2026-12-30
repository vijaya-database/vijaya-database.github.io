/* VIJAYA DATABASE · INTI: daftar menu & pemuat menu (baru, Tahap 3b)
   Menu (HTML + kode) diambil saat dibuka pertama kali, lalu disimpan. Menu tidak saling panggil langsung: lewat sini.
   Gaya khusus menu (css) ikut dimuat, dan menu baru tampil setelah gayanya siap (tidak ada tampilan polos sesaat).
   Tambah menu baru = 1 baris di DAFTAR_MENU + folder fitur/ + tombol nav & tempat (template) di index.html. */
'use strict';

      const DAFTAR_MENU = {
        // perlu: menu lain yang wajib termuat dulu (Rincian dipakai PB, Assembling, Histori). css: gaya khusus menu (Closing, Akun, Arsip cukup gaya bersama)
        'rincian':       { html: 'fitur/rincian/rincian.html', css: 'fitur/rincian/rincian.css', js: ['fitur/rincian/rincian.js', 'fitur/rincian/rincian_detail.js'] },
        'pindah-barang': { html: 'fitur/pindahbarang/pb.html', css: 'fitur/pindahbarang/pb.css', js: ['fitur/pindahbarang/pb.js', 'fitur/pindahbarang/antrean.js', 'fitur/pindahbarang/cekfisik.js'], perlu: ['rincian'] },
        'assembling':    { html: 'fitur/assembling/as.html', css: 'fitur/assembling/as.css', js: ['fitur/assembling/as.js'], perlu: ['rincian'] },
        'closing':       { html: 'fitur/closing/ck.html', js: ['fitur/closing/ck.js'] },
        'histori':       { html: 'fitur/histori/histori.html', css: 'fitur/histori/histori.css', js: ['fitur/histori/histori.js'], perlu: ['rincian'] },
        'accounts':      { html: 'fitur/akun/akun.html', js: ['fitur/akun/akun.js'] },
        'arsip':         { html: 'fitur/arsip/arsip.html', js: ['fitur/arsip/arsip.js', 'fitur/arsip/arsip_jalan.js', 'fitur/arsip/xlsx_kecil.js', 'fitur/arsip/penyimpanan.js', 'fitur/arsip/telegram.js', 'fitur/arsip/push.js', 'fitur/arsip/bersihkan.js'] }
      };
      const menuKait = {}, menuJanji = {}, menuSelesai = {}, skripTermuat = {};
      let menuAktif = '';

      // Dipanggil file menu: dimuat (sekali), siapkan (tiap login), tampil (tiap dibuka), gambarUlang (data berubah)
      function daftarMenu(nama, kait) { menuKait[nama] = kait; }
      function menuSiap(nama) { return menuSelesai[nama] === true; }

      function menuMuatSkrip(src) {
        if (skripTermuat[src]) return Promise.resolve(); // jangan dua kali (nama di dalamnya akan bentrok)
        return new Promise((ok, gagal) => {
          const s = document.createElement('script');
          s.src = src;
          s.onload = () => { skripTermuat[src] = true; ok(); };
          s.onerror = () => { s.remove(); gagal(new Error(src)); };
          document.body.appendChild(s);
        });
      }

      // Gaya menu: dipasang di <head> setelah gaya bersama; janji selesai saat gayanya sudah terbaca
      function menuMuatGaya(href) {
        if (!href || skripTermuat[href]) return Promise.resolve(); // jangan dua kali (mis. coba lagi setelah gagal)
        return new Promise((ok, gagal) => {
          const l = document.createElement('link');
          l.rel = 'stylesheet'; l.href = href;
          l.onload = () => { skripTermuat[href] = true; ok(); };
          l.onerror = () => { l.remove(); gagal(new Error(href)); };
          document.head.appendChild(l);
        });
      }

      function menuPasangHtml(nama, teks) {
        const i = teks.indexOf('<!-- ===== JENDELA');
        const bagMenu = i < 0 ? teks : teks.slice(0, i);
        const bagJendela = i < 0 ? '' : teks.slice(teks.indexOf('-->', i) + 3);
        const pasang = (sel, html) => {
          const tempat = document.querySelector(sel);
          if (!tempat) return; // sudah terpasang (coba lagi setelah gagal)
          const t = document.createElement('template');
          t.innerHTML = html;
          tempat.replaceWith(t.content);
        };
        pasang(`template[data-tempat="${nama}"]`, bagMenu);
        pasang(`template[data-jendela="${nama}"]`, bagJendela);
        const sec = document.getElementById('sec-' + nama);
        if (sec && menuAktif !== nama) sec.style.display = 'none'; // dimuat di belakang (mis. untuk Rincian): jangan tampil
      }

      function muatMenu(nama) {
        if (menuJanji[nama]) return menuJanji[nama];
        const m = DAFTAR_MENU[nama];
        if (!m) return Promise.reject(new Error('menu tidak dikenal: ' + nama));
        const v = '?v=' + CONFIG.VERSI;
        const janji = Promise.all((m.perlu || []).map(muatMenu))
          .then(() => Promise.all([
            fetch(m.html + v).then(r => { if (!r.ok) throw new Error(m.html + ' ' + r.status); return r.text(); }),
            menuMuatGaya(m.css && m.css + v)
          ]))
          .then(([teks]) => {
            menuPasangHtml(nama, teks);
            return m.js.reduce((q, f) => q.then(() => menuMuatSkrip(f + v)), Promise.resolve());
          })
          .then(() => {
            const k = menuKait[nama] || {};
            if (k.dimuat) k.dimuat();
            if (currentUser && k.siapkan) k.siapkan();
            if (currentUser && k.gambarUlang) k.gambarUlang();
            menuSelesai[nama] = true;
          });
        janji.catch(() => { delete menuJanji[nama]; }); // gagal (sinyal putus): boleh dicoba lagi
        return (menuJanji[nama] = janji);
      }

      // Dipanggil navigateMenu. Hasil: true bila menu tampil, false bila gagal dibuka.
      function menuTampil(nama) {
        menuAktif = nama;
        if (menuSelesai[nama]) {
          menuBayangan(null);
          const k = menuKait[nama];
          if (k && k.tampil) k.tampil();
          return Promise.resolve(true);
        }
        menuBayangan(nama);
        return muatMenu(nama).then(() => (menuAktif === nama ? navigateMenu(nama) : false), () => {
          if (menuAktif === nama) {
            menuBayangan(null);
            showActionError('Menu Gagal Dibuka', 'Menu belum bisa dibuka. Cek sinyal internet, lalu ketuk menunya lagi.');
          }
          return false;
        });
      }

      // Gambar ulang menu yang sudah termuat (tanpa nama = semua). Menu yang belum dimuat akan digambar saat dibuka.
      function menuGambarUlang(...nama) {
        (nama.length ? nama : Object.keys(DAFTAR_MENU)).forEach(n => {
          const k = menuKait[n];
          if (menuSelesai[n] && k && k.gambarUlang) k.gambarUlang();
        });
      }

      // Dipanggil setelah login: tiap menu yang sudah termuat menyiapkan dirinya untuk pengguna ini
      function menuSiapkanSemua() {
        Object.keys(DAFTAR_MENU).forEach(n => {
          const k = menuKait[n];
          if (menuSelesai[n] && k && k.siapkan) k.siapkan();
        });
      }

      // Muat menu di belakang layar lalu lanjutkan (mis. Rincian PB dibuka dari Histori). Kartu loading muncul bila > 0,3 detik.
      function menuPastikan(nama, lanjut) {
        const kartu = setTimeout(() => showActionLoading('Membuka Rincian...', 'Sedang menyiapkan tampilan, mohon tunggu sebentar.'), 300);
        muatMenu(nama).then(() => {
          clearTimeout(kartu);
          const o = document.getElementById('action-notification-overlay'), c = document.getElementById('notif-card-loading');
          if (o.style.display === 'flex' && c.style.display !== 'none') closeActionNotification();
          lanjut();
        }, () => {
          clearTimeout(kartu);
          showActionError('Rincian Gagal Dibuka', 'Tampilan rincian belum bisa dibuka. Cek sinyal internet, lalu coba lagi.');
        });
      }

      /* ===== Bayangan loading: bentuknya meniru susunan kartu asli tiap menu ===== */
      const SK = {
        j: '<div class="card-header"><div class="sk-baris sk-judul"></div></div>',
        d: '<div class="sk-dua"><div class="sk-baris sk-isian"></div><div class="sk-baris sk-isian"></div></div>',
        i: '<div class="sk-baris sk-isian"></div>',
        f: '<div class="sk-baris sk-isian sk-filter"></div>',
        l: '<div class="sk-baris sk-pendek"></div>',
        t: '<div class="sk-baris sk-tombol"></div>',
        tk: '<div class="sk-baris sk-tombol sk-kiri"></div>'
      };
      const skKartu = isi => '<div class="card">' + isi.map(k => k[0] === 'b' ? `<div class="sk-baris" style="height:${k.slice(1)}px"></div>` : SK[k]).join('') + '</div>';
      const SK_ITEM = ['l', 'l', 'l', 'b30', 't'];
      const BAYANGAN = {
        'pindah-barang': staf => staf ? [['j', 'd', 'l', 'b225', 'tk', 'd']] : ['luar', ['f', 'f', 'tk'], { grid: [SK_ITEM, SK_ITEM] }],
        'assembling': staf => staf ? [['j', 'l', 'b260', 'd']] : ['luar', ['f', 'tk'], { grid: [SK_ITEM, SK_ITEM] }],
        'closing': staf => staf ? [['j', 'd', 'i', 'l', 'i', 'b90', 't']] : [['f', 'f', 'tk'], { grid: [['l', 'l', 'l', 'b40', 'l']] }],
        'histori': () => ['luar', ['f', 'f', 'tk'], { grid: [SK_ITEM, SK_ITEM] }],
        'accounts': () => [['j', 'i', 'l', 'l', 'l']],
        'arsip': () => [['j', 'b22', 'b12', 'b70'], ['j', 'l', 'b62', 'b44'], ['j', 'l', 'b60', 'f', 'f', 'tk']]
      };
      function menuBayangan(nama) {
        const el = document.getElementById('menu-bayangan');
        if (!el) return;
        if (!nama || !BAYANGAN[nama]) { el.style.display = 'none'; el.innerHTML = ''; return; }
        el.innerHTML = BAYANGAN[nama](currentUser?.role === 'STAFF').map(p =>
          p === 'luar' ? '<div class="sk-baris sk-luar"></div>'
            : p.grid ? '<div class="cards-grid">' + p.grid.map(skKartu).join('') + '</div>'
            : skKartu(p)).join('');
        el.style.display = 'block';
      }
