const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const fs = require("node:fs");

async function main() {
  const browser = await chromium.launch({
    executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    headless: true,
  });
  const page = await browser.newPage({ viewport: { width: 360, height: 741 }, reducedMotion: "reduce" });
  const failed = [];
  const runtimeErrors = [];
  page.on("requestfailed", request => failed.push(request.url()));
  page.on("pageerror", error => runtimeErrors.push(error.message));
  const appPath = pathToFileURL(path.resolve("app/index.html")).href;
  const id = number => page.locator(`[data-node-id="1525:${number}"]`);
  const inspect = async (label, rootId) => {
    await id(rootId).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.locator("#canvas img").evaluateAll(images => Promise.all(images.map(img => img.decode())));
    await page.screenshot({ path: `.figma-build/${label}.png` });
    const errors = await page.locator("#canvas img").evaluateAll(images => images.filter(img => !img.complete || img.naturalWidth === 0).map(img => img.getAttribute("src")));
    assert.deepEqual(errors, [], label + " image load");
  };
  try {
    const declaredAssets = new Set([...fs.readFileSync("app/index.html", "utf8").matchAll(/src="\.\/assets\/([^"]+)"/g)].map(m => m[1]));
    for (const filename of declaredAssets) assert.ok(fs.statSync(path.join("app/assets", filename)).size > 0, filename);
    await page.goto(appPath);
    await id(9027).waitFor();
    await inspect("onboarding", 11186);
    await id(11271).click();
    assert.equal(await id(11271).getAttribute("aria-pressed"), "true");
    await id(11489).click();
    await inspect("home", 13669);
    await id(13696).click();
    assert.equal(await id(13696).evaluate(node => getComputedStyle(node).outlineWidth), "2px");
    await id(13978).click();
    assert.equal(await id(13978).evaluate(node => node.classList.contains("unlinked-active")), true);
    await id(13745).click();
    await inspect("theme-sheet", 12422);
    await id(12430).click();
    await id(12726).click();
    assert.equal(await id(13742).textContent(), "고래");
    await id(13974).click();
    assert.equal(await page.locator(".ocean-scene").count(), 1);
    await id(9656).click();
    await id(13745).click();
    await id(12486).click();
    await id(12726).click();
    await id(13970).click();
    await inspect("guide", 9121);
    await id(9281).click();
    assert.equal(await id(9281).evaluate(node => node.classList.contains("unlinked-active")), true);
    await id(9145).click();
    await inspect("tutorial", 12729);
    await id(12893).click();
    await inspect("mode-basic", 13208);
    await id(13227).click();
    await inspect("mode-handsfree", 13466);
    await id(13488).click();
    assert.equal(await id(12735).textContent(), "핸즈프리 모드");
    await id(12912).dispatchEvent("click");
    assert.equal(await id(12912).getAttribute("aria-pressed"), "false");
    for (const number of [12898, 12912, 12923]) await id(number).click();
    assert.equal(await id(12958).getAttribute("aria-disabled"), "true");
    await id(12944).click();
    for (const input of await page.locator("#lesson-review input").all()) await input.check();
    assert.equal(await id(12958).getAttribute("aria-disabled"), "false");
    await id(12958).click();
    await id(9121).waitFor();
    await id(9337).click();
    await inspect("habitat-day", 9366);
    for (const [name, root] of [["evening", 9693], ["night", 10021], ["dawn", 10220], ["day", 9366]]) {
      await page.getByRole("button", { name: /서식지 시간대 변경/ }).click();
      await inspect("habitat-" + name, root);
    }
    await id(9554).click();
    await inspect("animal-detail", 10961);
    await page.keyboard.press("Escape");
    assert.equal(await page.getByRole("dialog").count(), 0);
    await id(9644).click();
    await inspect("dex", 13493);
    await id(13523).click();
    assert.equal(await id(13609).isVisible(), false);
    await id(13525).click();
    assert.equal(await id(13533).isVisible(), false);
    await id(13521).click();
    assert.equal(await id(13533).isVisible(), true);
    await id(13533).click();
    await id(11184).click();
    await page.reload();
    await id(13493).waitFor();
    assert.deepEqual(runtimeErrors, []);
    assert.deepEqual(failed, []);
    console.log(`Browser journey passed. ${declaredAssets.size} local design assets verified.`);
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
