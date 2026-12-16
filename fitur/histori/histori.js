/* VIJAYA DATABASE · Histori (isi lama v_histori_kode.html) */
'use strict';

      let currentHistoriTab = 'pb';
      function ensureArsip(jenis, fromDate, toDate) {
        if (isCanvasMode || !currentUser) return false;
        const batas = batasDataLama();
        const a = fromDate || '0000-01-01';
        if (a > batas) return false;
        const b = (toDate && toDate < batas) ? toDate : batas;
        if (arsipCovered(jenis, a, b)) return false;
        const lk = jenis + '|' + a + '|' + b;
        if (arsipStore.loading[lk]) return true;
        arsipStore.loading[lk] = true;
        const verAtStart = arsipStore.ver;
        runReadAction({
          method: 'apiFetchArchive',
          args: [currentUser, jenis, a, b],
          failMsg: 'Data arsip gagal dimuat.',
          onResult: res => {
            delete arsipStore.loading[lk];
            if (arsipStore.ver !== verAtStart) return;
            if (!res || !res.success) { saWarn('Data arsip gagal dimuat: ' + (res && res.message ? res.message : 'coba lagi.')); renderHistoriCards(true); return; }
            (res.list || []).forEach(x => { arsipStore[jenis][x.id] = x; });
            arsipStore.ranges[jenis].push([a, b]);
            mergeArsipInto(jenis);
            renderHistoriCards();
          },
          onFailure: msg => { delete arsipStore.loading[lk]; saWarn(msg + ' Cek sinyal lalu buka Histori lagi.'); renderHistoriCards(true); }
        });
        return true;
      }

      function switchHistoriTab(tab) {
        currentHistoriTab = tab;
        historiLimit = 50;
        document.querySelectorAll('.tab-nav .tab-btn').forEach((btn, idx) => {
          btn.classList.toggle('active', (idx === 0 && tab === 'pb') || (idx === 1 && tab === 'as') || (idx === 2 && tab === 'ck'));
        });
        renderHistoriCards();
      }

      function onHistoriDateRangeChange() {
        historiDateManuallyChanged = true;
        historiLimit = 50;
        renderHistoriCards();
      }

      function renderHistoriCards(skipArsip) {
        const container = document.getElementById('histori-cards-wrapper');
        if (!container) return;
        container.innerHTML = '';

        const fromDate = document.getElementById('hist-filter-from').value;
        const toDate = document.getElementById('hist-filter-to').value;

        // Hanya ambil arsip bila Histori sedang dibuka dan tanggalnya memang sudah masuk arsip
        const secH = document.getElementById('sec-histori');
        if (!skipArsip && secH && secH.style.display !== 'none' && !(fromDate && toDate && fromDate > toDate)) {
          if (ensureArsip(currentHistoriTab, fromDate, toDate)) {
            container.innerHTML = '<div style="color:var(--text-muted); font-size:14px; font-weight:700; grid-column:1/-1;">⏳ Memuat data lama dari arsip...</div>';
            return;
          }
        }

        // Validasi jika DARI > SAMPAI
        if (fromDate && toDate && fromDate > toDate) {
          container.innerHTML = `
            <div style="background:#fee2e2; border:1.5px solid #fca5a5; border-radius:var(--radius-md); padding:20px; text-align:center; color:#b91c1c; font-size:14px; font-weight:800; grid-column:1/-1;">
              ⚠ Rentang tanggal tidak valid: Tanggal "DARI" (${escapeHTML(fromDate)}) tidak boleh melewati tanggal "SAMPAI" (${escapeHTML(toDate)}).
            </div>`;
          return;
        }

        const dateFilterFn = (item) => {
          const itemDate = extractDateOnly(item.waktu);
          if (!itemDate) return true;
          if (fromDate && itemDate < fromDate) return false;
          if (toDate && itemDate > toDate) return false;
          return true;
        };

        if (currentHistoriTab === 'pb') {
          let list = appData.pindahBarang || [];
          list = list.filter(dateFilterFn);

          if (currentUser.role === 'STAFF') {
            list = list.filter(x => x.cabangAsal === currentUser.cabang || x.cabangTujuan === currentUser.cabang);
          }

          if (list.length === 0) {
            container.innerHTML = '<div style="color:var(--text-muted); font-size:14px; font-weight:700;">Tidak ada riwayat pindah barang pada rentang tanggal ini.</div>';
            return;
          }

          const displayedList = list.slice(0, historiLimit);

          displayedList.forEach(tx => {
            const card = document.createElement('div');
            card.className = 'tx-card';
            card.id = `hist-card-${tx.id}`;

            const isArsip = !!(tx.isArsip || tx.sumber === 'ARSIP' || tx.statusArsip === 'ARSIP');
            const arsipBadgeHtml = isArsip ? `<span class="badge badge-arsip">🗄️ ARSIP</span>` : '';

            let rejectMetaHtml = '';
            const penolakName = tx.penolak || '';
            const waktuDitolakVal = tx.waktuDitolak || '';
            if (tx.statusPos === 'DITOLAK' && (penolakName || waktuDitolakVal)) {
              rejectMetaHtml = `
                <div style="font-size:12.5px; color:#475569; font-weight:600; margin-top:4px;">
                  Ditolak oleh: <strong>${escapeHTML(penolakName || '-')}</strong>${waktuDitolakVal ? ` • ${escapeHTML(waktuDitolakVal)}` : ''}
                </div>
              `;
            }

            card.innerHTML = `
              <div class="tx-card-header">
                <div>
                  <div class="tx-id">${escapeHTML(tx.id)}</div>
                  <div class="tx-time">${escapeHTML(tx.waktu)}</div>
                </div>
                <div style="display:flex; flex-direction:column; align-items:flex-end; gap:4px;">
                  <div style="display:flex; align-items:center; gap:6px;">
                    ${arsipBadgeHtml}
                    ${renderStatusBadge(tx.statusPos)}
                  </div>
                </div>
              </div>
              <div class="tx-route">Rute : <strong>${escapeHTML(tx.cabangAsal)}</strong> → <strong>${escapeHTML(tx.cabangTujuan)}</strong></div>
              <div style="display:flex; justify-content:space-between; align-items:center; font-size:13px; color:var(--text-muted);">
                <span>PIC: <strong>${escapeHTML(tx.pic)}</strong></span>
                <span style="font-weight:700; color:#0f172a;">${tx.items.length} Item Barang</span>
              </div>
              <div style="margin-top:2px;">
                ${renderFisikBadge(tx.statusFisik)}
              </div>
              ${rejectMetaHtml}
              <div style="display:flex; justify-content:flex-end; margin-top:6px; border-top:1px dashed #e2e8f0; padding-top:8px;">
                <button class="btn btn-primary btn-sm" onclick="openDetailView('pb', '${escapeHTML(tx.id)}', true)">
                  👁 LIHAT DETAIL
                </button>
              </div>
            `;
            container.appendChild(card);
          });

          if (list.length > historiLimit) {
            renderLoadMoreBtn(container, list.length - historiLimit);
          }
        } else if (currentHistoriTab === 'as') {
          let list = appData.assembling || [];
          list = list.filter(dateFilterFn);

          if (currentUser.role === 'STAFF') list = list.filter(x => x.cabang === currentUser.cabang);

          if (list.length === 0) {
            container.innerHTML = '<div style="color:var(--text-muted); font-size:14px; font-weight:700;">Tidak ada riwayat assembling pada rentang tanggal ini.</div>';
            return;
          }

          const displayedList = list.slice(0, historiLimit);

          displayedList.forEach(tx => {
            const card = document.createElement('div');
            card.className = 'tx-card';
            card.id = `hist-card-${tx.id}`;

            const isArsip = !!(tx.isArsip || tx.sumber === 'ARSIP' || tx.statusArsip === 'ARSIP');
            const arsipBadgeHtml = isArsip ? `<span class="badge badge-arsip">🗄️ ARSIP</span>` : '';

            let rejectMetaHtml = '';
            const penolakName = tx.penolak || '';
            const waktuDitolakVal = tx.waktuDitolak || '';
            if (tx.statusPos === 'DITOLAK' && (penolakName || waktuDitolakVal)) {
              rejectMetaHtml = `
                <div style="font-size:12.5px; color:#475569; font-weight:600; margin-top:4px;">
                  Ditolak oleh: <strong>${escapeHTML(penolakName || '-')}</strong>${waktuDitolakVal ? ` • ${escapeHTML(waktuDitolakVal)}` : ''}
                </div>
              `;
            }

            card.innerHTML = `
              <div class="tx-card-header">
                <div>
                  <div class="tx-id">${escapeHTML(tx.id)}</div>
                  <div class="tx-time">${escapeHTML(tx.waktu)}</div>
                </div>
                <div style="display:flex; align-items:center; gap:6px;">
                  ${arsipBadgeHtml}
                  ${renderStatusBadge(tx.statusPos)}
                </div>
              </div>
              <div style="font-weight:800; font-size:14px;">CABANG: ${escapeHTML(tx.cabang)} • PIC: ${escapeHTML(tx.pic)}</div>
              <div style="font-size:13px; color:var(--text-muted);">${tx.items.length} Baris Pemecahan Unit</div>
              ${rejectMetaHtml}
              <div style="display:flex; justify-content:flex-end; margin-top:6px; border-top:1px dashed #e2e8f0; padding-top:8px;">
                <button class="btn btn-primary btn-sm" onclick="openDetailView('as', '${escapeHTML(tx.id)}', true)">
                  👁 LIHAT DETAIL
                </button>
              </div>
            `;
            container.appendChild(card);
          });

          if (list.length > historiLimit) {
            renderLoadMoreBtn(container, list.length - historiLimit);
          }
        } else if (currentHistoriTab === 'ck') {
          let list = appData.closing || [];
          list = list.filter(dateFilterFn);

          if (currentUser.role === 'STAFF') list = list.filter(x => x.cabang === currentUser.cabang);

          if (list.length === 0) {
            container.innerHTML = '<div style="color:var(--text-muted); font-size:14px; font-weight:700;">Tidak ada riwayat closing pada rentang tanggal ini.</div>';
            return;
          }

          const isAdmin = currentUser.role === 'ADMIN / OWNER';
          const displayedList = list.slice(0, historiLimit);

          displayedList.forEach(tx => {
            const isArsip = !!(tx.isArsip || tx.sumber === 'ARSIP' || tx.statusArsip === 'ARSIP');
            const arsipBadgeHtml = isArsip ? `<span class="badge badge-arsip">🗄️ ARSIP</span>` : '';

            if (isAdmin) {
              const card = document.createElement('div');
              card.className = 'admin-ck-large-card';

              let expRowsHtml = '';
              if (!tx.pengeluaran || tx.pengeluaran.length === 0) {
                expRowsHtml = '<div style="font-style:italic; color:var(--text-muted); font-size:13.5px; padding:6px 0;">Tidak ada catatan pengeluaran hari ini.</div>';
              } else {
                expRowsHtml = '<div style="display:flex; flex-direction:column; gap:6px;">';
                tx.pengeluaran.forEach((e, idx) => {
                  expRowsHtml += `
                    <div style="display:flex; justify-content:space-between; align-items:center; padding:8px 12px; background:#ffffff; border:1px solid #e2e8f0; border-radius:var(--radius-sm); font-size:13.5px;">
                      <span style="font-weight:700; color:#1e293b;">${idx + 1}. ${escapeHTML(e.nama)}</span>
                      <span style="font-weight:800; color:var(--accent-red);">Rp ${Number(e.nominal).toLocaleString('id-ID')}</span>
                    </div>
                  `;
                });
                expRowsHtml += '</div>';
              }

              card.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:10px; border-bottom:1.5px solid var(--border-color); padding-bottom:14px;">
                  <div>
                    <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                      <span class="tx-id" style="font-size:17px;">${escapeHTML(tx.id)}</span>
                      <span style="font-size:13.5px; font-weight:800; background:#e2e8f0; color:#1e293b; padding:4px 10px; border-radius:8px;">CABANG: ${escapeHTML(tx.cabang)}</span>
                      ${arsipBadgeHtml}
                    </div>
                    <div style="font-size:12.5px; color:var(--text-muted); font-weight:600; margin-top:4px;">
                      Waktu Closing: <strong>${escapeHTML(tx.waktu)}</strong> • PIC Kasir: <strong>${escapeHTML(tx.namaStaffHitung)}</strong>
                    </div>
                  </div>
                  <div style="display:flex; align-items:center; gap:8px;">
                    <span class="badge badge-done" style="font-size:12px; padding:5px 12px;"><span class="badge-dot"></span>CLOSING END OF DAY</span>
                    <span class="badge ${tx.statusClosing === 'TERBARU' ? 'badge-done' : 'badge-neutral'}" style="font-size:12px;">${escapeHTML(tx.statusClosing)}</span>
                  </div>
                </div>

                <div class="ck-metrics-grid">
                  <div class="ck-metric-box pos">
                    <span class="ck-metric-title" style="color:var(--text-muted);">TOTAL CASH FISIK</span>
                    <span class="ck-metric-val" style="color:#0f172a;">Rp ${Number(tx.cashPos).toLocaleString('id-ID')}</span>
                  </div>
                  <div class="ck-metric-box exp">
                    <span class="ck-metric-title" style="color:var(--accent-red);">TOTAL PENGELUARAN</span>
                    <span class="ck-metric-val" style="color:var(--accent-red);">Rp ${Number(tx.totalPengeluaran).toLocaleString('id-ID')}</span>
                  </div>
                  <div class="ck-metric-box net">
                    <span class="ck-metric-title" style="color:#047857;">SISA CASH BERSIH</span>
                    <span class="ck-metric-val highlight">Rp ${Number(tx.totalSetoran).toLocaleString('id-ID')}</span>
                  </div>
                </div>

                <div style="background:#f8fafc; border:1.5px solid var(--border-color); border-radius:var(--radius-md); padding:16px 18px;">
                  <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; font-size:13.5px; font-weight:800; color:#334155;">
                    <span>DETAIL PENGELUARAN (${tx.pengeluaran ? tx.pengeluaran.length : 0})</span>
                    <span style="font-size:12.5px; color:var(--text-muted);">Total: Rp ${Number(tx.totalPengeluaran).toLocaleString('id-ID')}</span>
                  </div>
                  ${expRowsHtml}
                </div>
              `;
              container.appendChild(card);
            } else {
              const card = document.createElement('div');
              card.className = 'tx-card';

              card.innerHTML = `
                <div class="tx-card-header">
                  <div>
                    <div class="tx-id">${escapeHTML(tx.id)}</div>
                    <div class="tx-time">${escapeHTML(tx.waktu)}</div>
                  </div>
                  <div style="display:flex; align-items:center; gap:6px;">
                    ${arsipBadgeHtml}
                    <span class="badge ${tx.statusClosing === 'TERBARU' ? 'badge-done' : 'badge-neutral'}">${escapeHTML(tx.statusClosing)}</span>
                  </div>
                </div>
                <div style="font-weight:800; font-size:14px;">CABANG: ${escapeHTML(tx.cabang)} • COUNTER: ${escapeHTML(tx.namaStaffHitung)}</div>
                <div style="font-size:13px; color:var(--text-muted);">Cash POS: Rp ${Number(tx.cashPos).toLocaleString('id-ID')} (${tx.pengeluaran.length} Pengeluaran)</div>
                <div style="font-weight:800; color:var(--accent-green-dark); font-size:15.5px; margin-top:4px;">
                  SISA CASH BERSIH: Rp ${Number(tx.totalSetoran).toLocaleString('id-ID')}
                </div>
                <div style="display:flex; justify-content:flex-end; margin-top:6px; border-top:1px dashed #e2e8f0; padding-top:8px;">
                  <button class="btn btn-primary btn-sm" onclick="openDetailView('ck', '${escapeHTML(tx.id)}', true)">
                    👁 LIHAT DETAIL
                  </button>
                </div>
              `;
              container.appendChild(card);
            }
          });

          if (list.length > historiLimit) {
            renderLoadMoreBtn(container, list.length - historiLimit);
          }
        }
      }

      function renderLoadMoreBtn(container, remainingCount) {
        const wrap = document.createElement('div');
        wrap.style.gridColumn = '1 / -1';
        wrap.style.display = 'flex';
        wrap.style.justifyContent = 'center';
        wrap.style.marginTop = '10px';
        wrap.style.marginBottom = '12px';

        const btn = document.createElement('button');
        btn.className = 'btn btn-outline';
        btn.style.fontWeight = '800';
        btn.style.padding = '10px 24px';
        btn.textContent = `MUAT LEBIH BANYAK (+${remainingCount})`;
        btn.onclick = loadMoreHistori;

        wrap.appendChild(btn);
        container.appendChild(wrap);
      }

      function loadMoreHistori() {
        historiLimit += 50;
        renderHistoriCards();
      }

      function resetHistoriFilter() {
        const todayStr = getJakartaTodayStr();
        document.getElementById('hist-filter-from').value = todayStr;
        document.getElementById('hist-filter-to').value = todayStr;
        historiDateManuallyChanged = false;
        historiLimit = 50;
        renderHistoriCards();
      }

      window.renderHistoriCards = renderHistoriCards;
      window.loadMoreHistori = loadMoreHistori;
      window.switchHistoriTab = switchHistoriTab;
      window.onHistoriDateRangeChange = onHistoriDateRangeChange;
      window.resetHistoriFilter = resetHistoriFilter;

      // ===== Daftar ke Inti (dipanggil Inti saja, bukan oleh menu lain) =====
      daftarMenu('histori', {
        dimuat() {
          const todayStr = getJakartaTodayStr();
          const histFrom = document.getElementById('hist-filter-from');
          const histTo = document.getElementById('hist-filter-to');
          if (histFrom) histFrom.value = todayStr;
          if (histTo) histTo.value = todayStr;
        },
        tampil() { renderHistoriCards(); },
        gambarUlang() { renderHistoriCards(); }
      });
