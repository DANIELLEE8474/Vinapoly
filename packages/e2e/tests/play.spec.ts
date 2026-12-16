import { expect, test, type Page } from '@playwright/test';

const shots = (name: string) => `../../docs/qa/${test.info().project.name}-${name}.png`;

/** Close a drawn-card popup if one is open (it only closes by hand, with "Dùng": GitHub #5). */
const closeCard = (page: Page) =>
  page.locator('.modal.card-pop').getByRole('button', { name: 'Dùng', exact: true }).click({ timeout: 200 }).catch(() => {});

/** Click whatever primary game action is on screen; returns false when nothing was clickable. */
async function step(page: Page): Promise<boolean> {
  await closeCard(page);
  // D31: pay with the notes "Chọn giúp" picks.
  const pay = page.locator('.pay-dialog');
  if (await pay.isVisible().catch(() => false)) {
    await pay.getByRole('button', { name: 'Chọn giúp' }).click();
    await pay.getByRole('button', { name: /^Trả / }).click();
    return true;
  }
  const deck = page.locator('.deck-card.can-draw');
  if (await deck.isVisible().catch(() => false)) {
    await deck.click();
    return true;
  }
  for (const label of ['Tung xúc xắc', 'Thử tung đôi', 'Mua', 'Bỏ', 'Kết thúc lượt', 'Phá sản']) {
    const b = page.getByRole('button', { name: label, exact: true });
    if (await b.isVisible().catch(() => false)) {
      if (await b.isEnabled()) {
        // A drawn card can pop up over the button just now: then try again next step.
        return b.click({ timeout: 3000 }).then(() => true, () => false);
      }
    }
  }
  return false;
}

test('a game against the computer', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('/');
  await page.getByRole('button', { name: 'Chơi với máy' }).click();
  await page.getByLabel('Tên của bạn').fill('An');
  await page.screenshot({ path: shots('home-local') });
  await page.getByRole('button', { name: 'Bắt đầu' }).click();
  await expect(page.locator('.board')).toBeVisible();
  let acted = 0;
  for (let i = 0; i < 120 && acted < 25; i++) {
    if (await step(page)) acted++;
    else await page.waitForTimeout(150);
  }
  expect(acted).toBeGreaterThan(5);
  // The turn log is folded to its last line by default: open it.
  await closeCard(page);
  await page.locator('.log-head').click();
  await expect(page.locator('.turn-log div').first()).toBeVisible();
  await page.locator('.log-head').click();
  // Open a tile card.
  await closeCard(page);
  await page.locator('.tile').nth(39).click();
  await expect(page.locator('.tile-card')).toBeVisible();
  await page.screenshot({ path: shots('tile-card') });
  await page.locator('.tile-card').getByRole('button', { name: 'Đóng' }).click();
  // Leaving asks first (GitHub #6).
  await closeCard(page);
  await page.getByRole('button', { name: 'Thoát', exact: true }).click();
  await expect(page.locator('.modal.confirm')).toBeVisible();
  await page.getByRole('button', { name: 'Ở lại' }).click();
  await expect(page.locator('.board')).toBeVisible();
  await page.screenshot({ path: shots('local-game') });
  expect(errors).toEqual([]);
});

test('online: two players and a bot in one room', async ({ browser }) => {
  const a = await (await browser.newContext()).newPage();
  const b = await (await browser.newContext()).newPage();
  const errors: string[] = [];
  for (const p of [a, b]) p.on('pageerror', (e) => errors.push(String(e)));

  await a.goto('/');
  await a.getByLabel('Tên của bạn').fill('An');
  await a.getByRole('button', { name: 'Tạo phòng mới' }).click();
  const code = (await a.locator('.code').textContent())!.trim();
  expect(code).toMatch(/^[A-Z0-9]{5}$/);
  await a.getByRole('button', { name: '+ Bot' }).click();

  await b.goto(`/?room=${code}`);
  await b.getByLabel('Tên của bạn').fill('Bình');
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
  await b.getByLabel('Tên của bạn').fill('Bình');
  await b.getByRole('button', { name: 'Vào phòng' }).click();
  await expect(b.locator('.pcard.me')).toContainText('Bình');
  await a.screenshot({ path: shots('online-game') });
  expect(errors).toEqual([]);
});
