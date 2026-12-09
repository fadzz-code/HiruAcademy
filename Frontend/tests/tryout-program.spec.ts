import { expect, test, type Page } from "@playwright/test";

const ssw = "Try Out SSW Pengolahan Makanan";
const labels = { single: "QA SSW satu sesi", double: "QA SSW dua sesi", jlpt: "QA JLPT" };

async function login(page: Page, role: "admin" | "student" | "lms") {
  await page.goto("/login");
  await page.getByLabel("Email / WhatsApp").fill(`browser.${role}@example.test`);
  await page.getByLabel("Kata Sandi", { exact: true }).fill("BrowserTesting123!");
  await page.getByRole("button", { name: "Masuk", exact: true }).click();
  await expect(page).toHaveURL(role === "admin" ? /\/admin$/ : /\/dashboard/);
}

async function studentNav(page: Page, mobile: boolean) {
  if (mobile) await page.getByRole("button", { name: "Buka navigasi", exact: true }).click();
  const nav = page.getByRole("navigation", { name: "Navigasi siswa", exact: true });
  const classes = nav.getByRole("button", { name: "Kelas Saya" });
  if (await classes.getAttribute("aria-expanded") === "false") await classes.click();
  return nav;
}

async function adminNav(page: Page, mobile: boolean) {
  if (mobile) await page.getByRole("button", { name: "Buka navigasi admin" }).click();
  return page.getByRole("navigation", { name: "Navigasi admin" });
}

async function createPackage(page: Page, title: string, name: string, sessions: number, points: number, year: string) {
  await page.getByRole("button", { name: `Buat ${title}`, exact: true }).click();
  const form = page.getByRole("dialog");
  await form.getByLabel("Judul", { exact: true }).fill(name);
  if (title !== "Try Out JLPT") await expect(form.getByRole("combobox", { name: "Program", exact: true })).toBeDisabled();
  await form.getByLabel(`Akses ${title}`, { exact: true }).selectOption(name.startsWith(labels.double) ? "membership" : "free");
  if (title !== "Try Out JLPT") {
    const toggle = form.getByLabel("Tambahkan Sesi 2");
    await toggle.check();
    await expect(form.getByLabel(/Durasi istirahat/)).toBeVisible();
    await toggle.uncheck();
    await expect(form.getByLabel(/Durasi istirahat/)).toHaveCount(0);
    if (sessions === 2) await toggle.check();
    for (let n = 1; n <= sessions; n++) await form.getByLabel(`Sesi ${n}: Nilai minimum lulus`, { exact: true }).fill("1");
  }
  for (let n = 1; n <= sessions; n++) await form.getByLabel(new RegExp(`^Sesi ${n}.*Durasi pengerjaan`)).fill("5");
  if (sessions > 1) await form.getByLabel(/Durasi istirahat/).fill("1");
  await form.getByLabel("Skor maksimal", { exact: true }).fill(String(points));
  await form.getByLabel("Nilai minimum lulus keseluruhan").fill("1");
  if (title === "Try Out JLPT") await expect(form.getByLabel("Tahun/Koleksi")).toHaveCount(0);
  else await form.getByLabel("Tahun/Koleksi").selectOption({ label: `Try Out ${year}` });
  await form.getByRole("button", { name: "Buat & Buka Builder" }).click();
  await page.getByRole("button", { name: "OK", exact: true }).click();
}

async function question(page: Page, name: string, options: number, audio?: "live" | "file") {
  await page.getByRole("textbox", { name: "Pertanyaan", exact: true }).fill(name);
  if (audio) await page.getByLabel("Sumber audio").selectOption(audio);
  if (audio === "file") await expect(page.getByLabel("URL audio")).toBeEmpty();
  if (audio === "live") await expect(page.getByLabel("URL audio")).toHaveCount(0);
  const flexible = await page.getByLabel("Sumber audio").count();
  const defaults = flexible ? 3 : 4;
  if (flexible) await expect(page.getByRole("textbox", { name: /^Pilihan [A-Z]$/ })).toHaveCount(3);
  const removal = options === 5 ? 1 : 0;
  for (let index = defaults; index < options + removal; index++) await page.getByRole("button", { name: "Tambah Pilihan Jawaban" }).click();
  for (let index = 0; index < options + removal; index++) {
    const letter = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[index];
    await page.getByRole("textbox", { name: `Pilihan ${letter}`, exact: true }).fill(`Opsi ${letter}`);
  }
  if (removal) {
    await page.getByLabel("Jawaban Benar").selectOption({ label: "F" });
    await page.getByRole("button", { name: "Hapus Pilihan F" }).click();
    await expect(page.getByLabel("Jawaban Benar")).toHaveValue("-1");
  }
  await page.getByLabel("Jawaban Benar").selectOption({ label: "A" });
  await page.getByLabel("Bobot poin").fill("1");
}

async function group(page: Page, name: string, count: number) {
  await page.getByRole("button", { name: "Tambah Grup Bacaan" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Judul internal bacaan").fill(name);
  await dialog.getByRole("textbox", { name: "Teks bacaan grup", exact: true }).fill(`Isi ${name}`);
  await dialog.getByLabel("Jumlah soal awal").fill(String(count));
  await dialog.getByRole("button", { name: "Buat Grup", exact: true }).click();
}

async function saveAndPublish(page: Page, title: string, name: string) {
  await page.getByRole("button", { name: `Simpan ${title}`, exact: true }).click();
  await page.getByRole("button", { name: "OK", exact: true }).click();
  await page.getByRole("button", { name: "Publish Semua Soal" }).click();
  await expect(page.getByText(/soal baru dipublikasikan/)).toBeVisible();
  await page.getByRole("button", { name: "Kembali ke Daftar", exact: true }).click();
  await page.getByRole("button", { name: `Tindakan ${name}`, exact: true }).click();
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.getByText("Status diubah.", { exact: true })).toBeVisible();
}

async function openExam(page: Page, title: string) {
  const card = page.getByRole("article").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await card.getByRole("button", { name: "Mulai Try Out" }).click();
  await expect(page.getByRole("heading", { name: "Instruksi & Ketentuan Ujian" })).toBeVisible();
}

async function start(page: Page) {
  await page.getByRole("button", { name: "Mulai Try Out", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Mulai", exact: true }).click();
  await expect(page.getByRole("timer").first()).toBeVisible();
}

async function openMobileNavigator(page: Page) {
  const nav = page.getByRole("navigation", { name: "Navigasi pengerjaan Try Out" });
  if (await nav.isVisible()) await nav.getByRole("button", { name: /^Navigator/ }).click();
}

async function finishSession(page: Page) {
  await openMobileNavigator(page);
  await page.getByRole("button", { name: "Periksa Jawaban", exact: true }).first().click();
  await page.getByRole("button", { name: "Selesaikan Sesi", exact: true }).click();
  await page.getByRole("button", { name: "Ya, Selesaikan Sesi", exact: true }).click();
}

async function result(page: Page) {
  const show = page.getByRole("button", { name: "Lihat Hasil Try Out" });
  await expect(show.or(page.getByRole("button", { name: "Review Jawaban" }))).toBeVisible();
  if (await show.isVisible()) await show.click();
  await page.getByRole("button", { name: "Review Jawaban" }).click();
  await page.getByRole("button", { name: "Kembali ke Hasil" }).click();
  await page.getByRole("button", { name: "Kembali ke Daftar", exact: true }).first().click();
}

test("program catalogs, shared builder and student attempts (real Laravel)", async ({ page, browser }, testInfo) => {
  const mobile = testInfo.project.name === "mobile";
  const year = mobile ? "2087" : "2086";
  const suffix = ` ${testInfo.project.name}-${Date.now()}`;
  const names = Object.fromEntries(Object.entries(labels).map(([key, label]) => [key, label + suffix]));
  const errors: string[] = [];
  function monitor(tab: Page) {
    tab.on("pageerror", error => errors.push(error.message));
    tab.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    tab.on("response", response => { if (response.url().includes("/api/") && response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
    tab.on("requestfailed", request => { if (request.url().includes("/api/") && request.failure()?.errorText !== "net::ERR_ABORTED") errors.push(`${request.failure()?.errorText} ${request.url()}`); });
  }
  await login(page, "admin");
  monitor(page);
  await page.goto("/admin/try-out/ssw");
  await expect(page.getByRole("heading", { name: ssw, exact: true })).toBeVisible();
  const nav = await adminNav(page, mobile);
  const toggle = nav.getByRole("button", { name: "Try Out", exact: true });
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(nav.getByRole("link", { name: ssw })).toHaveAttribute("aria-current", "page");
  await toggle.click();
  await expect(nav.getByRole("link", { name: /Try Out JLPT/ })).toHaveCount(0);
  await toggle.click();
  await nav.getByRole("link", { name: ssw }).click();
  await expect(page).toHaveURL(/\/admin\/try-out\/ssw-food$/);
  await page.getByRole("button", { name: "Tambah Tahun" }).click();
  await page.getByLabel("Tahun Koleksi").fill(year);
  await page.getByRole("dialog").getByRole("button", { name: "Simpan", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  const collection = page.getByRole("button", { name: `Kelola Paket Try Out ${year}`, exact: true });
  await expect(collection).toBeVisible();

  await createPackage(page, ssw, names.single, 1, 3, year);
  await expect(page.getByRole("region", { name: `HIRU ${ssw.toUpperCase()} STUDIO` })).toBeVisible();
  await group(page, "Bacaan pertama", 3);
  for (const [index, choices, audio] of [[1, 3, "live"], [2, 4, "file"], [3, 5, undefined]] as const) {
    await question(page, `SSW tunggal ${index}`, choices, audio);
    if (index < 3) await page.getByRole("button", { name: "Soal Berikutnya" }).click();
  }
  await page.getByRole("tab", { name: "Pratinjau Siswa" }).click();
  await expect(page.getByRole("region", { name: "Pratinjau Siswa" }).getByRole("radio")).toHaveCount(5);
  await saveAndPublish(page, ssw, names.single);
  await page.getByRole("button", { name: `Kelola Soal ${names.single}` }).click();
  await expect(page.getByLabel("Sumber audio")).toHaveValue("live");
  await page.getByRole("button", { name: "Soal Berikutnya" }).click();
  await expect(page.getByLabel("Sumber audio")).toHaveValue("file");
  await expect(page.getByLabel("URL audio")).toBeEmpty();
  await page.getByRole("button", { name: "Kembali ke Daftar", exact: true }).click();
  await page.getByRole("button", { name: `Tindakan ${names.single}` }).click();
  await page.getByRole("button", { name: "Edit Pengaturan Paket" }).click();
  await page.getByLabel(/^Sesi 1: Durasi pengerjaan/).fill("6");
  await page.getByRole("dialog").getByRole("button", { name: `Simpan ${ssw}`, exact: true }).click();
  await page.getByRole("button", { name: "OK", exact: true }).click();
  await expect(page.getByRole("row").filter({ hasText: names.single })).toContainText("6 menit");
  await page.getByRole("button", { name: ssw, exact: true }).click();
  await createPackage(page, ssw, names.double, 2, 2, year);
  await group(page, "Bacaan sesi satu", 1);
  await question(page, "SSW ganda 1", 3);
  await page.getByRole("tab", { name: "Sesi 2", exact: true }).click();
  await group(page, "Bacaan sesi dua", 1);
  await question(page, "SSW ganda 2", 4, "file");
  await saveAndPublish(page, ssw, names.double);
  await page.getByRole("button", { name: `Tindakan ${names.double}` }).click();
  await page.getByRole("button", { name: "Edit Pengaturan Paket" }).click();
  await expect(page.getByLabel("Tambahkan Sesi 2")).toBeDisabled();
  await page.getByLabel(/Durasi istirahat/).fill("2");
  await page.getByRole("dialog").getByRole("button", { name: `Simpan ${ssw}`, exact: true }).click();
  await page.getByRole("button", { name: "OK", exact: true }).click();
  await expect(page.getByRole("row").filter({ hasText: names.double })).toContainText("12 menit");

  await page.goto("/admin/try-out");
  await createPackage(page, "Try Out JLPT", names.jlpt, 3, 4, year);
  for (const [index, section] of ["Kosakata & Kanji", "Tata Bahasa", "Reading (Dokkai)", "Audio (Choukai)"].entries()) {
    await page.getByRole("tab", { name: section, exact: true }).click();
    await page.getByRole("button", { name: "Tambah Soal", exact: true }).click();
    await question(page, `JLPT QA ${index + 1}`, 4);
    if (index === 2) await page.getByRole("textbox", { name: "Bacaan Mandiri", exact: true }).fill("Bacaan QA JLPT");
    if (index === 3) await page.getByLabel("URL audio").fill("https://example.test/audio.mp3");
  }
  await saveAndPublish(page, "Try Out", names.jlpt);
  await expect(page.getByRole("row").filter({ hasText: names.single })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Tambah Tahun" })).toHaveCount(0);

  const studentContext = await browser.newContext({ viewport: page.viewportSize()!, isMobile: mobile, hasTouch: mobile, baseURL: "http://localhost:3020", locale: "id-ID", timezoneId: "Asia/Jakarta" });
  const student = await studentContext.newPage();
  await login(student, "student");
  monitor(student);
  let studentMenu = await studentNav(student, mobile);
  await studentMenu.getByRole("button", { name: "Try Out", exact: true }).click();
  await studentMenu.getByRole("link", { name: ssw }).click();
  await expect(student).toHaveURL(/\/tryout\/ssw-food/);
  studentMenu = await studentNav(student, mobile);
  await expect(studentMenu.getByRole("link", { name: ssw })).toHaveAttribute("aria-current", "page");
  if (mobile) await student.getByRole("complementary", { name: "Navigasi siswa seluler" }).getByRole("button", { name: "Tutup navigasi" }).click();
  await student.getByRole("article").filter({ has: student.getByRole("heading", { name: `Try Out ${year}` }) }).getByRole("button", { name: "Lihat Try Out" }).click();
  await expect(student.getByRole("combobox", { name: "Level" })).toHaveCount(0);
  await expect(student.getByRole("heading", { name: names.jlpt })).toHaveCount(0);
  await expect(student.getByRole("article").filter({ hasText: names.double }).getByRole("link", { name: "Upgrade Membership" })).toBeVisible();
  await openExam(student, names.single);
  await start(student);
  await expect(student.getByText(/Audio langsung dari Sensei/i)).toBeVisible();
  await expect(student.locator("audio")).toHaveCount(0);
  for (const [index, count] of [3, 4, 5].entries()) {
    await expect(student.getByRole("radio")).toHaveCount(count);
    if (index === 0) await expect(student.getByText("Isi Bacaan pertama", { exact: true })).toBeVisible();
    const saved = student.waitForResponse(response => response.url().includes("/attempts/") && response.request().method() === "PUT" && response.ok());
    await student.getByRole("radio").first().check();
    await saved;
    if (index === 0) {
      await student.reload();
      await expect(student.getByRole("radio").first()).toBeChecked();
      const legacy = new URL(student.url());
      legacy.pathname = "/tryout";
      await student.goto(legacy.toString());
      await expect(student).toHaveURL(/\/tryout\/ssw-food\?.*attempt=/);
      await expect(student.getByRole("radio").first()).toBeChecked();
      await expect(student.getByRole("timer").first()).toBeVisible();
    }
    if (index === 1) await expect(student.locator("audio")).toHaveCount(0);
    if (index < 2) await student.getByRole("button", { name: /Selanjutnya|Soal Berikutnya/, exact: true }).first().click();
  }
  await finishSession(student);
  await result(student);
  await expect(student).toHaveURL(/\/tryout\/ssw-food\?.*collection=/);
  await openExam(student, names.single);
  await expect(student.getByText("Riwayat Try Out", { exact: true })).toBeVisible();
  await student.getByText("Riwayat Try Out", { exact: true }).click();
  await student.getByRole("button", { name: /3 \/ 3 poin/ }).click();
  await expect(student.getByRole("button", { name: "Review Jawaban" })).toBeVisible();
  await studentContext.close();

  const memberContext = await browser.newContext({ viewport: page.viewportSize()!, isMobile: mobile, hasTouch: mobile, baseURL: "http://localhost:3020", locale: "id-ID", timezoneId: "Asia/Jakarta" });
  const member = await memberContext.newPage();
  await login(member, "lms");
  monitor(member);
  await member.goto("/tryout/ssw");
  await member.getByRole("article").filter({ has: member.getByRole("heading", { name: `Try Out ${year}` }) }).getByRole("button", { name: "Lihat Try Out" }).click();
  await openExam(member, names.double);
  await start(member);
  await expect(member.getByText("Isi Bacaan sesi satu", { exact: true })).toBeVisible();
  await member.getByRole("radio").first().check();
  await finishSession(member);
  await expect(member.getByRole("heading", { name: "Waktu Istirahat", exact: true })).toBeVisible();
  await expect(member.getByRole("timer").first()).toBeVisible();
  await member.getByRole("button", { name: "Mulai Sesi Berikutnya" }).click();
  await expect(member.getByText("Isi Bacaan sesi dua", { exact: true })).toBeVisible();
  await expect(member.getByRole("radio")).toHaveCount(4);
  await member.getByRole("radio").first().check();
  await finishSession(member);
  await result(member);
  await expect(member).toHaveURL(/\/tryout\/ssw\?.*collection=/);

  studentMenu = await studentNav(member, mobile);
  await studentMenu.getByRole("link", { name: "Try Out JLPT", exact: true }).click();
  await expect(member.getByRole("heading", { name: names.jlpt, exact: true })).toBeVisible();
  await expect(member.getByRole("button", { name: "Lihat Try Out" })).toHaveCount(0);
  await expect(member.getByRole("heading", { name: names.double })).toHaveCount(0);
  const level = member.getByRole("combobox", { name: "Level" });
  await expect(level.getByRole("option")).toHaveText(["Semua Level", "N5", "N4", "N3", "N2", "N1"]);
  await level.selectOption("N4");
  await expect(member.getByRole("heading", { name: names.jlpt, exact: true })).toHaveCount(0);
  await level.selectOption("N5");
  await openExam(member, names.jlpt);
  await start(member);
  await expect(member.getByRole("radio")).toHaveCount(4);
  await openMobileNavigator(member);
  await member.getByRole("button", { name: "Keluar Sesi", exact: true }).click();
  await member.getByRole("dialog").getByRole("button", { name: "Keluar Sesi", exact: true }).click();
  await expect(member).toHaveURL(/\/tryout\?(?:membership=lms&)?level=N5$/);
  await memberContext.close();
  expect(errors).toEqual([]);
});
