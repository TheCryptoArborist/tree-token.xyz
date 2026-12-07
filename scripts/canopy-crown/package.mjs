import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { pathToFileURL } from "node:url";
const root = path.resolve(import.meta.dirname, "../.."),
  vendor = path.join(root, "vendor/arcade-monthly"),
  stage = await fs.mkdtemp(path.join(os.tmpdir(), "canopy-crown-package-"));
const files = [
  "netlify/event-functions/canopy-crown.ts",
  "netlify/lib/arcade-event-access.ts",
  "netlify/lib/arcade-monthly-core.ts",
  "netlify/functions/nftree-wallet.ts",
  "netlify/lib/tree-nftree-overview.ts",
  "netlify/lib/nftree-wallet-verification.ts",
  "scripts/arcade-events/core.mjs",
  "scripts/canopy-crown/domain.mjs",
  "scripts/canopy-crown/service.mjs",
  "scripts/canopy-crown/session-access.mjs",
  "scripts/canopy-crown/replay-validation.mjs",
  "scripts/canopy-crown/store.mjs",
  "scripts/canopy-crown/payments.mjs",
  "scripts/canopy-crown/wallet-checkout.mjs",
];
try {
  for (const f of files) {
    await fs.mkdir(path.dirname(path.join(stage, f)), { recursive: true });
    await fs.copyFile(path.join(root, f), path.join(stage, f));
  }
  await fs.cp(
    path.join(vendor, "node_modules"),
    path.join(stage, "node_modules"),
    { recursive: true },
  );
  for (const f of ["package.json", "package-lock.json"])
    await fs.copyFile(path.join(vendor, f), path.join(stage, f));
  const { zipFunction } = await import(
    pathToFileURL(
      path.join(
        vendor,
        "node_modules/@netlify/zip-it-and-ship-it/dist/main.js",
      ),
    )
  );
  const out = path.join(root, ".netlify/canopy-crown-functions");
  await fs.mkdir(out, { recursive: true });
  const built = await zipFunction(
    path.join(stage, "netlify/event-functions/canopy-crown.ts"),
    out,
    {
      basePath: stage,
      repositoryRoot: stage,
      config: { "*": { nodeBundler: "esbuild", nodeVersion: "22.x" } },
    },
  );
  const bytes = await fs.readFile(built.path);
  const manifest = {
    name: built.name,
    runtimeVersion: built.runtimeVersion,
    invocationMode: built.invocationMode,
    routes: built.routes,
    sha256: crypto.createHash("sha256").update(bytes).digest("hex"),
    bytes: bytes.length,
    published: false,
    paymentsEnabled: false,
    scoringEnabled: false,
  };
  const { build } = await import(
    pathToFileURL(path.join(vendor, "node_modules/esbuild/lib/main.js"))
  );
  await build({
    entryPoints: [path.join(stage, "scripts/canopy-crown/wallet-checkout.mjs")],
    bundle: true,
    format: "esm",
    platform: "browser",
    outfile: path.join(out, "wallet-checkout.js"),
  });
  await fs.writeFile(
    path.join(root, "docs/canopy-crown/package.json"),
    JSON.stringify(manifest, null, 2),
  );
  console.log(manifest);
} finally {
  await fs.rm(stage, { recursive: true, force: true });
}
