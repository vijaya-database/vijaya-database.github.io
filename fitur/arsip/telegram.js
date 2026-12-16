/* VIJAYA DATABASE · Arsip: kartu "Notifikasi Telegram" (khusus Admin, di bawah kartu Penyimpanan)
   Isi: jumlah pesan hari ini dari kiriman toko (terkirim / gagal) + tombol UJI KIRIM PESAN.
   Server: api_info_telegram (baca saja), api_uji_telegram (1 pesan uji, maks 1x per menit, cek Admin di server).
   Tidak menyentuh pintu simpan. Diambil tiap menu Arsip dibuka & setelah tombol uji ditekan. */
'use strict';

      const IKON_TG = {
        ok: '<svg class="cd-ikon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="m8.5 12.2 2.4 2.4 4.6-4.8"/></svg>',
        awas: '<svg class="cd-ikon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 2.8 19.5h18.4z"/><path d="M12 10v4.2"/><circle cx="12" cy="16.8" r=".5" fill="currentColor"/></svg>'
      };
      // "2026-12-16 20:41:00" -> "16 Desember 2026, 20.41 WIB"
      const tgWaktu = w => (w = String(w || '')) ? formatTanggalIndo(w.slice(0, 10)) + ', ' + w.slice(11, 16).replace(':', '.') + ' WIB' : '';

      function renderTelegram(state, d) {
        const el = document.getElementById('arsip-tg');
        if (!el) return;
        const admin = currentUser && currentUser.role === 'ADMIN / OWNER';
        el.style.display = admin ? 'block' : 'none';
        if (!admin) return;
        const isi = document.getElementById('arsip-tg-isi');
        if (state === 'loading') { isi.innerHTML = '<div class="sk-baris" style="height:62px; margin:12px 0 0;"></div>'; return; }
        if (state === 'gagal') {
          isi.innerHTML = '<div class="arsip-simpan-ket">Status pesan Telegram belum bisa dibaca. Cek sinyal internet.</div>'
            + '<button type="button" class="btn btn-outline btn-sm" style="margin-top:10px;" onclick="loadTelegram()">COBA LAGI</button>';
          return;
        }
        const kotak = (warna, ikon, judul, ket) => `<div class="cd ${warna}">${IKON_TG[ikon]}<div><b>${judul}</b><br><span>${ket}</span></div></div>`;
        const akhir = d.terakhirKirim ? 'Pesan terakhir: ' + escapeHTML(tgWaktu(d.terakhirKirim)) : 'Belum ada pesan dalam 7 hari terakhir';
        const jml = Number(d.terkirim || 0), gagal = Number(d.gagal || 0), lewat = Number(d.dilewati || 0);
        isi.innerHTML = gagal > 0
          ? kotak('gagal', 'awas', `${gagal} pesan gagal terkirim hari ini`,
              `Data toko tetap aman tersimpan, hanya pesannya yang tidak masuk ke Telegram. Gagal terakhir: ${escapeHTML(tgWaktu(d.gagalTerakhir))}. Tekan UJI KIRIM PESAN untuk mengecek sambungan.`)
          : lewat > 0
          ? kotak('gagal', 'awas', `${lewat} pesan tidak dikirim hari ini`, 'Kunci Telegram belum diisi di Supabase. Tekan UJI KIRIM PESAN untuk mengecek, lalu hubungi pembuat aplikasi.')
          : kotak('ok', 'ok', jml > 0 ? 'Semua pesan hari ini terkirim' : 'Belum ada pesan hari ini', `${akhir}${jml > 0 ? ' · hari ini ' + angkaID(jml, 0) + ' pesan' : ''}`);
      }

      function loadTelegram() {
        if (!currentUser || currentUser.role !== 'ADMIN / OWNER') { renderTelegram('sembunyi'); return; }
        renderTelegram('loading');
        runReadAction({
          method: 'apiInfoTelegram',
          args: [currentUser],
          failMsg: 'Status pesan Telegram belum bisa dibaca.',
          onResult: res => res && res.success ? renderTelegram('ok', res) : renderTelegram('gagal'),
          onFailure: () => renderTelegram('gagal')
        });
      }

      function ujiTelegram() {
        if (!lockActionButton('btn-uji-tg', 'MENGIRIM...')) return;
        showActionLoading('Mengirim pesan uji...', 'Sedang mengirim pesan uji ke grup Telegram Admin.');
        const selesai = () => { unlockActionButton('btn-uji-tg'); loadTelegram(); };
        runReadAction({
          method: 'apiUjiTelegram',
          args: [currentUser],
          failMsg: 'Belum ada jawaban dari server. Cek grup Telegram dulu: kalau pesan uji sudah masuk, berarti sudah tersambung. Kalau belum, coba lagi 1 menit lagi.',
          onResult: res => {
            selesai();
            if (res && res.success) showActionSuccess('Pesan Uji Terkirim', res.message);
            else showActionError(res && res.code === 'TUNGGU' ? 'Tunggu Sebentar' : 'Pesan Uji Belum Terkirim', (res && res.message) || 'Pesan uji belum terkirim. Coba lagi 1 menit lagi.');
          },
          onFailure: msg => { selesai(); showActionError('Pesan Uji Belum Pasti', msg); }
        });
      }
      window.loadTelegram = loadTelegram;
      window.ujiTelegram = ujiTelegram;
