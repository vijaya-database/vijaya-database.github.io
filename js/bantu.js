/* VIJAYA DATABASE · INTI: tombol silang, lencana status, kunci tombol, navigasi menu, ambil data, jendela, rupiah, pola (isi lama Inti_bantu.html) */
'use strict';

      function renderStatusBadge(statusPos) {
        const s = String(statusPos || '').trim().toUpperCase();
        if (s === 'POS DONE' || s === 'POS : DONE') {
          return `<span class="badge badge-done"><span class="badge-dot"></span>Status : POS DONE</span>`;
        } else if (s === 'DITOLAK') {
          return `<span class="badge badge-rejected"><span class="badge-dot"></span>Status : DITOLAK</span>`;
        } else {
          return `<span class="badge badge-pending"><span class="badge-dot"></span>Status : PENDING</span>`;
        }
      }

      function renderFisikBadge(statusFisik) {
        const s = String(statusFisik || '').trim();
        let badgeClass = 'badge-neutral';
        if (s.includes('SUDAH DITERIMA')) {
          badgeClass = 'badge-done';
        } else if (s.includes('BELUM DITERIMA')) {
          badgeClass = 'badge-danger';
        } else if (s.includes('SEBAGIAN DITERIMA')) {
          badgeClass = 'badge-pending';
        }
        return `<span class="badge ${badgeClass}">${escapeHTML(s)}</span>`;
      }

      function extractDateOnly(waktuStr) {
        if (!waktuStr) return '';
        const s = String(waktuStr).trim();
        if (s.length >= 10 && s.charAt(4) === '-' && s.charAt(7) === '-') {
          return s.slice(0, 10);
        }
        return s.slice(0, 10);
      }

      function formatPendingSinceBadge(waktuStr) {
        const txDate = extractDateOnly(waktuStr);
        const todayDate = getJakartaTodayStr();
        if (txDate && txDate < todayDate) {
          const parts = txDate.split('-');
          if (parts.length === 3) {
            const months = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'];
            const day = parseInt(parts[2], 10);
            const mIdx = parseInt(parts[1], 10) - 1;
            const mStr = months[mIdx] || parts[1];
            return `<span class="badge-pending-since">⚠ PENDING SEJAK ${day} ${mStr}</span>`;
          }
          return `<span class="badge-pending-since">⚠ PENDING SEJAK ${escapeHTML(txDate)}</span>`;
        }
        return '';
      }

      function lockActionButton(buttonId, busyText) {
        const btn = document.getElementById(buttonId);
        if (!btn) return true;

        if (btn.dataset.actionBusy === '1') return false;

        btn.dataset.actionBusy = '1';
        btn.dataset.actionOriginalHtml = btn.innerHTML;
        btn.disabled = true;
        btn.setAttribute('aria-busy', 'true');
        if (busyText) btn.innerHTML = busyText;
        return true;
      }

      function unlockActionButton(buttonId) {
        const btn = document.getElementById(buttonId);
        if (!btn) return;

        btn.disabled = false;
        btn.removeAttribute('aria-busy');
        btn.dataset.actionBusy = '0';

        if (btn.dataset.actionOriginalHtml !== undefined) {
          btn.innerHTML = btn.dataset.actionOriginalHtml;
          delete btn.dataset.actionOriginalHtml;
        }
      }

      function checkDayRollOver() {
        const currentToday = getJakartaTodayStr();
        if (currentToday !== lastRecordedDateStr) {
          // Menu Closing (Admin): tanggal ikut pindah ke hari ini, kecuali Admin memang sedang memilih tanggal lain
          const ckTgl = document.getElementById('ck-filter-date');
          if (ckTgl && ckTgl.value === lastRecordedDateStr) ckTgl.value = currentToday;
          lastRecordedDateStr = currentToday;
          if (!historiDateManuallyChanged) {
            const histFrom = document.getElementById('hist-filter-from');
            const histTo = document.getElementById('hist-filter-to');
            if (histFrom) histFrom.value = currentToday;
            if (histTo) histTo.value = currentToday;
          }
        }
      }

      function navigateMenu(menu) {
        checkDayRollOver();

        const allMenus = ['pindah-barang', 'assembling', 'closing', 'histori', 'accounts', 'arsip'];
        allMenus.forEach((s) => {
          const secEl = document.getElementById('sec-' + s);
          if (secEl) secEl.style.display = (s === menu) ? 'block' : 'none';

          const navEl = document.querySelector(`.nav-item[data-nav="${s}"]`);
          if (navEl) navEl.classList.toggle('active', s === menu);
        });

        const titles = {
          'pindah-barang': currentUser?.role === 'STAFF' ? 'INPUT PINDAH BARANG' : 'ANTREAN PINDAH BARANG',
          'assembling': currentUser?.role === 'STAFF' ? 'INPUT ASSEMBLING' : 'ANTREAN ASSEMBLING',
          'closing': 'CLOSING KASIR',
          'histori': 'HISTORI OPERASIONAL',
          'accounts': 'MANAJEMEN AKUN',
          'arsip': 'ARSIP BULANAN'
        };
        document.getElementById('page-heading').textContent = titles[menu] || 'VIJAYA DATABASE';

        // Menu dimuat saat dibuka pertama kali (js/menu.js); isi menu digambar oleh menu itu sendiri
        return menuTampil(menu);
      }

      function saWarn(msg) {
        let el = document.getElementById('sa-warn-bar');
        if (!el) {
          el = document.createElement('div'); el.id = 'sa-warn-bar';
          el.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:99999;background:#b45309;color:#fff;padding:10px 14px;border-radius:10px;font-size:14px;display:none;box-shadow:0 2px 10px rgba(0,0,0,.3)';
          el.onclick = () => { el.style.display = 'none'; };
          document.body.appendChild(el);
        }
        el.textContent = '⚠️ ' + msg + ' (ketuk untuk tutup)';
        el.style.display = 'block';
        clearTimeout(el._t); el._t = setTimeout(() => { el.style.display = 'none'; }, 15000);
      }
      // silent: true = diam-diam; 'notif' = dari ketuk notifikasi HP (kartu loading tampil lalu hilang sendiri, tanpa kartu berhasil)
      function refreshData(silent) {
        checkDayRollOver();
        const tampil = id => document.getElementById(id).style.display === 'flex';
        // Kartu lain / kunci layar sedang tampil: jangan ditimpa, cukup ambil data diam-diam
        const kartuNotif = silent === 'notif' && !tampil('action-notification-overlay') && !tampil('lock-screen');
        if (kartuNotif) showActionLoading('Mengambil Data Terbaru...', 'Sedang menampilkan kiriman yang baru masuk.');
        const tutupKartu = () => { if (kartuNotif && tampil('notif-card-loading')) closeActionNotification(); };
        if (!silent) showActionLoading("Mengambil Data...", "Mengambil data mutasi dan transaksi terbaru.");
        if (isCanvasMode) {
          setTimeout(() => {
            if (!silent) showActionSuccess("Data Diperbarui", "Daftar antrean dan histori telah diperbarui.");
            menuGambarUlang();
          }, 300);
        } else {
          runReadAction({
            method: 'apiFetchAllData',
            args: [currentUser],
            failMsg: "Koneksi ke server Google Apps Script terputus.",
            onResult: res => {
              tutupKartu();
              if (!res || !res.success) {
                if (!silent) showActionError("Gagal Memuat Data", res?.message || "Data gagal dimuat dari spreadsheet.");
                else saWarn('Data terbaru gagal dimuat, tampilan mungkin belum update. Muat ulang halaman.');
                return;
              }
              appData = res.data || { pindahBarang: [], assembling: [], closing: [] };
              if (res.arsipVer !== undefined && res.arsipVer !== arsipStore.ver) resetArsipStore(res.arsipVer, res.arsipSampai);
              if (res.aktifDari) aktifDari = res.aktifDari;
              ['pb', 'as', 'ck'].forEach(mergeArsipInto);
              menuGambarUlang();
              if (!silent) showActionSuccess("Data Diperbarui", "Daftar antrean dan histori telah diperbarui.");
            },
            onFailure: msg => {
              tutupKartu();
              if (!silent) showActionError("Gagal Memuat Data", msg);
              else saWarn('Data terbaru gagal dimuat, tampilan mungkin belum update. Cek sinyal lalu muat ulang.');
            }
          });
        }
      }

      function removeRow(btn) {
        const parent = btn.parentElement;
        if (parent.parentElement.children.length > 1) parent.remove();
        else showActionError("Belum Bisa Dihapus", "Minimal harus ada satu baris item yang aktif.");
      }

      function getNextMaxId(list, prefix) {
        let maxNum = 0;
        (list || []).forEach(tx => {
          if (tx && tx.id && tx.id.startsWith(prefix + '-')) {
            const numPart = parseInt(tx.id.replace(prefix + '-', ''), 10);
            if (!isNaN(numPart) && numPart > maxNum) maxNum = numPart;
          }
        });
        return `${prefix}-${String(maxNum + 1).padStart(6, '0')}`;
      }

      function drawPatternOnCanvas(cvs, ctx, nodes, pointer) {
        if (!cvs || !ctx) return;
        ctx.clearRect(0, 0, cvs.width, cvs.height);

        const padding = 35;
        const spacing = 75;
        const points = [];
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            points.push({
              id: r * 3 + c,
              x: padding + c * spacing,
              y: padding + r * spacing
            });
          }
        }

        if (nodes.length > 0) {
          ctx.beginPath();
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#10b981';
          ctx.lineJoin = 'round';
          ctx.lineCap = 'round';
          nodes.forEach((idx, i) => {
            const pt = points[idx];
            if (i === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          if (pointer) {
            ctx.lineTo(pointer.x, pointer.y);
          }
          ctx.stroke();
        }

        points.forEach(pt => {
          const isSelected = nodes.includes(pt.id);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, isSelected ? 12 : 7, 0, Math.PI * 2);
          ctx.fillStyle = isSelected ? '#10b981' : '#64748b';
          ctx.fill();

          if (isSelected) {
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, 18, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(16, 185, 129, 0.4)';
            ctx.lineWidth = 3;
            ctx.stroke();
          }
        });
      }

      function openModal(id) { document.getElementById(id).style.display = 'flex'; }
      function closeModal(id) { document.getElementById(id).style.display = 'none'; }

      function formatRupiahInput(input) {
        let num = parseRupiah(input.value);
        input.value = num > 0 ? 'Rp ' + num.toLocaleString('id-ID') : '';
      }

      function parseRupiah(str) {
        if (!str) return 0;
        let cleaned = String(str).replace(/[^0-9]/g, '');
        return parseInt(cleaned, 10) || 0;
      }

      function formatRupiahStr(num) {
        return 'Rp ' + (num || 0).toLocaleString('id-ID');
      }

      window.navigateMenu = navigateMenu;
      window.removeRow = removeRow;
      window.formatRupiahInput = formatRupiahInput;
      window.refreshData = refreshData;
      window.openModal = openModal;
      window.closeModal = closeModal;
      // Tombol silang: hapus isi kolom sekali sentuh, kursor tetap di kolom itu
      document.addEventListener('pointerdown', (e) => {
        const x = e.target.closest && e.target.closest('.hapus-x');
        if (!x) return;
        e.preventDefault();
        const inp = x.parentElement.querySelector('input');
        if (!inp) return;
        inp.value = '';
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        inp.focus();
      });
