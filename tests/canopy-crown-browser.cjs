const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const assert = require("node:assert/strict");
(async () => {
  const db = "/tmp/crown-browser-" + Date.now(),
    origin = "http://127.0.0.1:4320";
  const server = spawn("node", ["scripts/canopy-crown/preview-server.mjs"], {
    env: { ...process.env, CROWN_PORT: "4320", CROWN_DATABASE: db },
    stdio: ["ignore", "pipe", "inherit"],
  });
  await new Promise((resolve, reject) => {
    server.stdout.on("data", (d) => {
      if (String(d).includes("Fixture preview")) resolve();
    });
    server.on("exit", (c) => reject(Error("server exit " + c)));
  });
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: ["--no-sandbox"],
  });
  const report = { fixtureOnly: true, viewports: [], flow: [] };
  try {
    const page = await browser.newPage({
        viewport: { width: 1440, height: 1000 },
      }),
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(origin);
    await page.getByText("Review preview ready.", { exact: false }).waitFor();
    await page.screenshot({
      path: "docs/canopy-crown/desktop.png",
      fullPage: false,
    });
    await page.locator("#register").click();
    await page.locator("#pay").waitFor();
    await page.locator("#pay").click();
    await page.locator("#play-panel").waitFor();
    assert(
      (await page.locator("#entry-status").textContent()).includes(
        "Registered",
      ),
    );
    report.flow.push("eligible entry confirmed");
    await page.locator("#start").click();
    await page.locator("#finish:not([disabled])").waitFor();
    await page.locator("#finish").click();
    await page
      .getByText("Evidence recorded on the server.", { exact: false })
      .waitFor();
    report.flow.push("run ticket + evidence persisted");
    await page.locator("#identity").selectOption("birch");
    await page.locator("#register").waitFor();
    await page.locator("#register").click();
    await page.locator("#pay").click();
    await page.locator("#play-panel").waitFor();
    await page.locator("#start").click();
    await page.locator("#outcome").selectOption("campaign-complete");
    await page.locator("#finish:not([disabled])").waitFor();
    await page.locator("#finish").click();
    await page
      .getByText("Evidence recorded on the server.", { exact: false })
      .waitFor();
    report.flow.push("second identity isolated");
    await page.locator("#identity").selectOption("organizer");
    await page.locator("#admin").waitFor();
    await page
      .getByRole("button", { name: "Approve run", exact: true })
      .first()
      .click();
    await page.getByText("Review decision saved.", { exact: true }).waitFor();
    await page
      .getByRole("button", { name: "Approve run", exact: true })
      .nth(1)
      .click();
    await page.getByText("32,000", { exact: true }).waitFor();
    await page.locator('[data-clock="closed"]').click();
    await page.locator("#finalize:not([disabled])").waitFor();
    await page.locator("#finalize").click();
    await page
      .getByText("Final standings preserved.", { exact: false })
      .waitFor();
    await page
      .getByRole("button", { name: "Verify simulated manual transfer" })
      .click();
    await page
      .getByText("Manual settlement fixture verified", { exact: false })
      .waitFor();
    await page.locator("#awards").click();
    await page
      .getByText("Pending grants delivered", { exact: false })
      .waitFor();
    report.flow.push(
      "review → finalized standings → verified manual payout record → awards",
    );
    await page.locator("#identity").selectOption("birch");
    await page
      .locator("#earned")
      .getByText("Champion frame — December 2026", { exact: false })
      .waitFor();
    assert.equal(await page.locator("#earned .record").count(), 4);
    await page.reload();
    await page.locator("#identity").selectOption("birch");
    await page
      .locator("#earned")
      .getByText("Champion frame — December 2026", { exact: false })
      .waitFor();
    assert.equal(await page.locator("#earned .record").count(), 4);
    report.flow.push("reload restores all four rewards and final standings");
    for (const width of [1440, 390, 375]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => scrollTo(0, 0));
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
      );
      await page.screenshot({
        path: `docs/canopy-crown/viewport-${width}.png`,
        fullPage: false,
      });
      report.viewports.push({ width, noHorizontalOverflow: true });
    }
    await page
      .getByText("Try your photo in the original frames", { exact: true })
      .click();
    await page
      .locator("#photo")
      .setInputFiles("assets/profile-studio/canopy-crown-89/contender.png");
    await page.locator("#frame").selectOption("champion");
    const download = page.waitForEvent("download");
    await page.locator("#export").click();
    const file = await download;
    await file.saveAs("docs/canopy-crown/frame-export.png");
    const bytes = fs.readFileSync("docs/canopy-crown/frame-export.png");
    assert.equal(bytes.readUInt32BE(16), 1024);
    assert.equal(bytes.readUInt32BE(20), 1024);
    report.flow.push("real PNG upload and 1024×1024 export");
    assert.deepEqual(errors, []);
    report.errors = errors;
    fs.writeFileSync(
      "docs/canopy-crown/browser-checks.json",
      JSON.stringify(report, null, 2),
    );
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await browser.close();
    server.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
