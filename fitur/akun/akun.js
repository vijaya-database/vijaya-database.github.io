/* VIJAYA DATABASE · Manajemen Akun + atur pola (isi lama v_akun_kode.html) */
'use strict';

      // Pattern Setup State for User Modal
      let modalPatternValue = "";
      let patternSetupStep = "first";
      let tempFirstPattern = "";
      let patternCanvas = null;
      let patternCtx = null;
      let isDrawingPattern = false;
      let patternPoints = [];
      let selectedPatternNodes = [];
      let currentPointerPos = null;

      function renderAccountList() {
        const tbody = document.getElementById('user-table-body');
        if (!tbody) return;
        tbody.innerHTML = '';
        const query = (document.getElementById('acc-search').value || '').toLowerCase();

        const render = (users) => {
          users.filter(u => u.nama.toLowerCase().includes(query) || u.username.toLowerCase().includes(query)).forEach(u => {
            const tr = document.createElement('tr');
            tr.style.borderBottom = '1px solid var(--border-color)';
            tr.innerHTML = `
              <td style="padding:10px; font-weight:800;">${escapeHTML(u.nama)}</td>
              <td style="padding:10px;">${escapeHTML(u.username)}</td>
              <td style="padding:10px;"><span class="badge ${u.role === 'ADMIN / OWNER' ? 'badge-done' : 'badge-neutral'}">${escapeHTML(u.role)}</span></td>
              <td style="padding:10px; font-weight:700;">${escapeHTML(u.cabang)}</td>
              <td style="padding:10px;"><span class="badge ${u.status === 'AKTIF' ? 'badge-done' : 'badge-danger'}">${escapeHTML(u.status)}</span></td>
              <td style="padding:10px; text-align:right;">
                <button class="btn btn-outline btn-sm" onclick='editUserModal(${JSON.stringify(u)})'>EDIT</button>
              </td>
            `;
            tbody.appendChild(tr);
          });
        };

        google.script.run
          .withSuccessHandler(res => {
            if (isSessionExpiredRes(res)) { handleSessionExpired(); return; }
            if (res && res.success) render(res.users);
            else showActionError("Gagal Memuat Akun", (res && res.message) || "Daftar akun tidak dapat dimuat.");
          })
          .withFailureHandler(() => { showActionError("Gagal Memuat Akun", "Daftar akun gagal dimuat. Silakan coba lagi."); })
          .apiGetUsers(currentUser);
      }

      let isEditingUser = false;
      function openUserModal(isEdit) {
        unlockActionButton('btn-user-save');
        isEditingUser = isEdit;
        document.getElementById('user-modal-title').textContent = isEdit ? 'EDIT AKUN' : 'TAMBAH AKUN BARU';
        document.getElementById('u-modal-username').disabled = isEdit;
        if (!isEdit) {
          document.getElementById('u-modal-nama').value = '';
          document.getElementById('u-modal-username').value = '';
          document.getElementById('u-modal-pass').value = '';
          document.getElementById('u-modal-role').value = 'STAFF';
          document.getElementById('u-modal-status').value = 'AKTIF';
          document.getElementById('u-modal-pin').value = '';
          modalPatternValue = "";
          updatePatternBadge();
          toggleCabangInput();
        }
        openModal('modal-user');
        setTimeout(renderPatternSetup, 100);
      }

      function editUserModal(user) {
        openUserModal(true);
        document.getElementById('u-modal-nama').value = user.nama;
        document.getElementById('u-modal-username').value = user.username;
        document.getElementById('u-modal-pass').value = '';
        document.getElementById('u-modal-role').value = user.role;
        document.getElementById('u-modal-status').value = user.status;
        document.getElementById('u-modal-pin').value = user.pin || '';
        
        if (user.hasPattern) {
          modalPatternValue = "__KEEP__";
        } else {
          modalPatternValue = "";
        }
        updatePatternBadge();
        toggleCabangInput();
        if (user.role === 'STAFF') document.getElementById('u-modal-cabang').value = user.cabang;
        setTimeout(renderPatternSetup, 100);
      }

      function toggleCabangInput() {
        const isStaff = document.getElementById('u-modal-role').value === 'STAFF';
        document.getElementById('u-modal-cabang-group').style.display = isStaff ? 'block' : 'none';
        document.getElementById('u-modal-pin-group').style.display = isStaff ? 'none' : 'block';
        document.getElementById('u-modal-pattern-group').style.display = isStaff ? 'none' : 'block';
      }

      function initPatternCanvas() {
        patternCanvas = document.getElementById('pattern-setup-canvas');
        if (!patternCanvas) return;
        patternCtx = patternCanvas.getContext('2d');

        patternPoints = [];
        const padding = 35;
        const spacing = 75;
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            patternPoints.push({
              id: r * 3 + c,
              x: padding + c * spacing,
              y: padding + r * spacing
            });
          }
        }

        const getPos = (e) => {
          const rect = patternCanvas.getBoundingClientRect();
          const clientX = e.touches ? e.touches[0].clientX : e.clientX;
          const clientY = e.touches ? e.touches[0].clientY : e.clientY;
          return {
            x: (clientX - rect.left) * (patternCanvas.width / rect.width),
            y: (clientY - rect.top) * (patternCanvas.height / rect.height)
          };
        };

        const start = (e) => {
          e.preventDefault();
          isDrawingPattern = true;
          selectedPatternNodes = [];
          const pos = getPos(e);
          currentPointerPos = pos;
          checkNodeCollision(pos);
          renderPatternSetup();
        };

        const move = (e) => {
          if (!isDrawingPattern) return;
          e.preventDefault();
          const pos = getPos(e);
          currentPointerPos = pos;
          checkNodeCollision(pos);
          renderPatternSetup();
        };

        const end = (e) => {
          if (!isDrawingPattern) return;
          isDrawingPattern = false;
          currentPointerPos = null;
          finishPatternDraw();
        };

        patternCanvas.addEventListener('mousedown', start);
        patternCanvas.addEventListener('mousemove', move);
        window.addEventListener('mouseup', end);

        patternCanvas.addEventListener('touchstart', start, { passive: false });
        patternCanvas.addEventListener('touchmove', move, { passive: false });
        window.addEventListener('touchend', end);
      }

      function checkNodeCollision(pos) {
        const hitRadius = 24;
        patternPoints.forEach(pt => {
          const dist = Math.hypot(pt.x - pos.x, pt.y - pos.y);
          if (dist <= hitRadius && !selectedPatternNodes.includes(pt.id)) {
            selectedPatternNodes.push(pt.id);
          }
        });
      }

      function renderPatternSetup() {
        drawPatternOnCanvas(patternCanvas, patternCtx, selectedPatternNodes, currentPointerPos);
      }

      function finishPatternDraw() {
        const instructionEl = document.getElementById('pattern-instruction');
        if (selectedPatternNodes.length < 4) {
          instructionEl.textContent = "⚠ Pola terlalu pendek (minimal 4 titik). Coba lagi.";
          instructionEl.style.color = "var(--accent-red)";
          selectedPatternNodes = [];
          renderPatternSetup();
          return;
        }

        const patternStr = selectedPatternNodes.join('');

        if (patternSetupStep === "first") {
          tempFirstPattern = patternStr;
          patternSetupStep = "confirm";
          selectedPatternNodes = [];
          instructionEl.textContent = "✓ Gambar ulang pola untuk konfirmasi";
          instructionEl.style.color = "var(--primary)";
          renderPatternSetup();
        } else if (patternSetupStep === "confirm") {
          if (patternStr === tempFirstPattern) {
            modalPatternValue = patternStr;
            patternSetupStep = "first";
            selectedPatternNodes = [];
            instructionEl.textContent = "✓ Pola berhasil dikonfirmasi dan siap disimpan!";
            instructionEl.style.color = "var(--accent-green)";
            updatePatternBadge();
            renderPatternSetup();
          } else {
            patternSetupStep = "first";
            tempFirstPattern = "";
            selectedPatternNodes = [];
            instructionEl.textContent = "✕ Pola tidak cocok. Silakan gambar pola dari awal.";
            instructionEl.style.color = "var(--accent-red)";
            renderPatternSetup();
          }
        }
      }

      function resetPatternSetup() {
        patternSetupStep = "first";
        tempFirstPattern = "";
        selectedPatternNodes = [];
        const instructionEl = document.getElementById('pattern-instruction');
        instructionEl.textContent = "Hubungkan minimal 4 titik untuk membuat pola";
        instructionEl.style.color = "#64748b";
        renderPatternSetup();
      }

      function clearPatternSetup() {
        resetPatternSetup();
        modalPatternValue = "";
        const instructionEl = document.getElementById('pattern-instruction');
        instructionEl.textContent = "Pola dihapus. Klik Simpan untuk memperbarui.";
        instructionEl.style.color = "var(--accent-amber)";
        updatePatternBadge();
      }

      function updatePatternBadge() {
        const badge = document.getElementById('pattern-status-badge');
        if (!badge) return;
        if (modalPatternValue === "__KEEP__") {
          badge.className = "badge badge-done";
          badge.textContent = "AKTIF";
        } else if (modalPatternValue.length >= 4) {
          badge.className = "badge badge-done";
          badge.textContent = "TERKONFIRMASI";
        } else {
          badge.className = "badge badge-neutral";
          badge.textContent = "TIDAK ADA";
        }
      }

      function saveUserAction() {
        const nama = document.getElementById('u-modal-nama').value.trim();
        const username = document.getElementById('u-modal-username').value.trim();
        const pass = document.getElementById('u-modal-pass').value.trim();
        const role = document.getElementById('u-modal-role').value;
        const status = document.getElementById('u-modal-status').value;
        const pin = document.getElementById('u-modal-pin').value.trim();
        const cabang = (role === 'STAFF') ? document.getElementById('u-modal-cabang').value : 'SEMUA CABANG';

        if (!nama || !username) {
          showActionError("Akun Gagal Disimpan", "Nama lengkap dan username wajib diisi.");
          return;
        }
        if (!isEditingUser && !pass) {
          showActionError("Akun Gagal Disimpan", "Password wajib diisi untuk akun baru.");
          return;
        }

        if (!lockActionButton('btn-user-save', '⏳ MENYIMPAN...')) return;

        const payload = {
          isEdit: isEditingUser,
          nama,
          username,
          password: pass,
          role,
          cabang,
          status,
          pin,
          pattern: (modalPatternValue === "__KEEP__") ? undefined : modalPatternValue
        };
        closeModal('modal-user');
        showActionLoading("Menyimpan akun...", "Sedang menyimpan data akun.");

        if (isCanvasMode) {
          setTimeout(() => {
            unlockActionButton('btn-user-save');
            showActionSuccess("Akun Tersimpan", `Akun ${username} berhasil diperbarui.`);
            renderAccountList();
          }, 300);
        } else {
          runServerAction({
            key: 'USER|' + username + '|' + [payload.isEdit, nama, role, cabang, status].join('|'),
            prefix: 'USER',
            method: 'apiSaveUser',
            title: "Menyimpan akun...",
            buildArgs: aid => [Object.assign({}, payload, { clientActionId: aid }), currentUser],
            verifyFetch: { method: 'apiGetUsers', args: [currentUser] },
            verify: fresh => {
              const u = (fresh.users || []).find(x => String(x.username).toLowerCase() === username.toLowerCase());
              if (!u) return null;
              if (!payload.isEdit) return { id: username };
              // Edit yang mengubah password/PIN/pola tidak bisa diverifikasi dari data publik
              if (pass || pin || payload.pattern !== undefined) return null;
              const same = saNorm(u.nama) === saNorm(nama) && saNorm(u.role) === saNorm(role) &&
                saNorm(u.cabang) === saNorm(cabang) && saNorm(u.status) === saNorm(status);
              return same ? { id: username } : null;
            },
            onSuccess: res => {
              unlockActionButton('btn-user-save');
              showActionSuccess("Akun Tersimpan", `Akun ${username} berhasil disimpan.`);
              renderAccountList();
            },
            onFailure: info => {
              unlockActionButton('btn-user-save');
              showActionError("Akun Gagal Disimpan", info.message);
            }
          });
        }
      }

      window.renderAccountList = renderAccountList;
      window.openUserModal = openUserModal;
      window.editUserModal = editUserModal;
      window.saveUserAction = saveUserAction;
      window.toggleCabangInput = toggleCabangInput;
      window.resetPatternSetup = resetPatternSetup;
      window.clearPatternSetup = clearPatternSetup;

      // ===== Daftar ke Inti (dipanggil Inti saja, bukan oleh menu lain) =====
      daftarMenu('accounts', {
        dimuat() { populateBranchDropdowns(['u-modal-cabang']); initPatternCanvas(); },
        tampil() { renderAccountList(); }
      });
