/* VIJAYA DATABASE · Pindah Barang: form input staf (isi lama v_pindahbarang_kode.html) */
'use strict';

      function initPbStaffForm() {
        document.getElementById('pb-items-list').innerHTML = '';
        addPbRow(false);
        document.getElementById('pb-pic').value = '';
      }

      function addPbRow(doScroll = true) {
        const list = document.getElementById('pb-items-list');
        const row = document.createElement('div');
        row.className = 'item-row';
        row.innerHTML = `
          <span class="hapus-wrap"><input type="text" class="input-control uppercase pb-item-name" placeholder="Nama Barang"><button type="button" class="hapus-x" tabindex="-1" aria-label="Hapus isian"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></span>
          <input type="number" class="input-control pb-item-qty" placeholder="Qty" min="1">
          <select class="select-control pb-item-satuan">
            <option value="BAL">BAL</option>
            <option value="PCS">PCS</option>
            <option value="PAK">PAK</option>
            <option value="DUS">DUS</option>
          </select>
          <button class="icon-btn-delete" title="Hapus" onclick="removeRow(this)">🗑</button>
        `;
        list.appendChild(row);

        if (doScroll) {
          const scrollBox = document.getElementById('pb-items-scroll-box');
          if (scrollBox) {
            row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
          const nameInput = row.querySelector('.pb-item-name');
          if (nameInput) {
            setTimeout(() => { nameInput.focus(); }, 80);
          }
        }
      }

      function openPbConfirmModal() {
        unlockActionButton('btn-pb-confirm-submit');
        const pic = document.getElementById('pb-pic').value.trim();
        const rows = document.querySelectorAll('#pb-items-list .item-row');
        
        let validItems = [];
        let invalidRows = [];

        rows.forEach((r, idx) => {
          const rowNum = idx + 1;
          const n = r.querySelector('.pb-item-name').value.trim();
          const qStr = r.querySelector('.pb-item-qty').value.trim();
          const q = Number(qStr);
          const s = r.querySelector('.pb-item-satuan').value;

          const isCompletelyEmpty = (!n && !qStr);
          if (isCompletelyEmpty) return;

          const isNameFilled = n.length > 0;
          const isQtyValid = qStr.length > 0 && !isNaN(q) && q > 0;

          if (!isNameFilled || !isQtyValid) {
            invalidRows.push(rowNum);
          } else {
            validItems.push({ nama: n, qty: q, satuan: s });
          }
        });

        if (invalidRows.length > 0) {
          return showActionError("Pindah Barang Gagal", `Baris barang ke-${invalidRows.join(', ')} belum lengkap. Lengkapi Nama Barang dan Qty valid (> 0).`);
        }

        if (validItems.length === 0) {
          return showActionError("Pindah Barang Gagal", "Lengkapi minimal 1 baris item barang.");
        }

        if (!pic) {
          return showActionError("Pindah Barang Gagal", "PIC pengirim wajib diisi.");
        }

        let summary = `<strong>Tujuan:</strong> ${escapeHTML(document.getElementById('pb-tujuan').value.toUpperCase())}<br><strong>PIC:</strong> ${escapeHTML(pic.toUpperCase())}<br><strong>Daftar Item:</strong><br>`;
        validItems.forEach(it => {
          summary += `• ${escapeHTML(it.nama.toUpperCase())} (${it.qty} ${escapeHTML(it.satuan.toUpperCase())})<br>`;
        });

        document.getElementById('pb-confirm-summary').innerHTML = summary;
        openModal('modal-pb-confirm');
      }

      function submitPbAction() {
        if (!lockActionButton('btn-pb-confirm-submit', '⏳ MENYIMPAN...')) { showActionLoading('Masih diproses', 'Data sedang dikirim, tunggu sebentar. Jangan tekan lagi.'); return; }
        closeModal('modal-pb-confirm');
        showActionLoading("Mengirim Pindah Barang...", "Mengirim data mutasi ke server antrean.");

        const rows = document.querySelectorAll('#pb-items-list .item-row');
        let items = [];

        rows.forEach(r => {
          const n = r.querySelector('.pb-item-name').value.trim();
          const qStr = r.querySelector('.pb-item-qty').value.trim();
          const s = r.querySelector('.pb-item-satuan').value;
          const q = Number(qStr);
          if (n && !isNaN(q) && q > 0) {
            items.push({ nama: n, qty: q, satuan: s });
          }
        });

        const payload = {
          cabangTujuan: document.getElementById('pb-tujuan').value,
          pic: document.getElementById('pb-pic').value.trim(),
          items: items
        };

        if (isCanvasMode) {
          setTimeout(() => {
            const newId = getNextMaxId(appData.pindahBarang, 'PB');
            const now = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 19).replace('T', ' ') /* jam WIB (UTC+7) */;
            const createdTx = {
              id: newId,
              waktu: now,
              cabangAsal: currentUser.cabang,
              cabangTujuan: payload.cabangTujuan,
              pic: payload.pic.toUpperCase(),
              statusPos: 'PENDING',
              statusFisik: 'BARANG FISIK : BELUM DITERIMA',
              pembuat: currentUser.nama,
              items: payload.items.map((it, idx) => ({
                idDetail: `${newId}-D${idx + 1}`,
                nama: it.nama.toUpperCase(),
                qty: it.qty,
                satuan: it.satuan,
                pemeriksaan: null
              }))
            };
            appData.pindahBarang.unshift(createdTx);

            unlockActionButton('btn-pb-confirm-submit');
            showActionSuccess("Pindah Barang Berhasil", `Transaksi ${newId} berhasil dikirim ke antrean pending.`);
            initPbStaffForm();
            refreshData(true);
          }, 400);
        } else {
          runServerAction({
            key: 'PB|' + currentUser.username + '|' + JSON.stringify(payload),
            prefix: 'PB',
            method: 'apiSubmitPindahBarang',
            title: "Mengirim Pindah Barang...",
            buildArgs: aid => [Object.assign({}, payload, { clientActionId: aid }), currentUser],
            baseline: () => saIdSet(appData.pindahBarang),
            verify: (fresh, entry) => {
              const key = it => [saNorm(it.nama), Number(it.qty), saNorm(it.satuan)].join('|');
              const want = payload.items.map(key).sort().join(';');
              const hit = (((fresh.data || {}).pindahBarang) || []).find(tx =>
                !entry.baseline[tx.id] &&
                saNorm(tx.pic) === saNorm(payload.pic) &&
                saNorm(tx.cabangTujuan) === saNorm(payload.cabangTujuan) &&
                (!tx.pembuat || saNorm(tx.pembuat) === saNorm(currentUser.nama)) &&
                (tx.items || []).map(key).sort().join(';') === want);
              return hit ? { id: hit.id } : null;
            },
            onSuccess: res => {
              unlockActionButton('btn-pb-confirm-submit');
              showActionSuccess("Pindah Barang Berhasil", `Transaksi ${res.id || ''} berhasil disimpan. Simpan nomor ini sebagai bukti.`);
              initPbStaffForm();
              refreshData(true);
            },
            onFailure: info => {
              unlockActionButton('btn-pb-confirm-submit');
              showActionError("Pindah Barang Gagal", info.message);
            }
          });
        }
      }

      function resetPbFilter() {
        document.getElementById('pb-filter-asal').value = '';
        document.getElementById('pb-filter-tujuan').value = '';
        renderPbCards();
      }
      window.addPbRow = addPbRow;
      window.openPbConfirmModal = openPbConfirmModal;
      window.submitPbAction = submitPbAction;
      window.resetPbFilter = resetPbFilter;

      // ===== Daftar ke Inti (dipanggil Inti saja, bukan oleh menu lain) =====
      daftarMenu('pindah-barang', {
        dimuat() { populateBranchDropdowns(['pb-tujuan', 'pb-filter-asal', 'pb-filter-tujuan']); },
        siapkan() {
          const isStaff = currentUser.role === 'STAFF';
          document.getElementById('pb-staff-container').style.display = isStaff ? 'block' : 'none';
          document.getElementById('pb-admin-container').style.display = isStaff ? 'none' : 'block';
          if (!isStaff) return;
          document.getElementById('pb-asal').value = currentUser.cabang;
          const selTujuan = document.getElementById('pb-tujuan');
          selTujuan.innerHTML = '';
          BRANCHES.filter(b => b !== currentUser.cabang).forEach(b => {
            const opt = document.createElement('option');
            opt.value = b;
            opt.textContent = b;
            selTujuan.appendChild(opt);
          });
          initPbStaffForm();
        },
        tampil() { if (currentUser?.role === 'ADMIN / OWNER') renderPbCards(); },
        gambarUlang() { renderPbCards(); }
      });
