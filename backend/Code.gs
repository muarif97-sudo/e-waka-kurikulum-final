/**
 * ============================================================================
 * BACKEND GOOGLE SHEETS — SiKurikulum SMP2 (SMP Negeri 2 Padarincang)
 * ============================================================================
 * Cara Pasang (Hanya 1 Menit):
 * 1. Buka file Google Sheets hasil impor Database_SiKurikulum_SMPN2_Padarincang.xlsx
 * 2. Klik menu: Extensions (Ekstensi) -> Apps Script
 * 3. Hapus semua kode bawaan, tempel seluruh kode ini, lalu klik Save (Ctrl+S)
 * 4. Klik Deploy (Terapkan) -> New deployment (Deployment baru)
 * 5. Pilih Type: Web app (Aplikasi web)
 *    - Execute as (Jalankan sebagai): Me (Saya)
 *    - Who has access (Yang memiliki akses): Anyone (Siapa saja)
 * 6. Klik Deploy -> Authorize access (Izinkan akses) -> Salin Web app URL
 * 7. Tempel URL tersebut ke file www/config.js atau menu Pengaturan aplikasi.
 * ============================================================================
 */

// Opsional: Isi kata sandi/PIN jika ingin mengunci akses tulis (kosongkan jika tidak perlu)
const API_SECRET_TOKEN = "";
const DB_SHEET_NAME = "DB_JSON";
const CHUNK_SIZE = 40000;

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function checkToken(token) {
  if (!API_SECRET_TOKEN) return true;
  return String(token || "") === String(API_SECRET_TOKEN);
}

/**
 * GET Endpoint:
 * - ?action=ping  -> Cek koneksi
 * - ?action=load  -> Ambil seluruh data terbaru dari Google Sheets
 */
function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    if (!checkToken(params.token)) {
      return jsonResponse({ ok: false, error: "Token keamanan tidak cocok." });
    }

    const action = params.action || "load";
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === "ping") {
      return jsonResponse({
        ok: true,
        message: "Terhubung ke Google Sheets: " + ss.getName(),
        spreadsheetName: ss.getName(),
        serverTime: new Date().toISOString()
      });
    }

    const result = readDbJson(ss);
    return jsonResponse({
      ok: true,
      spreadsheetName: ss.getName(),
      lastUpdated: result.lastUpdated,
      data: result.data
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

/**
 * POST Endpoint:
 * Menerima JSON dari aplikasi Web (GitHub Pages) / APK Android,
 * menyimpannya ke sheet DB_JSON, lalu otomatis memperbarui 12 sheet tabel rapi.
 */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(25000);

    const rawBody = (e && e.postData && e.postData.contents) ? e.postData.contents : "";
    if (!rawBody) {
      return jsonResponse({ ok: false, error: "Body request kosong." });
    }

    const payload = JSON.parse(rawBody);
    if (!checkToken(payload.token)) {
      return jsonResponse({ ok: false, error: "Token keamanan tidak cocok." });
    }

    const data = payload.data;
    if (!data || !data.settings || !data.teachers) {
      return jsonResponse({ ok: false, error: "Struktur data tidak valid." });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const nowIso = new Date().toISOString();

    // 1. Simpan master JSON (dipecah per 40.000 karakter agar aman dari batas 50.000 sel)
    writeDbJson(ss, data, nowIso);

    // 2. Sinkronkan otomatis ke seluruh sheet tabel yang mudah dibaca manusia
    syncReadableSheets(ss, data);

    return jsonResponse({
      ok: true,
      message: "Data berhasil disimpan & disinkronkan ke Google Sheets.",
      lastUpdated: nowIso
    });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function readDbJson(ss) {
  const sheet = ss.getSheetByName(DB_SHEET_NAME);
  if (!sheet || sheet.getLastRow() < 2) {
    return { lastUpdated: null, data: null };
  }
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 3).getValues();
  let combined = "";
  let lastUpdated = "";
  for (let i = 0; i < rows.length; i++) {
    if (rows[i][1]) combined += String(rows[i][1]);
    if (i === 0 && rows[i][2]) lastUpdated = String(rows[i][2]);
  }
  if (!combined) return { lastUpdated: null, data: null };
  return { lastUpdated: lastUpdated, data: JSON.parse(combined) };
}

function writeDbJson(ss, data, nowIso) {
  let sheet = ss.getSheetByName(DB_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(DB_SHEET_NAME);
  }
  sheet.clearContents();

  const jsonStr = JSON.stringify(data);
  const rows = [["Chunk", "Payload_JSON", "Last_Updated"]];
  let idx = 1;
  for (let i = 0; i < jsonStr.length; i += CHUNK_SIZE) {
    rows.push([idx, jsonStr.slice(i, i + CHUNK_SIZE), idx === 1 ? nowIso : ""]);
    idx++;
  }
  sheet.getRange(1, 1, rows.length, 3).setValues(rows);
  styleHeaderRow(sheet, 3);
}

function writeTableSheet(ss, name, headers, rows) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  sheet.clearContents();
  const allRows = [headers].concat(rows);
  if (allRows.length > 0 && headers.length > 0) {
    sheet.getRange(1, 1, allRows.length, headers.length).setValues(allRows);
    styleHeaderRow(sheet, headers.length);
  }
}

function styleHeaderRow(sheet, colCount) {
  const hdr = sheet.getRange(1, 1, 1, colCount);
  hdr.setBackground("#0f766e").setFontColor("#ffffff").setFontWeight("bold");
  sheet.setFrozenRows(1);
}

function syncReadableSheets(ss, data) {
  const s = data.settings || {};
  const days = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const classes = data.classes || [];
  const teachers = data.teachers || [];
  const subjects = data.subjects || [];

  // 1. Identitas
  writeTableSheet(ss, "Identitas", ["Kunci", "Nilai"], [
    ["Instansi", s.instansi || ""],
    ["Dinas", s.dinas || ""],
    ["Nama Sekolah", s.schoolName || ""],
    ["Singkatan", s.shortLogo || ""],
    ["NPSN", s.npsn || ""],
    ["Alamat", s.address || ""],
    ["Tahun Pelajaran", s.academicYear || ""],
    ["Semester Aktif", s.activeSemester || ""],
    ["Kurikulum", s.kurikulum || ""],
    ["Kepala Sekolah", s.principalName || ""],
    ["NIP Kepala Sekolah", s.principalNip || ""],
    ["Waka Kurikulum", s.wakaName || ""],
    ["NIP Waka Kurikulum", s.wakaNip || ""],
    ["Kota Tanda Tangan", s.citySign || ""]
  ]);

  // Hitung JTM otomatis dari jadwal
  const jtmCounts = {};
  teachers.forEach(t => jtmCounts[t.code] = 0);
  days.forEach(d => {
    const dayObj = (data.schedule && data.schedule[d]) ? data.schedule[d] : {};
    Object.keys(dayObj).forEach(jam => {
      const row = dayObj[jam] || {};
      Object.keys(row).forEach(cls => {
        const slot = row[cls];
        if (!slot) return;
        const code = slot === "BK" ? "BK" : String(slot).slice(0, 2);
        if (jtmCounts[code] !== undefined) jtmCounts[code]++;
      });
    });
  });

  // 2. Guru_JTM
  writeTableSheet(ss, "Guru_JTM",
    ["ID", "Kode", "Nama Guru", "NIP", "Jabatan", "Kode Slot", "Mata Pelajaran", "JTM Jadwal", "Target JTM"],
    teachers.map(t => [
      t.id, t.code, t.name, t.nip || "", t.jabatan || "",
      (t.slotCodes || []).join(", "), t.subjects || "", jtmCounts[t.code] || 0, t.targetJtm || 24
    ])
  );

  // 3. Mapel
  writeTableSheet(ss, "Mapel", ["Kode Mapel", "Nama Mata Pelajaran"],
    subjects.map(m => [m.code, m.name])
  );

  // 4. Program_Kerja
  writeTableSheet(ss, "Program_Kerja",
    ["ID", "Semester", "Bulan", "Kegiatan", "Sasaran", "Status", "Catatan"],
    (data.programs || []).map(p => [p.id, p.semester, p.bulan, p.kegiatan, p.sasaran, p.status, p.catatan])
  );

  // 5. Pekan_Efektif
  writeTableSheet(ss, "Pekan_Efektif",
    ["ID", "Semester", "Bulan", "Total Pekan", "Tidak Efektif", "Pekan Efektif", "Keterangan"],
    (data.pekanEfektif || []).map(p => [
      p.id, p.semester, p.bulan, p.totalPekan, p.tidakEfektif,
      Math.max(0, Number(p.totalPekan) - Number(p.tidakEfektif)), p.keterangan
    ])
  );

  // 6. Jadwal_KBM
  const jadwalRows = [];
  days.forEach(d => {
    const dayObj = (data.schedule && data.schedule[d]) ? data.schedule[d] : {};
    Object.keys(dayObj).sort((a, b) => Number(a) - Number(b)).forEach(jam => {
      const r = [d, Number(jam)];
      classes.forEach(c => r.push((dayObj[jam] && dayObj[jam][c]) ? dayObj[jam][c] : ""));
      jadwalRows.push(r);
    });
  });
  writeTableSheet(ss, "Jadwal_KBM", ["Hari", "Jam Ke"].concat(classes), jadwalRows);

  // 7. Pembiasaan_Piket
  const piketMap = {};
  (data.piket || []).forEach(p => piketMap[p.day] = p);
  writeTableSheet(ss, "Pembiasaan_Piket",
    ["Hari", "Waktu Pembiasaan", "Kegiatan Pembiasaan", "Guru Piket 1", "Guru Piket 2", "Catatan"],
    days.map(d => {
      const hb = (data.habits && data.habits[d]) ? data.habits[d] : { time: "07.20 - 08.00", activity: "" };
      const pk = piketMap[d] || { guru1: "", guru2: "", catatan: "" };
      return [d, hb.time, hb.activity, pk.guru1, pk.guru2, pk.catatan];
    })
  );

  // 8. Perangkat_Ajar
  const pKeys = ["prota", "promes", "cpatp", "modul", "kktp", "bahan", "jurnal", "nilai"];
  const perRows = [];
  ["Ganjil", "Genap"].forEach(sem => {
    teachers.forEach(t => {
      const rec = (data.perangkat && data.perangkat[sem + "_" + t.id]) ? data.perangkat[sem + "_" + t.id] : {};
      let done = 0;
      const vals = pKeys.map(k => { if (rec[k]) { done++; return "V"; } return "-"; });
      perRows.push([sem, t.code, t.name, t.subjects].concat(vals).concat([Math.round((done / pKeys.length) * 100) + "%"]));
    });
  });
  writeTableSheet(ss, "Perangkat_Ajar",
    ["Semester", "Kode", "Nama Guru", "Mapel", "Prota", "Promes", "CP/ATP", "Modul Ajar", "KKTP", "Bahan Ajar", "Jurnal", "Nilai", "Progres"],
    perRows
  );

  // 9. Supervisi
  writeTableSheet(ss, "Supervisi",
    ["ID", "Semester", "Tanggal", "Nama Guru", "Mapel", "Kelas", "Perencanaan", "Pelaksanaan", "Asesmen", "Rata-rata", "Temuan", "Tindak Lanjut"],
    (data.supervisi || []).map(sp => [
      sp.id, sp.semester, sp.tanggal, sp.teacherName, sp.mapel, sp.kelas,
      sp.perencanaan, sp.pelaksanaan, sp.asesmen,
      Math.round((Number(sp.perencanaan) + Number(sp.pelaksanaan) + Number(sp.asesmen)) / 3),
      sp.temuan, sp.tindakLanjut
    ])
  );

  // 10. Asesmen_Ujian
  writeTableSheet(ss, "Asesmen_Ujian",
    ["ID", "Jenis", "Hari / Tanggal", "Waktu", "Mata Pelajaran", "Pengawas / Keterangan"],
    (data.jadwalUjian || []).map(u => [u.id, u.jenis, u.hariTanggal, u.waktu, u.mapel, u.pengawas])
  );

  // 11. Notulen_Rapat
  writeTableSheet(ss, "Notulen_Rapat",
    ["ID", "Tanggal", "Agenda", "Pimpinan", "Peserta", "Keputusan", "Tindak Lanjut"],
    (data.notulen || []).map(n => [n.id, n.tanggal, n.agenda, n.pimpinan, n.peserta, n.keputusan, n.tindakLanjut])
  );

  // 12. Arsip_SK
  writeTableSheet(ss, "Arsip_SK",
    ["ID", "Nomor SK", "Tanggal", "Perihal", "Semester", "Status"],
    (data.arsipSk || []).map(sk => [sk.id, sk.nomor, sk.tanggal, sk.perihal, sk.semester, sk.status])
  );
}
