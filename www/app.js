// =========================================================================
// SiKurikulum SMP2 - Aplikasi Administrasi Wakasek Kurikulum 1 Tahun
// SMP Negeri 2 Padarincang - Offline-First (Browser & Android Capacitor APK)
// =========================================================================

const STORAGE_KEY = "sikurikulum_smpn2_padarincang_v1";

let appData = null;
let currentTab = "dashboard";
let subState = {
  programSub: "proker",       // proker | kaldik
  jadwalSub: "matrix",        // matrix | kelas | guru | piket
  jadwalDay: "Senin",
  jadwalClass: "VII A",
  jadwalTeacher: "01",
  jadwalHighlight: "",
  asesmenJenis: "STS",        // STS | SAS | PSAJ
  arsipSub: "notulen"         // notulen | sk
};

const DAYS = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const PERANGKAT_KEYS = [
  { key: "prota", label: "Prota" },
  { key: "promes", label: "Promes" },
  { key: "cpatp", label: "CP/ATP" },
  { key: "modul", label: "Modul Ajar" },
  { key: "kktp", label: "KKTP" },
  { key: "bahan", label: "Bahan Ajar" },
  { key: "jurnal", label: "Jurnal" },
  { key: "nilai", label: "Nilai" }
];
const ASESMEN_KEYS = [
  { key: "kisi", label: "Kisi-kisi" },
  { key: "soal", label: "Naskah Soal" },
  { key: "kunci", label: "Kunci & Rubrik" },
  { key: "kartu", label: "Kartu Soal" },
  { key: "analisis", label: "Analisis Butir" }
];

// --- INIT & STORAGE ---
function loadData() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      appData = JSON.parse(saved);
    } else {
      appData = JSON.parse(JSON.stringify(window.DEFAULT_KURIKULUM_DATA));
      saveData(false);
    }
  } catch (e) {
    appData = JSON.parse(JSON.stringify(window.DEFAULT_KURIKULUM_DATA));
  }
}

function saveData(showMsg = false) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
    if (showMsg) showToast("Perubahan berhasil disimpan.");
    if (typeof scheduleCloudPush === "function") scheduleCloudPush();
  } catch (e) {
    showToast("Gagal menyimpan ke penyimpanan lokal!");
  }
}

function showToast(msg) {
  const el = document.getElementById("toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => el.classList.remove("show"), 2800);
}

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function uid(prefix = "ID") {
  return prefix + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function formatDateID(dateObj = new Date()) {
  const months = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
  return `${dateObj.getDate()} ${months[dateObj.getMonth()]} ${dateObj.getFullYear()}`;
}

// --- HEADER & PRINT SYNC ---
function syncHeaderAndPrint(docTitle = null) {
  const s = appData.settings;
  // Logo gambar SMPN 2 Padarincang dipertahankan di #hdrLogo
  document.getElementById("hdrSchoolName").textContent = s.schoolName;
  document.getElementById("hdrSub").innerHTML = `Administrasi Wakasek Kurikulum &bull; TA ${esc(s.academicYear)} &bull; Semester ${esc(s.activeSemester)}`;
  document.getElementById("globalSemesterSelect").value = s.activeSemester;

  // Print header & signatures
  document.getElementById("prInstansi").innerHTML = `${esc(s.instansi)} &bull; ${esc(s.dinas)}`;
  document.getElementById("prSchoolName").textContent = s.schoolName;
  const npsnTxt = s.npsn ? ` | NPSN: ${s.npsn}` : "";
  document.getElementById("prAddress").textContent = `Alamat: ${s.address}${npsnTxt}`;
  document.getElementById("prPrincipalName").textContent = s.principalName;
  document.getElementById("prPrincipalNip").textContent = s.principalNip;
  document.getElementById("prWakaName").textContent = s.wakaName;
  document.getElementById("prWakaNip").textContent = s.wakaNip;
  document.getElementById("prCityDate").textContent = `${s.citySign || "Padarincang"}, ${formatDateID()}`;
  if (docTitle) {
    document.getElementById("prDocTitle").textContent = `${docTitle} - SEMESTER ${s.activeSemester.toUpperCase()} TA ${s.academicYear}`;
  }
}

function changeActiveSemester(sem) {
  appData.settings.activeSemester = sem;
  saveData(false);
  syncHeaderAndPrint();
  renderCurrentTab();
  showToast(`Beralih ke Semester ${sem}`);
}

// --- NAVIGATION ---
function switchTab(tab) {
  currentTab = tab;
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
  document.querySelectorAll(".mnav-btn").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
  renderCurrentTab();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderCurrentTab() {
  const titles = {
    dashboard: "RINGKASAN ADMINISTRASI WAKASEK KURIKULUM",
    program: subState.programSub === "proker" ? "PROGRAM KERJA WAKASEK KURIKULUM" : "PERHITUNGAN PEKAN EFEKTIF",
    guru: "DATA GURU, MATA PELAJARAN & REKAP BEBAN MENGAJAR (JTM)",
    perangkat: "MONITORING KELENGKAPAN PERANGKAT AJAR GURU",
    jadwal: subState.jadwalSub === "piket" ? "JADWAL PEMBIASAAN HARIAN & GURU PIKET KBM" : "JADWAL KEGIATAN BELAJAR MENGAJAR (KBM)",
    supervisi: "REKAPITULASI SUPERVISI AKADEMIK GURU",
    asesmen: `ADMINISTRASI ASESMEN / UJIAN (${subState.asesmenJenis})`,
    arsip: subState.arsipSub === "notulen" ? "BUKU NOTULEN RAPAT KURIKULUM" : "ARSIP SURAT KEPUTUSAN (SK) KURIKULUM",
    pengaturan: "IDENTITAS SEKOLAH & PUSAT UNDUHAN"
  };
  syncHeaderAndPrint(titles[currentTab] || "LAPORAN ADMINISTRASI KURIKULUM");

  const container = document.getElementById("appContent");
  switch (currentTab) {
    case "dashboard": container.innerHTML = renderDashboard(); break;
    case "program": container.innerHTML = renderProgram(); break;
    case "guru": container.innerHTML = renderGuru(); break;
    case "perangkat": container.innerHTML = renderPerangkat(); break;
    case "jadwal": container.innerHTML = renderJadwal(); break;
    case "supervisi": container.innerHTML = renderSupervisi(); break;
    case "asesmen": container.innerHTML = renderAsesmen(); break;
    case "arsip": container.innerHTML = renderArsip(); break;
    case "pengaturan": container.innerHTML = renderPengaturan(); break;
  }
}

// --- ANALYTICS HELPERS ---
function computeJtmByTeacher() {
  const counts = {};
  appData.teachers.forEach(t => counts[t.code] = 0);
  DAYS.forEach(day => {
    const dayObj = appData.schedule[day] || {};
    Object.values(dayObj).forEach(row => {
      Object.values(row).forEach(slot => {
        if (!slot) return;
        const code = slot === "BK" ? "BK" : slot.slice(0, 2);
        if (counts[code] !== undefined) counts[code]++;
      });
    });
  });
  return counts;
}

function detectScheduleClashes() {
  const clashes = [];
  DAYS.forEach(day => {
    const dayObj = appData.schedule[day] || {};
    Object.entries(dayObj).forEach(([jam, row]) => {
      const seen = {};
      Object.entries(row).forEach(([cls, slot]) => {
        if (!slot || slot === "BK") return;
        const tCode = slot.slice(0, 2);
        if (!seen[tCode]) seen[tCode] = [];
        seen[tCode].push(cls);
      });
      Object.entries(seen).forEach(([tCode, clsList]) => {
        if (clsList.length > 1) {
          clashes.push({ day, jam, teacherCode: tCode, classes: clsList });
        }
      });
    });
  });
  return clashes;
}

function getTeacherNameByCode(code) {
  const t = appData.teachers.find(x => x.code === code);
  return t ? t.name : code;
}

function getSubjectNameByLetter(letter) {
  const s = appData.subjects.find(x => x.code === letter);
  return s ? s.name : letter;
}

function computePerangkatStats(sem) {
  let totalChecks = 0;
  let doneChecks = 0;
  appData.teachers.forEach(t => {
    const rec = appData.perangkat[`${sem}_${t.id}`] || {};
    PERANGKAT_KEYS.forEach(k => {
      totalChecks++;
      if (rec[k.key]) doneChecks++;
    });
  });
  return { doneChecks, totalChecks, pct: totalChecks ? Math.round((doneChecks / totalChecks) * 100) : 0 };
}

function computeSupervisiPredikat(avg) {
  if (avg >= 91) return { label: "Amat Baik", cls: "badge-success" };
  if (avg >= 81) return { label: "Baik", cls: "badge-info" };
  if (avg >= 71) return { label: "Cukup", cls: "badge-warn" };
  return { label: "Perlu Pembinaan", cls: "badge-danger" };
}

// =========================================================================
// 1. DASHBOARD
// =========================================================================
function renderDashboard() {
  const sem = appData.settings.activeSemester;
  const perStats = computePerangkatStats(sem);
  const clashes = detectScheduleClashes();
  const prokerSem = appData.programs.filter(p => p.semester === sem);
  const prokerDone = prokerSem.filter(p => p.status === "Selesai").length;
  const prokerPct = prokerSem.length ? Math.round((prokerDone / prokerSem.length) * 100) : 0;
  const supSem = appData.supervisi.filter(s => s.semester === sem);
  const supAvg = supSem.length
    ? Math.round(supSem.reduce((a, b) => a + (Number(b.perencanaan) + Number(b.pelaksanaan) + Number(b.asesmen)) / 3, 0) / supSem.length)
    : 0;
  const peSem = appData.pekanEfektif.filter(p => p.semester === sem);
  const totalPekanEfektif = peSem.reduce((a, b) => a + Math.max(0, Number(b.totalPekan) - Number(b.tidakEfektif)), 0);

  return `
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-info">
          <span>Guru &amp; Rombel</span>
          <strong>${appData.teachers.length} Guru / ${appData.classes.length} Kls</strong>
          <small>${appData.subjects.length} Mapel aktif (${esc(appData.settings.kurikulum)})</small>
        </div>
        <div class="stat-badge">👩‍🏫</div>
      </div>
      <div class="stat-card">
        <div class="stat-info">
          <span>Perangkat Ajar (${esc(sem)})</span>
          <strong>${perStats.pct}%</strong>
          <small>${perStats.doneChecks} dari ${perStats.totalChecks} dokumen terkumpul</small>
        </div>
        <div class="stat-badge">📚</div>
      </div>
      <div class="stat-card">
        <div class="stat-info">
          <span>Program Kerja (${esc(sem)})</span>
          <strong>${prokerDone}/${prokerSem.length} (${prokerPct}%)</strong>
          <small>${totalPekanEfektif} pekan efektif semester ini</small>
        </div>
        <div class="stat-badge">📅</div>
      </div>
      <div class="stat-card">
        <div class="stat-info">
          <span>Supervisi &amp; Status Jadwal</span>
          <strong>${supSem.length} Guru ${supAvg ? `(Rata ${supAvg})` : ""}</strong>
          <small>${clashes.length === 0 ? "✅ Jadwal 0 Bentrok" : `⚠️ ${clashes.length} Bentrok Jadwal`}</small>
        </div>
        <div class="stat-badge">🔍</div>
      </div>
    </div>

    <div class="two-col-grid">
      <div class="panel">
        <div class="panel-toolbar">
          <div class="panel-title">📋 Agenda Program Kerja Semester ${esc(sem)}</div>
          <button class="btn btn-soft btn-sm no-print" onclick="switchTab('program')">Kelola →</button>
        </div>
        <div class="table-wrapper">
          <table class="data-table">
            <thead><tr><th>Bulan</th><th>Kegiatan</th><th>Status</th></tr></thead>
            <tbody>
              ${prokerSem.map(p => `
                <tr>
                  <td style="white-space:nowrap;font-weight:600;">${esc(p.bulan)}</td>
                  <td>${esc(p.kegiatan)}</td>
                  <td><span class="badge ${p.status === 'Selesai' ? 'badge-success' : p.status === 'Berjalan' ? 'badge-warn' : 'badge-neutral'}">${esc(p.status)}</span></td>
                </tr>
              `).join("") || `<tr><td colspan="3">Belum ada program kerja.</td></tr>`}
            </tbody>
          </table>
        </div>
      </div>

      <div class="panel">
        <div class="panel-toolbar">
          <div class="panel-title">⚡ Aksi Cepat &amp; Pusat Download</div>
        </div>
        <div class="panel-body">
          <p style="font-size:0.82rem;color:var(--text-muted);margin-bottom:0.85rem;">
            Seluruh data tersimpan offline di perangkat Anda. Gunakan tombol di bawah untuk mengunduh laporan resmi atau cadangan data.
          </p>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.6rem;margin-bottom:1rem;">
            <button class="btn btn-emerald" onclick="exportFullExcel()">📥 Download Excel (.xlsx)</button>
            <button class="btn btn-amber" onclick="printCurrentView()">🖨️ Cetak / Simpan PDF</button>
            <button class="btn btn-primary" onclick="exportBackupJSON()">💾 Download Backup JSON</button>
            <button class="btn btn-outline" onclick="switchTab('pengaturan')">⚙️ Edit Kop &amp; Restore</button>
          </div>
          <div style="background:var(--primary-soft);border:1px solid var(--primary-light);border-radius:10px;padding:0.8rem;font-size:0.8rem;">
            <strong>Info Pejabat Penandatangan:</strong><br/>
            Kepala Sekolah: <strong>${esc(appData.settings.principalName)}</strong> (NIP. ${esc(appData.settings.principalNip)})<br/>
            Waka Kurikulum: <strong>${esc(appData.settings.wakaName)}</strong> (NIP. ${esc(appData.settings.wakaNip)})
          </div>
          ${clashes.length > 0 ? `
            <div style="margin-top:0.75rem;background:var(--danger-soft);border:1px solid #fecaca;border-radius:10px;padding:0.75rem;font-size:0.79rem;color:var(--danger);">
              <strong>⚠️ Peringatan Bentrok Jadwal (${clashes.length}):</strong><br/>
              ${clashes.slice(0, 4).map(c => `&bull; ${c.day} Jam ${c.jam}: Guru ${c.teacherCode} (${esc(getTeacherNameByCode(c.teacherCode))}) di ${c.classes.join(" & ")}`).join("<br/>")}
            </div>
          ` : `
            <div style="margin-top:0.75rem;background:var(--success-soft);border:1px solid #bbf7d0;border-radius:10px;padding:0.75rem;font-size:0.79rem;color:var(--success);">
              ✅ <strong>Jadwal KBM Bersih:</strong> Tidak ditemukan guru mengajar di dua kelas bersamaan.
            </div>
          `}
        </div>
      </div>
    </div>
  `;
}

// =========================================================================
// 2. PROGRAM KERJA & KALDIK (PEKAN EFEKTIF)
// =========================================================================
function renderProgram() {
  const sem = appData.settings.activeSemester;
  const subBar = `
    <div class="subtabs no-print">
      <button class="subtab-btn ${subState.programSub === 'proker' ? 'active' : ''}" onclick="subState.programSub='proker';renderCurrentTab()">📋 Program Kerja Tahunan</button>
      <button class="subtab-btn ${subState.programSub === 'kaldik' ? 'active' : ''}" onclick="subState.programSub='kaldik';renderCurrentTab()">📆 Hitung Pekan Efektif</button>
    </div>
  `;

  if (subState.programSub === "proker") {
    const list = appData.programs.filter(p => p.semester === sem);
    return `
      ${subBar}
      <div class="panel">
        <div class="panel-toolbar">
          <div class="panel-title">Program Kerja Wakasek Kurikulum — Semester ${esc(sem)} TA ${esc(appData.settings.academicYear)}</div>
          <div class="toolbar-group no-print">
            <button class="btn btn-primary btn-sm" onclick="openProgramModal()">+ Tambah Kegiatan</button>
            <button class="btn btn-outline btn-sm" onclick="printCurrentView()">🖨️ Cetak PDF</button>
          </div>
        </div>
        <div class="table-wrapper">
          <table class="data-table">
            <thead>
              <tr><th>No</th><th>Bulan / Target</th><th>Nama Kegiatan</th><th>Sasaran</th><th>Status</th><th>Catatan</th><th class="no-print">Aksi</th></tr>
            </thead>
            <tbody>
              ${list.map((p, i) => `
                <tr>
                  <td>${i + 1}</td>
                  <td style="white-space:nowrap;font-weight:600;">${esc(p.bulan)}</td>
                  <td><strong>${esc(p.kegiatan)}</strong></td>
                  <td>${esc(p.sasaran)}</td>
                  <td>
                    <select class="no-print" style="padding:3px 6px;font-size:0.76rem;" onchange="updateProgramStatus('${p.id}', this.value)">
                      <option value="Belum" ${p.status === 'Belum' ? 'selected' : ''}>Belum</option>
                      <option value="Berjalan" ${p.status === 'Berjalan' ? 'selected' : ''}>Berjalan</option>
                      <option value="Selesai" ${p.status === 'Selesai' ? 'selected' : ''}>Selesai</option>
                    </select>
                    <span class="badge ${p.status === 'Selesai' ? 'badge-success' : p.status === 'Berjalan' ? 'badge-warn' : 'badge-neutral'}" style="display:none;">${esc(p.status)}</span>
                  </td>
                  <td>${esc(p.catatan)}</td>
                  <td class="no-print" style="white-space:nowrap;">
                    <button class="btn btn-soft btn-xs" onclick="openProgramModal('${p.id}')">Edit</button>
                    <button class="btn btn-danger btn-xs" onclick="deleteProgram('${p.id}')">Hapus</button>
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // Kaldik / Pekan Efektif
  const peList = appData.pekanEfektif.filter(p => p.semester === sem);
  let sumTotal = 0, sumTidak = 0, sumEfektif = 0;
  peList.forEach(p => {
    const ef = Math.max(0, Number(p.totalPekan) - Number(p.tidakEfektif));
    sumTotal += Number(p.totalPekan);
    sumTidak += Number(p.tidakEfektif);
    sumEfektif += ef;
  });

  return `
    ${subBar}
    <div class="panel">
      <div class="panel-toolbar">
        <div class="panel-title">Perhitungan Pekan Efektif — Semester ${esc(sem)} TA ${esc(appData.settings.academicYear)}</div>
        <div class="toolbar-group no-print">
          <span class="badge badge-success" style="font-size:0.8rem;padding:4px 10px;">Total Pekan Efektif: ${sumEfektif} Pekan</span>
          <button class="btn btn-outline btn-sm" onclick="printCurrentView()">🖨️ Cetak PDF</button>
        </div>
      </div>
      <div class="table-wrapper">
        <table class="data-table">
          <thead>
            <tr><th>No</th><th>Bulan</th><th>Jml Pekan</th><th>Pekan Tdk Efektif</th><th>Pekan Efektif</th><th>Keterangan Libur / Kegiatan</th></tr>
          </thead>
          <tbody>
            ${peList.map((p, i) => {
              const ef = Math.max(0, Number(p.totalPekan) - Number(p.tidakEfektif));
              return `
                <tr>
                  <td>${i + 1}</td>
                  <td><strong>${esc(p.bulan)}</strong></td>
                  <td><input type="number" min="0" max="6" value="${p.totalPekan}" style="width:65px;" onchange="updatePekan('${p.id}','totalPekan',this.value)" /></td>
                  <td><input type="number" min="0" max="6" value="${p.tidakEfektif}" style="width:65px;" onchange="updatePekan('${p.id}','tidakEfektif',this.value)" /></td>
                  <td><strong>${ef} Pekan</strong></td>
                  <td><input type="text" value="${esc(p.keterangan)}" style="width:100%;min-width:180px;" onchange="updatePekan('${p.id}','keterangan',this.value)" /></td>
                </tr>
              `;
            }).join("")}
            <tr style="background:#f0fdfa;font-weight:700;">
              <td colspan="2">JUMLAH SEMESTER ${esc(sem.toUpperCase())}</td>
              <td>${sumTotal} Pekan</td>
              <td>${sumTidak} Pekan</td>
              <td>${sumEfektif} Pekan Efektif</td>
              <td>Estimasi ${sumEfektif * 40} JP / kelas (40 JP/pekan)</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function updateProgramStatus(id, val) {
  const item = appData.programs.find(p => p.id === id);
  if (item) { item.status = val; saveData(true); }
}

function deleteProgram(id) {
  if (!confirm("Hapus kegiatan program kerja ini?")) return;
  appData.programs = appData.programs.filter(p => p.id !== id);
  saveData(true);
  renderCurrentTab();
}

function openProgramModal(id = null) {
  const item = id ? appData.programs.find(p => p.id === id) : {
    semester: appData.settings.activeSemester, bulan: "", kegiatan: "", sasaran: "", status: "Belum", catatan: ""
  };
  openModal(
    id ? "Edit Program Kerja" : "Tambah Program Kerja",
    `<div class="form-grid">
      <div class="form-group"><label>Semester</label>
        <select id="mProgSem"><option value="Ganjil" ${item.semester==='Ganjil'?'selected':''}>Ganjil</option><option value="Genap" ${item.semester==='Genap'?'selected':''}>Genap</option></select>
      </div>
      <div class="form-group"><label>Bulan / Waktu Pelaksanaan</label><input type="text" id="mProgBulan" value="${esc(item.bulan)}" placeholder="misal: Agustus 2026" /></div>
      <div class="form-group" style="grid-column:1/-1;"><label>Nama Kegiatan</label><input type="text" id="mProgKeg" value="${esc(item.kegiatan)}" placeholder="Nama program kerja kurikulum" /></div>
      <div class="form-group"><label>Sasaran / PIC</label><input type="text" id="mProgSas" value="${esc(item.sasaran)}" placeholder="misal: Seluruh Guru" /></div>
      <div class="form-group"><label>Status</label>
        <select id="mProgStat"><option ${item.status==='Belum'?'selected':''}>Belum</option><option ${item.status==='Berjalan'?'selected':''}>Berjalan</option><option ${item.status==='Selesai'?'selected':''}>Selesai</option></select>
      </div>
      <div class="form-group" style="grid-column:1/-1;"><label>Catatan</label><input type="text" id="mProgCat" value="${esc(item.catatan)}" /></div>
    </div>`,
    `<button class="btn btn-outline" onclick="closeModal()">Batal</button>
     <button class="btn btn-primary" onclick="saveProgramModal('${id || ''}')">Simpan</button>`
  );
}

function saveProgramModal(id) {
  const obj = {
    id: id || uid("P"),
    semester: document.getElementById("mProgSem").value,
    bulan: document.getElementById("mProgBulan").value.trim(),
    kegiatan: document.getElementById("mProgKeg").value.trim(),
    sasaran: document.getElementById("mProgSas").value.trim(),
    status: document.getElementById("mProgStat").value,
    catatan: document.getElementById("mProgCat").value.trim()
  };
  if (!obj.kegiatan) return showToast("Nama kegiatan wajib diisi!");
  if (id) {
    const idx = appData.programs.findIndex(p => p.id === id);
    if (idx >= 0) appData.programs[idx] = obj;
  } else {
    appData.programs.push(obj);
  }
  saveData(true);
  closeModal();
  renderCurrentTab();
}

function updatePekan(id, field, val) {
  const item = appData.pekanEfektif.find(p => p.id === id);
  if (!item) return;
  item[field] = field === "keterangan" ? val : Math.max(0, parseInt(val, 10) || 0);
  saveData(false);
  renderCurrentTab();
}

// =========================================================================
// 3. DATA GURU, MAPEL & REKAP JTM
// =========================================================================
function renderGuru() {
  const jtmMap = computeJtmByTeacher();
  const totalJtmAll = Object.values(jtmMap).reduce((a, b) => a + b, 0);

  return `
    <div class="panel">
      <div class="panel-toolbar">
        <div class="panel-title">Data Guru &amp; Rekap Beban Mengajar (JTM) — Total ${totalJtmAll} JP/Minggu</div>
        <div class="toolbar-group no-print">
          <button class="btn btn-primary btn-sm" onclick="openGuruModal()">+ Tambah Guru</button>
          <button class="btn btn-outline btn-sm" onclick="printCurrentView()">🖨️ Cetak Rekap JTM</button>
        </div>
      </div>
      <div class="table-wrapper">
        <table class="data-table">
          <thead>
            <tr><th>Kode</th><th>Nama Guru</th><th>NIP / Jabatan</th><th>Mata Pelajaran Ampu</th><th>Kode Slot</th><th>JTM Jadwal</th><th>Status 24 JP</th><th class="no-print">Aksi</th></tr>
          </thead>
          <tbody>
            ${appData.teachers.map(t => {
              const jtm = jtmMap[t.code] || 0;
              const isBk = t.code === "BK";
              const isWaka = t.jabatan.toLowerCase().includes("waka");
              const effJtm = isWaka ? jtm + 12 : jtm;
              const statusHtml = isBk
                ? `<span class="badge badge-info">Layanan BK</span>`
                : effJtm >= 24
                  ? `<span class="badge badge-success">Memenuhi (${effJtm} JP)</span>`
                  : `<span class="badge badge-warn">Kurang (${effJtm}/24 JP)</span>`;
              return `
                <tr>
                  <td><strong>${esc(t.code)}</strong></td>
                  <td><strong>${esc(t.name)}</strong></td>
                  <td>${esc(t.nip || "-")}<br/><small style="color:var(--text-muted);">${esc(t.jabatan)}</small></td>
                  <td>${esc(t.subjects)}</td>
                  <td><code>${esc((t.slotCodes || []).join(", "))}</code></td>
                  <td><strong>${jtm} JP</strong>${isWaka ? ` <small>(+12 Waka)</small>` : ""}</td>
                  <td>${statusHtml}</td>
                  <td class="no-print" style="white-space:nowrap;">
                    <button class="btn btn-soft btn-xs" onclick="openGuruModal('${t.id}')">Edit</button>
                    <button class="btn btn-danger btn-xs" onclick="deleteGuru('${t.id}')">Hapus</button>
                  </td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>

    <div class="panel">
      <div class="panel-toolbar">
        <div class="panel-title">Daftar Kode Mata Pelajaran (${appData.subjects.length} Mapel)</div>
        <button class="btn btn-soft btn-sm no-print" onclick="openMapelModal()">+ Tambah Mapel</button>
      </div>
      <div class="panel-body" style="display:flex;flex-wrap:wrap;gap:0.5rem;">
        ${appData.subjects.map(s => `
          <div style="border:1px solid var(--border);border-radius:8px;padding:0.4rem 0.7rem;background:#f8fafc;font-size:0.8rem;display:inline-flex;align-items:center;gap:0.4rem;">
            <span class="badge badge-info">${esc(s.code)}</span>
            <strong>${esc(s.name)}</strong>
            <button class="no-print" style="border:none;background:none;color:var(--danger);cursor:pointer;font-weight:700;" onclick="deleteMapel('${esc(s.code)}')" title="Hapus">&times;</button>
          </div>
        `).join("")}
      </div>
    </div>
  `;
}

function openGuruModal(id = null) {
  const t = id ? appData.teachers.find(x => x.id === id) : {
    code: String(appData.teachers.length + 1).padStart(2, "0"), name: "", nip: "", jabatan: "Guru Mapel", subjects: "", slotCodes: []
  };
  openModal(
    id ? "Edit Data Guru" : "Tambah Guru Baru",
    `<div class="form-grid">
      <div class="form-group"><label>Kode Guru (2 digit / BK)</label><input type="text" id="mGCode" value="${esc(t.code)}" /></div>
      <div class="form-group"><label>Jabatan</label><input type="text" id="mGJab" value="${esc(t.jabatan)}" placeholder="Guru Mapel / Waka Kurikulum / Guru BK" /></div>
      <div class="form-group" style="grid-column:1/-1;"><label>Nama Lengkap &amp; Gelar</label><input type="text" id="mGName" value="${esc(t.name)}" /></div>
      <div class="form-group"><label>NIP (Opsional)</label><input type="text" id="mGNip" value="${esc(t.nip)}" /></div>
      <div class="form-group"><label>Kode Slot Jadwal (pisah koma)</label><input type="text" id="mGSlots" value="${esc((t.slotCodes||[]).join(', '))}" placeholder="misal: 01C, 01B" /></div>
      <div class="form-group" style="grid-column:1/-1;"><label>Mata Pelajaran Ampu</label><input type="text" id="mGSubj" value="${esc(t.subjects)}" placeholder="misal: MATEMATIKA, PKN" /></div>
    </div>`,
    `<button class="btn btn-outline" onclick="closeModal()">Batal</button>
     <button class="btn btn-primary" onclick="saveGuruModal('${id || ''}')">Simpan</button>`
  );
}

function saveGuruModal(id) {
  const code = document.getElementById("mGCode").value.trim().toUpperCase();
  const name = document.getElementById("mGName").value.trim();
  if (!code || !name) return showToast("Kode & Nama Guru wajib diisi!");
  const slotCodes = document.getElementById("mGSlots").value.split(",").map(s => s.trim().toUpperCase()).filter(Boolean);
  const obj = {
    id: id || uid("G"),
    code,
    name,
    nip: document.getElementById("mGNip").value.trim(),
    jabatan: document.getElementById("mGJab").value.trim() || "Guru Mapel",
    subjects: document.getElementById("mGSubj").value.trim() || "-",
    slotCodes,
    targetJtm: 24
  };
  if (id) {
    const idx = appData.teachers.findIndex(x => x.id === id);
    if (idx >= 0) appData.teachers[idx] = obj;
  } else {
    appData.teachers.push(obj);
  }
  saveData(true);
  closeModal();
  renderCurrentTab();
}

function deleteGuru(id) {
  if (!confirm("Hapus data guru ini?")) return;
  appData.teachers = appData.teachers.filter(x => x.id !== id);
  saveData(true);
  renderCurrentTab();
}

function openMapelModal() {
  openModal("Tambah Mata Pelajaran",
    `<div class="form-grid">
      <div class="form-group"><label>Kode Huruf (misal: M)</label><input type="text" id="mMCode" maxlength="3" /></div>
      <div class="form-group"><label>Nama Mata Pelajaran</label><input type="text" id="mMName" placeholder="misal: PRAKARYA" /></div>
    </div>`,
    `<button class="btn btn-outline" onclick="closeModal()">Batal</button>
     <button class="btn btn-primary" onclick="saveMapelModal()">Simpan</button>`
  );
}

function saveMapelModal() {
  const code = document.getElementById("mMCode").value.trim().toUpperCase();
  const name = document.getElementById("mMName").value.trim().toUpperCase();
  if (!code || !name) return showToast("Kode dan Nama Mapel wajib diisi!");
  if (appData.subjects.some(s => s.code === code)) return showToast("Kode mapel sudah ada!");
  appData.subjects.push({ code, name });
  saveData(true);
  closeModal();
  renderCurrentTab();
}

function deleteMapel(code) {
  if (!confirm(`Hapus mapel kode ${code}?`)) return;
  appData.subjects = appData.subjects.filter(s => s.code !== code);
  saveData(true);
  renderCurrentTab();
}

// =========================================================================
// 4. MONITORING PERANGKAT AJAR
// =========================================================================
function renderPerangkat() {
  const sem = appData.settings.activeSemester;
  const stats = computePerangkatStats(sem);

  return `
    <div class="panel">
      <div class="panel-toolbar">
        <div>
          <div class="panel-title">Monitoring Perangkat Ajar Guru — Semester ${esc(sem)}</div>
          <small style="color:var(--text-muted);">Kesiapan keseluruhan: <strong>${stats.pct}%</strong> (${stats.doneChecks}/${stats.totalChecks} dokumen)</small>
        </div>
        <div class="toolbar-group no-print">
          <button class="btn btn-outline btn-sm" onclick="printCurrentView()">🖨️ Cetak Checklist</button>
        </div>
      </div>
      <div class="table-wrapper">
        <table class="data-table">
          <thead>
            <tr>
              <th>No</th>
              <th>Nama Guru &amp; Mapel</th>
              ${PERANGKAT_KEYS.map(k => `<th class="chk-cell">${k.label}</th>`).join("")}
              <th>Progres</th>
              <th class="no-print">Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${appData.teachers.map((t, i) => {
              const key = `${sem}_${t.id}`;
              const rec = appData.perangkat[key] || {};
              const done = PERANGKAT_KEYS.filter(k => rec[k.key]).length;
              const pct = Math.round((done / PERANGKAT_KEYS.length) * 100);
              return `
                <tr>
                  <td>${i + 1}</td>
                  <td><strong>${esc(t.name)}</strong><br/><small style="color:var(--text-muted);">${esc(t.subjects)}</small></td>
                  ${PERANGKAT_KEYS.map(k => `
                    <td class="chk-cell">
                      <input type="checkbox" class="chk-box" ${rec[k.key] ? "checked" : ""} onchange="togglePerangkat('${t.id}','${k.key}',this.checked)" />
                    </td>
                  `).join("")}
                  <td style="white-space:nowrap;">
                    <div class="progress-bar"><div class="progress-fill" style="width:${pct}%"></div></div>
                    <strong style="font-size:0.76rem;"> ${pct}%</strong>
                  </td>
                  <td class="no-print">
                    <button class="btn btn-soft btn-xs" onclick="toggleAllPerangkatTeacher('${t.id}', ${pct < 100})">${pct < 100 ? "Lengkapkan" : "Reset"}</button>
                  </td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function togglePerangkat(teacherId, field, checked) {
  const key = `${appData.settings.activeSemester}_${teacherId}`;
  if (!appData.perangkat[key]) appData.perangkat[key] = {};
  appData.perangkat[key][field] = checked;
  saveData(false);
  renderCurrentTab();
}

function toggleAllPerangkatTeacher(teacherId, val) {
  const key = `${appData.settings.activeSemester}_${teacherId}`;
  appData.perangkat[key] = {};
  PERANGKAT_KEYS.forEach(k => appData.perangkat[key][k.key] = val);
  saveData(true);
  renderCurrentTab();
}

// =========================================================================
// 5. JADWAL KBM, PEMBIASAAN & PIKET
// =========================================================================
function renderJadwal() {
  const subBar = `
    <div class="subtabs no-print">
      <button class="subtab-btn ${subState.jadwalSub === 'matrix' ? 'active' : ''}" onclick="subState.jadwalSub='matrix';renderCurrentTab()">🗓️ Matriks Per Hari</button>
      <button class="subtab-btn ${subState.jadwalSub === 'kelas' ? 'active' : ''}" onclick="subState.jadwalSub='kelas';renderCurrentTab()">🏫 Jadwal Per Kelas</button>
      <button class="subtab-btn ${subState.jadwalSub === 'guru' ? 'active' : ''}" onclick="subState.jadwalSub='guru';renderCurrentTab()">👩‍🏫 Jadwal Per Guru</button>
      <button class="subtab-btn ${subState.jadwalSub === 'piket' ? 'active' : ''}" onclick="subState.jadwalSub='piket';renderCurrentTab()">🛡️ Pembiasaan &amp; Piket</button>
    </div>
  `;

  if (subState.jadwalSub === "matrix") {
    const day = subState.jadwalDay;
    const habit = appData.habits[day] || { time: "07.20 - 08.00", activity: "-" };
    const times = appData.dayTimes[day] || [];
    const daySched = appData.schedule[day] || {};
    const clashes = detectScheduleClashes().filter(c => c.day === day);

    return `
      ${subBar}
      <div class="panel">
        <div class="panel-toolbar">
          <div class="toolbar-group">
            <strong style="font-size:0.9rem;">Hari:</strong>
            <select onchange="subState.jadwalDay=this.value;renderCurrentTab()">
              ${DAYS.map(d => `<option value="${d}" ${d === day ? 'selected' : ''}>${d}</option>`).join("")}
            </select>
            <select class="no-print" onchange="subState.jadwalHighlight=this.value;renderCurrentTab()">
              <option value="">-- Sorot Guru (Semua) --</option>
              ${appData.teachers.map(t => `<option value="${t.code}" ${subState.jadwalHighlight===t.code?'selected':''}>${t.code} - ${esc(t.name)}</option>`).join("")}
            </select>
          </div>
          <div class="toolbar-group no-print">
            <label class="btn btn-soft btn-sm" style="cursor:pointer;">
              📤 Impor Excel Jadwal
              <input type="file" accept=".xlsx,.xls" style="display:none;" onchange="importScheduleExcel(event)" />
            </label>
            <button class="btn btn-outline btn-sm" onclick="printCurrentView()">🖨️ Cetak Hari ${day}</button>
          </div>
        </div>
        <div class="panel-body">
          <p style="font-size:0.78rem;color:var(--text-muted);margin-bottom:0.65rem;" class="no-print">
            Klik langsung pada sel kode jadwal (misal <code>12E</code>) untuk mengubah guru/mapel. Sel merah menandakan bentrok guru di jam yang sama.
          </p>
          <div class="table-wrapper">
            <table class="matrix-table">
              <thead>
                <tr>
                  <th style="width:95px;">Waktu</th>
                  <th style="width:45px;">Jam</th>
                  ${appData.classes.map(c => `<th>${esc(c)}</th>`).join("")}
                </tr>
              </thead>
              <tbody>
                <tr class="row-habit">
                  <td>${esc(habit.time)}</td>
                  <td>0</td>
                  <td colspan="${appData.classes.length}">${esc(habit.activity)}</td>
                </tr>
                ${times.map(t => {
                  if (t.jam === "ISTIRAHAT") {
                    return `<tr class="row-break"><td>${esc(t.time)}</td><td>-</td><td colspan="${appData.classes.length}">ISTIRAHAT</td></tr>`;
                  }
                  const row = daySched[t.jam] || {};
                  const clashCodes = clashes.filter(c => c.jam === t.jam).map(c => c.teacherCode);
                  return `
                    <tr>
                      <td style="background:#f8fafc;font-weight:600;">${esc(t.time)}</td>
                      <td style="background:#f8fafc;font-weight:700;">${esc(t.jam)}</td>
                      ${appData.classes.map(cls => {
                        const val = row[cls] || "";
                        const tCode = val === "BK" ? "BK" : val.slice(0, 2);
                        const isClash = val && clashCodes.includes(tCode);
                        const isHi = subState.jadwalHighlight && tCode === subState.jadwalHighlight;
                        return `<td class="m-cell ${isClash ? 'm-cell-clash' : ''} ${isHi ? 'm-cell-highlight' : ''}" onclick="openSlotEditModal('${day}','${t.jam}','${cls}')">${esc(val || "-")}</td>`;
                      }).join("")}
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  if (subState.jadwalSub === "kelas") {
    const cls = subState.jadwalClass;
    const maxJams = ["1","2","3","4","5","6","7","8"];
    return `
      ${subBar}
      <div class="panel">
        <div class="panel-toolbar">
          <div class="toolbar-group">
            <strong>Jadwal Kelas:</strong>
            <select onchange="subState.jadwalClass=this.value;renderCurrentTab()">
              ${appData.classes.map(c => `<option value="${c}" ${c===cls?'selected':''}>Kelas ${esc(c)}</option>`).join("")}
            </select>
          </div>
          <button class="btn btn-outline btn-sm no-print" onclick="printCurrentView()">🖨️ Cetak Jadwal Kelas ${esc(cls)}</button>
        </div>
        <div class="table-wrapper">
          <table class="data-table">
            <thead><tr><th>Jam Ke</th>${DAYS.map(d => `<th>${d}</th>`).join("")}</tr></thead>
            <tbody>
              <tr class="row-habit">
                <td>07.20 - 08.00</td>
                ${DAYS.map(d => `<td style="font-size:0.74rem;">${esc((appData.habits[d]||{}).activity || "-")}</td>`).join("")}
              </tr>
              ${maxJams.map(j => `
                <tr>
                  <td><strong>Jam ke-${j}</strong></td>
                  ${DAYS.map(d => {
                    const val = ((appData.schedule[d] || {})[j] || {})[cls] || "";
                    if (!val) return `<td style="color:#cbd5e1;">-</td>`;
                    const tCode = val === "BK" ? "BK" : val.slice(0, 2);
                    const sCode = val === "BK" ? "BK" : val.slice(2);
                    return `
                      <td style="cursor:pointer;" onclick="openSlotEditModal('${d}','${j}','${cls}')">
                        <strong>${esc(sCode === "BK" ? "BK" : getSubjectNameByLetter(sCode))}</strong><br/>
                        <small style="color:var(--text-muted);">${esc(getTeacherNameByCode(tCode))} (${esc(val)})</small>
                      </td>
                    `;
                  }).join("")}
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  if (subState.jadwalSub === "guru") {
    const tCode = subState.jadwalTeacher;
    const teacher = appData.teachers.find(t => t.code === tCode) || appData.teachers[0];
    const activeCode = teacher ? teacher.code : "01";
    let totalJp = 0;
    const rowsHtml = ["1","2","3","4","5","6","7","8"].map(j => {
      const cells = DAYS.map(d => {
        const row = (appData.schedule[d] || {})[j] || {};
        const matches = Object.entries(row).filter(([c, v]) => v && (v === activeCode || v.startsWith(activeCode)));
        if (!matches.length) return `<td style="color:#cbd5e1;">-</td>`;
        totalJp += matches.length;
        return `<td>${matches.map(([c, v]) => `<span class="badge badge-info">${esc(c)}</span> <small>${esc(v)}</small>`).join("<br/>")}</td>`;
      }).join("");
      return `<tr><td><strong>Jam ke-${j}</strong></td>${cells}</tr>`;
    }).join("");

    return `
      ${subBar}
      <div class="panel">
        <div class="panel-toolbar">
          <div class="toolbar-group">
            <strong>Jadwal Mengajar Guru:</strong>
            <select onchange="subState.jadwalTeacher=this.value;renderCurrentTab()">
              ${appData.teachers.map(t => `<option value="${t.code}" ${t.code===activeCode?'selected':''}>${t.code} - ${esc(t.name)}</option>`).join("")}
            </select>
            <span class="badge badge-success">Total: ${totalJp} JP/Minggu</span>
          </div>
          <button class="btn btn-outline btn-sm no-print" onclick="printCurrentView()">🖨️ Cetak Jadwal Guru</button>
        </div>
        <div class="table-wrapper">
          <table class="data-table">
            <thead><tr><th>Jam Ke</th>${DAYS.map(d => `<th>${d}</th>`).join("")}</tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  // Piket & Pembiasaan
  return `
    ${subBar}
    <div class="panel">
      <div class="panel-toolbar">
        <div class="panel-title">Jadwal Pembiasaan Pagi (07.20 - 08.00) &amp; Guru Piket KBM</div>
        <button class="btn btn-outline btn-sm no-print" onclick="printCurrentView()">🖨️ Cetak Jadwal Piket</button>
      </div>
      <div class="table-wrapper">
        <table class="data-table">
          <thead><tr><th>Hari</th><th>Pembiasaan Pagi (07.20 - 08.00)</th><th>Guru Piket 1</th><th>Guru Piket 2</th><th>Catatan Tugas</th></tr></thead>
          <tbody>
            ${DAYS.map(day => {
              const hb = appData.habits[day] || { time: "07.20 - 08.00", activity: "" };
              let pk = appData.piket.find(p => p.day === day);
              if (!pk) { pk = { day, guru1: "", guru2: "", catatan: "" }; appData.piket.push(pk); }
              return `
                <tr>
                  <td><strong>${day}</strong></td>
                  <td><input type="text" value="${esc(hb.activity)}" style="width:100%;" onchange="updateHabit('${day}', this.value)" /></td>
                  <td><input type="text" value="${esc(pk.guru1)}" style="width:100%;" onchange="updatePiket('${day}','guru1',this.value)" /></td>
                  <td><input type="text" value="${esc(pk.guru2)}" style="width:100%;" onchange="updatePiket('${day}','guru2',this.value)" /></td>
                  <td><input type="text" value="${esc(pk.catatan)}" style="width:100%;" onchange="updatePiket('${day}','catatan',this.value)" /></td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function openSlotEditModal(day, jam, cls) {
  const curVal = ((appData.schedule[day] || {})[jam] || {})[cls] || "";
  const allCodes = [];
  appData.teachers.forEach(t => {
    (t.slotCodes || []).forEach(sc => allCodes.push({ code: sc, label: `${sc} - ${t.name} (${t.subjects})` }));
  });

  openModal(`Edit Slot Jadwal: ${day} Jam ke-${jam} (${cls})`,
    `<div class="form-group" style="margin-bottom:0.75rem;">
      <label>Pilih Kode Guru &amp; Mapel (atau kosongkan)</label>
      <select id="mSlotSelect" onchange="document.getElementById('mSlotInput').value=this.value">
        <option value="">-- Kosongkan Slot --</option>
        ${allCodes.map(x => `<option value="${esc(x.code)}" ${x.code===curVal?'selected':''}>${esc(x.label)}</option>`).join("")}
      </select>
    </div>
    <div class="form-group">
      <label>Atau ketik kode manual (misal: 04D)</label>
      <input type="text" id="mSlotInput" value="${esc(curVal)}" placeholder="misal: 04D" />
    </div>`,
    `<button class="btn btn-outline" onclick="closeModal()">Batal</button>
     <button class="btn btn-primary" onclick="saveSlotEdit('${day}','${jam}','${cls}')">Simpan Slot</button>`
  );
}

function saveSlotEdit(day, jam, cls) {
  const val = document.getElementById("mSlotInput").value.trim().toUpperCase();
  if (!appData.schedule[day]) appData.schedule[day] = {};
  if (!appData.schedule[day][jam]) appData.schedule[day][jam] = {};
  appData.schedule[day][jam][cls] = val;
  saveData(true);
  closeModal();
  renderCurrentTab();
}

function updateHabit(day, val) {
  if (!appData.habits[day]) appData.habits[day] = { time: "07.20 - 08.00", activity: "" };
  appData.habits[day].activity = val;
  saveData(false);
}

function updatePiket(day, field, val) {
  const pk = appData.piket.find(p => p.day === day);
  if (pk) { pk[field] = val; saveData(false); }
}

// =========================================================================
// 6. SUPERVISI AKADEMIK
// =========================================================================
function renderSupervisi() {
  const sem = appData.settings.activeSemester;
  const list = appData.supervisi.filter(s => s.semester === sem);

  return `
    <div class="panel">
      <div class="panel-toolbar">
        <div class="panel-title">Supervisi Akademik Guru — Semester ${esc(sem)} TA ${esc(appData.settings.academicYear)}</div>
        <div class="toolbar-group no-print">
          <button class="btn btn-primary btn-sm" onclick="openSupervisiModal()">+ Catat Supervisi</button>
          <button class="btn btn-outline btn-sm" onclick="printCurrentView()">🖨️ Cetak Laporan</button>
        </div>
      </div>
      <div class="table-wrapper">
        <table class="data-table">
          <thead>
            <tr><th>No</th><th>Tanggal</th><th>Nama Guru</th><th>Mapel / Kelas</th><th>Rencana</th><th>Laksana</th><th>Asesmen</th><th>Nilai Akhir</th><th>Temuan &amp; Tindak Lanjut</th><th class="no-print">Aksi</th></tr>
          </thead>
          <tbody>
            ${list.map((s, i) => {
              const avg = Math.round((Number(s.perencanaan) + Number(s.pelaksanaan) + Number(s.asesmen)) / 3);
              const pred = computeSupervisiPredikat(avg);
              return `
                <tr>
                  <td>${i + 1}</td>
                  <td style="white-space:nowrap;">${esc(s.tanggal)}</td>
                  <td><strong>${esc(s.teacherName)}</strong></td>
                  <td>${esc(s.mapel)}<br/><small>Kelas ${esc(s.kelas)}</small></td>
                  <td>${s.perencanaan}</td>
                  <td>${s.pelaksanaan}</td>
                  <td>${s.asesmen}</td>
                  <td><strong>${avg}</strong> <span class="badge ${pred.cls}">${pred.label}</span></td>
                  <td style="font-size:0.78rem;"><strong>Temuan:</strong> ${esc(s.temuan)}<br/><strong>TL:</strong> ${esc(s.tindakLanjut)}</td>
                  <td class="no-print" style="white-space:nowrap;">
                    <button class="btn btn-soft btn-xs" onclick="openSupervisiModal('${s.id}')">Edit</button>
                    <button class="btn btn-danger btn-xs" onclick="deleteSupervisi('${s.id}')">Hapus</button>
                  </td>
                </tr>
              `;
            }).join("") || `<tr><td colspan="10">Belum ada data supervisi di Semester ${esc(sem)}.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function openSupervisiModal(id = null) {
  const s = id ? appData.supervisi.find(x => x.id === id) : {
    semester: appData.settings.activeSemester, tanggal: new Date().toISOString().slice(0, 10),
    teacherId: appData.teachers[0]?.id || "", teacherName: appData.teachers[0]?.name || "",
    mapel: appData.teachers[0]?.subjects || "", kelas: "VII A", perencanaan: 85, pelaksanaan: 85, asesmen: 85, temuan: "", tindakLanjut: ""
  };
  openModal(id ? "Edit Hasil Supervisi" : "Input Supervisi Akademik",
    `<div class="form-grid">
      <div class="form-group"><label>Tanggal</label><input type="date" id="mSupTgl" value="${esc(s.tanggal)}" /></div>
      <div class="form-group"><label>Guru Disupervisi</label>
        <select id="mSupGuru" onchange="const t=appData.teachers.find(x=>x.id===this.value);if(t)document.getElementById('mSupMapel').value=t.subjects;">
          ${appData.teachers.map(t => `<option value="${t.id}" ${t.id===s.teacherId?'selected':''}>${esc(t.name)}</option>`).join("")}
        </select>
      </div>
      <div class="form-group"><label>Mata Pelajaran</label><input type="text" id="mSupMapel" value="${esc(s.mapel)}" /></div>
      <div class="form-group"><label>Kelas</label>
        <select id="mSupKelas">${appData.classes.map(c => `<option ${c===s.kelas?'selected':''}>${esc(c)}</option>`).join("")}</select>
      </div>
      <div class="form-group"><label>Skor Perencanaan (0-100)</label><input type="number" min="0" max="100" id="mSupP1" value="${s.perencanaan}" /></div>
      <div class="form-group"><label>Skor Pelaksanaan (0-100)</label><input type="number" min="0" max="100" id="mSupP2" value="${s.pelaksanaan}" /></div>
      <div class="form-group"><label>Skor Asesmen (0-100)</label><input type="number" min="0" max="100" id="mSupP3" value="${s.asesmen}" /></div>
      <div class="form-group" style="grid-column:1/-1;"><label>Catatan Temuan</label><textarea id="mSupTemuan" rows="2">${esc(s.temuan)}</textarea></div>
      <div class="form-group" style="grid-column:1/-1;"><label>Rencana Tindak Lanjut</label><textarea id="mSupTL" rows="2">${esc(s.tindakLanjut)}</textarea></div>
    </div>`,
    `<button class="btn btn-outline" onclick="closeModal()">Batal</button>
     <button class="btn btn-primary" onclick="saveSupervisiModal('${id || ''}')">Simpan</button>`
  );
}

function saveSupervisiModal(id) {
  const tId = document.getElementById("mSupGuru").value;
  const teacher = appData.teachers.find(x => x.id === tId);
  const obj = {
    id: id || uid("S"),
    semester: appData.settings.activeSemester,
    tanggal: document.getElementById("mSupTgl").value,
    teacherId: tId,
    teacherName: teacher ? teacher.name : "-",
    mapel: document.getElementById("mSupMapel").value.trim(),
    kelas: document.getElementById("mSupKelas").value,
    perencanaan: Number(document.getElementById("mSupP1").value) || 0,
    pelaksanaan: Number(document.getElementById("mSupP2").value) || 0,
    asesmen: Number(document.getElementById("mSupP3").value) || 0,
    temuan: document.getElementById("mSupTemuan").value.trim(),
    tindakLanjut: document.getElementById("mSupTL").value.trim()
  };
  if (id) {
    const idx = appData.supervisi.findIndex(x => x.id === id);
    if (idx >= 0) appData.supervisi[idx] = obj;
  } else {
    appData.supervisi.push(obj);
  }
  saveData(true);
  closeModal();
  renderCurrentTab();
}

function deleteSupervisi(id) {
  if (!confirm("Hapus catatan supervisi ini?")) return;
  appData.supervisi = appData.supervisi.filter(x => x.id !== id);
  saveData(true);
  renderCurrentTab();
}

// =========================================================================
// 7. ADMINISTRASI ASESMEN / UJIAN
// =========================================================================
function renderAsesmen() {
  const jenis = subState.asesmenJenis;
  return `
    <div class="subtabs no-print">
      <button class="subtab-btn ${jenis==='STS'?'active':''}" onclick="subState.asesmenJenis='STS';renderCurrentTab()">📝 STS / PTS</button>
      <button class="subtab-btn ${jenis==='SAS'?'active':''}" onclick="subState.asesmenJenis='SAS';renderCurrentTab()">📑 SAS / PAS / SAT</button>
      <button class="subtab-btn ${jenis==='PSAJ'?'active':''}" onclick="subState.asesmenJenis='PSAJ';renderCurrentTab()">🎓 PSAJ / Ujian Kelas IX</button>
    </div>

    <div class="panel">
      <div class="panel-toolbar">
        <div class="panel-title">Checklist Perangkat Asesmen (${esc(jenis)}) — Semester ${esc(appData.settings.activeSemester)}</div>
        <button class="btn btn-outline btn-sm no-print" onclick="printCurrentView()">🖨️ Cetak Checklist</button>
      </div>
      <div class="table-wrapper">
        <table class="data-table">
          <thead>
            <tr>
              <th>No</th><th>Nama Guru &amp; Mapel</th>
              ${ASESMEN_KEYS.map(k => `<th class="chk-cell">${k.label}</th>`).join("")}
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${appData.teachers.map((t, i) => {
              const key = `${jenis}_${t.id}`;
              const rec = appData.asesmen[key] || {};
              const done = ASESMEN_KEYS.filter(k => rec[k.key]).length;
              return `
                <tr>
                  <td>${i + 1}</td>
                  <td><strong>${esc(t.name)}</strong><br/><small style="color:var(--text-muted);">${esc(t.subjects)}</small></td>
                  ${ASESMEN_KEYS.map(k => `
                    <td class="chk-cell"><input type="checkbox" class="chk-box" ${rec[k.key]?'checked':''} onchange="toggleAsesmen('${t.id}','${k.key}',this.checked)" /></td>
                  `).join("")}
                  <td><span class="badge ${done===ASESMEN_KEYS.length?'badge-success':done>0?'badge-warn':'badge-neutral'}">${done}/${ASESMEN_KEYS.length}</span></td>
                </tr>
              `;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>

    <div class="panel">
      <div class="panel-toolbar">
        <div class="panel-title">Jadwal Pelaksanaan Asesmen / Ujian</div>
        <button class="btn btn-primary btn-sm no-print" onclick="openUjianModal()">+ Tambah Jadwal Ujian</button>
      </div>
      <div class="table-wrapper">
        <table class="data-table">
          <thead><tr><th>Jenis</th><th>Hari / Tanggal</th><th>Waktu</th><th>Mata Pelajaran</th><th>Keterangan / Pengawas</th><th class="no-print">Aksi</th></tr></thead>
          <tbody>
            ${appData.jadwalUjian.map(u => `
              <tr>
                <td><span class="badge badge-info">${esc(u.jenis)}</span></td>
                <td>${esc(u.hariTanggal)}</td>
                <td>${esc(u.waktu)}</td>
                <td><strong>${esc(u.mapel)}</strong></td>
                <td>${esc(u.pengawas)}</td>
                <td class="no-print"><button class="btn btn-danger btn-xs" onclick="deleteUjian('${u.id}')">Hapus</button></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function toggleAsesmen(teacherId, field, checked) {
  const key = `${subState.asesmenJenis}_${teacherId}`;
  if (!appData.asesmen[key]) appData.asesmen[key] = {};
  appData.asesmen[key][field] = checked;
  saveData(false);
  renderCurrentTab();
}

function openUjianModal() {
  openModal("Tambah Jadwal Asesmen / Ujian",
    `<div class="form-grid">
      <div class="form-group"><label>Jenis Ujian</label><input type="text" id="mUJenis" value="${subState.asesmenJenis} ${appData.settings.activeSemester}" /></div>
      <div class="form-group"><label>Hari, Tanggal</label><input type="text" id="mUTgl" placeholder="misal: Senin, 21 Sept 2026" /></div>
      <div class="form-group"><label>Waktu</label><input type="text" id="mUWaktu" value="07.30 - 09.30" /></div>
      <div class="form-group"><label>Mata Pelajaran</label><input type="text" id="mUMapel" placeholder="misal: Matematika" /></div>
      <div class="form-group" style="grid-column:1/-1;"><label>Keterangan / Pengawas</label><input type="text" id="mUPengawas" value="Sesuai SK Panitia" /></div>
    </div>`,
    `<button class="btn btn-outline" onclick="closeModal()">Batal</button>
     <button class="btn btn-primary" onclick="saveUjianModal()">Simpan</button>`
  );
}

function saveUjianModal() {
  const mapel = document.getElementById("mUMapel").value.trim();
  if (!mapel) return showToast("Mata pelajaran wajib diisi!");
  appData.jadwalUjian.push({
    id: uid("U"),
    jenis: document.getElementById("mUJenis").value.trim(),
    hariTanggal: document.getElementById("mUTgl").value.trim(),
    waktu: document.getElementById("mUWaktu").value.trim(),
    mapel,
    pengawas: document.getElementById("mUPengawas").value.trim()
  });
  saveData(true);
  closeModal();
  renderCurrentTab();
}

function deleteUjian(id) {
  appData.jadwalUjian = appData.jadwalUjian.filter(u => u.id !== id);
  saveData(true);
  renderCurrentTab();
}

// =========================================================================
// 8. NOTULEN RAPAT & ARSIP SK
// =========================================================================
function renderArsip() {
  const subBar = `
    <div class="subtabs no-print">
      <button class="subtab-btn ${subState.arsipSub==='notulen'?'active':''}" onclick="subState.arsipSub='notulen';renderCurrentTab()">🗒️ Notulen Rapat Kurikulum</button>
      <button class="subtab-btn ${subState.arsipSub==='sk'?'active':''}" onclick="subState.arsipSub='sk';renderCurrentTab()">📜 Arsip SK Kurikulum</button>
    </div>
  `;

  if (subState.arsipSub === "notulen") {
    return `
      ${subBar}
      <div class="panel">
        <div class="panel-toolbar">
          <div class="panel-title">Buku Notulen Rapat Bidang Kurikulum</div>
          <div class="toolbar-group no-print">
            <button class="btn btn-primary btn-sm" onclick="openNotulenModal()">+ Tambah Notulen</button>
            <button class="btn btn-outline btn-sm" onclick="printCurrentView()">🖨️ Cetak Notulen</button>
          </div>
        </div>
        <div class="panel-body">
          ${appData.notulen.map(n => `
            <div style="border:1px solid var(--border);border-radius:10px;padding:0.95rem;margin-bottom:0.8rem;background:#fafaf9;">
              <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:0.5rem;margin-bottom:0.45rem;">
                <div>
                  <strong style="font-size:0.92rem;">${esc(n.agenda)}</strong>
                  <div style="font-size:0.76rem;color:var(--text-muted);">📅 ${esc(n.tanggal)} &bull; Pimpinan: ${esc(n.pimpinan)} &bull; Peserta: ${esc(n.peserta)}</div>
                </div>
                <button class="btn btn-danger btn-xs no-print" onclick="deleteNotulen('${n.id}')">Hapus</button>
              </div>
              <div style="font-size:0.82rem;white-space:pre-line;margin-bottom:0.4rem;"><strong>Keputusan Rapat:</strong><br/>${esc(n.keputusan)}</div>
              <div style="font-size:0.8rem;color:var(--primary-dark);"><strong>Tindak Lanjut:</strong> ${esc(n.tindakLanjut)}</div>
            </div>
          `).join("") || `<p>Belum ada catatan notulen rapat.</p>`}
        </div>
      </div>
    `;
  }

  return `
    ${subBar}
    <div class="panel">
      <div class="panel-toolbar">
        <div class="panel-title">Daftar Arsip SK &amp; Dokumen Kurikulum</div>
        <div class="toolbar-group no-print">
          <button class="btn btn-primary btn-sm" onclick="openSkModal()">+ Catat SK</button>
          <button class="btn btn-outline btn-sm" onclick="printCurrentView()">🖨️ Cetak Daftar SK</button>
        </div>
      </div>
      <div class="table-wrapper">
        <table class="data-table">
          <thead><tr><th>No</th><th>Nomor SK</th><th>Tanggal</th><th>Perihal / Nama SK</th><th>Semester</th><th>Status</th><th class="no-print">Aksi</th></tr></thead>
          <tbody>
            ${appData.arsipSk.map((sk, i) => `
              <tr>
                <td>${i + 1}</td>
                <td><code>${esc(sk.nomor)}</code></td>
                <td style="white-space:nowrap;">${esc(sk.tanggal)}</td>
                <td><strong>${esc(sk.perihal)}</strong></td>
                <td>${esc(sk.semester)}</td>
                <td><span class="badge ${sk.status==='Tersimpan'?'badge-success':'badge-warn'}">${esc(sk.status)}</span></td>
                <td class="no-print"><button class="btn btn-danger btn-xs" onclick="deleteSk('${sk.id}')">Hapus</button></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function openNotulenModal() {
  openModal("Tambah Notulen Rapat",
    `<div class="form-grid">
      <div class="form-group"><label>Tanggal Rapat</label><input type="date" id="mNotTgl" value="${new Date().toISOString().slice(0,10)}" /></div>
      <div class="form-group"><label>Jumlah / Daftar Peserta</label><input type="text" id="mNotPes" placeholder="misal: 16 Guru & TU" /></div>
      <div class="form-group" style="grid-column:1/-1;"><label>Agenda / Judul Rapat</label><input type="text" id="mNotAg" /></div>
      <div class="form-group" style="grid-column:1/-1;"><label>Pimpinan Rapat</label><input type="text" id="mNotPim" value="${esc(appData.settings.principalName)} (Kepala Sekolah)" /></div>
      <div class="form-group" style="grid-column:1/-1;"><label>Ringkasan Keputusan</label><textarea id="mNotKep" rows="3"></textarea></div>
      <div class="form-group" style="grid-column:1/-1;"><label>Tindak Lanjut</label><input type="text" id="mNotTL" /></div>
    </div>`,
    `<button class="btn btn-outline" onclick="closeModal()">Batal</button>
     <button class="btn btn-primary" onclick="saveNotulenModal()">Simpan</button>`
  );
}

function saveNotulenModal() {
  const agenda = document.getElementById("mNotAg").value.trim();
  if (!agenda) return showToast("Agenda rapat wajib diisi!");
  appData.notulen.unshift({
    id: uid("N"),
    tanggal: document.getElementById("mNotTgl").value,
    agenda,
    pimpinan: document.getElementById("mNotPim").value.trim(),
    peserta: document.getElementById("mNotPes").value.trim(),
    keputusan: document.getElementById("mNotKep").value.trim(),
    tindakLanjut: document.getElementById("mNotTL").value.trim()
  });
  saveData(true);
  closeModal();
  renderCurrentTab();
}

function deleteNotulen(id) {
  if (!confirm("Hapus notulen ini?")) return;
  appData.notulen = appData.notulen.filter(n => n.id !== id);
  saveData(true);
  renderCurrentTab();
}

function openSkModal() {
  openModal("Catat Arsip SK Kurikulum",
    `<div class="form-grid">
      <div class="form-group"><label>Nomor SK</label><input type="text" id="mSkNo" placeholder="421.3/..." /></div>
      <div class="form-group"><label>Tanggal SK</label><input type="date" id="mSkTgl" value="${new Date().toISOString().slice(0,10)}" /></div>
      <div class="form-group" style="grid-column:1/-1;"><label>Perihal / Nama SK</label><input type="text" id="mSkPer" /></div>
      <div class="form-group"><label>Semester</label><select id="mSkSem"><option>Ganjil</option><option>Genap</option></select></div>
      <div class="form-group"><label>Status Arsip</label><select id="mSkStat"><option>Tersimpan</option><option>Draft</option></select></div>
    </div>`,
    `<button class="btn btn-outline" onclick="closeModal()">Batal</button>
     <button class="btn btn-primary" onclick="saveSkModal()">Simpan</button>`
  );
}

function saveSkModal() {
  const perihal = document.getElementById("mSkPer").value.trim();
  if (!perihal) return showToast("Perihal SK wajib diisi!");
  appData.arsipSk.unshift({
    id: uid("SK"),
    nomor: document.getElementById("mSkNo").value.trim() || "-",
    tanggal: document.getElementById("mSkTgl").value,
    perihal,
    semester: document.getElementById("mSkSem").value,
    status: document.getElementById("mSkStat").value
  });
  saveData(true);
  closeModal();
  renderCurrentTab();
}

function deleteSk(id) {
  if (!confirm("Hapus arsip SK ini?")) return;
  appData.arsipSk = appData.arsipSk.filter(s => s.id !== id);
  saveData(true);
  renderCurrentTab();
}

// =========================================================================
// 9. PENGATURAN & PUSAT DOWNLOAD
// =========================================================================
function renderPengaturan() {
  const s = appData.settings;
  const cloudCfg = getCloudConfig();
  return `
    <div class="panel">
      <div class="panel-toolbar">
        <div class="panel-title">☁️ Koneksi Backend Cloud Google Sheets (Akses Real-Time Dimanapun)</div>
        <span class="badge ${cloudCfg.webAppUrl ? 'badge-success' : 'badge-warn'}">${cloudCfg.webAppUrl ? 'URL Terpasang' : 'Belum Terhubung'}</span>
      </div>
      <div class="panel-body">
        <p style="font-size:0.8rem;color:var(--text-muted);margin-bottom:0.8rem;">
          Tempelkan <strong>Web App URL</strong> dari <em>Google Sheets → Extensions → Apps Script → Deploy</em> agar data otomatis tersinkronisasi di semua HP &amp; laptop.
          Sinkronisasi terakhir: <strong id="cloudLastSyncLabel">${esc(cloudLastSync || 'Belum pernah')}</strong>
        </p>
        <div class="form-grid">
          <div class="form-group" style="grid-column:1/-1;">
            <label>URL Web App Google Apps Script (<code>https://script.google.com/macros/s/.../exec</code>)</label>
            <input type="text" id="setCloudUrl" value="${esc(cloudCfg.webAppUrl)}" placeholder="https://script.google.com/macros/s/AKfycb.../exec" />
          </div>
          <div class="form-group">
            <label>Token / PIN Keamanan (Opsional, samakan dengan Code.gs)</label>
            <input type="text" id="setCloudToken" value="${esc(cloudCfg.apiToken)}" placeholder="Kosongkan jika tidak memakai PIN" />
          </div>
          <div class="form-group" style="justify-content:center;">
            <label style="display:flex;align-items:center;gap:0.5rem;cursor:pointer;margin-top:0.8rem;">
              <input type="checkbox" id="setCloudAuto" class="chk-box" ${cloudCfg.autoSync ? 'checked' : ''} />
              <span>Aktifkan Auto-Sync otomatis setiap ada perubahan data</span>
            </label>
          </div>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:0.5rem;margin-top:0.9rem;">
          <button class="btn btn-primary btn-sm" onclick="saveCloudSettings(false)">💾 Simpan URL Cloud</button>
          <button class="btn btn-soft btn-sm" onclick="testCloudConnection()">🔌 Tes Koneksi</button>
          <button class="btn btn-emerald btn-sm" onclick="pullFromCloud(false)">⬇️ Tarik Data dari Google Sheets</button>
          <button class="btn btn-amber btn-sm" onclick="pushToCloud(false)">⬆️ Kirim Data ke Google Sheets</button>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-toolbar">
        <div class="panel-title">📥 Pusat Download &amp; Ekspor Laporan (Android &amp; Browser)</div>
      </div>
      <div class="panel-body">
        <div class="dl-grid">
          <div class="dl-card">
            <div>
              <h4>📊 Rekap Lengkap Excel (.xlsx)</h4>
              <p>Unduh 1 workbook Excel berisi 8 sheet lengkap: Program Kerja, Pekan Efektif, Guru &amp; JTM, Perangkat Ajar, Jadwal KBM, Supervisi, Asesmen, Notulen &amp; SK.</p>
            </div>
            <button class="btn btn-emerald" onclick="exportFullExcel()">📥 Download Excel (.xlsx)</button>
          </div>
          <div class="dl-card">
            <div>
              <h4>🖨️ Cetak / Simpan PDF Resmi</h4>
              <p>Cetak laporan dengan kop surat resmi SMP Negeri 2 Padarincang &amp; kolom tanda tangan Kepala Sekolah serta Waka Kurikulum.</p>
            </div>
            <button class="btn btn-amber" onclick="printCurrentView()">🖨️ Cetak / Simpan PDF</button>
          </div>
          <div class="dl-card">
            <div>
              <h4>💾 Backup Data Lengkap (.json)</h4>
              <p>Simpan seluruh database aplikasi ke file JSON sebagai cadangan aman agar data tidak hilang saat ganti HP.</p>
            </div>
            <button class="btn btn-primary" onclick="exportBackupJSON()">💾 Download Backup JSON</button>
          </div>
          <div class="dl-card">
            <div>
              <h4>📂 Pulihkan Data (Restore JSON)</h4>
              <p>Muat kembali file cadangan <code>.json</code> yang pernah diunduh sebelumnya untuk mengembalikan seluruh data.</p>
            </div>
            <label class="btn btn-outline" style="cursor:pointer;">
              📂 Pilih File Backup JSON
              <input type="file" accept=".json" style="display:none;" onchange="importBackupJSON(event)" />
            </label>
          </div>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="panel-toolbar">
        <div class="panel-title">⚙️ Pengaturan Identitas Sekolah &amp; Kop Surat</div>
        <button class="btn btn-danger btn-sm" onclick="resetDefaultData()">🔄 Reset Data Bawaan</button>
      </div>
      <div class="panel-body">
        <div class="form-grid">
          <div class="form-group"><label>Instansi Pemerintah</label><input type="text" id="setInstansi" value="${esc(s.instansi)}" /></div>
          <div class="form-group"><label>Dinas Pendidikan</label><input type="text" id="setDinas" value="${esc(s.dinas)}" /></div>
          <div class="form-group"><label>Nama Sekolah</label><input type="text" id="setSchool" value="${esc(s.schoolName)}" /></div>
          <div class="form-group"><label>NPSN Sekolah</label><input type="text" id="setNpsn" value="${esc(s.npsn)}" placeholder="Opsional" /></div>
          <div class="form-group" style="grid-column:1/-1;"><label>Alamat Lengkap Sekolah</label><input type="text" id="setAddress" value="${esc(s.address)}" /></div>
          <div class="form-group"><label>Tahun Pelajaran</label><input type="text" id="setTA" value="${esc(s.academicYear)}" /></div>
          <div class="form-group"><label>Kurikulum</label><input type="text" id="setKur" value="${esc(s.kurikulum)}" /></div>
          <div class="form-group"><label>Nama Kepala Sekolah</label><input type="text" id="setKepsek" value="${esc(s.principalName)}" /></div>
          <div class="form-group"><label>NIP Kepala Sekolah</label><input type="text" id="setKepsekNip" value="${esc(s.principalNip)}" /></div>
          <div class="form-group"><label>Nama Waka Kurikulum</label><input type="text" id="setWaka" value="${esc(s.wakaName)}" /></div>
          <div class="form-group"><label>NIP Waka Kurikulum</label><input type="text" id="setWakaNip" value="${esc(s.wakaNip)}" /></div>
          <div class="form-group"><label>Kota Tanda Tangan</label><input type="text" id="setCity" value="${esc(s.citySign)}" /></div>
        </div>
        <div style="margin-top:1rem;">
          <button class="btn btn-primary" onclick="saveSettings()">💾 Simpan Pengaturan</button>
        </div>
      </div>
    </div>
  `;
}

function saveSettings() {
  const s = appData.settings;
  s.instansi = document.getElementById("setInstansi").value.trim();
  s.dinas = document.getElementById("setDinas").value.trim();
  s.schoolName = document.getElementById("setSchool").value.trim();
  s.npsn = document.getElementById("setNpsn").value.trim();
  s.address = document.getElementById("setAddress").value.trim();
  s.academicYear = document.getElementById("setTA").value.trim();
  s.kurikulum = document.getElementById("setKur").value.trim();
  s.principalName = document.getElementById("setKepsek").value.trim();
  s.principalNip = document.getElementById("setKepsekNip").value.trim();
  s.wakaName = document.getElementById("setWaka").value.trim();
  s.wakaNip = document.getElementById("setWakaNip").value.trim();
  s.citySign = document.getElementById("setCity").value.trim();
  saveData(true);
  syncHeaderAndPrint();
}

function resetDefaultData() {
  if (!confirm("Reset seluruh data kembali ke data bawaan SMP Negeri 2 Padarincang? Data perubahan Anda akan terganti.")) return;
  appData = JSON.parse(JSON.stringify(window.DEFAULT_KURIKULUM_DATA));
  saveData(true);
  syncHeaderAndPrint();
  renderCurrentTab();
}

// =========================================================================
// SMART DOWNLOAD HELPER (Browser + Capacitor Android APK)
// =========================================================================
async function smartDownloadFile(filename, base64Data, mimeType) {
  // 1. Jika berjalan di Android APK via Capacitor Filesystem + Share
  if (window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()) {
    try {
      const Plugins = window.Capacitor.Plugins || {};
      if (Plugins.Filesystem && Plugins.Share) {
        const writeRes = await Plugins.Filesystem.writeFile({
          path: filename,
          data: base64Data,
          directory: "CACHE"
        });
        await Plugins.Share.share({
          title: filename,
          text: `Unduhan dari SiKurikulum SMP2: ${filename}`,
          url: writeRes.uri,
          dialogTitle: "Simpan / Bagikan File"
        });
        showToast(`Berhasil menyiapkan ${filename}`);
        return;
      }
    } catch (err) {
      console.warn("Capacitor native share fallback:", err);
    }
  }

  // 2. Standard Browser Blob Download
  try {
    const byteChars = atob(base64Data);
    const byteNumbers = new Array(byteChars.length);
    for (let i = 0; i < byteChars.length; i++) byteNumbers[i] = byteChars.charCodeAt(i);
    const blob = new Blob([new Uint8Array(byteNumbers)], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    showToast(`File ${filename} berhasil diunduh.`);
  } catch (e) {
    showToast("Gagal mengunduh file.");
  }
}

function strToBase64(str) {
  return btoa(unescape(encodeURIComponent(str)));
}

// --- EXPORT FULL EXCEL MULTI-SHEET (atau CSV Fallback jika offline) ---
function exportFullExcel() {
  const sem = appData.settings.activeSemester;
  const taSlug = (appData.settings.academicYear || "2026-2027").replace(/\//g, "-");
  const fname = `Rekap_Kurikulum_SMPN2_Padarincang_${sem}_${taSlug}.xlsx`;

  if (typeof XLSX === "undefined") {
    // Offline fallback ke CSV Rekap Guru & JTM
    const jtmMap = computeJtmByTeacher();
    const rows = [["Kode", "Nama Guru", "NIP", "Jabatan", "Mapel", "JTM"]];
    appData.teachers.forEach(t => rows.push([t.code, t.name, t.nip, t.jabatan, t.subjects, jtmMap[t.code] || 0]));
    const csv = rows.map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    smartDownloadFile(`Rekap_Guru_JTM_${sem}.csv`, strToBase64(csv), "text/csv;charset=utf-8;");
    return;
  }

  const wb = XLSX.utils.book_new();

  // Sheet 1: Program Kerja
  const sProker = appData.programs.map((p, i) => ({
    No: i + 1, Semester: p.semester, Bulan: p.bulan, Kegiatan: p.kegiatan, Sasaran: p.sasaran, Status: p.status, Catatan: p.catatan
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sProker), "Program Kerja");

  // Sheet 2: Pekan Efektif
  const sPekan = appData.pekanEfektif.map((p, i) => ({
    No: i + 1, Semester: p.semester, Bulan: p.bulan, Total_Pekan: p.totalPekan, Tidak_Efektif: p.tidakEfektif,
    Pekan_Efektif: Math.max(0, p.totalPekan - p.tidakEfektif), Keterangan: p.keterangan
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sPekan), "Pekan Efektif");

  // Sheet 3: Guru & JTM
  const jtmMap = computeJtmByTeacher();
  const sGuru = appData.teachers.map((t, i) => ({
    No: i + 1, Kode: t.code, Nama_Guru: t.name, NIP: t.nip, Jabatan: t.jabatan,
    Mapel: t.subjects, JTM_Jadwal: jtmMap[t.code] || 0
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sGuru), "Guru & JTM");

  // Sheet 4: Perangkat Ajar
  const sPerangkat = appData.teachers.map((t, i) => {
    const rec = appData.perangkat[`${sem}_${t.id}`] || {};
    const row = { No: i + 1, Nama_Guru: t.name, Mapel: t.subjects };
    let done = 0;
    PERANGKAT_KEYS.forEach(k => {
      row[k.label] = rec[k.key] ? "V" : "-";
      if (rec[k.key]) done++;
    });
    row["Persentase"] = `${Math.round((done / PERANGKAT_KEYS.length) * 100)}%`;
    return row;
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sPerangkat), "Perangkat Ajar");

  // Sheet 5: Jadwal KBM
  const sJadwal = [];
  DAYS.forEach(d => {
    const dayObj = appData.schedule[d] || {};
    Object.keys(dayObj).sort((a,b) => Number(a)-Number(b)).forEach(jam => {
      const row = { Hari: d, Jam_Ke: jam };
      appData.classes.forEach(cls => row[cls] = dayObj[jam][cls] || "");
      sJadwal.push(row);
    });
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sJadwal), "Jadwal KBM");

  // Sheet 6: Supervisi
  const sSup = appData.supervisi.map((s, i) => ({
    No: i + 1, Semester: s.semester, Tanggal: s.tanggal, Guru: s.teacherName, Mapel: s.mapel, Kelas: s.kelas,
    Perencanaan: s.perencanaan, Pelaksanaan: s.pelaksanaan, Asesmen: s.asesmen,
    Rata_Rata: Math.round((Number(s.perencanaan)+Number(s.pelaksanaan)+Number(s.asesmen))/3),
    Temuan: s.temuan, Tindak_Lanjut: s.tindakLanjut
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sSup), "Supervisi");

  // Sheet 7: Asesmen
  const sAses = appData.teachers.map((t, i) => {
    const rec = appData.asesmen[`${subState.asesmenJenis}_${t.id}`] || {};
    const row = { No: i + 1, Jenis: subState.asesmenJenis, Guru: t.name, Mapel: t.subjects };
    ASESMEN_KEYS.forEach(k => row[k.label] = rec[k.key] ? "V" : "-");
    return row;
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sAses), "Asesmen");

  // Sheet 8: Arsip SK & Notulen
  const sSk = appData.arsipSk.map((sk, i) => ({
    No: i + 1, Nomor_SK: sk.nomor, Tanggal: sk.tanggal, Perihal: sk.perihal, Semester: sk.semester, Status: sk.status
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sSk), "Arsip SK");

  const b64 = XLSX.write(wb, { bookType: "xlsx", type: "base64" });
  smartDownloadFile(fname, b64, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
}

function exportBackupJSON() {
  const fname = `Backup_SiKurikulum_SMP2_${new Date().toISOString().slice(0,10)}.json`;
  const jsonStr = JSON.stringify(appData, null, 2);
  smartDownloadFile(fname, strToBase64(jsonStr), "application/json");
}

function importBackupJSON(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const parsed = JSON.parse(e.target.result);
      if (!parsed.settings || !parsed.teachers) throw new Error("Format tidak sesuai");
      appData = parsed;
      saveData(true);
      syncHeaderAndPrint();
      renderCurrentTab();
      showToast("Data backup JSON berhasil dipulihkan!");
    } catch (err) {
      showToast("File JSON tidak valid!");
    }
  };
  reader.readAsText(file);
  event.target.value = "";
}

function importScheduleExcel(event) {
  const file = event.target.files[0];
  if (!file || typeof XLSX === "undefined") return showToast("Library Excel belum siap (butuh koneksi saat pertama kali).");
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const wb = XLSX.read(new Uint8Array(e.target.result), { type: "array" });
      const sheet = wb.Sheets["Jadwal KBM"] || wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet);
      if (!rows.length || !rows[0].Hari) {
        return showToast("Gunakan sheet 'Jadwal KBM' hasil ekspor aplikasi agar kolom sesuai.");
      }
      rows.forEach(r => {
        const d = r.Hari;
        const j = String(r.Jam_Ke);
        if (!appData.schedule[d]) appData.schedule[d] = {};
        if (!appData.schedule[d][j]) appData.schedule[d][j] = {};
        appData.classes.forEach(cls => {
          if (r[cls] !== undefined) appData.schedule[d][j][cls] = String(r[cls]).trim();
        });
      });
      saveData(true);
      renderCurrentTab();
      showToast("Jadwal KBM berhasil diperbarui dari Excel!");
    } catch (err) {
      showToast("Gagal membaca file Excel jadwal.");
    }
  };
  reader.readAsArrayBuffer(file);
  event.target.value = "";
}

function printCurrentView() {
  window.print();
}

// --- MODAL HELPERS ---
function openModal(title, bodyHtml, footerHtml) {
  document.getElementById("modalTitle").textContent = title;
  document.getElementById("modalBody").innerHTML = bodyHtml;
  document.getElementById("modalFooter").innerHTML = footerHtml;
  document.getElementById("appModal").classList.add("open");
}

function closeModal() {
  document.getElementById("appModal").classList.remove("open");
}

document.addEventListener("click", e => {
  if (e.target && e.target.id === "appModal") closeModal();
});

// --- BOOTSTRAP ---
window.addEventListener("DOMContentLoaded", () => {
  loadData();
  syncHeaderAndPrint();
  renderCurrentTab();
  if (getCloudConfig().webAppUrl) {
    pullFromCloud(true);
  } else {
    setCloudBadge("offline", "🟡 Mode Lokal");
  }
});


// =========================================================================
// CLOUD SYNC ENGINE (GOOGLE SHEETS BACKEND via Apps Script Web App)
// =========================================================================
const CLOUD_CFG_KEY = "sikurikulum_cloud_cfg_v1";
let cloudSyncTimer = null;
let cloudLastSync = localStorage.getItem("sikurikulum_last_sync") || "";
let isCloudSyncing = false;

function getCloudConfig() {
  const fileCfg = window.SIKURIKULUM_CLOUD_CONFIG || {};
  let savedCfg = {};
  try {
    savedCfg = JSON.parse(localStorage.getItem(CLOUD_CFG_KEY) || "{}");
  } catch (_) {}
  return {
    webAppUrl: (savedCfg.webAppUrl || fileCfg.webAppUrl || "").trim(),
    apiToken: (savedCfg.apiToken !== undefined && savedCfg.apiToken !== "") ? savedCfg.apiToken : (fileCfg.apiToken || ""),
    autoSync: savedCfg.autoSync !== undefined ? savedCfg.autoSync : (fileCfg.autoSync !== false)
  };
}

function setCloudBadge(state, text) {
  const btn = document.getElementById("cloudStatusBtn");
  if (!btn) return;
  btn.textContent = text;
  if (state === "online") {
    btn.style.background = "rgba(16, 185, 129, 0.28)";
    btn.style.borderColor = "rgba(167, 243, 208, 0.65)";
  } else if (state === "syncing") {
    btn.style.background = "rgba(245, 158, 11, 0.32)";
    btn.style.borderColor = "rgba(253, 230, 138, 0.7)";
  } else if (state === "error") {
    btn.style.background = "rgba(220, 38, 38, 0.32)";
    btn.style.borderColor = "rgba(254, 202, 202, 0.7)";
  } else {
    btn.style.background = "rgba(255, 255, 255, 0.16)";
    btn.style.borderColor = "rgba(255, 255, 255, 0.28)";
  }
}

function scheduleCloudPush() {
  const cfg = getCloudConfig();
  if (!cfg.webAppUrl || !cfg.autoSync) return;
  setCloudBadge("syncing", "🔄 Menyimpan...");
  clearTimeout(cloudSyncTimer);
  cloudSyncTimer = setTimeout(() => {
    pushToCloud(true);
  }, 1500);
}

async function pullFromCloud(silent = false) {
  const cfg = getCloudConfig();
  if (!cfg.webAppUrl) {
    setCloudBadge("offline", "🟡 Mode Lokal");
    if (!silent) showToast("URL Google Sheets belum diatur. Atur di menu Pengaturan.");
    return false;
  }
  if (isCloudSyncing) return false;
  isCloudSyncing = true;
  setCloudBadge("syncing", "🔄 Memuat Cloud...");
  try {
    const sep = cfg.webAppUrl.includes("?") ? "&" : "?";
    const url = `${cfg.webAppUrl}${sep}action=load&token=${encodeURIComponent(cfg.apiToken)}&_t=${Date.now()}`;
    const res = await fetch(url, { method: "GET", redirect: "follow" });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || "Gagal mengambil data cloud");

    if (json.data && json.data.settings && json.data.teachers) {
      appData = json.data;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
      cloudLastSync = new Date().toLocaleString("id-ID");
      localStorage.setItem("sikurikulum_last_sync", cloudLastSync);
      syncHeaderAndPrint();
      renderCurrentTab();
      setCloudBadge("online", "🟢 Cloud Aktif");
      if (!silent) showToast("Data terbaru berhasil dimuat dari Google Sheets!");
      return true;
    } else {
      setCloudBadge("online", "🟢 Cloud Siap");
      if (!silent) showToast("Google Sheets masih kosong. Klik 'Kirim ke Cloud' untuk mengisi data awal.");
      return false;
    }
  } catch (err) {
    console.error("Pull cloud error:", err);
    setCloudBadge("error", "🔴 Gagal Sync");
    if (!silent) showToast("Gagal terhubung ke Google Sheets: " + err.message);
    return false;
  } finally {
    isCloudSyncing = false;
  }
}

async function pushToCloud(silent = false) {
  const cfg = getCloudConfig();
  if (!cfg.webAppUrl) {
    setCloudBadge("offline", "🟡 Mode Lokal");
    if (!silent) showToast("URL Google Sheets belum diatur.");
    return false;
  }
  if (isCloudSyncing) return false;
  isCloudSyncing = true;
  setCloudBadge("syncing", "🔄 Sinkronisasi...");
  try {
    // Menggunakan text/plain agar bebas CORS preflight pada Google Apps Script
    const res = await fetch(cfg.webAppUrl, {
      method: "POST",
      redirect: "follow",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        token: cfg.apiToken,
        data: appData
      })
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || "Gagal menyimpan ke Google Sheets");

    cloudLastSync = new Date().toLocaleString("id-ID");
    localStorage.setItem("sikurikulum_last_sync", cloudLastSync);
    setCloudBadge("online", "🟢 Tersinkron");
    if (!silent) showToast("Seluruh data berhasil disimpan ke Google Sheets!");
    const lbl = document.getElementById("cloudLastSyncLabel");
    if (lbl) lbl.textContent = cloudLastSync;
    return true;
  } catch (err) {
    console.error("Push cloud error:", err);
    setCloudBadge("error", "🔴 Sync Tertunda");
    if (!silent) showToast("Gagal mengirim ke Google Sheets: " + err.message);
    return false;
  } finally {
    isCloudSyncing = false;
  }
}

async function testCloudConnection() {
  saveCloudSettings(true);
  const cfg = getCloudConfig();
  if (!cfg.webAppUrl) return showToast("Masukkan URL Web App Google Apps Script terlebih dahulu.");
  setCloudBadge("syncing", "🔄 Menguji...");
  try {
    const sep = cfg.webAppUrl.includes("?") ? "&" : "?";
    const url = `${cfg.webAppUrl}${sep}action=ping&token=${encodeURIComponent(cfg.apiToken)}&_t=${Date.now()}`;
    const res = await fetch(url, { method: "GET", redirect: "follow" });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || "Respon tidak valid");
    setCloudBadge("online", "🟢 Cloud Aktif");
    showToast("✅ " + (json.message || "Koneksi Google Sheets berhasil!"));
  } catch (err) {
    setCloudBadge("error", "🔴 Gagal");
    showToast("❌ Koneksi gagal: pastikan Deploy Web App disetel 'Anyone' (Siapa saja).");
  }
}

function saveCloudSettings(silent = false) {
  const urlEl = document.getElementById("setCloudUrl");
  const tokEl = document.getElementById("setCloudToken");
  const autoEl = document.getElementById("setCloudAuto");
  if (!urlEl) return;
  const obj = {
    webAppUrl: urlEl.value.trim(),
    apiToken: tokEl ? tokEl.value.trim() : "",
    autoSync: autoEl ? autoEl.checked : true
  };
  localStorage.setItem(CLOUD_CFG_KEY, JSON.stringify(obj));
  if (!obj.webAppUrl) {
    setCloudBadge("offline", "🟡 Mode Lokal");
  } else {
    setCloudBadge("online", "🟢 Cloud Siap");
  }
  if (!silent) showToast("Pengaturan Cloud Google Sheets disimpan.");
}

function manualSyncCloud() {
  const cfg = getCloudConfig();
  if (!cfg.webAppUrl) {
    switchTab("pengaturan");
    showToast("Tempelkan URL Web App Google Sheets Anda di sini.");
    return;
  }
  pullFromCloud(false);
}
