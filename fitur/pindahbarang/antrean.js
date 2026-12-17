/* VIJAYA DATABASE · Pindah Barang: antrean admin (isi lama v_pindahbarang_antrean.html) */
'use strict';

      function renderPbCards() {
        const container = document.getElementById('pb-cards-wrapper');
        if (!container) return;
        container.innerHTML = '';

        let list = appData.pindahBarang || [];
        list = list.filter(x => String(x.statusPos).toUpperCase() === 'PENDING');

        // Urutkan OLDEST FIRST (terlama di atas)
        list.sort((a, b) => new Date(a.waktu).getTime() - new Date(b.waktu).getTime());

        const filterAsal = document.getElementById('pb-filter-asal').value;
        const filterTujuan = document.getElementById('pb-filter-tujuan').value;

        if (filterAsal) list = list.filter(x => x.cabangAsal === filterAsal);
        if (filterTujuan) list = list.filter(x => x.cabangTujuan === filterTujuan);

        const countBadge = document.getElementById('pb-queue-count');
        if (countBadge) countBadge.textContent = `${list.length} ANTREAN AKTIF`;

        if (list.length === 0) {
          container.innerHTML = `
            <div style="background:#fff; border:1.5px dashed #cbd5e1; border-radius:var(--radius-md); padding:28px; text-align:center; color:var(--text-muted); font-size:14.5px; font-weight:700; grid-column:1/-1;">
              BELUM ADA ANTREAN PINDAH BARANG<br>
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
            itemsPreview += `<div style="padding:2px 0;">• ${escapeHTML(it.nama)} : <strong>${it.qty} ${escapeHTML(it.satuan)}</strong></div>`;
          });
          if (tx.items.length > maxPreview) {
            itemsPreview += `<div style="color:var(--text-muted); font-size:12px; margin-top:2px;">...dan ${tx.items.length - maxPreview} barang lainnya</div>`;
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
            <div class="tx-route">Rute : <strong>${escapeHTML(tx.cabangAsal)}</strong> → <strong>${escapeHTML(tx.cabangTujuan)}</strong></div>
            <div class="tx-items-box">${itemsPreview}</div>
            <div style="display:flex; justify-content:space-between; align-items:center; font-size:13px; color:var(--text-muted); gap:8px;">
              <span>PIC: <strong>${escapeHTML(tx.pic)}</strong></span>
              ${renderFisikBadge(tx.statusFisik)}
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:6px; border-top:1px dashed #e2e8f0; padding-top:10px; gap:8px;">
              <button class="btn btn-outline btn-sm" onclick="openDetailView('pb', '${escapeHTML(tx.id)}')">👁 DETAIL (${tx.items.length})</button>
              <div style="display:flex; gap:6px;">
                <button class="btn btn-danger-solid btn-sm" onclick="openRejectModal('pb', '${escapeHTML(tx.id)}')" title="Tolak transaksi">✕ TOLAK</button>
                <button class="btn btn-primary btn-sm" onclick="validateAndOpenPosPbModal('${escapeHTML(tx.id)}')">✓ SELESAIKAN POS</button>
              </div>
            </div>
          `;
          container.appendChild(card);
        });
      }

      function validateAndOpenPosPbModal(txId) {
        const tx = appData.pindahBarang.find(x => x.id === txId);
        if (tx) {
          let checkedCount = 0;
          tx.items.forEach(it => {
            if (adminLocalChecklist[`${tx.id}_${it.idDetail}`]) checkedCount++;
          });
          if (checkedCount < tx.items.length) {
            showActionError("Barang Belum Semua Dicentang", `Masih ada item yang belum diperiksa (${checkedCount} / ${tx.items.length} selesai). Silakan periksa kembali melalui menu DETAIL.`);
            return;
          }
        }
        openPosPbModal(txId);
      }

      function openPosPbModal(txId) {
        unlockActionButton('btn-pos-pb-confirm');
        document.getElementById('pos-pb-txid').textContent = txId;
        openModal('modal-pos-pb');
      }

      function confirmPosPbAction() {
        if (!lockActionButton('btn-pos-pb-confirm', '⏳ MEMPROSES...')) return;
        const txId = document.getElementById('pos-pb-txid').textContent;
        closeModal('modal-pos-pb');
        closeModal('modal-detail-view');
        showActionLoading("Menyelesaikan POS...", `Memvalidasi transaksi ${txId} sebagai POS DONE.`);

        if (isCanvasMode) {
          const item = appData.pindahBarang.find(x => x.id === txId);
          if (item) {
            item.statusPos = 'POS DONE';
            item.penyelesaiPos = currentUser.nama;
            item.waktuSelesaiPos = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 19).replace('T', ' ') /* jam WIB (UTC+7) */;
          }
          setTimeout(() => {
            unlockActionButton('btn-pos-pb-confirm');
            showActionSuccess("POS Selesai", `Transaksi Pindah Barang ${txId} berhasil diselesaikan.`);
            renderPbCards();
            menuGambarUlang('histori');
          }, 300);
        } else {
          runServerAction({
            key: 'POSPB|' + txId,
            prefix: 'POSPB',
            method: 'apiSelesaikanPosPindahBarang',
            title: "Menyelesaikan POS...",
            buildArgs: aid => [txId, currentUser, aid],
            verify: fresh => {
              const t = (((fresh.data || {}).pindahBarang) || []).find(x => x.id === txId);
              return (t && saNorm(t.statusPos) === 'POS DONE') ? { id: txId } : null;
            },
            onSuccess: res => {
              const item = appData.pindahBarang.find(x => x.id === txId);
              if (item) item.statusPos = 'POS DONE';
              unlockActionButton('btn-pos-pb-confirm');
              showActionSuccess("POS Selesai", `Transaksi Pindah Barang ${txId} berhasil diselesaikan.`);
              renderPbCards();
              menuGambarUlang('histori');
            },
            onFailure: info => {
              unlockActionButton('btn-pos-pb-confirm');
              showActionError("Gagal Diproses", info.message);
            }
          });
        }
      }

      window.renderPbCards = renderPbCards;
      window.validateAndOpenPosPbModal = validateAndOpenPosPbModal;
      window.confirmPosPbAction = confirmPosPbAction;
