/* VIJAYA DATABASE · Rincian: isi jendela rincian (isi lama v_rincian_detail.html) */
'use strict';

      function openDetailView(type, idTx, isHistory = false) {
        // Tombol di rincian PB/Assembling ada di menu pemiliknya: pastikan menu itu termuat dulu
        const pemilik = { pb: 'pindah-barang', as: 'assembling' }[type];
        if (pemilik && !menuSiap(pemilik)) return menuPastikan(pemilik, () => openDetailView(type, idTx, isHistory));
        activeDetailTxId = idTx;
        const container = document.getElementById('detail-view-items-container');
        const meta = document.getElementById('detail-view-meta');
        const sub = document.getElementById('detail-view-sub');
        const progressEl = document.getElementById('detail-modal-progress');
        const actionBtnContainer = document.getElementById('detail-modal-action-btn');

        container.innerHTML = '';
        meta.innerHTML = '';
        sub.textContent = '';
        progressEl.textContent = '';
        actionBtnContainer.innerHTML = '';

        const isAdmin = currentUser?.role === 'ADMIN / OWNER';

        if (type === 'pb') {
          const tx = appData.pindahBarang.find(x => x.id === idTx);
          if (!tx) return;

          document.getElementById('detail-view-title').textContent = `DETAIL PINDAH BARANG: ${tx.id}`;
          sub.textContent = `Waktu: ${tx.waktu} • PIC: ${tx.pic}`;

          let rejectBannerHtml = '';
          if (tx.statusPos === 'DITOLAK' && (tx.penolak || tx.waktuDitolak)) {
            rejectBannerHtml = `
              <div style="background:#fef2f2; border:1.5px solid #fecaca; border-radius:var(--radius-sm); padding:8px 12px; margin-top:8px; font-size:13px; color:#b91c1c; font-weight:700;">
                ✕ Transaksi ini DITOLAK oleh <strong>${escapeHTML(tx.penolak || '-')}</strong>${tx.waktuDitolak ? ` pada <strong>${escapeHTML(tx.waktuDitolak)}</strong>` : ''}.
              </div>
            `;
          }

          meta.innerHTML = `
            <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; align-items:center;">
              <span>Rute : <strong>${escapeHTML(tx.cabangAsal)}</strong> → <strong>${escapeHTML(tx.cabangTujuan)}</strong></span>
              <div style="display:flex; align-items:center; gap:8px;">
                ${renderStatusBadge(tx.statusPos)}
                ${renderFisikBadge(tx.statusFisik)}
              </div>
            </div>
            ${rejectBannerHtml}
          `;

          if (isAdmin && !isHistory) {
            let tableHtml = `
              <div class="ledger-table-wrap">
                <table class="ledger-table">
                  <thead>
                    <tr>
                      <th class="ledger-row-num">No</th>
                      <th>Nama Barang</th>
                      <th style="width:120px;">Jumlah</th>
                      <th class="ledger-check-cell">Checklist</th>
                    </tr>
                  </thead>
                  <tbody>
            `;

            let checkedCount = 0;
            tx.items.forEach((it, idx) => {
              const rowNum = String(idx + 1).padStart(2, '0');
              const checkKey = `${tx.id}_${it.idDetail}`;
              const isChecked = !!adminLocalChecklist[checkKey];
              if (isChecked) checkedCount++;

              tableHtml += `
                <tr>
                  <td class="ledger-row-num">${rowNum}</td>
                  <td><strong style="font-size:14px;">${escapeHTML(it.nama)}</strong></td>
                  <td><span style="font-weight:700;">${it.qty} ${escapeHTML(it.satuan)}</span></td>
                  <td class="ledger-check-cell">
                    <div class="custom-check ${isChecked ? 'checked' : ''}" 
                         onclick="toggleAdminLocalCheck('${escapeHTML(tx.id)}', '${escapeHTML(it.idDetail)}', this, ${tx.items.length}, 'pb')"></div>
                  </td>
                </tr>
              `;
            });

            tableHtml += `
                  </tbody>
                </table>
              </div>
            `;
            container.innerHTML = tableHtml;

            progressEl.textContent = `${checkedCount} / ${tx.items.length} item diperiksa`;

            if (tx.statusPos === 'PENDING') {
              actionBtnContainer.innerHTML = `
                <button class="btn btn-danger-solid btn-sm" onclick="openRejectModal('pb', '${escapeHTML(tx.id)}')">✕ TOLAK</button>
                <button class="btn btn-primary btn-sm" onclick="validateAndOpenPosPbModal('${escapeHTML(tx.id)}')">
                  ✓ SELESAIKAN POS
                </button>
              `;
            }
          } else {
            // Transaksi yang sudah ARSIP tidak boleh diubah pemeriksaannya lagi
            const isArsipTx = !!(tx.isArsip || tx.sumber === 'ARSIP' || tx.statusArsip === 'ARSIP');
            const canInspect = currentUser.role === 'STAFF' && tx.cabangTujuan === currentUser.cabang && tx.statusPos !== 'DITOLAK' && !isArsipTx;
            const arsipInspectNoticeHtml = isArsipTx
              ? `<div style="background:#f1f5f9; border:1.5px solid #cbd5e1; border-radius:var(--radius-sm); padding:8px 12px; margin-bottom:10px; font-size:13px; color:#334155; font-weight:700;">🗄️ Sudah diarsipkan, pemeriksaan fisik tidak bisa diubah.</div>`
              : '';
            let tableHtml = `
              ${arsipInspectNoticeHtml}
              <div class="ledger-table-wrap">
                <table class="ledger-table">
                  <thead>
                    <tr>
                      <th class="ledger-row-num">No</th>
                      <th>Nama Barang</th>
                      <th style="width:120px;">Jumlah</th>
                      <th style="text-align:right;">Pemeriksaan Fisik</th>
                    </tr>
                  </thead>
                  <tbody>
            `;

            tx.items.forEach((it, idx) => {
              const rowNum = String(idx + 1).padStart(2, '0');
              let actionHtml = '';

              const staged = staffStagedInspection[it.idDetail];
              const activeInspection = staged || it.pemeriksaan;

              if (activeInspection) {
                const h = activeInspection.hasil;
                const bClass = (h === 'SUDAH DITERIMA / SESUAI') ? 'badge-done' : (h === 'BELUM DITERIMA' ? 'badge-neutral' : 'badge-danger');
                const isStagedTag = staged ? '<span style="font-size:10px; color:var(--primary); font-weight:800; margin-left:4px;">[BARU]</span>' : '';
                actionHtml = `<span class="badge ${bClass}" style="font-size:11.5px;">${escapeHTML(h)}</span>${isStagedTag}`;
                
                if (canInspect) {
                  actionHtml += ` <button class="btn btn-outline btn-sm" style="padding:2px 8px; font-size:11px; margin-left:6px;" onclick="resetItemStagedState('${escapeHTML(it.idDetail)}')" title="Ubah pilihan">Ubah</button>`;
                }
              } else if (canInspect) {
                actionHtml = `
                  <div class="staff-action-group">
                    <button type="button" class="btn-act-accept" onclick="quickAcceptItemLocally('${escapeHTML(tx.id)}', '${escapeHTML(it.idDetail)}', '${escapeHTML(it.nama)}', ${it.qty})">✓ DITERIMA</button>
                    <button type="button" class="btn-act-issue" onclick="openReportIssueModal('${escapeHTML(tx.id)}', '${escapeHTML(it.idDetail)}', '${escapeHTML(it.nama)}', ${it.qty})" title="Laporkan Masalah">✕</button>
                  </div>
                `;
              } else {
                actionHtml = `<span class="badge badge-neutral" style="font-size:11px;">BELUM DIPERIKSA</span>`;
              }

              tableHtml += `
                <tr id="pb-detail-row-${it.idDetail}">
                  <td class="ledger-row-num">${rowNum}</td>
                  <td><strong style="font-size:14px;">${escapeHTML(it.nama)}</strong></td>
                  <td><span style="font-weight:700;">${it.qty} ${escapeHTML(it.satuan)}</span></td>
                  <td id="pb-detail-action-${it.idDetail}" style="text-align:right;">
                    ${actionHtml}
                  </td>
                </tr>
              `;
            });

            tableHtml += `
                  </tbody>
                </table>
              </div>
            `;
            container.innerHTML = tableHtml;

            if (canInspect) {
              updateStaffInspectionSaveButton(tx.id);
            }
          }

        } else if (type === 'as') {
          const tx = appData.assembling.find(x => x.id === idTx);
          if (!tx) return;

          document.getElementById('detail-view-title').textContent = `DETAIL ASSEMBLING: ${tx.id}`;
          sub.textContent = `Cabang: ${tx.cabang} • PIC: ${tx.pic} • Waktu: ${tx.waktu}`;

          let rejectBannerHtml = '';
          if (tx.statusPos === 'DITOLAK' && (tx.penolak || tx.waktuDitolak)) {
            rejectBannerHtml = `
              <div style="background:#fef2f2; border:1.5px solid #fecaca; border-radius:var(--radius-sm); padding:8px 12px; margin-top:8px; font-size:13px; color:#b91c1c; font-weight:700;">
                ✕ Transaksi ini DITOLAK oleh <strong>${escapeHTML(tx.penolak || '-')}</strong>${tx.waktuDitolak ? ` pada <strong>${escapeHTML(tx.waktuDitolak)}</strong>` : ''}.
              </div>
            `;
          }

          meta.innerHTML = `
            <div style="display:flex; justify-content:space-between; flex-wrap:gap; gap:8px; align-items:center;">
              <span>Cabang : <strong>${escapeHTML(tx.cabang)}</strong> • PIC : <strong>${escapeHTML(tx.pic)}</strong></span>
              ${renderStatusBadge(tx.statusPos)}
            </div>
            ${rejectBannerHtml}
          `;

          if (isAdmin && !isHistory) {
            let tableHtml = `
              <div class="ledger-table-wrap">
                <table class="ledger-table">
                  <thead>
                    <tr>
                      <th class="ledger-row-num">No</th>
                      <th>Item Input (Masuk)</th>
                      <th>Item Output (Keluar)</th>
                      <th class="ledger-check-cell">Checklist</th>
                    </tr>
                  </thead>
                  <tbody>
            `;

            let checkedCount = 0;
            tx.items.forEach((it, idx) => {
              const rowNum = String(idx + 1).padStart(2, '0');
              const checkKey = `${tx.id}_${it.idDetail}`;
              const isChecked = !!adminLocalChecklist[checkKey];
              if (isChecked) checkedCount++;

              tableHtml += `
                <tr>
                  <td class="ledger-row-num">${rowNum}</td>
                  <td><strong>${escapeHTML(it.inputItem)}</strong> <span style="color:#64748b;">(${it.inputQty} ${escapeHTML(it.inputSatuan)})</span></td>
                  <td><strong>${escapeHTML(it.outputItem)}</strong> <span style="font-weight:700; color:var(--primary);">(${it.outputQty} PCS)</span></td>
                  <td class="ledger-check-cell">
                    <div class="custom-check ${isChecked ? 'checked' : ''}" 
                         onclick="toggleAdminLocalCheck('${escapeHTML(tx.id)}', '${escapeHTML(it.idDetail)}', this, ${tx.items.length}, 'as')"></div>
                  </td>
                </tr>
              `;
            });

            tableHtml += `
                  </tbody>
                </table>
              </div>
            `;
            container.innerHTML = tableHtml;

            progressEl.textContent = `${checkedCount} / ${tx.items.length} item diperiksa`;

            if (tx.statusPos === 'PENDING') {
              actionBtnContainer.innerHTML = `
                <button class="btn btn-danger-solid btn-sm" onclick="openRejectModal('as', '${escapeHTML(tx.id)}')">✕ TOLAK</button>
                <button id="as-modal-selesaikan-btn" class="btn btn-success btn-sm" onclick="validateAndOpenPosAsModal('${escapeHTML(tx.id)}')">
                  ✓ SELESAIKAN POS
                </button>
              `;
            }
          } else {
            let tableHtml = `
              <div class="ledger-table-wrap">
                <table class="ledger-table">
                  <thead>
                    <tr>
                      <th class="ledger-row-num">No</th>
                      <th>Item Input (Masuk)</th>
                      <th>Item Output (Keluar)</th>
                    </tr>
                  </thead>
                  <tbody>
            `;
            tx.items.forEach((it, idx) => {
              const rowNum = String(idx + 1).padStart(2, '0');
              tableHtml += `
                <tr>
                  <td class="ledger-row-num">${rowNum}</td>
                  <td><strong>${escapeHTML(it.inputItem)}</strong> (${it.inputQty} ${escapeHTML(it.inputSatuan)})</td>
                  <td><strong>${escapeHTML(it.outputItem)}</strong> (${it.outputQty} PCS)</td>
                </tr>
              `;
            });
            tableHtml += `
                  </tbody>
                </table>
              </div>
            `;
            container.innerHTML = tableHtml;
          }

        } else if (type === 'ck') {
          const tx = appData.closing.find(x => x.id === idTx);
          if (!tx) return;

          document.getElementById('detail-view-title').textContent = `DETAIL CLOSING: ${tx.id}`;
          sub.textContent = `Cabang: ${tx.cabang} • Counter: ${tx.namaStaffHitung} • Waktu: ${tx.waktu}`;

          meta.innerHTML = `
            <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px;">
              <span>Cash POS: <strong>Rp ${Number(tx.cashPos).toLocaleString('id-ID')}</strong></span>
              <span style="color:var(--accent-green-dark); font-weight:800; font-size:15px;">Sisa Cash Bersih: Rp ${Number(tx.totalSetoran).toLocaleString('id-ID')}</span>
            </div>
          `;

          let tableHtml = `
            <div class="ledger-table-wrap">
              <table class="ledger-table">
                <thead>
                  <tr>
                    <th class="ledger-row-num">No</th>
                    <th>Keterangan Pengeluaran</th>
                    <th style="text-align:right;">Nominal</th>
                  </tr>
                </thead>
                <tbody>
          `;
          if (tx.pengeluaran.length === 0) {
            tableHtml += `<tr><td colspan="3" style="text-align:center; color:var(--text-muted); padding:16px;">Tidak ada pengeluaran hari ini.</td></tr>`;
          } else {
            tx.pengeluaran.forEach((e, idx) => {
              const rowNum = String(idx + 1).padStart(2, '0');
              tableHtml += `
                <tr>
                  <td class="ledger-row-num">${rowNum}</td>
                  <td><strong>${escapeHTML(e.nama)}</strong></td>
                  <td style="text-align:right; font-weight:700;">Rp ${Number(e.nominal).toLocaleString('id-ID')}</td>
                </tr>
              `;
            });
          }
          tableHtml += `
                </tbody>
              </table>
            </div>
          `;
          container.innerHTML = tableHtml;
        }

        openModal('modal-detail-view');
      }

      window.openDetailView = openDetailView;
