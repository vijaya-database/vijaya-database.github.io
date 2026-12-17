/* VIJAYA DATABASE · Pindah Barang: cek fisik staf cabang tujuan (isi lama v_pindahbarang_cekfisik.html) */
'use strict';

      let activeReportingItem = null;
      function quickAcceptItemLocally(txId, idDetail, nama, qty) {
        staffStagedInspection[idDetail] = {
          idTransaksi: txId,
          idDetail: idDetail,
          namaBarang: nama,
          hasil: 'SUDAH DITERIMA / SESUAI',
          qtyAktual: qty,
          catatan: ''
        };

        const cell = document.getElementById(`pb-detail-action-${idDetail}`);
        if (cell) {
          cell.innerHTML = `
            <span class="badge badge-done" style="font-size:11.5px;">SUDAH DITERIMA / SESUAI</span>
            <span style="font-size:10px; color:var(--primary); font-weight:800; margin-left:4px;">[BARU]</span>
            <button class="btn btn-outline btn-sm" style="padding:2px 8px; font-size:11px; margin-left:6px;" onclick="resetItemStagedState('${escapeHTML(idDetail)}')" title="Ubah pilihan">Ubah</button>
          `;
        }
        updateStaffInspectionSaveButton(txId);
      }

      function openReportIssueModal(txId, idDetail, nama, qty) {
        activeReportingItem = { txId, idDetail, nama, qty };
        document.getElementById('issue-item-name').textContent = `${nama} (Dikirim: ${qty})`;
        document.getElementById('issue-qty-val').value = '';
        document.getElementById('issue-notes').value = '';
        document.getElementById('issue-selected-type').value = '';
        
        document.querySelectorAll('#modal-report-issue .cond-btn').forEach(btn => btn.classList.remove('selected'));
        document.getElementById('issue-field-qty').style.display = 'none';
        document.getElementById('issue-field-catatan').style.display = 'none';
        document.getElementById('issue-modal-footer').style.display = 'none';

        openModal('modal-report-issue');
      }

      function selectIssueType(type) {
        document.getElementById('issue-selected-type').value = type;
        document.querySelectorAll('#modal-report-issue .cond-btn').forEach(btn => btn.classList.remove('selected'));
        
        const fieldQty = document.getElementById('issue-field-qty');
        const fieldNotes = document.getElementById('issue-field-catatan');
        const footer = document.getElementById('issue-modal-footer');

        footer.style.display = 'flex';

        if (type === 'JUMLAH KURANG') {
          document.getElementById('cond-btn-kurang').classList.add('selected');
          fieldQty.style.display = 'block';
          document.getElementById('issue-qty-label').textContent = 'QUANTITY AKTUAL DITERIMA';
          fieldNotes.style.display = 'block';
        } else if (type === 'RUSAK') {
          document.getElementById('cond-btn-rusak').classList.add('selected');
          fieldQty.style.display = 'block';
          document.getElementById('issue-qty-label').textContent = 'QUANTITY RUSAK';
          fieldNotes.style.display = 'block';
        } else if (type === 'BELUM DITERIMA') {
          document.getElementById('cond-btn-belum').classList.add('selected');
          fieldQty.style.display = 'none';
          fieldNotes.style.display = 'block';
        }
      }

      function confirmIssueModal() {
        const type = document.getElementById('issue-selected-type').value;
        const qtyVal = document.getElementById('issue-qty-val').value.trim();
        const notes = document.getElementById('issue-notes').value.trim();

        if (!type) {
          showActionError("Pemeriksaan Belum Lengkap", "Silakan pilih salah satu jenis kendala fisik barang.");
          return;
        }
        if ((type === 'JUMLAH KURANG' || type === 'RUSAK' || type === 'BELUM DITERIMA') && !notes) {
          showActionError("Pemeriksaan Belum Lengkap", "Catatan rincian kendala wajib diisi.");
          return;
        }
        if ((type === 'JUMLAH KURANG' || type === 'RUSAK') && (!qtyVal || Number(qtyVal) < 0)) {
          showActionError("Pemeriksaan Belum Lengkap", "Jumlah kuantitas terkait wajib diisi dengan benar.");
          return;
        }

        staffStagedInspection[activeReportingItem.idDetail] = {
          idTransaksi: activeReportingItem.txId,
          idDetail: activeReportingItem.idDetail,
          namaBarang: activeReportingItem.nama,
          hasil: type,
          qtyAktual: qtyVal ? Number(qtyVal) : '',
          catatan: notes
        };

        closeModal('modal-report-issue');

        const cell = document.getElementById(`pb-detail-action-${activeReportingItem.idDetail}`);
        if (cell) {
          const bClass = (type === 'BELUM DITERIMA') ? 'badge-neutral' : 'badge-danger';
          cell.innerHTML = `
            <span class="badge ${bClass}" style="font-size:11.5px;">${escapeHTML(type)}</span>
            <span style="font-size:10px; color:var(--primary); font-weight:800; margin-left:4px;">[BARU]</span>
            <button class="btn btn-outline btn-sm" style="padding:2px 8px; font-size:11px; margin-left:6px;" onclick="resetItemStagedState('${escapeHTML(activeReportingItem.idDetail)}')" title="Ubah pilihan">Ubah</button>
          `;
        }
        updateStaffInspectionSaveButton(activeReportingItem.txId);
      }

      function resetItemStagedState(idDetail) {
        delete staffStagedInspection[idDetail];
        const tx = appData.pindahBarang.find(x => x.id === activeDetailTxId);
        if (!tx) return;
        const item = tx.items.find(x => x.idDetail === idDetail);
        if (!item) return;

        const cell = document.getElementById(`pb-detail-action-${idDetail}`);
        if (cell) {
          if (item.pemeriksaan) {
            const h = item.pemeriksaan.hasil;
            const bClass = (h === 'SUDAH DITERIMA / SESUAI') ? 'badge-done' : (h === 'BELUM DITERIMA' ? 'badge-neutral' : 'badge-danger');
            cell.innerHTML = `
              <span class="badge ${bClass}" style="font-size:11.5px;">${escapeHTML(h)}</span>
              <button class="btn btn-outline btn-sm" style="padding:2px 8px; font-size:11px; margin-left:6px;" onclick="resetItemStagedState('${escapeHTML(idDetail)}')" title="Ubah pilihan">Ubah</button>
            `;
          } else {
            cell.innerHTML = `
              <div class="staff-action-group">
                <button type="button" class="btn-act-accept" onclick="quickAcceptItemLocally('${escapeHTML(tx.id)}', '${escapeHTML(item.idDetail)}', '${escapeHTML(item.nama)}', ${item.qty})">✓ DITERIMA</button>
                <button type="button" class="btn-act-issue" onclick="openReportIssueModal('${escapeHTML(tx.id)}', '${escapeHTML(item.idDetail)}', '${escapeHTML(item.nama)}', ${item.qty})" title="Laporkan Masalah">✕</button>
              </div>
            `;
          }
        }
        updateStaffInspectionSaveButton(tx.id);
      }

      function updateStaffInspectionSaveButton(txId) {
        const tx = appData.pindahBarang.find(x => x.id === txId);
        if (!tx) {
          unlockActionButton('btn-save-inspection');
          return;
        }

        const stagedList = tx.items.map(it => staffStagedInspection[it.idDetail]).filter(Boolean);
        const actionBtnContainer = document.getElementById('detail-modal-action-btn');
        const progressEl = document.getElementById('detail-modal-progress');

        if (stagedList.length > 0) {
          progressEl.textContent = `${stagedList.length} item siap disimpan`;
          actionBtnContainer.innerHTML = `
            <button class="btn btn-success btn-sm" id="btn-save-inspection" onclick="saveAllStagedInspections('${escapeHTML(tx.id)}')">
              ✓ SIMPAN PEMERIKSAAN (${stagedList.length})
            </button>
          `;
        } else {
          progressEl.textContent = '';
          actionBtnContainer.innerHTML = '';
        }
      }

      function saveAllStagedInspections(txId) {
        if (!lockActionButton('btn-save-inspection', '⏳ MENYIMPAN...')) return;
        const tx = appData.pindahBarang.find(x => x.id === txId);
        if (!tx) {
          unlockActionButton('btn-save-inspection');
          return;
        }

        const stagedList = tx.items.map(it => staffStagedInspection[it.idDetail]).filter(Boolean);
        if (stagedList.length === 0) {
          unlockActionButton('btn-save-inspection');
          showActionError("Pemeriksaan Gagal Disimpan", "Belum ada item pemeriksaan fisik yang ditandai.");
          return;
        }

        showActionLoading("Menyimpan pemeriksaan...", "Mengirim laporan kondisi fisik barang ke server.");

        let sendIndex = 0;
        let lastOverallStatus = tx.statusFisik;

        function sendNext() {
          if (sendIndex >= stagedList.length) {
            stagedList.forEach(st => {
              delete staffStagedInspection[st.idDetail];
            });
            unlockActionButton('btn-save-inspection');
            showActionSuccess("Pemeriksaan Tersimpan", "Hasil pemeriksaan fisik barang berhasil disimpan.");
            openDetailView('pb', txId);
            menuGambarUlang('histori');
            renderPbCards();
            return;
          }

          const payload = stagedList[sendIndex];
          if (isCanvasMode) {
            const item = tx.items.find(x => x.idDetail === payload.idDetail);
            if (item) {
              item.pemeriksaan = {
                hasil: payload.hasil,
                qtyAktual: payload.qtyAktual,
                catatan: payload.catatan,
                waktu: new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 19).replace('T', ' ') /* jam WIB (UTC+7) */,
                pemeriksa: currentUser.nama
              };
            }
            sendIndex++;
            setTimeout(sendNext, 120);
          } else {
            runServerAction({
              key: 'INSP|' + payload.idTransaksi + '|' + payload.idDetail + '|' + saNorm(payload.hasil) + '|' + (payload.qtyAktual || '') + '|' + saNorm(payload.catatan),
              prefix: 'INSP',
              method: 'apiSubmitPemeriksaanFisikItem',
              title: "Menyimpan pemeriksaan...",
              buildArgs: aid => [Object.assign({}, payload, { clientActionId: aid }), currentUser],
              baseline: () => {
                const it0 = tx.items.find(x => x.idDetail === payload.idDetail);
                return { had: !!(it0 && it0.pemeriksaan) };
              },
              verify: (fresh, entry) => {
                if (entry.baseline && entry.baseline.had) return null;
                const t = (((fresh.data || {}).pindahBarang) || []).find(x => x.id === payload.idTransaksi);
                const it1 = t && (t.items || []).find(x => x.idDetail === payload.idDetail);
                return (it1 && it1.pemeriksaan) ? { id: payload.idDetail, overallStatus: t.statusFisik } : null;
              },
              onSuccess: res => {
                const item = tx.items.find(x => x.idDetail === payload.idDetail);
                if (item) {
                  item.pemeriksaan = {
                    hasil: payload.hasil,
                    qtyAktual: payload.qtyAktual,
                    catatan: payload.catatan,
                    waktu: new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 19).replace('T', ' ') /* jam WIB (UTC+7) */,
                    pemeriksa: currentUser.nama
                  };
                }
                if (res.overallStatus) {
                  tx.statusFisik = res.overallStatus;
                  lastOverallStatus = res.overallStatus;
                }
                // Item yang sudah tersimpan tidak boleh terkirim lagi saat user mengulang simpan
                delete staffStagedInspection[payload.idDetail];
                sendIndex++;
                if (sendIndex < stagedList.length) showActionLoading("Menyimpan pemeriksaan...", "Mengirim laporan kondisi fisik barang ke server.");
                sendNext();
              },
              onFailure: info => {
                unlockActionButton('btn-save-inspection');
                showActionError("Pemeriksaan Gagal Disimpan", info.message);
              }
            });
          }
        }

        sendNext();
      }

      window.quickAcceptItemLocally = quickAcceptItemLocally;
      window.openReportIssueModal = openReportIssueModal;
      window.selectIssueType = selectIssueType;
      window.confirmIssueModal = confirmIssueModal;
      window.resetItemStagedState = resetItemStagedState;
      window.saveAllStagedInspections = saveAllStagedInspections;
