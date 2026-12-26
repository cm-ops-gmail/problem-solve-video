// What is deployed is what is in git: a file of the page that git ignores works here and is missing on the website.
import test from "node:test"; import assert from "node:assert/strict"; import { execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const git = (...a) => execFileSync("git", a, { cwd: fileURLToPath(new URL("..", import.meta.url)), encoding: "utf8" }).split("\n").filter(Boolean);
test("every file of the page is in git", () => {
  assert.deepEqual(git("ls-files", "--others", "public", "api", "lib", "models").filter((f) => !/\.DS_Store$|__pycache__|\.pyc$/.test(f)), []);
  assert.ok(git("ls-files", "public/data").includes("public/data/topics.json"));
});
test("the user's own works and key stay out of git", () => { assert.deepEqual(git("ls-files", "data", ".env"), []); assert.equal(git("check-ignore", "data/gemini.json").length, 1); });
