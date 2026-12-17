/* VIJAYA DATABASE · Rincian & Tolak: jendela rincian dan tolak (isi lama v_rincian_kode.html) */
'use strict';

      // Reject Flow State
      let pendingRejectContext = { type: null, id: null };

      function openRejectModal(type, id) {
        unlockActionButton('btn-reject-confirm');
        pendingRejectContext = { type: type, id: id };
        document.getElementById('reject-txid-lbl').textContent = id;
        openModal('modal-reject-confirm');
      }

      function executeRejectAction() {
        if (!lockActionButton('btn-reject-confirm', '⏳ MENOLAK...')) return;
        const type = pendingRejectContext.type;
        const id = pendingRejectContext.id;
        closeModal('modal-reject-confirm');
        closeModal('modal-detail-view');

        showActionLoading("Menolak transaksi...", `Mengubah status transaksi ${id} menjadi DITOLAK.`);

        const now = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 19).replace('T', ' ') /* jam WIB (UTC+7) */;

        if (isCanvasMode) {
          setTimeout(() => {
            if (type === 'pb') {
              const item = appData.pindahBarang.find(x => x.id === id);
              if (item) {
                item.statusPos = 'DITOLAK';
                item.penolak = currentUser.nama;
                item.waktuDitolak = now;
              }
              unlockActionButton('btn-reject-confirm');
              showActionSuccess("Transaksi Ditolak", `Pindah Barang ${id} berhasil ditolak dan tidak akan diproses lebih lanjut.`);
              menuGambarUlang('pindah-barang');
            } else if (type === 'as') {
              const item = appData.assembling.find(x => x.id === id);
              if (item) {
                item.statusPos = 'DITOLAK';
                item.penolak = currentUser.nama;
                item.waktuDitolak = now;
              }
              unlockActionButton('btn-reject-confirm');
              showActionSuccess("Transaksi Ditolak", `Assembling ${id} berhasil ditolak dan tidak akan diproses lebih lanjut.`);
              menuGambarUlang('assembling');
            }
            menuGambarUlang('histori');
          }, 350);
        } else {
          const apiMethod = (type === 'pb') ? 'apiTolakPindahBarang' : 'apiTolakAssembling';
          if (typeof google !== 'undefined' && google.script && google.script.run && google.script.run[apiMethod]) {
            runServerAction({
              key: 'TOLAK|' + type + '|' + id,
              prefix: 'TOLAK',
              method: apiMethod,
              title: "Menolak transaksi...",
              buildArgs: aid => [id, currentUser, aid],
              verify: fresh => {
                const lst = ((fresh.data || {})[type === 'pb' ? 'pindahBarang' : 'assembling']) || [];
                const t = lst.find(x => x.id === id);
                return (t && saNorm(t.statusPos) === 'DITOLAK') ? { id: id } : null;
              },
              onSuccess: res => {
                if (type === 'pb') {
                  const item = appData.pindahBarang.find(x => x.id === id);
                  if (item) {
                    item.statusPos = 'DITOLAK';
                    item.penolak = currentUser.nama;
                    item.waktuDitolak = now;
                  }
                  unlockActionButton('btn-reject-confirm');
                  showActionSuccess("Transaksi Ditolak", `Pindah Barang ${id} berhasil ditolak dan tidak akan diproses lebih lanjut.`);
                  menuGambarUlang('pindah-barang');
                } else {
                  const item = appData.assembling.find(x => x.id === id);
                  if (item) {
                    item.statusPos = 'DITOLAK';
                    item.penolak = currentUser.nama;
                    item.waktuDitolak = now;
                  }
                  unlockActionButton('btn-reject-confirm');
                  showActionSuccess("Transaksi Ditolak", `Assembling ${id} berhasil ditolak dan tidak akan diproses lebih lanjut.`);
                  menuGambarUlang('assembling');
                }
                menuGambarUlang('histori');
              },
              onFailure: info => {
                unlockActionButton('btn-reject-confirm');
                showActionError("Gagal Menolak", info.message);
              }
            });
          } else {
            unlockActionButton('btn-reject-confirm');
            showActionSuccess("Transaksi Ditolak", `Transaksi ${id} telah ditandai DITOLAK.`);
            refreshData(true);
          }
        }
      }

      function toggleAdminLocalCheck(txId, idDetail, checkEl, totalItems, type) {
        const checkKey = `${txId}_${idDetail}`;
        const newState = !adminLocalChecklist[checkKey];
        adminLocalChecklist[checkKey] = newState;

        checkEl.classList.toggle('checked', newState);

        let checkedCount = 0;
        const tx = (type === 'pb') ? appData.pindahBarang.find(x => x.id === txId) : appData.assembling.find(x => x.id === txId);
        if (tx) {
          tx.items.forEach(it => {
            if (adminLocalChecklist[`${txId}_${it.idDetail}`]) checkedCount++;
          });
        }

        const progressEl = document.getElementById('detail-modal-progress');
        if (progressEl) {
          progressEl.textContent = `${checkedCount} / ${totalItems} item diperiksa`;
        }
      }

      window.toggleAdminLocalCheck = toggleAdminLocalCheck;
      window.openRejectModal = openRejectModal;
      window.executeRejectAction = executeRejectAction;
