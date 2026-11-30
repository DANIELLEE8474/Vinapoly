import { expect, test, type Page } from '@playwright/test';

const shots = (name: string) => `../../docs/qa/${test.info().project.name}-${name}.png`;

/** Click whatever primary game action is on screen; returns false when nothing was clickable. */
async function step(page: Page): Promise<boolean> {
  await page.locator('.modal.card-pop button').click({ timeout: 200 }).catch(() => {});
  for (const label of ['Tung xúc xắc', 'Thử tung đôi', 'Mua', 'Bỏ', 'Kết thúc lượt', 'Phá sản']) {
    const b = page.getByRole('button', { name: label, exact: true });
    if (await b.isVisible().catch(() => false)) {
      if (await b.isEnabled()) {
        await b.click();
        return true;
      }
    }
  }
  return false;
}

test('hot-seat game against a bot', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.getByRole('button', { name: 'Chơi chung máy' }).click();
  await page.screenshot({ path: shots('home-local') });
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  await expect(page.locator('.board')).toBeVisible();
  let acted = 0;
  for (let i = 0; i < 120 && acted < 25; i++) {
    if (await step(page)) acted++;
    else await page.waitForTimeout(150);
  }
  expect(acted).toBeGreaterThan(5);
  await expect(page.locator('.log div').first()).toBeVisible();
  // Open a tile card.
  await page.locator('.tile').nth(39).click();
  await expect(page.locator('.tile-card')).toBeVisible();
  await page.screenshot({ path: shots('tile-card') });
  await page.getByRole('button', { name: 'Đóng' }).click();
  await page.screenshot({ path: shots('local-game') });
  expect(errors).toEqual([]);
});

test('online: two players and a bot in one room', async ({ browser }) => {
  const a = await (await browser.newContext()).newPage();
  const b = await (await browser.newContext()).newPage();
  const errors: string[] = [];
  for (const p of [a, b]) p.on('pageerror', (e) => errors.push(String(e)));

  await a.goto('/');
  await a.getByPlaceholder('VD: Tuấn').fill('An');
  await a.getByRole('button', { name: 'Tạo phòng mới' }).click();
  const code = (await a.locator('.code').textContent())!.trim();
  expect(code).toMatch(/^[A-Z0-9]{5}$/);
  await a.getByRole('button', { name: '+ Bot' }).click();

  await b.goto(`/?room=${code}`);
  await b.getByPlaceholder('VD: Tuấn').fill('Bình');
  await b.getByRole('button', { name: 'Vào phòng' }).click();
  await expect(b.locator('.seats li', { hasText: 'Bình' })).toBeVisible();
  await b.getByRole('button', { name: 'Sẵn sàng' }).click();
  await a.screenshot({ path: shots('lobby') });
  await a.getByRole('button', { name: 'Bắt đầu' }).click();
  await expect(a.locator('.board')).toBeVisible();
  await expect(b.locator('.board')).toBeVisible();

  let acted = 0;
  for (let i = 0; i < 200 && acted < 20; i++) {
    const did = (await step(a)) || (await step(b));
    if (did) acted++;
    else await a.waitForTimeout(200);
  }
  expect(acted).toBeGreaterThan(4);

  // Reload: the same seat comes back.
  await b.reload();
  await b.getByPlaceholder('VD: Tuấn').fill('Bình');
  await b.getByRole('button', { name: 'Vào phòng' }).click();
  await expect(b.locator('.pcard.me')).toContainText('Bình');
  await a.screenshot({ path: shots('online-game') });
  expect(errors).toEqual([]);
});
