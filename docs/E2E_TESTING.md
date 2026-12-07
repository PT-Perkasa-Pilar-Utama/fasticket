# E2E Testing Guide — FasTicket

**Version:** 1.0  
**Date:** 2026-12-07  
**Author:** Tech Lead  
**Status:** Planned  
**Phase:** Build

Panduan ini menetapkan cara membangun dan menjalankan E2E FasTicket. **Playwright belum terpasang** di repo; harness ditambahkan oleh FE card pertama yang membutuhkan bukti end-to-end.

## 1. Scope

E2E membuktikan alur yang hanya benar saat FE, API, session, database, dan permission berjalan bersama. E2E bukan pengganti unit atau integration test.

Alur minimum:

1. Login berhasil dan gagal.
2. User membuat tiket dan mendapatkan ticket code.
3. Head of Division acknowledge dan assign Agent.
4. Agent Pending, resume, dan Fixed.
5. Pembuat tiket konfirmasi No lalu Yes.
6. Permission failure: User tidak bisa assign atau membuka menu Admin.
7. Search ticket code, termasuk kode di luar scope.
8. Attachment valid dan invalid.
9. Workflow simulation.

## 2. Install

Saat card pertama membutuhkan E2E:

```bash
bun add -d @playwright/test
bunx playwright install --with-deps chromium
```

Tambahkan script root:

```json
{
  "scripts": {
    "test:e2e": "playwright test",
    "test:e2e:ui": "playwright test --ui"
  }
}
```

## 3. Layout

```text
apps/web/
├─ e2e/
│  ├─ auth.setup.ts
│  ├─ fixtures/
│  │  └─ users.ts
│  ├─ login.spec.ts
│  ├─ ticket-lifecycle.spec.ts
│  ├─ permissions.spec.ts
│  └─ workflow.spec.ts
└─ playwright.config.ts
```

## 4. Configuration

`apps/web/playwright.config.ts`:

```ts
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  retries: 0,
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:5173",
    trace: "retain-on-failure",
    video: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], storageState: "e2e/.auth/user.json" },
      dependencies: ["setup"],
    },
  ],
  webServer: [
    {
      command: "bun run dev:api",
      url: "http://localhost:3000/healthz",
      reuseExistingServer: true,
    },
    {
      command: "bun run dev:web",
      url: "http://localhost:5173",
      reuseExistingServer: true,
    },
  ],
});
```

`workers: 1` karena skenario tiket mengubah state bersama. Naikkan hanya setelah data test terisolasi.

## 5. Test Data and Auth

- Seed DB sebelum run: `bun run db:migrate && bun run db:seed`.
- User demo mengikuti `docs/DEVELOPMENT_SCENARIO_GUIDE.md`.
- `auth.setup.ts` login sebagai user yang dibutuhkan dan simpan `storageState`.
- Jangan hardcode password production; gunakan env test.
- Setiap test membuat data dengan judul unik berisi timestamp untuk menghindari bentrok.
- Untuk reset antar suite: `POST /__test/reset-state` dengan `x-reset-token` di environment test.

## 6. Selectors

- Prioritaskan `getByRole`, `getByLabel`, `getByText` sesuai UI.
- Tambahkan `data-testid` hanya untuk elemen yang tidak punya label stabil.
- Jangan memilih berdasarkan class Tailwind atau struktur DOM.
- Teks tombol mengikuti AC verbatim.

## 7. Assertions

- Gunakan web-first assertion (`expect(locator).toBeVisible()`, `toHaveText`) yang auto-wait.
- Jangan memakai `waitForTimeout` sebagai sinkronisasi.
- Assert status tiket, ticket code, notifikasi, dan pesan error yang terlihat.
- Untuk permission failure, assert kontrol tidak ada atau disabled, bukan hanya response API.
- Untuk API error, assert kode yang tampil ke user dan `requestId` bila ada.

## 8. Commands

```bash
bun run test:e2e                 # semua spec
bun run test:e2e:ui              # mode UI
bunx playwright test e2e/ticket-lifecycle.spec.ts
bunx playwright test --headed
bunx playwright show-report
```

Saat debugging:

```bash
bunx playwright test --debug
bunx playwright test --grep "ticket lifecycle"
```

## 9. CI

CI saat ini hanya menjalankan `quality`, `shared`, `api`, dan `web`. E2E ditambahkan sebagai job terpisah saat harness siap:

1. Service PostgreSQL 17.
2. `bun install --frozen-lockfile`.
3. `bun run db:migrate && bun run db:seed`.
4. `bunx playwright install --with-deps chromium`.
5. `bun run test:e2e`.
6. Upload `playwright-report/` dan `test-results/` saat gagal.

Job E2E harus menjadi required check hanya setelah stabil. Jangan menambah retry untuk menutupi flake.

## 10. Evidence and Definition of Done

Sebuah FE card yang menyentuh integrasi dianggap selesai jika:

- [ ] Alur AC terkait berjalan terhadap API asli, bukan mock.
- [ ] E2E atau bukti HTTP/DB dilampirkan di PR.
- [ ] Trace/screenshot tersedia saat gagal.
- [ ] Test tidak memakai sleep arbitrer atau selector class.
- [ ] Data test dibersihkan atau memakai data unik.
- [ ] `bun run test:e2e` lulus lokal dan di CI (setelah job aktif).

## 11. Flake Policy

- Retry 0 di lokal; flake diperbaiki, bukan di-retry.
- Satu worker untuk alur stateful.
- Tidak ada dependensi antar spec; setiap spec menyiapkan datanya sendiri.
- Jika sebuah test gagal karena data lama, reset/reseed lebih dulu.
- Test yang gagal sementara tanpa perubahan perilaku dihapus atau diperbaiki.

## 12. Current Status

- Playwright belum terpasang.
- Belum ada folder `apps/web/e2e/` atau `playwright.config.ts`.
- Belum ada job E2E di CI.
- Harness ditambahkan bersama FE card pertama yang membutuhkan bukti end-to-end; sampai itu, gunakan skenario manual di `docs/DEVELOPMENT_SCENARIO_GUIDE.md`.