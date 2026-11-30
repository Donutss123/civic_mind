import { test, expect } from '@playwright/test'

test.describe('CivicMind - pemeriksaan dasar otomatis', () => {
  test('backend merespons health check', async ({ request }) => {
    const response = await request.get('http://localhost:5000/api/health')
    expect(response.status()).toBe(200)
    await expect(response).toBeOK()

    const body = await response.json()
    expect(body).toMatchObject({
      success: true,
      message: 'CivicMind API is running',
    })
  })

  test('halaman beranda tampil dan tautan login tersedia', async ({ page }) => {
    await page.goto('/')

    await expect(
      page.getByRole('heading', { name: /Suara Warga,\s*Perubahan Nyata\./ }),
    ).toBeVisible()
    await expect(
  page.getByRole('navigation').getByRole('link', {
    name: 'Login',
    exact: true,
  })
).toBeVisible()
    await expect(page.getByRole('link', { name: /Daftar/ }).first()).toBeVisible()
  })

  test('halaman login tampil dengan kolom email dan password', async ({ page }) => {
    await page.goto('/login')

    await expect(
      page.getByRole('heading', { name: 'Masuk ke CivicMind' }),
    ).toBeVisible()
    await expect(page.getByLabel('Alamat email')).toBeVisible()
    await expect(page.locator('input[name="password"]')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Masuk' })).toBeVisible()
  })

  test('halaman pendaftaran hanya menampilkan alur daftar warga', async ({ page }) => {
    await page.goto('/register')

    await expect(page.getByRole('heading', { name: 'Daftar akun' })).toBeVisible()
    await expect(page.getByLabel('Nama lengkap')).toBeVisible()
    await expect(page.getByLabel('Alamat email')).toBeVisible()
    await expect(
  page.locator('input[name="password"]')
).toBeVisible()
    await expect(page.getByLabel('Konfirmasi password')).toBeVisible()
  })

  test('route dashboard terlindungi saat belum login', async ({ page }) => {
    const protectedPaths = [
      '/warga/dashboard',
      '/admin/dashboard',
      '/petugas/dashboard',
    ]

    for (const route of protectedPaths) {
      await page.goto(route)
      await expect(page).toHaveURL(/\/login$/)
      await expect(
        page.getByRole('heading', { name: 'Masuk ke CivicMind' }),
      ).toBeVisible()
    }
  })

  test('login dengan kredensial yang tidak dikenal ditolak dengan pesan yang sesuai', async ({ page }) => {
    await page.goto('/login')
    await page.getByLabel('Alamat email').fill('e2e-invalid-user@example.invalid')
    await page.locator('input[name="password"]').fill('invalid-password-123')
    await page.getByRole('button', { name: 'Masuk' }).click()

    await expect(page.getByRole('alert')).toContainText('Email atau password salah')
    await expect(page).toHaveURL(/\/login$/)
  })
})
