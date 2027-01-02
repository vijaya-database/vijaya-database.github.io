/* VIJAYA DATABASE · INTI: data bersama, kotak notifikasi Ippo, pilihan cabang (isi lama Inti.html) */
'use strict';

      var runtimeModeAttr = document.body.getAttribute('data-runtime-mode');
      var isProduction = (runtimeModeAttr === 'production');
      var isCanvasMode = !isProduction;

      function escapeHTML(str) {
        if (str === null || str === undefined) return '';
        return String(str)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#039;');
      }

      const BRANCHES = ['RENI', 'SERUA', 'PONTIR', 'CURUG', 'VILPAM'];
      let currentUser = null;
      let adminLocalChecklist = {};
      let staffStagedInspection = {};
      let activeDetailTxId = null;

      // History pagination state
      let historiLimit = 50;

      // History & Archive manual tracking
      let historiDateManuallyChanged = false;
      let lastRecordedDateStr = "";
      let appData = {
        pindahBarang: [],
        assembling: [],
        closing: []
      };
      // Data arsip yang sudah pernah dibuka di Histori (disimpan sementara di HP/laptop ini).
      // Otomatis dibuang bila server melaporkan ada proses arsip baru (arsipVer berubah).
      const ARSIP_KEY = { pb: 'pindahBarang', as: 'assembling', ck: 'closing' };
      let arsipStore = { ver: null, sampai: '9999-12-31', pb: {}, as: {}, ck: {}, ranges: { pb: [], as: [], ck: [] }, loading: {} };
      function resetArsipStore(ver, sampai) {
        arsipStore = { ver: ver, sampai: sampai || '9999-12-31', pb: {}, as: {}, ck: {}, ranges: { pb: [], as: [], ck: [] }, loading: {} };
      }
      function sortWaktuDesc(list) {
        return list.sort((a, b) => String(b.waktu || '').localeCompare(String(a.waktu || '')) || String(b.id || '').localeCompare(String(a.id || '')));
      }
      // Gabungkan data aktif + arsip yang sudah dimuat (data aktif menang bila ID sama)
      function mergeArsipInto(jenis) {
        const k = ARSIP_KEY[jenis], extra = Object.values(arsipStore[jenis] || {});
        if (!extra.length) return;
        const ids = saIdSet(appData[k]);
        const add = extra.filter(x => !ids[x.id]);
        if (add.length) appData[k] = sortWaktuDesc((appData[k] || []).concat(add));
      }
      function arsipCovered(jenis, a, b) {
        return (arsipStore.ranges[jenis] || []).some(r => r[0] <= a && r[1] >= b);
      }
      // Dipanggil Histori: ambil arsip hanya bila tanggal yang dipilih sudah masuk arsip dan belum pernah dimuat.
      // Mengembalikan true bila sedang memuat (Histori akan digambar ulang setelah selesai).
      // Batas data lama: tanggal terakhir arsip, atau sehari sebelum batas data aktif yang dikirim server (mana yang lebih akhir)
      let aktifDari = '';
      function batasDataLama() {
        let h = '';
        if (aktifDari) { const d = new Date(aktifDari + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); h = d.toISOString().slice(0, 10); }
        return h > arsipStore.sampai ? h : arsipStore.sampai;
      }
      function getJakartaTodayStr() {
        const d = new Date();
        const utc = d.getTime() + (d.getTimezoneOffset() * 60000);
        const jakartaDate = new Date(utc + (3600000 * 7));
        return jakartaDate.toISOString().slice(0, 10);
      }

      window.addEventListener('DOMContentLoaded', () => {
        loadRememberedUsername();

        const todayStr = getJakartaTodayStr();
        lastRecordedDateStr = todayStr;

        // Isian tanggal tiap menu diisi menu itu sendiri saat pertama dimuat (lihat daftarMenu di file menu)

        resetIdleTimer();
        ['mousemove', 'keydown', 'touchstart'].forEach(ev => window.addEventListener(ev, () => resetIdleTimer(), { passive: true }));

        ['login-user', 'login-pass'].forEach(id => {
          const inputEl = document.getElementById(id);
          if (inputEl) {
            inputEl.addEventListener('keydown', (e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleLogin();
              }
            });
          }
        });

        window.addEventListener('wheel', (e) => {
          if (document.activeElement && document.activeElement.type === 'number') {
            document.activeElement.blur();
          }
        }, { passive: true });

      });

      let notifSuccessCallback = null;
      let notifErrorCallback = null;

      /* ===== Ippo di kotak notifikasi ===== */
      const IPPO_ASET = 'https://vijaya-database.github.io/aset-login/';
      function ippoMuat(clip) {
        document.querySelectorAll('video[data-clip="' + clip + '"]').forEach(v => {
          if (v.getAttribute('src')) return;
          v.muted = true; v.playsInline = true;
          v.addEventListener('loadeddata', () => v.classList.add('siap'), { once: true });
          v.preload = 'auto'; v.src = IPPO_ASET + clip;
        });
      }
      function ippoTampil(cardId) {
        document.querySelectorAll('.ippo-face video').forEach(v => {
          const aktif = cardId !== '-' && !!v.closest('#' + cardId);
          if (aktif) { ippoMuat(v.dataset.clip); try { v.currentTime = 0; } catch (e) {} const p = v.play(); if (p && p.catch) p.catch(() => {}); }
          else { try { v.pause(); } catch (e) {} }
        });
      }
      function ippoHati() {
        const card = document.getElementById('notif-card-success');
        for (let i = 0; i < 9; i++) {
          const h = document.createElement('div');
          h.className = 'notif-hati'; h.textContent = '♥';
          h.style.left = (8 + Math.random() * 84) + '%';
          h.style.animationDelay = (i * 0.12) + 's';
          card.appendChild(h); setTimeout(() => h.remove(), 2800);
        }
      }
      // Klip menunggu diunduh sejak awal; klip senang & bingung menyusul setelah halaman selesai dimuat
      (function () {
        const go = () => { ippoMuat('ippo-tunggu.mp4'); setTimeout(() => { ippoMuat('ippo-senang.mp4'); ippoMuat('ippo-bingung.mp4'); }, 4000); };
        if (document.readyState === 'complete') go(); else window.addEventListener('load', go);
      })();

      function showActionLoading(title, desc) {
        const overlay = document.getElementById('action-notification-overlay');
        document.getElementById('notif-card-loading').style.display = 'flex';
        document.getElementById('notif-card-success').style.display = 'none';
        document.getElementById('notif-card-error').style.display = 'none';

        document.getElementById('notif-loading-title').textContent = title || 'Sedang diproses...';
        document.getElementById('notif-loading-desc').textContent = desc || 'Mohon tunggu sebentar, jangan tutup halaman ini.';
        overlay.style.display = 'flex';
        ippoTampil('notif-card-loading');
      }

      let saNotifNote = '';
      function saMakeNote(res) {
        const st = res && res.notifStatus;
        if (st === 'SENDING') return '<br><small>Pemberitahuan ke admin menyusul sebentar lagi.</small>';
        if (st === 'SENT') return '<br><small>✅ Admin sudah diberi tahu lewat Telegram.</small>';
        if (st === 'FAILED') return '<br><b>⚠️ Data tersimpan, tapi pemberitahuan Telegram ke admin GAGAL. Kabari admin langsung.</b>';
        if (st === 'SKIPPED') return '<br><b>⚠️ Data tersimpan, tapi Telegram admin belum aktif. Kabari admin langsung.</b>';
        return '';
      }
      function showActionSuccess(title, desc, onContinue) {
        const note = saNotifNote; saNotifNote = '';
        notifSuccessCallback = onContinue || null;
        const overlay = document.getElementById('action-notification-overlay');
        document.getElementById('notif-card-loading').style.display = 'none';
        document.getElementById('notif-card-success').style.display = 'flex';
        document.getElementById('notif-card-error').style.display = 'none';

        document.getElementById('notif-success-title').textContent = title || 'Berhasil';
        document.getElementById('notif-success-desc').innerHTML = escapeHTML(desc || 'Data sudah tersimpan.').replace(/\n/g, '<br>') + note;
        overlay.style.display = 'flex';
        ippoTampil('notif-card-success'); ippoHati();
      }

      function showActionError(title, desc, onTryAgain) {
        notifErrorCallback = onTryAgain || null;
        const overlay = document.getElementById('action-notification-overlay');
        document.getElementById('notif-card-loading').style.display = 'none';
        document.getElementById('notif-card-success').style.display = 'none';
        document.getElementById('notif-card-error').style.display = 'flex';

        document.getElementById('notif-error-title').textContent = title || 'Gagal';
        document.getElementById('notif-error-desc').textContent = desc || 'Terjadi masalah. Data belum tentu tersimpan, cek Histori sebelum input ulang.';
        overlay.style.display = 'flex';
        ippoTampil('notif-card-error');
      }

      function closeActionNotification() {
        const overlay = document.getElementById('action-notification-overlay');
        overlay.style.display = 'none';
        ippoTampil('-');

        if (notifSuccessCallback) {
          const fn = notifSuccessCallback;
          notifSuccessCallback = null;
          fn();
        }
        if (notifErrorCallback) {
          const fn = notifErrorCallback;
          notifErrorCallback = null;
          fn();
        }
      }

      // ids: daftar isian milik menu yang baru dimuat (menu lain tidak ikut diisi ulang)
      function populateBranchDropdowns(ids) {
        (ids || ['pb-tujuan', 'pb-filter-asal', 'pb-filter-tujuan', 'as-filter-cabang', 'ck-filter-cabang', 'u-modal-cabang']).forEach(id => {
          const el = document.getElementById(id);
          if (!el) return;
          el.innerHTML = id.includes('filter') ? '<option value="">SEMUA CABANG</option>' : '';
          BRANCHES.forEach(b => {
            const opt = document.createElement('option');
            opt.value = b;
            opt.textContent = b;
            el.appendChild(opt);
          });
        });
      }

      window.closeActionNotification = closeActionNotification;
