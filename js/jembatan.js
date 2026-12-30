/* VIJAYA DATABASE · jembatan.js
   Meniru google.script.run (Apps Script) → memanggil fungsi Supabase (RPC).
   Tampilan TIDAK perlu diubah: nama fungsi, urutan isian & bentuk jawaban sama. */
(function () {
  'use strict';
  var URL_SB = 'https://hjscculladznbeonkoux.supabase.co';
  var KUNCI = 'sb_publishable_UWCWnQO955o7PaNm8vB4yA_MLWfCV0y'; // kunci publik (boleh di tampilan)
  // apiXxx (Apps Script) → [nama di Supabase, nama isian sesuai urutan]
  var PETA = {
    apiLogin: ['api_login', ['username', 'password']],
    apiLogout: ['api_logout', ['client_user']],
    apiVerifyLock: ['api_verify_lock', ['client_user', 'type', 'value']],
    apiPenyimpanan: ['api_penyimpanan', ['client_user']],
    apiFetchAllData: ['api_fetch_all_data', ['client_user']],
    apiSubmitPindahBarang: ['api_submit_pindah_barang', ['payload', 'client_user']],
    apiSelesaikanPosPindahBarang: ['api_selesaikan_pos_pindah_barang', ['id_transaksi', 'client_user', 'client_action_id']],
    apiTolakPindahBarang: ['api_tolak_pindah_barang', ['id_transaksi', 'client_user', 'client_action_id']],
    apiSubmitPemeriksaanFisikItem: ['api_submit_pemeriksaan_fisik_item', ['payload', 'client_user']],
    apiSubmitAssembling: ['api_submit_assembling', ['payload', 'client_user']],
    apiSelesaikanAssembling: ['api_selesaikan_assembling', ['id_transaksi', 'client_user', 'client_action_id']],
    apiTolakAssembling: ['api_tolak_assembling', ['id_transaksi', 'client_user', 'client_action_id']],
    apiSubmitClosing: ['api_submit_closing', ['payload', 'client_user']],
    apiInfoArsip: ['api_info_arsip', ['client_user']],
    apiCheckKelayakanArsip: ['api_check_kelayakan_arsip', ['dari', 'sampai', 'client_user']],
    apiPreviewArsip: ['api_preview_arsip', ['dari', 'sampai', 'client_user']],
    apiExecuteArsip: ['api_execute_arsip', ['dari', 'sampai', 'client_user', 'client_action_id']],
    apiFetchArchive: ['api_fetch_archive', ['client_user', 'jenis', 'dari', 'sampai']],
    apiGetUsers: ['api_get_users', ['client_user']],
    apiSaveUser: ['api_save_user', ['payload', 'client_user']],
    apiInfoBersih: ['api_info_bersih', ['client_user']],
    apiCadanganBulan: ['api_cadangan_bulan', ['client_user', 'bulan']],
    apiBersihkanBulan: ['api_bersihkan_bulan', ['client_user', 'bulan', 'jumlah_file', 'client_action_id']],
    apiCatatBersihGagal: ['api_catat_bersih_gagal', ['client_user', 'bulan', 'alasan', 'client_action_id']],
    apiInfoTelegram: ['api_info_telegram', ['client_user']],
    apiUjiTelegram: ['api_uji_telegram', ['client_user']],
    apiPushInfo: ['api_push_info', ['client_user']],
    apiPushDaftar: ['api_push_daftar', ['client_user', 'payload']],
    apiPushHapus: ['api_push_hapus', ['client_user', 'endpoint']],
    apiPushUji: ['api_push_uji', ['client_user']]
  };
  var TEKS = { username: 1, password: 1, type: 1, value: 1, id_transaksi: 1, client_action_id: 1, dari: 1, sampai: 1, jenis: 1, bulan: 1, jumlah_file: 1, alasan: 1 };

  function gagal(pesan) { var e = new Error(pesan); e.name = 'ServerError'; return e; }

  function panggil(nama, args) {
    var p = PETA[nama];
    if (!p) return Promise.reject(gagal('Fungsi ' + nama + ' belum tersedia di server baru.'));
    var isi = {};
    p[1].forEach(function (k, i) {
      var v = args[i];
      if (v === undefined) v = null;
      if (TEKS[k] && v !== null && typeof v !== 'string') v = String(v); // samakan dengan String(x) di Apps Script
      isi[k] = v;
    });
    return fetch(URL_SB + '/rest/v1/rpc/' + p[0], {
      method: 'POST', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', apikey: KUNCI, Authorization: 'Bearer ' + KUNCI },
      body: JSON.stringify(isi)
    }).then(function (r) {
      return r.text().then(function (t) {
        var d = null; try { d = t ? JSON.parse(t) : null; } catch (x) {}
        if (!r.ok) { try { console.error('[jembatan]', nama, r.status, t); } catch (x) {} throw gagal('Server menolak permintaan (' + r.status + '). Coba lagi sebentar.'); }
        return d;
      });
    }, function () { throw gagal('Tidak tersambung ke server. Cek sinyal lalu coba lagi.'); });
  }

  // Runner berantai: google.script.run.withSuccessHandler(f).withFailureHandler(g).apiXxx(...)
  function runner(ok, err) {
    return new Proxy({}, {
      get: function (_, prop) {
        if (prop === 'withSuccessHandler') return function (f) { return runner(f, err); };
        if (prop === 'withFailureHandler') return function (g) { return runner(ok, g); };
        if (prop === 'withUserObject') return function () { return runner(ok, err); };
        if (typeof prop !== 'string' || !/^api[A-Z]/.test(prop)) return undefined;
        return function () {
          var args = [].slice.call(arguments);
          panggil(prop, args).then(function (d) { if (ok) ok(d); }, function (e) { if (err) err(e); });
        };
      }
    });
  }
  window.google = window.google || {};
  window.google.script = { run: runner(null, null) };
})();
