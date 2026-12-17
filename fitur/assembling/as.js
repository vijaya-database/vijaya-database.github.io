/* VIJAYA DATABASE · Assembling: form staf + antrean admin (isi lama v_assembling_kode.html) */
'use strict';

      function initAsStaffForm() {
        document.getElementById('as-items-list').innerHTML = '';
        addAsRow(false);
        document.getElementById('as-pic').value = '';
      }

      function addAsRow(doScroll = true) {
        const list = document.getElementById('as-items-list');
        const row = document.createElement('div');
        row.className = 'item-row-as';
        row.innerHTML = `
          <span class="hapus-wrap"><input type="text" class="input-control uppercase as-in-item" placeholder="Input Item"><button type="button" class="hapus-x" tabindex="-1" aria-label="Hapus isian"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></span>
          <input type="number" class="input-control as-in-qty" placeholder="Qty Masuk" min="1">
          <select class="select-control as-in-satuan">
            <option value="BAL">BAL</option>
            <option value="PAK">PAK</option>
            <option value="DUS">DUS</option>
          </select>
          <span style="font-weight:900; color:var(--text-muted); font-size:16px;">➔</span>
          <span class="hapus-wrap"><input type="text" class="input-control uppercase as-out-item" placeholder="Output Item"><button type="button" class="hapus-x" tabindex="-1" aria-label="Hapus isian"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></span>
          <input type="number" class="input-control as-out-qty" placeholder="Qty Keluar" min="1">
          <input type="text" class="input-control" value="PCS" readonly>
          <button class="icon-btn-delete" title="Hapus" onclick="removeRow(this)">🗑</button>
        `;
        list.appendChild(row);

        if (doScroll) {
          const scrollBox = document.getElementById('as-items-scroll-box');
          if (scrollBox) {
            row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
          const inInput = row.querySelector('.as-in-item');
          if (inInput) {
            setTimeout(() => { inInput.focus(); }, 80);
          }
        }
      }

      function openAsConfirmModal() {
        unlockActionButton('btn-as-confirm-submit');
        const pic = document.getElementById('as-pic').value.trim();
        const rows = document.querySelectorAll('#as-items-list .item-row-as');

        let validItems = [];
        let invalidRows = [];

        rows.forEach((r, idx) => {
          const rowNum = idx + 1;
          const inN = r.querySelector('.as-in-item').value.trim();
          const inQStr = r.querySelector('.as-in-qty').value.trim();
          const inSat = r.querySelector('.as-in-satuan').value;
          const outN = r.querySelector('.as-out-item').value.trim();
          const outQStr = r.querySelector('.as-out-qty').value.trim();

          const inQ = Number(inQStr);
          const outQ = Number(outQStr);

          const isCompletelyEmpty = (!inN && !inQStr && !outN && !outQStr);
          if (isCompletelyEmpty) return;

          const isInValid = inN.length > 0 && inQStr.length > 0 && !isNaN(inQ) && inQ > 0;
          const isOutValid = outN.length > 0 && outQStr.length > 0 && !isNaN(outQ) && outQ > 0;

          if (!isInValid || !isOutValid) {
            invalidRows.push(rowNum);
          } else {
            validItems.push({
              inputItem: inN,
              inputQty: inQ,
              inputSatuan: inSat,
              outputItem: outN,
              outputQty: outQ
            });
          }
        });

        if (invalidRows.length > 0) {
          return showActionError("Assembling Gagal", `Baris assembling ke-${invalidRows.join(', ')} belum lengkap. Lengkapi seluruh input dan output.`);
        }

        if (validItems.length === 0) {
          return showActionError("Assembling Gagal", "Lengkapi minimal 1 baris pekerjaan assembling.");
        }

        if (!pic) {
          return showActionError("Assembling Gagal", "PIC penanggung jawab wajib diisi.");
        }

        let summary = `<strong>PIC:</strong> ${escapeHTML(pic.toUpperCase())}<br><strong>Pekerjaan:</strong><br>`;
        validItems.forEach(it => {
          summary += `• ${escapeHTML(it.inputItem.toUpperCase())} (${it.inputQty} ${escapeHTML(it.inputSatuan.toUpperCase())}) ➔ ${escapeHTML(it.outputItem.toUpperCase())} (${it.outputQty} PCS)<br>`;
        });

        document.getElementById('as-confirm-summary').innerHTML = summary;
        openModal('modal-as-confirm');
      }

      function submitAsAction() {
        if (!lockActionButton('btn-as-confirm-submit', '⏳ MENYIMPAN...')) { showActionLoading('Masih diproses', 'Data sedang dikirim, tunggu sebentar. Jangan tekan lagi.'); return; }
        closeModal('modal-as-confirm');
        showActionLoading("Mengirim Assembling...", "Mendaftarkan mutasi pemecahan unit ke sistem.");

        const rows = document.querySelectorAll('#as-items-list .item-row-as');
        let items = [];

        rows.forEach(r => {
          const inN = r.querySelector('.as-in-item').value.trim();
          const inQ = Number(r.querySelector('.as-in-qty').value.trim());
          const inSat = r.querySelector('.as-in-satuan').value;
          const outN = r.querySelector('.as-out-item').value.trim();
          const outQ = Number(r.querySelector('.as-out-qty').value.trim());

          if (inN && !isNaN(inQ) && inQ > 0 && outN && !isNaN(outQ) && outQ > 0) {
            items.push({
              inputItem: inN,
              inputQty: inQ,
              inputSatuan: inSat,
              outputItem: outN,
              outputQty: outQ
            });
          }
        });

        const payload = {
          pic: document.getElementById('as-pic').value.trim(),
          items: items
        };

        if (isCanvasMode) {
          setTimeout(() => {
            const newId = getNextMaxId(appData.assembling, 'AS');
            const now = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 19).replace('T', ' ') /* jam WIB (UTC+7) */;
            const createdTx = {
              id: newId,
              waktu: now,
              cabang: currentUser.cabang,
              pic: payload.pic.toUpperCase(),
              statusPos: 'PENDING',
              pembuat: currentUser.nama,
              items: payload.items.map((it, idx) => ({
                idDetail: `${newId}-D${idx + 1}`,
                inputItem: it.inputItem.toUpperCase(),
                inputQty: it.inputQty,
                inputSatuan: it.inputSatuan,
                outputItem: it.outputItem.toUpperCase(),
                outputQty: it.outputQty,
                outputSatuan: 'PCS'
              }))
            };
            appData.assembling.unshift(createdTx);

            unlockActionButton('btn-as-confirm-submit');
            showActionSuccess("Assembling Berhasil", `Transaksi assembling ${newId} berhasil dikirim.`);
            initAsStaffForm();
            refreshData(true);
          }, 400);
        } else {
          runServerAction({
            key: 'AS|' + currentUser.username + '|' + JSON.stringify(payload),
            prefix: 'AS',
            method: 'apiSubmitAssembling',
            title: "Mengirim Assembling...",
            buildArgs: aid => [Object.assign({}, payload, { clientActionId: aid }), currentUser],
            baseline: () => saIdSet(appData.assembling),
            verify: (fresh, entry) => {
              const key = it => [saNorm(it.inputItem), Number(it.inputQty), saNorm(it.inputSatuan), saNorm(it.outputItem), Number(it.outputQty)].join('|');
              const want = payload.items.map(key).sort().join(';');
              const hit = (((fresh.data || {}).assembling) || []).find(tx =>
                !entry.baseline[tx.id] &&
                saNorm(tx.pic) === saNorm(payload.pic) &&
                (!tx.pembuat || saNorm(tx.pembuat) === saNorm(currentUser.nama)) &&
                (tx.items || []).map(key).sort().join(';') === want);
              return hit ? { id: hit.id } : null;
            },
            onSuccess: res => {
              unlockActionButton('btn-as-confirm-submit');
              showActionSuccess("Assembling Berhasil", `Transaksi assembling ${res.id || ''} berhasil disimpan.`);
              initAsStaffForm();
              refreshData(true);
            },
            onFailure: info => {
              unlockActionButton('btn-as-confirm-submit');
              showActionError("Assembling Gagal", info.message);
            }
          });
        }
      }

      function renderAsCards() {
        const container = document.getElementById('as-cards-wrapper');
        if (!container) return;
        container.innerHTML = '';

        let list = appData.assembling || [];
        list = list.filter(x => String(x.statusPos).toUpperCase() === 'PENDING');

        // Urutkan OLDEST FIRST (terlama di atas)
        list.sort((a, b) => new Date(a.waktu).getTime() - new Date(b.waktu).getTime());

        const filterCabang = document.getElementById('as-filter-cabang').value;
        if (filterCabang) list = list.filter(x => x.cabang === filterCabang);

        const countBadge = document.getElementById('as-queue-count');
        if (countBadge) countBadge.textContent = `${list.length} ANTREAN AKTIF`;

        if (list.length === 0) {
          container.innerHTML = `
            <div style="background:#fff; border:1.5px dashed #cbd5e1; border-radius:var(--radius-md); padding:28px; text-align:center; color:var(--text-muted); font-size:14.5px; font-weight:700; grid-column:1/-1;">
              BELUM ADA ANTREAN ASSEMBLING<br>
              <span style="font-size:13px; font-weight:600; color:#64748b;">Seluruh transaksi telah diselesaikan (Status : POS DONE) atau ditolak (Status : DITOLAK).</span>
            </div>`;
          return;
        }

        list.forEach(tx => {
          const card = document.createElement('div');
          card.className = 'tx-card';

          let itemsPreview = '';
          const maxPreview = 2;
          tx.items.slice(0, maxPreview).forEach(it => {
            itemsPreview += `<div style="padding:2px 0;">• ${escapeHTML(it.inputItem)} (${it.inputQty} ${escapeHTML(it.inputSatuan)}) ➔ <strong>${escapeHTML(it.outputItem)} (${it.outputQty} PCS)</strong></div>`;
          });
          if (tx.items.length > maxPreview) {
            itemsPreview += `<div style="color:var(--text-muted); font-size:12px; margin-top:2px;">...dan ${tx.items.length - maxPreview} pekerjaan lainnya</div>`;
          }

          const overdueBadge = formatPendingSinceBadge(tx.waktu);

          card.innerHTML = `
            <div class="tx-card-header">
              <div>
                <div class="tx-id">${escapeHTML(tx.id)}</div>
                <div class="tx-time">${escapeHTML(tx.waktu)}</div>
              </div>
              <div style="display:flex; flex-direction:column; align-items:flex-end; gap:4px;">
                ${renderStatusBadge(tx.statusPos)}
                ${overdueBadge}
              </div>
            </div>
            <div style="font-size:14px; font-weight:800;">CABANG: ${escapeHTML(tx.cabang)} • PIC: ${escapeHTML(tx.pic)}</div>
            <div class="tx-items-box">${itemsPreview}</div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:6px; border-top:1px dashed #e2e8f0; padding-top:10px; gap:8px;">
              <button class="btn btn-outline btn-sm" onclick="openDetailView('as', '${escapeHTML(tx.id)}')">👁 DETAIL (${tx.items.length})</button>
              <div style="display:flex; gap:6px;">
                <button class="btn btn-danger-solid btn-sm" onclick="openRejectModal('as', '${escapeHTML(tx.id)}')" title="Tolak transaksi">✕ TOLAK</button>
                <button class="btn btn-success btn-sm" onclick="validateAndOpenPosAsModal('${escapeHTML(tx.id)}')">✓ SELESAIKAN POS</button>
              </div>
            </div>
          `;
          container.appendChild(card);
        });
      }

      function validateAndOpenPosAsModal(txId) {
        const tx = appData.assembling.find(x => x.id === txId);
        if (tx) {
          let checkedCount = 0;
          tx.items.forEach(it => {
            if (adminLocalChecklist[`${tx.id}_${it.idDetail}`]) checkedCount++;
          });
          if (checkedCount < tx.items.length) {
            showActionError("Barang Belum Semua Dicentang", `Masih ada item yang belum dicentang (${checkedCount} / ${tx.items.length} selesai). Silakan periksa kembali melalui menu DETAIL.`);
            return;
          }
        }
        openPosAsModal(txId);
      }

      function openPosAsModal(txId) {
        unlockActionButton('btn-pos-as-confirm');
        document.getElementById('pos-as-txid').textContent = txId;
        openModal('modal-pos-as');
      }

      function confirmPosAsAction() {
        if (!lockActionButton('btn-pos-as-confirm', '⏳ MEMPROSES...')) return;
        const txId = document.getElementById('pos-as-txid').textContent;
        closeModal('modal-pos-as');
        closeModal('modal-detail-view');
        showActionLoading("Menyelesaikan Assembling...", `Memvalidasi transaksi assembling ${txId} ke status POS DONE.`);

        if (isCanvasMode) {
          const item = appData.assembling.find(x => x.id === txId);
          if (item) {
            item.statusPos = 'POS DONE';
            item.penyelesai = currentUser.nama;
            item.waktuSelesai = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 19).replace('T', ' ') /* jam WIB (UTC+7) */;
          }
          setTimeout(() => {
            unlockActionButton('btn-pos-as-confirm');
            showActionSuccess("POS Selesai", `Transaksi Assembling ${txId} berhasil diselesaikan.`);
            renderAsCards();
            menuGambarUlang('histori');
          }, 300);
        } else {
          runServerAction({
            key: 'POSAS|' + txId,
            prefix: 'POSAS',
            method: 'apiSelesaikanAssembling',
            title: "Menyelesaikan POS...",
            buildArgs: aid => [txId, currentUser, aid],
            verify: fresh => {
              const t = (((fresh.data || {}).assembling) || []).find(x => x.id === txId);
              return (t && saNorm(t.statusPos) === 'POS DONE') ? { id: txId } : null;
            },
            onSuccess: res => {
              const item = appData.assembling.find(x => x.id === txId);
              if (item) item.statusPos = 'POS DONE';
              unlockActionButton('btn-pos-as-confirm');
              showActionSuccess("POS Selesai", `Transaksi Assembling ${txId} berhasil diselesaikan.`);
              renderAsCards();
              menuGambarUlang('histori');
            },
            onFailure: info => {
              unlockActionButton('btn-pos-as-confirm');
              showActionError("Gagal Diproses", info.message);
            }
          });
        }
      }

      function resetAsFilter() {
        document.getElementById('as-filter-cabang').value = '';
        renderAsCards();
      }
      window.addAsRow = addAsRow;
      window.openAsConfirmModal = openAsConfirmModal;
      window.submitAsAction = submitAsAction;
      window.renderAsCards = renderAsCards;
      window.resetAsFilter = resetAsFilter;
      window.validateAndOpenPosAsModal = validateAndOpenPosAsModal;
      window.confirmPosAsAction = confirmPosAsAction;

      // ===== Daftar ke Inti (dipanggil Inti saja, bukan oleh menu lain) =====
      daftarMenu('assembling', {
        dimuat() { populateBranchDropdowns(['as-filter-cabang']); },
        siapkan() {
          const isStaff = currentUser.role === 'STAFF';
          document.getElementById('as-staff-container').style.display = isStaff ? 'block' : 'none';
          document.getElementById('as-admin-container').style.display = isStaff ? 'none' : 'block';
          if (isStaff) initAsStaffForm();
        },
        tampil() { if (currentUser?.role === 'ADMIN / OWNER') renderAsCards(); },
        gambarUlang() { renderAsCards(); }
      });
