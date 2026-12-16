/* VIJAYA DATABASE · INTI: pengaman kirim data runServerAction / runReadAction / sesi habis (isi lama Inti_server.html) */
'use strict';

      // =====================================================================
      // SERVER ACTION RELIABILITY LAYER (generic)
      // clientActionId + timeout + verifikasi ke server + retry aman.
      // Istilah teknis (TIMEOUT/UNKNOWN/VERIFYING) hanya untuk log internal.
      // Tidak ada data sensitif yang disimpan (hanya di memori, tanpa localStorage).
      // =====================================================================
      const SA_TIMEOUT_MS = 30000;
      const SA_VERIFY_DELAYS = [3000, 5000, 8000, 12000];
      const SA_MSG = {
        SLOW: 'Koneksi sedang lambat. Kami sedang memastikan data Anda tersimpan.',
        NOT_SAVED: 'Data BELUM tersimpan. Silakan kirim lagi.',
        UNSURE: 'BELUM PASTI tersimpan, sinyal bermasalah. Cek menu Histori dulu. Kalau transaksinya belum ada, tekan kirim lagi (sistem menjaga agar tidak dobel).',
        READ_SLOW: 'Server tidak merespons. Cek sinyal lalu coba lagi.'
      };
      const saPending = {};
      function saCrash(e) {
        try {
          console.error('[SA] crash', e);
          const c = document.getElementById('notif-card-loading');
          const o = document.getElementById('action-notification-overlay');
          if (c && o && o.style.display !== 'none' && c.style.display !== 'none') {
            ['btn-pb-confirm-submit','btn-as-confirm-submit','btn-ck-confirm-submit'].forEach(unlockActionButton);
            showActionError('Terjadi Masalah', 'Ada kesalahan di aplikasi. Data BELUM tentu tersimpan. Cek menu Histori, lalu muat ulang halaman jika perlu.');
          }
        } catch (x) {}
      }
      window.addEventListener('error', saCrash);
      window.addEventListener('unhandledrejection', saCrash);
      let saSeq = 0;

      function saLog() { try { console.log.apply(console, ['[SA]'].concat([].slice.call(arguments))); } catch (e) {} }
      function saSleep(ms) { return new Promise(r => setTimeout(r, ms)); }
      function saNorm(v) { return String(v == null ? '' : v).trim().toUpperCase(); }
      function saIdSet(list) { const o = {}; (list || []).forEach(x => { if (x && x.id) o[x.id] = 1; }); return o; }
      function saNewActionId(prefix) {
        saSeq++;
        return (prefix || 'ACT') + '-' + Date.now().toString(36) + '-' + saSeq + '-' + Math.random().toString(36).slice(2, 8);
      }
      function saInvoke(method, args) {
        return new Promise(resolve => {
          try {
            google.script.run
              .withSuccessHandler(res => resolve({ res: res }))
              .withFailureHandler(err => resolve({ err: err || {} }))
              [method].apply(null, args);
          } catch (e) { resolve({ err: e }); }
        });
      }
      function saTimed(p) {
        return Promise.race([p, saSleep(SA_TIMEOUT_MS).then(() => ({ timedOut: true }))]);
      }
      function saIsOk(res) {
        if (!res) return false;
        if (res.alreadyProcessed === true || res.status === 'ALREADY_PROCESSED') return true;
        // SUCCESS final wajib membawa konfirmasi terverifikasi.
        // Response legacy success:true tanpa verified belum dianggap selesai;
        // sistem akan masuk ke verification terhadap data server.
        return res.success === true && res.verified === true;
      }
      // Sesi login (tiket) sudah habis / tidak dikenal server
      function isSessionExpiredRes(res) { return !!(res && res.code === 'SESSION_EXPIRED'); }
      function handleSessionExpired() {
        currentUser = null;
        try { closeModal('modal-logout'); } catch (e) {}
        document.getElementById('lock-screen').style.display = 'none';
        document.getElementById('main-layout').style.display = 'none';
        document.getElementById('login-view').style.display = 'flex';
        const passInput = document.getElementById('login-pass');
        if (passInput) { passInput.value = ''; passInput.type = 'password'; }
        clearUsernameUnlessRemembered();
        unlockActionButton('btn-login');
        showActionError("Session Expired", "Sesi Anda sudah berakhir. Silakan login kembali.");
      }
      function saIsDefiniteFail(res) {
        if (!res) return false;
        const status = String(res.status || '').toUpperCase();
        if (status === 'PROCESSING' || status === 'PENDING' || status === 'UNKNOWN' || status === 'VERIFYING') return false;
        // success:true tanpa verified tetap UNCERTAIN, bukan gagal.
        if (res.success === true && res.verified !== true) return false;
        return res.success === false;
      }

      // Cek ke server apakah aksi sudah tersimpan. state: found | absent | unreachable
      async function saVerify(cfg, entry) {
        const f = cfg.verifyFetch || { method: 'apiFetchAllData', args: [currentUser] };
        const r = await saTimed(saInvoke(f.method, f.args));
        if (!r || !r.res) return { state: 'unreachable' };
        if (r.res.success === false && !cfg.verifyRaw) return { state: 'unreachable' };
        try {
          const v = cfg.verify ? cfg.verify(r.res, entry) : null;
          if (v) return { state: 'found', res: Object.assign({ success: true, verified: true, recovered: true }, v) };
          return { state: 'absent' };
        } catch (e) { return { state: 'unreachable' }; }
      }

      // cfg: key, prefix, method, title, buildArgs(actionId), baseline(), verify(fresh, entry),
      //      verifyFetch, verifyRaw, defaultFail, onSuccess(res), onFailure({message, definitive})
      async function runServerAction(cfg) {
        let entry = saPending[cfg.key];
        if (entry && entry.inFlight) { saLog('ignored duplicate click', cfg.key); showActionLoading(cfg.title, 'Masih diproses, tunggu sebentar. Jangan tekan lagi.'); return; }
        if (!entry) {
          try {
            entry = saPending[cfg.key] = { actionId: saNewActionId(cfg.prefix), baseline: cfg.baseline ? cfg.baseline() : null, sent: false, inFlight: false };
          } catch (e) {
            saLog('prepare error', e);
            cfg.onFailure({ message: 'Data BELUM terkirim: ada masalah di aplikasi. Muat ulang halaman lalu coba lagi.', definitive: true });
            return;
          }
        }
        entry.inFlight = true;
        const finishOk = (res) => { delete saPending[cfg.key]; saLog('success', entry.actionId); saNotifNote = saMakeNote(res); cfg.onSuccess(res); saNotifNote = ''; };
        const finishFail = (message, definitive) => {
          if (definitive) delete saPending[cfg.key]; else entry.inFlight = false;
          saLog('failure', entry.actionId, definitive ? 'definitive' : 'unresolved');
          cfg.onFailure({ message: message, definitive: !!definitive });
        };
        const handleResponse = (res) => {
          if (saIsOk(res)) { finishOk(res); return true; }
          if (isSessionExpiredRes(res)) { finishFail(res.message || SA_MSG.NOT_SAVED, true); handleSessionExpired(); return true; }
          if (saIsDefiniteFail(res)) { finishFail(res.message || cfg.defaultFail || SA_MSG.NOT_SAVED, true); return true; }
          return false;
        };

        try {
          // Percobaan sebelumnya belum jelas hasilnya: cek server dulu sebelum kirim ulang (anti-duplikat)
          if (entry.sent) {
            showActionLoading(cfg.title, SA_MSG.SLOW);
            const v0 = await saVerify(cfg, entry);
            if (v0.state === 'found') return finishOk(v0.res);
            if (v0.state === 'unreachable') return finishFail(SA_MSG.UNSURE, false);
          }

          entry.sent = true;
          saLog('send', cfg.method, entry.actionId);
          const reqP = saInvoke(cfg.method, cfg.buildArgs(entry.actionId));
          let late = null;
          reqP.then(r => { late = r; });
          const first = await saTimed(reqP);
          if (first && first.res !== undefined && first.res !== null && handleResponse(first.res)) return;

          // Timeout / gangguan koneksi: jangan langsung gagal, periksa server
          saLog('uncertain -> verifying', entry.actionId, first && first.timedOut ? 'timeout' : 'error');
          showActionLoading(cfg.title, SA_MSG.SLOW);
          let sawAbsent = false;
          for (let i = 0; i < SA_VERIFY_DELAYS.length; i++) {
            await saSleep(SA_VERIFY_DELAYS[i]);
            if (late && late.res !== undefined && late.res !== null && handleResponse(late.res)) return;
            const v = await saVerify(cfg, entry);
            if (v.state === 'found') return finishOk(v.res);
            if (v.state === 'absent') sawAbsent = true;
          }
          if (late && late.res !== undefined && late.res !== null && handleResponse(late.res)) return;
          finishFail(sawAbsent ? SA_MSG.NOT_SAVED : SA_MSG.UNSURE, false);
        } catch (e) {
          saLog('exception', e);
          finishFail(SA_MSG.UNSURE, false);
        }
      }

      // Server call read-only / idempotent (login, verifikasi lock, preview): timeout saja, tanpa verifikasi.
      function runReadAction(cfg) {
        let done = false;
        const t = setTimeout(() => { if (done) return; done = true; saLog('read timeout', cfg.method); cfg.onFailure(cfg.failMsg || SA_MSG.READ_SLOW); }, SA_TIMEOUT_MS);
        saInvoke(cfg.method, cfg.args).then(r => {
          if (done) return;
          done = true; clearTimeout(t);
          if (isSessionExpiredRes(r.res)) { handleSessionExpired(); return; }
          if (r.res !== undefined && r.res !== null) cfg.onResult(r.res);
          else cfg.onFailure(cfg.failMsg || SA_MSG.READ_SLOW);
        });
      }
