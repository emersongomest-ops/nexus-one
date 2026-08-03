import { describe, expect, it } from "vitest";
import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const nexusRoot = resolve(here, "../../../..");

/** Offline meta-gates for T9 quality baseline (no lab required). */
describe("qualityBaselineMeta (T9)", () => {
  it("documents quality baseline + testing/security guides", () => {
    for (const rel of [
      "docs/engineering/QUALITY_BASELINE.md",
      "docs/engineering/TESTING_GUIDE.md",
      "docs/security/SECURITY_GUIDE.md",
      "docs/security/VULN_MATRIX.md",
      "docs/performance/LOAD_TESTING.md",
      "tools/quality-baseline.sh",
    ]) {
      expect(existsSync(resolve(nexusRoot, rel)), rel).toBe(true);
    }
  });

  it("web Dockerfile runs as non-root USER node", () => {
    const docker = readFileSync(
      resolve(nexusRoot, "services/web/Dockerfile"),
      "utf8",
    );
    expect(docker).toMatch(/^USER node\s*$/m);
  });

  it("scale-10k report declares honest ramp-2k label", () => {
    const raw = readFileSync(
      resolve(nexusRoot, "docs/performance/scale-10k-last-report.json"),
      "utf8",
    );
    const data = JSON.parse(raw) as { honest_label?: string };
    expect(data.honest_label).toBe("ramp-2k-executed");
    expect(
      existsSync(
        resolve(nexusRoot, "docs/performance/scale-ramp-2k-last-report.json"),
      ),
    ).toBe(true);
  });
});
