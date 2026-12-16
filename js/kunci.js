/* VIJAYA DATABASE · logout, kunci layar PIN/pola, waktu diam (isi lama v_login_kunci.html) */
'use strict';

      let idleTimer = null;
      let sessionLoginTime = null;
      let enteredPin = "";

      // Pattern Lock Screen State
      let activeLockMethod = "PIN";
      let lockPatternCanvas = null;
      let lockPatternCtx = null;
      let isDrawingLockPattern = false;
      let selectedLockNodes = [];
      let currentLockPointer = null;

      function resetIdleTimer() {
        if (idleTimer) clearTimeout(idleTimer);
        if (!currentUser) return;

        if (sessionLoginTime && (Date.now() - sessionLoginTime > 12 * 3600 * 1000)) {
          executeLogout();
          return;
        }

        idleTimer = setTimeout(() => {
          if (!currentUser) return;
          if (currentUser.role === 'STAFF') {
            executeLogout();
          } else {
            document.getElementById('lock-screen').style.display = 'flex';
            clearPin();
            setupLockScreenView();
          }
        }, 10 * 60 * 1000);
      }

      function setupLockScreenView() {
        const switchBtn = document.getElementById('btn-switch-lock-method');
        if (currentUser && currentUser.hasPattern) {
          switchBtn.style.display = 'inline-flex';
        } else {
          switchBtn.style.display = 'none';
        }
        setLockMethod("PIN");
      }

      function toggleLockMethod() {
        setLockMethod(activeLockMethod === "PIN" ? "PATTERN" : "PIN");
      }

      function setLockMethod(method) {
        activeLockMethod = method;
        const pinContainer = document.getElementById('lock-pin-container');
        const patternContainer = document.getElementById('lock-pattern-container');
        const switchBtn = document.getElementById('btn-switch-lock-method');
        const subtitle = document.getElementById('lock-screen-subtitle');
        document.getElementById('lock-error-msg').textContent = "";

        if (method === "PIN") {
          pinContainer.style.display = 'block';
          patternContainer.style.display = 'none';
          subtitle.textContent = "Masukkan PIN 4 digit untuk unlock";
          switchBtn.textContent = "Gunakan Pola";
          clearPin();
        } else {
          pinContainer.style.display = 'none';
          patternContainer.style.display = 'flex';
          subtitle.textContent = "Hubungkan pola untuk unlock";
          switchBtn.textContent = "Gunakan PIN";
          initLockPatternCanvas();
          drawPatternOnCanvas(lockPatternCanvas, lockPatternCtx, selectedLockNodes, null);
        }
      }

      function pressPin(n) {
        if (enteredPin.length < 4) {
          enteredPin += n;
          updatePinDots();
          if (enteredPin.length === 4) verifyAdminPin();
        }
      }

      function clearPin() {
        enteredPin = "";
        updatePinDots();
        document.getElementById('lock-error-msg').textContent = "";
      }

      function updatePinDots() {
        for (let i = 0; i < 4; i++) {
          const dot = document.getElementById('dot-' + i);
          if (i < enteredPin.length) dot.classList.add('filled');
          else dot.classList.remove('filled');
        }
      }

      function verifyAdminPin() {
        if (isCanvasMode) {
          document.getElementById('lock-screen').style.display = 'none';
          showActionSuccess("Akses Dibuka Lagi", "Akses admin berhasil dipulihkan.");
        } else {
          runReadAction({
            method: 'apiVerifyLock',
            args: [currentUser, 'PIN', enteredPin],
            onResult: res => {
              if (res.success) {
                document.getElementById('lock-screen').style.display = 'none';
                showActionSuccess("Akses Dibuka Lagi", "Akses admin berhasil dipulihkan.");
              } else {
                document.getElementById('lock-error-msg').textContent = res.message;
                setTimeout(clearPin, 600);
              }
            },
            onFailure: msg => {
              document.getElementById('lock-error-msg').textContent = msg;
              setTimeout(clearPin, 600);
            }
          });
        }
      }

      function openLogoutModal() { openModal('modal-logout'); }

      function executeLogout() {
        const prevUser = currentUser;
        currentUser = null;
        if (!isCanvasMode && prevUser && prevUser.ticket) {
          try {
            google.script.run.withSuccessHandler(function () {}).withFailureHandler(function () {}).apiLogout({ ticket: prevUser.ticket });
          } catch (e) {}
        }
        closeModal('modal-logout');
        document.getElementById('lock-screen').style.display = 'none';
        document.getElementById('main-layout').style.display = 'none';
        document.getElementById('login-view').style.display = 'flex';
        
        const passInput = document.getElementById('login-pass');
        if (passInput) {
          passInput.value = '';
          passInput.type = 'password';
        }
        clearUsernameUnlessRemembered();

        const logoutDesc = (prevUser && prevUser.role === 'ADMIN / OWNER')
          ? 'Sampai jumpa kembali di Database VIJAYA\nAdmin • Semua Cabang'
          : `Sampai jumpa kembali di Database VIJAYA\nCabang ${(prevUser && prevUser.cabang) ? prevUser.cabang : ''}`;
        showActionSuccess("Logout Berhasil", logoutDesc);
      }

      function initLockPatternCanvas() {
        lockPatternCanvas = document.getElementById('lock-pattern-canvas');
        if (!lockPatternCanvas) return;
        lockPatternCtx = lockPatternCanvas.getContext('2d');

        const getPos = (e) => {
          const rect = lockPatternCanvas.getBoundingClientRect();
          const clientX = e.touches ? e.touches[0].clientX : e.clientX;
          const clientY = e.touches ? e.touches[0].clientY : e.clientY;
          return {
            x: (clientX - rect.left) * (lockPatternCanvas.width / rect.width),
            y: (clientY - rect.top) * (lockPatternCanvas.height / rect.height)
          };
        };

        const start = (e) => {
          e.preventDefault();
          isDrawingLockPattern = true;
          selectedLockNodes = [];
          const pos = getPos(e);
          currentLockPointer = pos;
          checkLockNodeCollision(pos);
          drawPatternOnCanvas(lockPatternCanvas, lockPatternCtx, selectedLockNodes, currentLockPointer);
        };

        const move = (e) => {
          if (!isDrawingLockPattern) return;
          e.preventDefault();
          const pos = getPos(e);
          currentLockPointer = pos;
          checkLockNodeCollision(pos);
          drawPatternOnCanvas(lockPatternCanvas, lockPatternCtx, selectedLockNodes, currentLockPointer);
        };

        const end = (e) => {
          if (!isDrawingLockPattern) return;
          isDrawingLockPattern = false;
          currentLockPointer = null;
          drawPatternOnCanvas(lockPatternCanvas, lockPatternCtx, selectedLockNodes, null);
          verifyAdminPattern();
        };

        lockPatternCanvas.onmousedown = start;
        lockPatternCanvas.onmousemove = move;
        window.addEventListener('mouseup', end);

        lockPatternCanvas.ontouchstart = start;
        lockPatternCanvas.ontouchmove = move;
        window.addEventListener('touchend', end);
      }

      function checkLockNodeCollision(pos) {
        const padding = 35;
        const spacing = 75;
        const hitRadius = 24;
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            const id = r * 3 + c;
            const ptX = padding + c * spacing;
            const ptY = padding + r * spacing;
            if (Math.hypot(ptX - pos.x, ptY - pos.y) <= hitRadius && !selectedLockNodes.includes(id)) {
              selectedLockNodes.push(id);
            }
          }
        }
      }

      function verifyAdminPattern() {
        if (selectedLockNodes.length < 4) {
          document.getElementById('lock-error-msg').textContent = "Pola terlalu pendek";
          setTimeout(() => {
            selectedLockNodes = [];
            drawPatternOnCanvas(lockPatternCanvas, lockPatternCtx, selectedLockNodes, null);
          }, 500);
          return;
        }

        const patternValue = selectedLockNodes.join('');
        if (isCanvasMode) {
          document.getElementById('lock-screen').style.display = 'none';
          showActionSuccess("Akses Dibuka Lagi", "Pola berhasil diverifikasi.");
        } else {
          runReadAction({
            method: 'apiVerifyLock',
            args: [currentUser, 'PATTERN', patternValue],
            onResult: res => {
              if (res.success) {
                document.getElementById('lock-screen').style.display = 'none';
                showActionSuccess("Akses Dibuka Lagi", "Pola berhasil diverifikasi.");
              } else {
                document.getElementById('lock-error-msg').textContent = res.message || "Pola salah";
                setTimeout(() => {
                  selectedLockNodes = [];
                  drawPatternOnCanvas(lockPatternCanvas, lockPatternCtx, selectedLockNodes, null);
                }, 600);
              }
            },
            onFailure: msg => {
              document.getElementById('lock-error-msg').textContent = msg;
              setTimeout(() => {
                selectedLockNodes = [];
                drawPatternOnCanvas(lockPatternCanvas, lockPatternCtx, selectedLockNodes, null);
              }, 600);
            }
          });
        }
      }

      window.openLogoutModal = openLogoutModal;
      window.executeLogout = executeLogout;
      window.pressPin = pressPin;
      window.clearPin = clearPin;
      window.toggleLockMethod = toggleLockMethod;
