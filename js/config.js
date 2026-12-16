/* VIJAYA DATABASE · pengaturan tampilan
   Nomor versi TIDAK ditulis di sini lagi: cukup ganti <meta name="versi"> di index.html (satu-satunya tempat). */
const CONFIG = { VERSI: window.VERSI_APP || '-' }; // dipakai saat memuat file menu (?v=)
// Tulisan kecil "Versi ..." (login, menu samping laptop, pop-up Log Out) diambil dari nomor yang sama
document.querySelectorAll('[data-versi]').forEach(el => { el.textContent = 'Versi ' + CONFIG.VERSI; });
