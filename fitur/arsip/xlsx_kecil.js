/* VIJAYA DATABASE · Arsip: pembuat file Excel (.xlsx) kecil tanpa pustaka luar.
   buatXlsx({ 'Nama Sheet': [ {kolom: nilai, ...}, ... ] }) -> { blob, baris } (baris = jumlah baris data, tanpa judul kolom). */
'use strict';

      const XLSX_CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
      function xlsxCrc(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = XLSX_CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }

      // ZIP tanpa kompresi (stored): cukup untuk .xlsx dan terbaca di Excel, Google Sheets, WPS
      function xlsxZip(files) {
        const enc = new TextEncoder(), bag = [], pusat = []; let off = 0;
        const u16 = v => [v & 255, (v >>> 8) & 255], u32 = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
        files.forEach(([nama, isi]) => {
          const n = enc.encode(nama), d = enc.encode(isi), crc = xlsxCrc(d);
          const kepala = [...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(d.length), ...u32(d.length), ...u16(n.length), ...u16(0)];
          bag.push(new Uint8Array(kepala), n, d);
          pusat.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(d.length), ...u32(d.length),
            ...u16(n.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), n);
          off += kepala.length + n.length + d.length;
        });
        const besar = pusat.reduce((s, x) => s + x.length, 0);
        const akhir = new Uint8Array([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(besar), ...u32(off), ...u16(0)]);
        return new Blob([...bag, ...pusat, akhir], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      }

      const xlsxEsc = v => String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      const xlsxKol = i => { let s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };

      function xlsxSheet(rows) {
        const kol = [...new Set(rows.flatMap(r => Object.keys(r)))];
        const sel = (v, ref) => (typeof v === 'number' && isFinite(v)) ? `<c r="${ref}"><v>${v}</v></c>`
          : `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${xlsxEsc(v == null ? '' : (typeof v === 'object' ? JSON.stringify(v) : v))}</t></is></c>`;
        const isi = [kol.length ? kol : ['Tidak ada data']].concat(rows.map(r => kol.map(k => r[k])))
          .map((baris, i) => `<row r="${i + 1}">${baris.map((v, j) => sel(i === 0 ? String(v).toUpperCase() : v, xlsxKol(j) + (i + 1))).join('')}</row>`).join('');
        return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${isi}</sheetData></worksheet>`;
      }

      function buatXlsx(sheets) {
        const nama = Object.keys(sheets).map(n => n.replace(/[\[\]:*?\/\\]/g, ' ').slice(0, 31));
        const baris = Object.values(sheets).reduce((s, r) => s + r.length, 0);
        const files = [
          ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
            + nama.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') + '</Types>'],
          ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
          ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'
            + nama.map((n, i) => `<sheet name="${xlsxEsc(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>'],
          ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
            + nama.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') + '</Relationships>'],
          ...Object.values(sheets).map((rows, i) => [`xl/worksheets/sheet${i + 1}.xml`, xlsxSheet(rows)])
        ];
        return { blob: xlsxZip(files), baris };
      }

      // Unduh file ke perangkat. Hasil: true bila perintah unduh berhasil dijalankan browser.
      function unduhBlob(blob, namaFile) {
        const url = URL.createObjectURL(blob), a = document.createElement('a');
        a.href = url; a.download = namaFile; a.style.display = 'none';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        return true;
      }
