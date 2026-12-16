/* VIJAYA DATABASE · Arsip: kartu Penyimpanan + status cadangan Google Drive + Riwayat Pembersihan (khusus Admin, paling atas di menu Arsip)
   Hijau < 50% (Aman), kuning 50–85% (Mulai Penuh), merah > 85% (Hampir Penuh). Lewat 50%: bulan terlama di arsip
   boleh dibersihkan (bersihkan.js), hanya bila bulan itu sudah ada di cadangan Drive (server ikut memeriksa). Diambil tiap menu Arsip dibuka & setelah arsip/bersihkan dijalankan. */
'use strict';

      const IKON_ARSIP = {
        awas: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4 2.8 19.5h18.4z"/><path d="M12 10v4.5"/><circle cx="12" cy="17" r=".6" fill="currentColor"/></svg>',
        sapu: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h16"/><path d="M14.5 4.5 9 13"/><path d="M6.5 13h7l1.5 7H5z"/></svg>',
        awanOk: '<svg class="cd-ikon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 9.5a4.5 4.5 0 0 0 0 9z"/><path d="m9.5 13.5 2 2 3.5-3.5"/></svg>',
        awanAwas: '<svg class="cd-ikon" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 18.5h10a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7 9.5a4.5 4.5 0 0 0 0 9z"/><path d="M12 11.5v3"/><circle cx="12" cy="16.6" r=".5" fill="currentColor"/></svg>',
        unduh: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="m7.5 11 4.5 4.5 4.5-4.5"/><path d="M5 19.5h14"/></svg>'
      };
      let infoBersih = null;
      const angkaID = (n, d = 1) => Number(n || 0).toLocaleString('id-ID', { maximumFractionDigits: d });
      // "2026-12-17 03:01:00" (WIB dari server) -> "Rabu, 17 Desember 2026, 03.01 WIB"
      const waktuLengkap = w => { w = String(w || ''); if (!w) return '';
        return ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][new Date(w.slice(0, 10) + 'T00:00:00Z').getUTCDay()] + ', '
          + formatTanggalIndo(w.slice(0, 10)) + ', ' + w.slice(11, 16).replace(':', '.') + ' WIB'; };
      const jamDari = w => new Date(String(w).replace(' ', 'T') + 'Z').getTime();

      // Kotak cadangan Google Drive: hijau = semalam berhasil; kuning = gagal / belum ada / terlambat
      function cadanganHTML(c) {
        if (!c) return '';
        const ok = c.berhasil, akhir = c.terakhir, kotak = (warna, ikon, isi) => `<div class="cd ${warna}">${IKON_ARSIP[ikon]}<div>${isi}</div></div>`;
        const tOk = ok ? ` Cadangan terakhir yang berhasil: ${escapeHTML(waktuLengkap(ok.waktu))}.` : '';
        if (akhir && akhir.status === 'FAILED' && (!ok || akhir.waktu >= ok.waktu)) {
          const lagi = Number(String(akhir.waktu).slice(11, 13)) < 4 ? 'jam 04.00 WIB' : 'malam ini jam 03.00 WIB';
          return kotak('gagal', 'awanAwas', `<b>Cadangan semalam gagal</b> (${escapeHTML(akhir.pesan || 'sebab tidak diketahui')}).<br><span>Dicoba lagi otomatis ${lagi}.${tOk}</span>`);
        }
        if (!ok) return kotak('gagal', 'awanAwas', '<b>Belum ada cadangan Google Drive</b><br><span>Cadangan pertama jalan otomatis malam ini jam 03.00 WIB.</span>');
        if (c.sekarang && jamDari(c.sekarang) - jamDari(ok.waktu) > 30 * 3600e3)
          return kotak('gagal', 'awanAwas', `<b>Cadangan Google Drive terlambat</b><br><span>Sudah lebih dari 1 hari tidak ada cadangan baru.${tOk} Jadwal cadangan mungkin berhenti, hubungi pembuat aplikasi.</span>`);
        return kotak('ok', 'awanOk', `<b>Cadangan Google Drive</b> · tiap malam 03.00 WIB<br><span>Terakhir berhasil: ${escapeHTML(waktuLengkap(ok.waktu))}${ok.jumlah != null ? ' · ' + angkaID(ok.jumlah, 0) + ' baris' : ''}</span>`);
      }

      function renderPenyimpanan(state, d) {
        const el = document.getElementById('arsip-simpan'), rw = document.getElementById('arsip-riwayat-bersih');
        if (!el) return;
        const admin = currentUser && currentUser.role === 'ADMIN / OWNER';
        el.style.display = admin ? 'block' : 'none';
        if (!admin) { if (rw) rw.style.display = 'none'; return; }
        const isi = document.getElementById('arsip-simpan-isi'), lencana = document.getElementById('arsip-simpan-lencana');
        if (state === 'loading') {
          lencana.style.display = 'none';
          isi.innerHTML = '<div class="sk-baris" style="height:22px; width:55%;"></div><div class="sk-baris" style="height:12px;"></div><div class="sk-baris" style="height:70px; margin-bottom:0;"></div>';
          return;
        }
        if (state === 'gagal') {
          lencana.style.display = 'none';
          isi.innerHTML = '<div class="arsip-simpan-ket">Ukuran penyimpanan belum bisa dibaca. Cek sinyal internet.</div>'
            + '<button type="button" class="btn btn-outline btn-sm" style="margin-top:10px;" onclick="loadPenyimpanan()">COBA LAGI</button>';
          return;
        }
        const p = Math.max(0, Math.min(100, Number(d.persen) || 0)), batas = Number(d.batas) || 50;
        const t = p > 85 ? 'merah' : p >= batas ? 'kuning' : 'hijau';
        lencana.className = 'arsip-simpan-lencana ' + t;
        lencana.textContent = { hijau: 'Aman', kuning: 'Mulai Penuh', merah: 'Hampir Penuh' }[t];
        lencana.style.display = 'inline-flex';
        let saran = '';
        if (p >= batas) {
          const diDrive = !d.cadangan || d.cadangan.bulanDiDrive;
          saran = d.bulan
            ? `<div class="arsip-simpan-saran">${IKON_ARSIP.awas}<div>Penyimpanan sudah lewat ${batas}%. Bulan terlama di arsip: <strong>${escapeHTML(d.namaBulan)}</strong> (${angkaID(d.jumlah && d.jumlah.total, 0)} baris). Data ini bisa dibersihkan, file cadangannya terunduh otomatis.</div></div>`
              + `<button type="button" class="btn btn-primary arsip-simpan-btn" id="btn-bersih-buka" onclick="bukaBersihkan()"${diDrive ? '' : ' disabled'}>${IKON_ARSIP.sapu}BERSIHKAN BULAN TERLAMA</button>`
              + (diDrive ? '' : `<div class="arsip-simpan-ket arsip-simpan-kunci">Belum bisa dibersihkan: ${escapeHTML(d.namaBulan)} belum ada di cadangan Google Drive. Tunggu cadangan otomatis malam ini (03.00 WIB), lalu buka menu Arsip lagi.</div>`)
            : `<div class="arsip-simpan-saran">${IKON_ARSIP.awas}<div>Penyimpanan sudah lewat ${batas}%, tapi belum ada data di arsip yang bisa dibersihkan. Arsipkan dulu bulan yang sudah selesai lewat Arsip Bulanan di bawah.</div></div>`;
        }
        isi.innerHTML = `<div class="arsip-simpan-angka"><strong>${escapeHTML(angkaID(d.terpakai / 1048576))} MB</strong> dari ${escapeHTML(angkaID(d.jatah / 1048576, 0))} MB <span>(${escapeHTML(angkaID(p))}%)</span></div>`
          + `<div class="arsip-simpan-bar"><div class="arsip-simpan-isi-bar ${t}" style="width:${Math.max(p, 1)}%;"></div></div>`
          + `<div class="arsip-simpan-ket">Data aktif + arsip di Supabase (paket gratis 500 MB). Saat lewat ${batas}%, bulan terlama di arsip bisa dibersihkan.</div>`
          + `<div class="arsip-simpan-ket">Dirapikan otomatis tiap malam 02.00 WIB${d.rapikanTerakhir ? ' · terakhir: ' + escapeHTML(formatWaktuIndo(d.rapikanTerakhir)) + ' WIB' : ''}.</div>` + cadanganHTML(d.cadangan) + saran;
        renderRiwayatBersih(d.riwayat || []);
      }

      function renderRiwayatBersih(list) {
        const rw = document.getElementById('arsip-riwayat-bersih');
        if (!rw) return;
        rw.style.display = list.length ? 'block' : 'none';
        document.getElementById('arsip-riwayat-isi').innerHTML = list.map(r => {
          const ok = r.status === 'SUCCESS';
          const tgl = waktuLengkap(r.waktu);
          const ket = ok ? `Dicadangkan ${angkaID(r.dicadangkan, 0)} baris · Dihapus ${angkaID(r.jumlah, 0)} baris` : escapeHTML(r.pesan || 'Gagal.');
          return `<div class="arsip-rw"><span class="${ok ? 'arsip-rw-ok' : 'arsip-rw-gagal'}">${ok ? 'Berhasil' : 'Gagal'}</span> · Data ${escapeHTML(r.namaBulan || r.bulan || '')}`
            + `<br><span class="arsip-rw-sub">Oleh ${escapeHTML(r.oleh || '-')} · ${escapeHTML(tgl)}</span><br>${ket}</div>`;
        }).join('');
      }

      function loadPenyimpanan() {
        if (!currentUser || currentUser.role !== 'ADMIN / OWNER') { renderPenyimpanan('sembunyi'); return; }
        if (typeof isCanvasMode !== 'undefined' && isCanvasMode) { renderPenyimpanan('ok', { terpakai: 0, jatah: 524288000, persen: 0, batas: 50, riwayat: [] }); return; }
        renderPenyimpanan('loading');
        runReadAction({
          method: 'apiInfoBersih',
          args: [currentUser],
          failMsg: 'Ukuran penyimpanan belum bisa dibaca.',
          onResult: res => { if (res && res.success) { infoBersih = res; renderPenyimpanan('ok', res); } else renderPenyimpanan('gagal'); },
          onFailure: () => renderPenyimpanan('gagal')
        });
      }
      window.loadPenyimpanan = loadPenyimpanan;
