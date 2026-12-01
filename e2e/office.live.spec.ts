import { expect, test, type Page } from "@playwright/test";

// Against Microsoft's real viewer (see playwright.office.config.ts). OFFICE_SAMPLE_URL overrides
// the deck, e.g. to try a branch's copy of the sample before it is on main.
const sample = process.env.OFFICE_SAMPLE_URL;
const path = sample ? `/system/office?src=${encodeURIComponent(sample)}` : "/system/office";

/** Press a key once the sample's fade transition has finished (PowerPoint ignores keys mid-fade). */
async function press(page: Page, key: string) {
  await page.waitForTimeout(1000);
  await page.keyboard.press(key);
}

/** The slide number from Microsoft's own counter ("Slide 2 of 3"). */
async function slide(page: Page) {
  const frame = page.frames().find((f) => f.url().includes("PowerPointFrame"));
  return frame?.evaluate(() => document.body.innerText.match(/slide (\d+) of/i)?.[1]);
}

test("a PowerPoint deck: START, arrow keys and full screen", async ({ page }) => {
  await page.goto(path);
  const start = page.getByText("START", { exact: true });
  await expect(start).toBeVisible({ timeout: 90_000 });
  expect(await slide(page)).toBe("1");

  // Clicks away from the button are caught (on the slide they'd mean "next").
  await page.mouse.click(300, 300);
  await expect(start).toBeVisible();

  // START: slide 1, and the arrows drive PowerPoint.
  const button = (await start.boundingBox())!;
  await page.mouse.click(button.x + button.width / 2, button.y + button.height / 2);
  await expect(start).toHaveCount(0);
  expect(await slide(page)).toBe("1");
  await press(page, "ArrowRight");
  await expect.poll(() => slide(page)).toBe("2");
  await press(page, "ArrowRight");
  await expect.poll(() => slide(page)).toBe("3");
  await press(page, "ArrowLeft");
  await expect.poll(() => slide(page)).toBe("2");

  // Full screen keeps the keys with the deck: no START again.
  await page.getByRole("button", { name: "Full screen" }).click();
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
  await expect(start).toHaveCount(0);
  await press(page, "ArrowRight");
  await expect.poll(() => slide(page)).toBe("3");
  await page.getByRole("button", { name: "Exit full screen" }).click();
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
  await expect(start).toHaveCount(0);
  await press(page, "ArrowLeft");
  await expect.poll(() => slide(page)).toBe("2");
});
