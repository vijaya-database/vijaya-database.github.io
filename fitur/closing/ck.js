/* VIJAYA DATABASE · Closing Kasir: form staf + daftar admin (isi lama v_closing_kode.html) */
'use strict';

      function initCkStaffForm() {
        document.getElementById('ck-staff-nama').value = '';
        document.getElementById('ck-cash-pos').value = '';
        document.getElementById('ck-expense-list').innerHTML = '';
        calculateClosingTotal();
      }

      function addExpenseRow() {
        const list = document.getElementById('ck-expense-list');
        const row = document.createElement('div');
        row.style.display = 'grid';
        row.style.gridTemplateColumns = '1fr 180px 42px';
        row.style.gap = '10px';
        row.style.alignItems = 'center';
        row.style.marginBottom = '10px';
        row.innerHTML = `
          <span class="hapus-wrap"><input type="text" class="input-control uppercase ck-exp-name" placeholder="Nama / Keterangan Pengeluaran"><button type="button" class="hapus-x" tabindex="-1" aria-label="Hapus isian"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></span>
          <input type="text" class="input-control ck-exp-nom" placeholder="Rp 0" oninput="formatRupiahInput(this); calculateClosingTotal();">
          <button class="icon-btn-delete" onclick="this.parentElement.remove(); calculateClosingTotal();">🗑</button>
        `;
        list.appendChild(row);

        row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        const expInput = row.querySelector('.ck-exp-name');
        if (expInput) {
          setTimeout(() => { expInput.focus(); }, 80);
        }
      }

      function calculateClosingTotal() {
        const rawPos = parseRupiah(document.getElementById('ck-cash-pos').value);
        let totalExp = 0;
        document.querySelectorAll('.ck-exp-nom').forEach(el => totalExp += parseRupiah(el.value));
        document.getElementById('ck-total-pengeluaran-lbl').textContent = formatRupiahStr(totalExp);
        document.getElementById('ck-total-setoran-lbl').textContent = formatRupiahStr(rawPos - totalExp);
      }

      function openClosingConfirmModal() {
        unlockActionButton('btn-ck-confirm-submit');
        const staff = document.getElementById('ck-staff-nama').value.trim();
        const cashPos = parseRupiah(document.getElementById('ck-cash-pos').value);

        if (!staff) return showActionError("Closing Kasir Gagal", "Nama counter / staff penghitung wajib diisi.");
        if (cashPos <= 0) return showActionError("Closing Kasir Gagal", "Cash sesuai POS wajib diisi dan lebih dari 0.");

        const expRows = document.querySelectorAll('#ck-expense-list > div');
        let validExpenses = [];
        let invalidExpRows = [];

        expRows.forEach((r, idx) => {
          const rowNum = idx + 1;
          const name = r.querySelector('.ck-exp-name').value.trim();
          const nomStr = r.querySelector('.ck-exp-nom').value.trim();
          const nom = parseRupiah(nomStr);

          const isCompletelyEmpty = (!name && (!nomStr || nom === 0));
          if (isCompletelyEmpty) return;

          const isNameFilled = name.length > 0;
          const isNomValid = nomStr.length > 0 && nom > 0;

          if (!isNameFilled || !isNomValid) {
            invalidExpRows.push(rowNum);
          } else {
            validExpenses.push({ nama: name, nominal: nom });
          }
        });

        if (invalidExpRows.length > 0) {
          return showActionError("Closing Kasir Gagal", `Pengeluaran ke-${invalidExpRows.join(', ')} belum lengkap.`);
        }

        let totalExp = 0;
        validExpenses.forEach(e => { totalExp += e.nominal; });

        let expDetailHtml = '';
        if (validExpenses.length > 0) {
          expDetailHtml = '<div style="margin-top:6px; font-size:13px; max-height:100px; overflow-y:auto; border-top:1px dashed #cbd5e1; padding-top:6px;">';
          validExpenses.forEach(e => {
            expDetailHtml += `• ${escapeHTML(e.nama.toUpperCase())}: ${formatRupiahStr(e.nominal)}<br>`;
          });
          expDetailHtml += '</div>';
        }

        document.getElementById('ck-confirm-summary').innerHTML = `
          <div><strong>Cabang:</strong> ${escapeHTML(currentUser.cabang.toUpperCase())}</div>
          <div><strong>Counter / Staff:</strong> ${escapeHTML(staff.toUpperCase())}</div>
          <div style="margin-top:6px;"><strong>Cash POS:</strong> ${formatRupiahStr(cashPos)}</div>
          <div><strong>Pengeluaran (${validExpenses.length}):</strong> ${formatRupiahStr(totalExp)}</div>
          ${expDetailHtml}
          <div style="font-size:16px; font-weight:800; color:var(--accent-green-dark); margin-top:8px;">
            SISA CASH BERSIH (SETORAN): ${formatRupiahStr(cashPos - totalExp)}
          </div>
        `;
        openModal('modal-ck-confirm');
      }

      function submitCkAction() {
        if (!lockActionButton('btn-ck-confirm-submit', '⏳ MENYIMPAN...')) { showActionLoading('Masih diproses', 'Data sedang dikirim, tunggu sebentar. Jangan tekan lagi.'); return; }
        closeModal('modal-ck-confirm');
        showActionLoading("Mengirim Closing Kasir...", "Merekam setoran dan catatan pengeluaran harian.");

        const cashPos = parseRupiah(document.getElementById('ck-cash-pos').value);
        const expRows = document.querySelectorAll('#ck-expense-list > div');
        let expenses = [];
        let totalExp = 0;

        expRows.forEach((r, idx) => {
          const n = r.querySelector('.ck-exp-name').value.trim();
          const val = parseRupiah(r.querySelector('.ck-exp-nom').value);
          if (n && val > 0) {
            expenses.push({ idDetail: 'EXP-' + (idx + 1), nama: n, nominal: val });
            totalExp += val;
          }
        });

        const payload = {
          namaStaffHitung: document.getElementById('ck-staff-nama').value.trim(),
          cashPos: cashPos,
          totalPengeluaran: totalExp,
          totalSetoran: cashPos - totalExp,
          pengeluaran: expenses
        };

        if (isCanvasMode) {
          setTimeout(() => {
            const newId = getNextMaxId(appData.closing, 'CK');
            const now = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 19).replace('T', ' ') /* jam WIB (UTC+7) */;
            const createdTx = {
              id: newId,
              cabang: currentUser.cabang,
              namaStaffHitung: payload.namaStaffHitung.toUpperCase(),
              waktu: now,
              cashPos: payload.cashPos,
              totalPengeluaran: payload.totalPengeluaran,
              totalSetoran: payload.totalSetoran,
              statusClosing: 'TERBARU',
              pembuat: currentUser.nama,
              pengeluaran: payload.pengeluaran
            };
            appData.closing.unshift(createdTx);

            unlockActionButton('btn-ck-confirm-submit');
            showActionSuccess("Closing Kasir Berhasil", `Closing kasir ${newId} berhasil disimpan.`);
            initCkStaffForm();
            refreshData(true);
          }, 400);
        } else {
          runServerAction({
            key: 'CK|' + currentUser.username + '|' + JSON.stringify(payload),
            prefix: 'CK',
            method: 'apiSubmitClosing',
            title: "Mengirim Closing Kasir...",
            buildArgs: aid => [Object.assign({}, payload, { clientActionId: aid }), currentUser],
            baseline: () => saIdSet(appData.closing),
            verify: (fresh, entry) => {
              const hit = (((fresh.data || {}).closing) || []).find(tx =>
                !entry.baseline[tx.id] &&
                saNorm(tx.namaStaffHitung) === saNorm(payload.namaStaffHitung) &&
                Number(tx.cashPos) === Number(payload.cashPos) &&
                Number(tx.totalPengeluaran) === Number(payload.totalPengeluaran) &&
                (!tx.pembuat || saNorm(tx.pembuat) === saNorm(currentUser.nama)));
              return hit ? { id: hit.id } : null;
            },
            onSuccess: res => {
              unlockActionButton('btn-ck-confirm-submit');
              showActionSuccess("Closing Kasir Berhasil", `Closing kasir ${res.id || ''} berhasil disimpan.`);
              initCkStaffForm();
              refreshData(true);
            },
            onFailure: info => {
              unlockActionButton('btn-ck-confirm-submit');
              showActionError("Closing Kasir Gagal", info.message);
            }
          });
        }
      }

      function renderCkCards() {
        const container = document.getElementById('ck-cards-wrapper');
        if (!container) return;
        container.innerHTML = '';

        let list = appData.closing || [];
        const filterDate = document.getElementById('ck-filter-date').value;
        const filterCabang = document.getElementById('ck-filter-cabang').value;

        if (filterDate) list = list.filter(x => extractDateOnly(x.waktu) === filterDate);
        if (filterCabang) list = list.filter(x => x.cabang === filterCabang);

        if (list.length === 0) {
          container.innerHTML = '<div style="color:var(--text-muted); font-size:14px; font-weight:700;">Tidak ada data closing kasir.</div>';
          return;
        }

        list.forEach(tx => {
          const card = document.createElement('div');
          card.className = 'tx-card';

          let expHtml = '';
          tx.pengeluaran.forEach(e => {
            expHtml += `<div style="display:flex; justify-content:space-between; padding:3px 0;">
              <span>• ${escapeHTML(e.nama)}</span>
              <strong>Rp ${Number(e.nominal).toLocaleString('id-ID')}</strong>
            </div>`;
          });

          card.innerHTML = `
            <div class="tx-card-header">
              <div>
                <div class="tx-id">${escapeHTML(tx.id)}</div>
                <div class="tx-time">${escapeHTML(tx.waktu)}</div>
              </div>
              <span class="badge ${tx.statusClosing === 'TERBARU' ? 'badge-done' : 'badge-neutral'}">${escapeHTML(tx.statusClosing)}</span>
            </div>
            <div style="font-size:14px; font-weight:800;">CABANG: ${escapeHTML(tx.cabang)} • COUNTER: ${escapeHTML(tx.namaStaffHitung)}</div>
            <div style="margin:2px 0; font-size:13.5px;">Cash POS: <strong>Rp ${Number(tx.cashPos).toLocaleString('id-ID')}</strong></div>
            <div class="tx-items-box">${expHtml || '<em>Tidak ada pengeluaran</em>'}</div>
            <div style="display:flex; justify-content:space-between; font-size:13px; color:var(--text-muted);">
              <span>Total Pengeluaran:</span>
              <span>Rp ${Number(tx.totalPengeluaran).toLocaleString('id-ID')}</span>
            </div>
            <div style="display:flex; justify-content:space-between; font-size:16px; font-weight:800; color:var(--accent-green-dark); border-top:1.5px solid #e2e8f0; padding-top:6px;">
              <span>SISA CASH BERSIH:</span>
              <span>Rp ${Number(tx.totalSetoran).toLocaleString('id-ID')}</span>
            </div>
          `;
          container.appendChild(card);
        });
      }

      function resetCkFilter() {
        document.getElementById('ck-filter-date').value = getJakartaTodayStr();
        document.getElementById('ck-filter-cabang').value = '';
        renderCkCards();
      }
      window.addExpenseRow = addExpenseRow;
      window.calculateClosingTotal = calculateClosingTotal;
      window.openClosingConfirmModal = openClosingConfirmModal;
      window.submitCkAction = submitCkAction;
      window.renderCkCards = renderCkCards;
      window.resetCkFilter = resetCkFilter;

      // ===== Daftar ke Inti (dipanggil Inti saja, bukan oleh menu lain) =====
      daftarMenu('closing', {
        dimuat() {
          populateBranchDropdowns(['ck-filter-cabang']);
          const ckFilterDate = document.getElementById('ck-filter-date');
          if (ckFilterDate) ckFilterDate.value = getJakartaTodayStr();
        },
        siapkan() {
          const isStaff = currentUser.role === 'STAFF';
          document.getElementById('ck-staff-container').style.display = isStaff ? 'block' : 'none';
          document.getElementById('ck-admin-container').style.display = isStaff ? 'none' : 'block';
          if (!isStaff) return;
          document.getElementById('ck-cabang').value = currentUser.cabang;
          initCkStaffForm();
        },
        tampil() { if (currentUser?.role === 'ADMIN / OWNER') renderCkCards(); },
        gambarUlang() { renderCkCards(); }
      });
