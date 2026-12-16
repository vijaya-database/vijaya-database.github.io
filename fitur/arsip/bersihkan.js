/* VIJAYA DATABASE · Arsip: Bersihkan bulan terlama (khusus Admin, saat penyimpanan >= 50%)
   Alur: konfirmasi (jumlah per jenis) -> ambil isi bulan -> buat & unduh file Excel otomatis -> server menghapus
   HANYA bila jumlah baris di file = jumlah data -> hasil + riwayat. Gagal di perangkat tetap dicatat di riwayat. */
'use strict';

      let bersihBulan = null;

      function bukaBersihkan() {
        const d = infoBersih;
        if (!d || !d.bulan || !d.jumlah) { showActionError('Belum Bisa Dibersihkan', 'Data bulan terlama belum terbaca. Buka ulang menu Arsip.'); return; }
        bersihBulan = { bulan: d.bulan, nama: d.namaBulan, total: Number(d.jumlah.total) || 0 };
        document.getElementById('bersih-judul').textContent = 'Bersihkan Data ' + d.namaBulan + '?';
        const j = d.jumlah;
        document.getElementById('bersih-tabel').innerHTML = [['Pindah Barang + rinciannya', j.pindahBarang], ['Assembling + rinciannya', j.assembling],
          ['Closing Kasir + pengeluaran', j.closing]].map(([k, v]) => `<tr><td>${k}</td><td>${angkaID(v, 0)}</td></tr>`).join('')
          + `<tr><th>Total</th><th>${angkaID(j.total, 0)}</th></tr>`;
        document.getElementById('bersih-namafile').textContent = namaFileBersih(d.bulan);
        openModal('modal-bersih');
      }

      const namaFileBersih = b => 'Cadangan_Vijaya_' + b + '.xlsx';

      function catatBersihGagal(alasan) {
        try { google.script.run.withSuccessHandler(() => loadPenyimpanan()).withFailureHandler(() => {}).apiCatatBersihGagal(currentUser, bersihBulan.bulan, alasan, saNewActionId('BRSG')); } catch (e) {}
      }

      function gagalBersih(judul, pesan, catat) {
        unlockActionButton('btn-bersih-jalan');
        if (catat) catatBersihGagal(catat);
        showActionError(judul, pesan, () => loadPenyimpanan());
      }

      function jalankanBersih() {
        if (!bersihBulan) return;
        closeModal('modal-bersih');
        if (!lockActionButton('btn-bersih-jalan', 'MEMPROSES...')) return;
        const { bulan, nama } = bersihBulan, file = namaFileBersih(bulan);
        showActionLoading('Menyiapkan cadangan...', `Mengambil data ${nama} untuk file cadangan. Jangan tutup halaman.`);
        runReadAction({
          method: 'apiCadanganBulan',
          args: [currentUser, bulan],
          failMsg: 'Data cadangan belum bisa diambil.',
          onResult: res => {
            if (!res || !res.success) return gagalBersih('Data Belum Dibersihkan', (res && res.message) || 'Data cadangan belum bisa diambil.', null);
            let hasil;
            try {
              const urut = ['Pindah Barang', 'Detail Pindah', 'Penerimaan', 'Assembling', 'Detail Assembling', 'Closing', 'Detail Closing'];
              const kolom = res.kolom || {};
              const rapikan = (k, rows) => kolom[k] ? rows.map(r => Object.fromEntries(kolom[k].map(c => [c, r[c]]))) : rows;
              hasil = buatXlsx(Object.fromEntries(urut.filter(k => res.tabel[k]).map(k => [k, rapikan(k, res.tabel[k])])));
              if (hasil.baris !== Number(res.jumlah.total)) throw new Error('jumlah');
              unduhBlob(hasil.blob, file);
            } catch (e) {
              return gagalBersih('File Cadangan Gagal Dibuat', 'File cadangan tidak bisa dibuat di perangkat ini, jadi tidak ada data yang dihapus. Coba lagi, atau pakai laptop.', 'File cadangan gagal dibuat di perangkat.');
            }
            showActionLoading('Menghapus data ' + nama + '...', `File ${file} sudah terunduh (${angkaID(hasil.baris, 0)} baris). Sedang menghapus data dari arsip.`);
            runServerAction({
              key: 'BERSIH|' + bulan,
              prefix: 'BRS',
              method: 'apiBersihkanBulan',
              title: 'Menghapus data ' + nama + '...',
              defaultFail: 'Data belum dibersihkan. File cadangan tetap tersimpan di perangkat.',
              buildArgs: aid => [currentUser, bulan, String(hasil.baris), aid],
              verifyFetch: { method: 'apiInfoBersih', args: [currentUser] },
              verifyRaw: true,
              verify: r => {
                // Selesai bila bulan itu sudah tidak ada lagi di arsip
                if (r && r.success) return r.bulan !== bulan ? { verified: true } : null;
                throw new Error('unverifiable');
              },
              onSuccess: r => {
                unlockActionButton('btn-bersih-jalan');
                const hapus = r && r.jumlahHapus != null ? r.jumlahHapus : hasil.baris;
                showActionSuccess('Data Berhasil Dibersihkan',
                  `File ${file} sudah terunduh.\nDicadangkan ${angkaID(hasil.baris, 0)} baris, dihapus ${angkaID(hapus, 0)} baris.\nGagal: 0\nAngka penyimpanan turun setelah dirapikan otomatis malam ini (02.00 WIB).`,
                  () => { loadPenyimpanan(); loadArsipInfo(); });
              },
              onFailure: info => {
                unlockActionButton('btn-bersih-jalan');
                showActionError('Data Belum Dibersihkan', (info && info.message) || 'Data belum dibersihkan.', () => loadPenyimpanan());
              }
            });
          },
          onFailure: () => gagalBersih('Data Belum Dibersihkan', 'Data cadangan belum bisa diambil. Cek sinyal internet, lalu coba lagi. Tidak ada data yang dihapus.', 'Data cadangan tidak terambil (sinyal putus).')
        });
      }
      window.bukaBersihkan = bukaBersihkan;
      window.jalankanBersih = jalankanBersih;
