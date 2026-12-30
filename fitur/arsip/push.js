/* VIJAYA DATABASE · Arsip: kartu "Notifikasi HP" (web push, khusus Admin, di bawah kartu Telegram)
   Server: api_push_info / api_push_daftar / api_push_hapus / api_push_uji (cek Admin di server).
   Kunci publik dibuat sekali oleh fungsi server kirim-push (aksi 'siapkan'). Tidak menyentuh pintu simpan. */
'use strict';

      const PUSH_FN = 'https://hjscculladznbeonkoux.supabase.co/functions/v1/kirim-push';
      const pushBisa = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
      const pushIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const pushTerpasang = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
      const b64ke8 = s => { s = (s + '='.repeat((4 - s.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
      const pushAdmin = () => currentUser && currentUser.role === 'ADMIN / OWNER';
      let pushData = null;

      function renderPush(state, ket) {
        const el = document.getElementById('arsip-push');
        if (!el) return;
        el.style.display = pushAdmin() ? 'block' : 'none';
        if (!pushAdmin()) return;
        const isi = document.getElementById('arsip-push-isi');
        const ikon = s => `<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${s}</svg>`;
        const kotak = (w, judul, k) => `<div class="cd ${w}">${IKON_TG[w === 'ok' ? 'ok' : 'awas']}<div><b>${judul}</b><br><span>${k}</span></div></div>`;
        if (state === 'loading') { isi.innerHTML = '<div class="sk-baris" style="height:62px; margin:12px 0 0;"></div><div class="sk-baris" style="height:44px; margin:10px 0 0;"></div>'; return; }
        if (state === 'gagal') { isi.innerHTML = '<div class="arsip-simpan-ket">Status notifikasi HP belum bisa dibaca. Cek sinyal internet.</div><button type="button" class="btn btn-outline btn-sm" style="margin-top:10px;" onclick="loadPush()">COBA LAGI</button>'; return; }
        if (state === 'ios') { isi.innerHTML = kotak('gagal', 'Pasang aplikasi dulu di iPhone/iPad', 'Buka lewat Safari, ketuk Bagikan, pilih Tambah ke Layar Utama. Buka aplikasi dari ikon itu, lalu kembali ke menu Arsip. Butuh iOS 16.4 atau lebih baru.'); return; }
        if (state === 'tidak') { isi.innerHTML = kotak('gagal', 'Browser ini belum mendukung notifikasi', 'Coba pakai Chrome terbaru (Android/laptop) atau Safari di iPhone yang sudah dipasang ke Layar Utama.'); return; }
        if (state === 'diblok') { isi.innerHTML = kotak('gagal', 'Izin notifikasi ditolak', 'Buka pengaturan browser/HP, izinkan notifikasi untuk aplikasi ini, lalu muat ulang halaman.'); return; }
        const jml = 'Perangkat Admin terdaftar: ' + angkaID(Number((pushData && pushData.jumlah) || 0), 0);
        isi.innerHTML = state === 'aktif'
          ? kotak('ok', 'Perangkat ini: Aktif', escapeHTML(jml)) + `<div style="display:flex; gap:8px; margin-top:12px;">
              <button type="button" class="btn btn-outline arsip-simpan-btn" style="flex:1; margin-top:0;" id="btn-push-uji" onclick="ujiPush()">${ikon('<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>')}UJI KIRIM</button>
              <button type="button" class="btn btn-outline arsip-simpan-btn" style="flex:1; margin-top:0;" id="btn-push-mati" onclick="matikanPush()">${ikon('<path d="M6 6l12 12M18 6 6 18"/>')}MATIKAN</button></div>`
          : kotak('gagal', 'Perangkat ini: Belum aktif', escapeHTML(jml) + (ket ? '. ' + escapeHTML(ket) : ''))
            + `<button type="button" class="btn btn-primary arsip-simpan-btn" id="btn-push-nyala" onclick="nyalakanPush()">${ikon('<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>')}NYALAKAN NOTIFIKASI</button>`;
      }

      async function pushLangganan() {
        const reg = await navigator.serviceWorker.ready;
        return reg.pushManager.getSubscription();
      }

      function loadPush() {
        if (!pushAdmin()) { renderPush('sembunyi'); return; }
        if (!pushBisa()) { renderPush(pushIos() && !pushTerpasang() ? 'ios' : 'tidak'); return; }
        if (Notification.permission === 'denied') { renderPush('diblok'); return; }
        renderPush('loading');
        runReadAction({
          method: 'apiPushInfo', args: [currentUser], failMsg: 'Status notifikasi HP belum bisa dibaca.',
          onResult: async res => {
            if (!res || !res.success) { renderPush('gagal'); return; }
            pushData = res;
            let sub = null; try { sub = await pushLangganan(); } catch (e) {}
            renderPush(sub && (res.endpoints || []).includes(sub.endpoint) && Notification.permission === 'granted' ? 'aktif' : 'belum');
          },
          onFailure: () => renderPush('gagal')
        });
      }

      async function pushKunci() {
        if (pushData && pushData.kunciPublik) return pushData.kunciPublik;
        const r = await fetch(PUSH_FN, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aksi: 'siapkan', tiket: currentUser.ticket }) });
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d.kunciPublik) throw new Error('kunci');
        return d.kunciPublik;
      }

      async function nyalakanPush() {
        if (!lockActionButton('btn-push-nyala', 'MENYALAKAN...')) return;
        showActionLoading('Menyalakan notifikasi...', 'Sedang meminta izin notifikasi dan mendaftarkan perangkat ini.');
        const gagal = (j, m) => { unlockActionButton('btn-push-nyala'); showActionError(j, m); loadPush(); };
        try {
          const izin = await Notification.requestPermission();
          if (izin !== 'granted') return gagal('Izin Belum Diberikan', 'Notifikasi tidak diizinkan. Tekan NYALAKAN NOTIFIKASI lagi lalu pilih Izinkan.');
          let kunci; try { kunci = await pushKunci(); } catch (e) { return gagal('Belum Bisa Dinyalakan', 'Fungsi server notifikasi belum siap. Hubungi pembuat aplikasi.'); }
          const reg = await navigator.serviceWorker.ready;
          let sub = await reg.pushManager.getSubscription();
          if (sub && pushData && pushData.kunciPublik && sub.options && sub.options.applicationServerKey) {
            const lama = btoa(String.fromCharCode(...new Uint8Array(sub.options.applicationServerKey))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
            if (lama !== kunci.replace(/=+$/, '')) { await sub.unsubscribe(); sub = null; }
          }
          if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ke8(kunci) });
          const isi = sub.toJSON(); isi.perangkat = (navigator.userAgentData && navigator.userAgentData.platform) || (pushIos() ? 'iPhone/iPad' : navigator.platform || '');
          runReadAction({
            method: 'apiPushDaftar', args: [currentUser, isi], failMsg: 'Belum ada jawaban dari server. Muat ulang menu Arsip untuk cek statusnya.',
            onResult: res => { unlockActionButton('btn-push-nyala'); loadPush();
              if (res && res.success) showActionSuccess('Notifikasi HP Aktif', res.message + ' Tekan UJI KIRIM untuk mencoba.');
              else showActionError('Belum Bisa Dinyalakan', (res && res.message) || 'Coba lagi sebentar.'); },
            onFailure: m => gagal('Hasil Belum Pasti', m)
          });
        } catch (e) { gagal('Belum Bisa Dinyalakan', 'Perangkat ini menolak pendaftaran notifikasi. Muat ulang halaman lalu coba lagi.'); }
      }

      async function matikanPush() {
        if (!lockActionButton('btn-push-mati', 'MEMATIKAN...')) return;
        showActionLoading('Mematikan notifikasi...', 'Sedang menghapus perangkat ini dari daftar penerima.');
        let sub = null; try { sub = await pushLangganan(); } catch (e) {}
        if (!sub) { unlockActionButton('btn-push-mati'); loadPush(); showActionSuccess('Sudah Mati', 'Perangkat ini tidak menerima notifikasi HP.'); return; }
        runReadAction({
          method: 'apiPushHapus', args: [currentUser, sub.endpoint], failMsg: 'Belum ada jawaban dari server. Coba lagi.',
          onResult: async res => {
            if (res && res.success) { try { await sub.unsubscribe(); } catch (e) {} showActionSuccess('Notifikasi HP Dimatikan', res.message); }
            else showActionError('Belum Bisa Dimatikan', (res && res.message) || 'Coba lagi sebentar.');
            unlockActionButton('btn-push-mati'); loadPush();
          },
          onFailure: m => { unlockActionButton('btn-push-mati'); showActionError('Hasil Belum Pasti', m); loadPush(); }
        });
      }

      function ujiPush() {
        if (!lockActionButton('btn-push-uji', 'MENGIRIM...')) return;
        showActionLoading('Mengirim notifikasi uji...', 'Sedang mengirim satu notifikasi uji ke perangkat Anda.');
        runReadAction({
          method: 'apiPushUji', args: [currentUser], failMsg: 'Belum ada jawaban dari server. Kalau notifikasi uji sudah muncul, berarti sudah jalan.',
          onResult: res => { unlockActionButton('btn-push-uji');
            if (res && res.success) showActionSuccess('Notifikasi Uji Dikirim', res.message);
            else showActionError(res && res.code === 'TUNGGU' ? 'Tunggu Sebentar' : 'Belum Terkirim', (res && res.message) || 'Coba lagi sebentar.'); },
          onFailure: m => { unlockActionButton('btn-push-uji'); showActionError('Hasil Belum Pasti', m); }
        });
      }
      window.loadPush = loadPush; window.nyalakanPush = nyalakanPush; window.matikanPush = matikanPush; window.ujiPush = ujiPush;
