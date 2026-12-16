/* VIJAYA DATABASE · Arsip Bulanan: preview, jalankan arsip, lihat di Histori (isi lama v_arsip_kode2.html) */
'use strict';

      function renderArsipEligibilityPanel(data, dari, sampai) {
        const panel = document.getElementById('arsip-eligibility-panel');
        const prevPanel = document.getElementById('arsip-preview-panel');
        if (!panel) return;

        // Reset panel preview jika hasil kelayakan diperbarui
        if (prevPanel) {
          prevPanel.innerHTML = '';
          prevPanel.style.display = 'none';
        }
        currentArsipPreview = null;

        const blockingList = data.blockingItems || [];
        const hasBlocking = blockingList.length > 0;

        let statusClass = 'empty';
        if (hasBlocking) statusClass = 'pending';
        else if (data.siapArsip) statusClass = 'ready';

        let contentHtml = '';

        if (hasBlocking) {
          let blockingCardsHtml = '';
          blockingList.forEach(item => {
            const isPB = (item.tab === 'pb' || item.jenis === 'Pindah Barang');
            let metaInfoHtml = '';

            if (isPB) {
              const fisikLabel = item.statusFisik || 'BARANG FISIK : BELUM DITERIMA';
              metaInfoHtml = `
                <div class="blocking-item-meta">
                  <div>Rute: <strong>${escapeHTML(item.rute || (item.cabangAsal + ' → ' + item.cabangTujuan))}</strong> • PIC: <strong>${escapeHTML(item.pic || '-')}</strong></div>
                  <div style="margin-top:2px;">Status Fisik: <span style="font-weight:700; color:#475569;">${escapeHTML(fisikLabel)}</span></div>
                </div>
              `;
            } else {
              metaInfoHtml = `
                <div class="blocking-item-meta">
                  <div>Cabang: <strong>${escapeHTML(item.cabang || '-')}</strong> • PIC: <strong>${escapeHTML(item.pic || '-')}</strong></div>
                </div>
              `;
            }

            blockingCardsHtml += `
              <div class="blocking-item-card">
                <div class="blocking-item-header">
                  <div style="display:flex; align-items:center; gap:8px;">
                    <span class="blocking-item-id">${escapeHTML(item.id)}</span>
                    <span class="badge badge-neutral" style="font-size:11.5px;">${escapeHTML(item.jenis)}</span>
                  </div>
                  <div>
                    ${renderStatusBadge(item.statusPos)}
                  </div>
                </div>
                ${metaInfoHtml}
                <div class="blocking-item-reason">
                  ${IKON_TEKS.awas}Alasan: ${escapeHTML(item.alasan)}
                </div>
                <div class="blocking-item-footer">
                  <button type="button" class="btn btn-primary btn-sm" onclick="trackingLihatDiHistori('${escapeHTML(item.tab || 'pb')}', '${escapeHTML(item.id)}', '${escapeHTML(item.tanggal || '')}')">
                    LIHAT DI HISTORI
                  </button>
                </div>
              </div>
            `;
          });

          contentHtml = `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
              <span style="font-size:16px; font-weight:900; color:var(--accent-red);">${statusArsipHTML(data.statusMessage)}</span>
              <span class="badge badge-danger">${blockingList.length} Transaksi Penghambat</span>
            </div>
            <div style="font-size:13.5px; color:#475569; line-height:1.5;">${escapeHTML(data.message)}</div>
            
            <div style="font-size:13px; font-weight:800; color:#334155; margin-top:4px;">
              Daftar Transaksi yang Belum Memenuhi Syarat:
            </div>
            <div class="blocking-items-container">
              ${blockingCardsHtml}
            </div>

            <div style="font-size:12.5px; color:#64748b; font-weight:600; margin-top:4px;">
              Selesaikan transaksi terkait melalui menu operasional masing-masing, lalu tekan tombol <strong>CEK KELAYAKAN</strong> kembali.
            </div>
          `;
        } else if (data.siapArsip) {
          contentHtml = `
            <div style="display:flex; justify-content:space-between; align-items:center;">
              <span style="font-size:16px; font-weight:900; color:#047857;">${statusArsipHTML(data.statusMessage)}</span>
              <span class="badge badge-done">0 PENGHAMBAT • SIAP PROSES</span>
            </div>
            <div style="font-size:13.5px; color:#334155; line-height:1.5;">${escapeHTML(data.message)}</div>
            <div style="display:flex; justify-content:flex-end; margin-top:4px;">
              <button class="btn btn-primary" onclick="loadPreviewArsip('${escapeHTML(dari)}', '${escapeHTML(sampai)}')">
                ${IKON_TEKS.mata}LIHAT PREVIEW ARSIP
              </button>
            </div>
          `;
        } else {
          contentHtml = `
            <div style="font-size:15px; font-weight:800; color:#475569;">${statusArsipHTML(data.statusMessage)}</div>
            <div style="font-size:13px; color:#64748b;">${escapeHTML(data.message)}</div>
          `;
        }

        panel.className = `archive-status-card ${statusClass}`;
        panel.innerHTML = contentHtml;
        panel.style.display = 'flex';
      }

      function trackingLihatDiHistori(tab, txId, tanggalStr) {
        if (!tab || !txId) return;

        // 1. Pindah ke menu Histori (Inti memuat Histori dulu bila belum pernah dibuka)
        navigateMenu('histori').then(ok => { if (ok) lanjutLihatDiHistori(tab, txId, tanggalStr); });
      }

      function lanjutLihatDiHistori(tab, txId, tanggalStr) {
        // 2. Aktifkan tab sesuai jenis transaksi ('pb' atau 'as')
        switchHistoriTab(tab);

        // 3. Atur filter tanggal agar mencakup tanggal transaksi
        if (tanggalStr) {
          const histFrom = document.getElementById('hist-filter-from');
          const histTo = document.getElementById('hist-filter-to');
          if (histFrom) histFrom.value = tanggalStr;
          if (histTo) histTo.value = tanggalStr;
          historiDateManuallyChanged = true;
          renderHistoriCards();
        }

        // 4. Scroll ke kartu transaksi terkait dan berikan highlight lembut
        setTimeout(() => {
          const targetCard = document.getElementById(`hist-card-${txId}`);
          if (targetCard) {
            targetCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
            targetCard.style.transition = 'all 0.3s ease';
            targetCard.style.borderColor = '#A8626A';
            targetCard.style.boxShadow = '0 0 0 3px rgba(37, 99, 235, 0.35)';
            setTimeout(() => {
              targetCard.style.borderColor = '';
              targetCard.style.boxShadow = '';
            }, 3000);
          }
        }, 120);
      }

      function loadPreviewArsip(dari, sampai) {
        showActionLoading("Menyiapkan daftar...", `Mengumpulkan rincian transaksi periode ${dari} s/d ${sampai}.`);

        const handlePreviewResult = (res) => {
          if (!res.success) {
            showActionError("Daftar Gagal Dimuat", res.message || "Gagal memuat preview arsip.");
            return;
          }
          currentArsipPreview = res;
          renderArsipPreviewPanel(res);
          closeActionNotification();
        };

        if (isCanvasMode) {
          setTimeout(() => {
            const pbCandidates = (appData.pindahBarang || []).filter(x => {
              const d = extractDateOnly(x.waktu);
              return d >= dari && d <= sampai;
            });
            const asCandidates = (appData.assembling || []).filter(x => {
              const d = extractDateOnly(x.waktu);
              return d >= dari && d <= sampai;
            });
            const ckCandidates = (appData.closing || []).filter(x => {
              const d = extractDateOnly(x.waktu);
              return d >= dari && d <= sampai;
            });

            let pbDetailCount = 0;
            pbCandidates.forEach(x => pbDetailCount += (x.items ? x.items.length : 0));
            let asDetailCount = 0;
            asCandidates.forEach(x => asDetailCount += (x.items ? x.items.length : 0));
            let ckDetailCount = 0;
            ckCandidates.forEach(x => ckDetailCount += (x.pengeluaran ? x.pengeluaran.length : 0));

            const totalRows = pbCandidates.length + pbDetailCount + asCandidates.length + asDetailCount + ckCandidates.length + ckDetailCount;

            const res = {
              success: true,
              siapArsip: true,
              periode: { dari: dari, sampai: sampai },
              counts: {
                pbHeader: pbCandidates.length,
                pbDetail: pbDetailCount,
                pbPenerimaan: 0,
                asHeader: asCandidates.length,
                asDetail: asDetailCount,
                ckHeader: ckCandidates.length,
                ckDetail: ckDetailCount,
                totalSemuaBaris: totalRows
              },
              transactionIds: {
                pindahBarang: pbCandidates.map(x => x.id),
                assembling: asCandidates.map(x => x.id),
                closing: ckCandidates.map(x => x.id)
              }
            };
            handlePreviewResult(res);
          }, 350);
        } else {
          runReadAction({
            method: 'apiPreviewArsip',
            args: [dari, sampai, currentUser],
            failMsg: "Koneksi ke server gagal saat mengambil preview. Silakan coba lagi.",
            onResult: handlePreviewResult,
            onFailure: msg => showActionError("Daftar Gagal Dimuat", msg)
          });
        }
      }

      function renderArsipPreviewPanel(res) {
        const panel = document.getElementById('arsip-preview-panel');
        if (!panel) return;

        const counts = res.counts || {};
        const txIds = res.transactionIds || {};

        let pbIdStr = (txIds.pindahBarang && txIds.pindahBarang.length > 0) ? txIds.pindahBarang.slice(0, 15).join(', ') : '-';
        if (txIds.pindahBarang && txIds.pindahBarang.length > 15) pbIdStr += ` (+${txIds.pindahBarang.length - 15} lainnya)`;

        let asIdStr = (txIds.assembling && txIds.assembling.length > 0) ? txIds.assembling.slice(0, 15).join(', ') : '-';
        if (txIds.assembling && txIds.assembling.length > 15) asIdStr += ` (+${txIds.assembling.length - 15} lainnya)`;

        let ckIdStr = (txIds.closing && txIds.closing.length > 0) ? txIds.closing.slice(0, 15).join(', ') : '-';
        if (txIds.closing && txIds.closing.length > 15) ckIdStr += ` (+${txIds.closing.length - 15} lainnya)`;

        panel.innerHTML = `
          <div style="border-top:1.5px dashed var(--border-color); padding-top:16px;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px;">
              <div>
                <span style="font-size:15px; font-weight:800; color:#0f172a;">RINCIAN PREVIEW ARSIP (${escapeHTML(res.periode.dari)} s/d ${escapeHTML(res.periode.sampai)})</span>
                <div style="font-size:12.5px; color:var(--text-muted); font-weight:600;">Data akan disalin dan diverifikasi ke VIJAYA DATABASE ARSIP.</div>
              </div>
              <span class="badge badge-done" style="font-size:13px;">Total ${counts.totalSemuaBaris || 0} Baris Data</span>
            </div>

            <div class="archive-stat-grid">
              <div class="archive-stat-item">
                <span class="archive-stat-item-label">Header PB</span>
                <span class="archive-stat-item-val">${counts.pbHeader || 0}</span>
                <span style="font-size:11px; color:#64748b; font-weight:600;">${counts.pbDetail || 0} Detail • ${counts.pbPenerimaan || 0} Rcv</span>
              </div>
              <div class="archive-stat-item">
                <span class="archive-stat-item-label">Header Assembling</span>
                <span class="archive-stat-item-val">${counts.asHeader || 0}</span>
                <span style="font-size:11px; color:#64748b; font-weight:600;">${counts.asDetail || 0} Detail</span>
              </div>
              <div class="archive-stat-item">
                <span class="archive-stat-item-label">Closing Kasir</span>
                <span class="archive-stat-item-val">${counts.ckHeader || 0}</span>
                <span style="font-size:11px; color:#64748b; font-weight:600;">${counts.ckDetail || 0} Pengeluaran</span>
              </div>
            </div>

            <div style="background:#f8fafc; border:1px solid var(--border-color); border-radius:var(--radius-sm); padding:12px; margin-top:14px; font-size:12.5px; color:#334155; line-height:1.6;">
              <div><strong>ID Pindah Barang:</strong> ${escapeHTML(pbIdStr)}</div>
              <div><strong>ID Assembling:</strong> ${escapeHTML(asIdStr)}</div>
              <div><strong>ID Closing:</strong> ${escapeHTML(ckIdStr)}</div>
            </div>

            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:18px; padding-top:12px; border-top:1px solid #e2e8f0;">
              <span style="font-size:12.5px; color:#64748b; font-weight:700;">${IKON_TEKS.awas}Proses arsip hanya dapat dijalankan setelah verifikasi preview selesai.</span>
              <button class="btn btn-danger-solid" id="btn-run-arsip-data" onclick="openArsipConfirmModal()">
                ${IKON_TEKS.kotak}ARSIPKAN DATA
              </button>
            </div>
          </div>
        `;
        panel.style.display = 'block';
        panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }

      function openArsipConfirmModal() {
        if (!currentArsipPreview || !currentArsipPreview.periode) {
          showActionError("Belum Bisa Diarsipkan", "Silakan periksa kelayakan dan buka preview terlebih dahulu.");
          return;
        }

        const counts = currentArsipPreview.counts || {};
        const summaryHtml = `
          <strong>Periode:</strong> ${escapeHTML(currentArsipPreview.periode.dari)} s/d ${escapeHTML(currentArsipPreview.periode.sampai)}<br>
          <strong>Total Transaksi Header:</strong> ${(counts.pbHeader || 0) + (counts.asHeader || 0) + (counts.ckHeader || 0)} Transaksi<br>
          <strong>Total Keseluruhan Baris:</strong> ${counts.totalSemuaBaris || 0} Baris data (termasuk detail & penerimaan)<br>
          <strong>Spreadsheet Target:</strong> VIJAYA DATABASE ARSIP
        `;

        document.getElementById('arsip-confirm-summary-box').innerHTML = summaryHtml;
        openModal('modal-arsip-confirm');
      }

      function executeArsipAction() {
        closeModal('modal-arsip-confirm');

        if (!currentArsipPreview || !currentArsipPreview.periode) {
          showActionError("Arsip Gagal Dijalankan", "Data preview arsip tidak ditemukan. Silakan ulangi pengecekan kelayakan.");
          return;
        }

        if (!lockActionButton('btn-arsip-confirm-run', 'MEMPROSES...')) return;

        const dari = currentArsipPreview.periode.dari;
        const sampai = currentArsipPreview.periode.sampai;

        showActionLoading("Sedang mengarsipkan...", `Menyalin, memverifikasi, dan membersihkan data periode ${dari} s/d ${sampai}. Harap tidak menutup halaman.`);

        const handleExecuteResult = (res) => {
          if (!res || !res.success || res.verified === false) {
            unlockActionButton('btn-arsip-confirm-run');
            showActionError("Arsip Gagal", res?.message || "Proses arsip gagal atau verifikasi tidak lengkap. Seluruh data aktif tetap aman.");
            return;
          }

          const desc = `Data periode ${dari} s/d ${sampai} BERHASIL DIPINDAHKAN dan diverifikasi ke VIJAYA DATABASE ARSIP.`;
          unlockActionButton('btn-arsip-confirm-run');
          showActionSuccess("Arsip Berhasil", desc, () => {
            // Callback saat tombol CONTINUE ditekan: refresh data aktif dan reset panel arsip
            resetArsipFilter();
            loadArsipInfo();
            loadPenyimpanan();
            refreshData(true);
          });
        };

        if (isCanvasMode) {
          setTimeout(() => {
            // Simulasi penghapusan data aktif yang masuk rentang tanggal di canvas
            appData.pindahBarang = (appData.pindahBarang || []).filter(x => {
              const d = extractDateOnly(x.waktu);
              return !(d >= dari && d <= sampai);
            });
            appData.assembling = (appData.assembling || []).filter(x => {
              const d = extractDateOnly(x.waktu);
              return !(d >= dari && d <= sampai);
            });
            appData.closing = (appData.closing || []).filter(x => {
              const d = extractDateOnly(x.waktu);
              return !(d >= dari && d <= sampai);
            });

            handleExecuteResult({
              success: true,
              verified: true,
              message: "Proses arsip simulasi selesai di Canvas."
            });
          }, 600);
        } else {
          runServerAction({
            key: 'ARSIP|' + dari + '|' + sampai,
            prefix: 'ARSIP',
            method: 'apiExecuteArsip',
            title: "Sedang mengarsipkan...",
            defaultFail: "Proses arsip gagal atau verifikasi tidak lengkap. Seluruh data aktif tetap aman.",
            buildArgs: aid => [dari, sampai, currentUser, aid],
            verifyFetch: { method: 'apiPreviewArsip', args: [dari, sampai, currentUser] },
            verifyRaw: true,
            verify: r => {
              // Arsip dianggap selesai jika tidak ada lagi data aktif pada periode tersebut
              if (r && r.success && r.counts) return Number(r.counts.totalSemuaBaris || 0) === 0 ? { verified: true } : null;
              if (r && r.success === false && /TIDAK ADA DATA/i.test(String(r.message || ''))) return { verified: true };
              throw new Error('unverifiable');
            },
            onSuccess: handleExecuteResult,
            onFailure: info => {
              unlockActionButton('btn-arsip-confirm-run');
              showActionError("Arsip Gagal", info.message);
            }
          });
        }
      }

      window.loadPreviewArsip = loadPreviewArsip;
      window.openArsipConfirmModal = openArsipConfirmModal;
      window.executeArsipAction = executeArsipAction;
      window.trackingLihatDiHistori = trackingLihatDiHistori;
