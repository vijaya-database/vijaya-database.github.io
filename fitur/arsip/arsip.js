/* VIJAYA DATABASE · Arsip Bulanan: info, cek kelayakan (isi lama v_arsip_kode.html) */
'use strict';

      let currentArsipEligibility = null;
      let currentArsipPreview = null;

      /* ================= LOGIKA FITUR ARSIP BULANAN (ADMIN / OWNER) ================= */
      // ===== Info arsip terakhir + batas tanggal arsip =====
      var arsipInfo = null;
      var arsipFilterTouched = false;
      var NAMA_BULAN_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

      function addDaysStr(dateStr, n) {
        const p = String(dateStr || '').split('-');
        if (p.length !== 3) return '';
        const d = new Date(Date.UTC(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10)));
        if (isNaN(d.getTime())) return '';
        d.setUTCDate(d.getUTCDate() + n);
        return d.toISOString().slice(0, 10);
      }

      function formatTanggalIndo(dateStr) {
        const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dateStr || ''));
        if (!m) return '';
        return parseInt(m[3], 10) + ' ' + NAMA_BULAN_ID[parseInt(m[2], 10) - 1] + ' ' + m[1];
      }

      function formatWaktuIndo(stamp) {
        const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/.exec(String(stamp || ''));
        return m ? formatTanggalIndo(m[1]) + ', ' + m[2] : '';
      }

      // DARI = tanggal data aktif tertua (atau sehari setelah tanggal terarsip bila data aktif kosong).
      // SAMPAI = kemarin (minimal sama dengan DARI). min = batas terawal yang boleh dipilih.
      function computeArsipDefaults(info, todayStr) {
        const aktifTertua = info && info.aktifTertua ? info.aktifTertua : '';
        const arsipTerbaru = info && info.arsipTerbaru ? info.arsipTerbaru : '';
        const base = aktifTertua || (arsipTerbaru ? addDaysStr(arsipTerbaru, 1) : '');
        if (!base) return { dari: todayStr.slice(0, 7) + '-01', sampai: todayStr, min: '' };
        const kemarin = addDaysStr(todayStr, -1);
        return { dari: base, sampai: (kemarin >= base ? kemarin : base), min: base };
      }

      function applyArsipDefaults(forceValues) {
        const f = document.getElementById('arsip-filter-from');
        const t = document.getElementById('arsip-filter-to');
        if (!f || !t) return;
        const d = computeArsipDefaults(arsipInfo, getJakartaTodayStr());
        f.min = d.min || '';
        t.min = d.min || '';
        if (forceValues || !f.value || (d.min && f.value < d.min)) f.value = d.dari;
        if (forceValues || !t.value || (d.min && t.value < d.min)) t.value = d.sampai;
      }

      function arsipRangeError(dari, sampai) {
        if (!arsipInfo) return '';
        const min = computeArsipDefaults(arsipInfo, getJakartaTodayStr()).min;
        if (!min) return '';
        if (dari < min || sampai < min) {
          return 'Tanggal sebelum ' + formatTanggalIndo(min) + ' tidak bisa dipilih: sudah diarsipkan atau tidak ada data aktif.';
        }
        return '';
      }

      function renderArsipInfoBox(state) {
        const box = document.getElementById('arsip-last-info');
        if (!box) return;
        box.style.display = 'block';
        if (state === 'loading') {
          box.innerHTML = '<span style="color:var(--text-muted); font-weight:600;">⏳ Memeriksa arsip terakhir...</span>';
          return;
        }
        if (state === 'gagal' || !arsipInfo) {
          box.innerHTML = '<span style="color:var(--text-muted); font-weight:600;">Info arsip terakhir belum bisa dibaca. Pemilihan tanggal dan arsip tetap bisa dipakai.</span>';
          return;
        }
        const i = arsipInfo;
        const lines = [];
        if (!i.arsipDibaca) {
          lines.push('⚠️ File arsip tidak bisa dibaca saat ini.');
        } else if (i.arsipTerbaru) {
          lines.push('Data terarsip sampai: <strong>' + escapeHTML(formatTanggalIndo(i.arsipTerbaru)) + '</strong>');
        } else {
          lines.push('Belum ada data di arsip.');
        }
        if (i.terakhirDijalankan && i.terakhirDijalankan.sampai) {
          const r = i.terakhirDijalankan;
          let s = 'Terakhir dijalankan: periode ' + escapeHTML(formatTanggalIndo(r.dari)) + ' s/d ' + escapeHTML(formatTanggalIndo(r.sampai));
          const w = formatWaktuIndo(r.waktu);
          if (w) s += ' (pada ' + escapeHTML(w) + (r.oleh ? ', oleh ' + escapeHTML(r.oleh) : '') + ')';
          lines.push(s);
        }
        if (i.aktifTertua) {
          lines.push('Data aktif paling awal yang belum diarsip: <strong>' + escapeHTML(formatTanggalIndo(i.aktifTertua)) + '</strong>');
          if (i.arsipTerbaru && i.aktifTertua <= i.arsipTerbaru) {
            lines.push('⚠️ Masih ada data aktif sejak tanggal itu, lebih awal dari tanggal terarsip terbaru. Itu wajar bila kamu mengarsip tidak berurutan. Bila arsip sebelumnya sempat terhenti, jalankan lagi arsip periode itu agar tuntas.');
          }
        } else {
          lines.push('Tidak ada data aktif yang menunggu diarsipkan.');
        }
        box.innerHTML = lines.join('<br>');
      }

      function loadArsipInfo() {
        const box = document.getElementById('arsip-last-info');
        if (!box || !currentUser || currentUser.role !== 'ADMIN / OWNER') return;
        if (isCanvasMode) { box.style.display = 'none'; return; }
        renderArsipInfoBox('loading');
        runReadAction({
          method: 'apiInfoArsip',
          args: [currentUser],
          failMsg: 'Info arsip terakhir belum bisa dibaca.',
          onResult: res => {
            if (!res || !res.success) { arsipInfo = null; renderArsipInfoBox('gagal'); return; }
            arsipInfo = res;
            renderArsipInfoBox('ok');
            applyArsipDefaults(!arsipFilterTouched);
          },
          onFailure: () => { arsipInfo = null; renderArsipInfoBox('gagal'); }
        });
      }

      function resetArsipFilter() {
        const todayStr = getJakartaTodayStr();
        const arsipFrom = document.getElementById('arsip-filter-from');
        const arsipTo = document.getElementById('arsip-filter-to');
        if (arsipFrom) arsipFrom.value = todayStr.slice(0, 7) + '-01';
        if (arsipTo) arsipTo.value = todayStr;
        arsipFilterTouched = false;
        if (arsipInfo) applyArsipDefaults(true);

        currentArsipEligibility = null;
        currentArsipPreview = null;

        const eligPanel = document.getElementById('arsip-eligibility-panel');
        if (eligPanel) {
          eligPanel.innerHTML = '';
          eligPanel.style.display = 'none';
        }

        const prevPanel = document.getElementById('arsip-preview-panel');
        if (prevPanel) {
          prevPanel.innerHTML = '';
          prevPanel.style.display = 'none';
        }
      }

      function checkKelayakanArsip() {
        const dari = document.getElementById('arsip-filter-from').value;
        const sampai = document.getElementById('arsip-filter-to').value;

        if (!dari || !sampai) {
          showActionError("Validation Failed", "Periode tanggal DARI dan SAMPAI wajib diisi.");
          return;
        }

        if (dari > sampai) {
          showActionError("Validation Failed", "Tanggal DARI tidak boleh lebih besar dari tanggal SAMPAI.");
          return;
        }

        const batasErr = arsipRangeError(dari, sampai);
        if (batasErr) {
          showActionError("Validation Failed", batasErr);
          return;
        }

        showActionLoading("Checking Eligibility...", `Memeriksa transaksi PENDING pada periode ${dari} s/d ${sampai}.`);

        const handleResult = (res) => {
          if (!res.success) {
            showActionError("Check Failed", res.message || "Gagal memeriksa kelayakan arsip.");
            return;
          }
          currentArsipEligibility = res;
          renderArsipEligibilityPanel(res, dari, sampai);
          closeActionNotification();
        };

        if (isCanvasMode) {
          setTimeout(() => {
            let blockingItems = [];

            // Pindah Barang: cek status POS PENDING dan pemeriksaan fisik belum lengkap
            (appData.pindahBarang || []).forEach(x => {
              const d = extractDateOnly(x.waktu);
              if (d >= dari && d <= sampai) {
                const statusPos = String(x.statusPos || '').toUpperCase();
                const statusFisik = String(x.statusFisik || '').toUpperCase();
                let isBlock = false;
                let alasan = '';

                if (statusPos === 'PENDING') {
                  isBlock = true;
                  alasan = 'Status POS masih PENDING (belum diselesaikan Admin/Owner)';
                } else if (statusPos !== 'DITOLAK' && !statusFisik.includes('SUDAH DITERIMA')) {
                  isBlock = true;
                  alasan = 'Belum dilakukan pemeriksaan fisik oleh cabang penerima';
                }

                if (isBlock) {
                  blockingItems.push({
                    id: x.id,
                    jenis: 'Pindah Barang',
                    tab: 'pb',
                    tanggal: d,
                    waktu: x.waktu,
                    statusPos: x.statusPos,
                    statusFisik: x.statusFisik,
                    cabangAsal: x.cabangAsal,
                    cabangTujuan: x.cabangTujuan,
                    rute: `${x.cabangAsal} → ${x.cabangTujuan}`,
                    pic: x.pic,
                    alasan: alasan
                  });
                }
              }
            });

            // Assembling: cek status POS PENDING
            (appData.assembling || []).forEach(x => {
              const d = extractDateOnly(x.waktu);
              if (d >= dari && d <= sampai) {
                const statusPos = String(x.statusPos || '').toUpperCase();
                if (statusPos === 'PENDING') {
                  blockingItems.push({
                    id: x.id,
                    jenis: 'Assembling',
                    tab: 'as',
                    tanggal: d,
                    waktu: x.waktu,
                    statusPos: x.statusPos,
                    cabang: x.cabang,
                    pic: x.pic,
                    alasan: 'Transaksi belum diselesaikan Admin/Owner (status masih PENDING)'
                  });
                }
              }
            });

            const hasBlock = blockingItems.length > 0;
            const res = {
              success: true,
              siapArsip: !hasBlock,
              statusMessage: hasBlock ? '⚠ BELUM DAPAT DIARSIPKAN' : '✓ SIAP DIARSIPKAN',
              message: hasBlock 
                ? `Terdapat ${blockingItems.length} transaksi yang belum memenuhi syarat pada periode ini. Seluruh transaksi wajib diselesaikan sebelum diarsipkan.`
                : `Seluruh transaksi pada periode ${dari} s/d ${sampai} sudah selesai (tidak ada PENDING). Siap dipindahkan ke VIJAYA DATABASE ARSIP.`,
              blockingCount: blockingItems.length,
              blockingItems: blockingItems,
              totalTransaksi: (appData.pindahBarang.length + appData.assembling.length + appData.closing.length)
            };
            handleResult(res);
          }, 350);
        } else {
          runReadAction({
            method: 'apiCheckKelayakanArsip',
            args: [dari, sampai, currentUser],
            failMsg: "Koneksi ke server gagal saat memeriksa kelayakan. Silakan coba lagi.",
            onResult: handleResult,
            onFailure: msg => showActionError("Check Failed", msg)
          });
        }
      }

      window.checkKelayakanArsip = checkKelayakanArsip;
      window.resetArsipFilter = resetArsipFilter;

      // ===== Daftar ke Inti (dipanggil Inti saja, bukan oleh menu lain) =====
      daftarMenu('arsip', {
        dimuat() {
          const todayStr = getJakartaTodayStr();
          const arsipFrom = document.getElementById('arsip-filter-from');
          const arsipTo = document.getElementById('arsip-filter-to');
          if (arsipFrom) arsipFrom.value = todayStr.slice(0, 7) + '-01';
          if (arsipTo) arsipTo.value = todayStr;
          [arsipFrom, arsipTo].forEach(el => { if (el) el.addEventListener('change', () => { arsipFilterTouched = true; }); });
        },
        tampil() { loadArsipInfo(); }
      });
