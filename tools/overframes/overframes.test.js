import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import sharp from "sharp";
import { addOverframe, checkManifest, directory } from "./overframes.js";

const root = "https://xtremetyler.github.io/yugifaux-banlist/overframes/";
const jpg = join(directory, "5995215-v1.jpg");
const png = join(directory, "6012052-v1.png");

async function fixture(t) {
  const folder = await mkdtemp(join(tmpdir(), "yf-overframes-"));
  t.after(() => rm(folder, { recursive: true, force: true }));
  const save = (cards) => writeFile(join(folder, "manifest.json"), JSON.stringify({ schemaVersion: 1, cards }));
  await save({});
  return { folder, save };
}

test("PNG, JPEG and existing WebP imports retain dimensions, history and unrelated mappings", async (t) => {
  const { folder, save } = await fixture(t);
  const art = await readFile(png);
  const first = await addOverframe("https://www.duelingbook.com/card?id=6012052", png, folder);
  assert.equal(first.url, root + "6012052-v1.webp?v=1");
  const firstFile = join(folder, first.filename);
  const webp = await readFile(firstFile);
  const meta = await sharp(webp).metadata();
  const original = await sharp(art).metadata();
  assert.equal(meta.format, "webp");
  assert.equal(meta.width, original.width);
  assert.equal(meta.height, original.height);
  assert.ok(webp.length < art.length);
  assert.deepEqual(await readFile(png), art);

  const second = await addOverframe("6012052", jpg, folder);
  assert.equal(second.filename, "6012052-v2.webp");
  assert.deepEqual(await readFile(firstFile), webp);
  const other = await addOverframe("1234", firstFile, folder);
  assert.deepEqual(await readFile(join(folder, other.filename)), webp);
  const { cards } = await checkManifest(folder);
  assert.equal(cards["6012052"].revision, 2);
  await save({ 1234: cards["1234"] });
  const restored = await addOverframe("6012052", firstFile, folder);
  assert.equal(restored.filename, "6012052-v3.webp");
  assert.deepEqual((await checkManifest(folder)).cards["1234"], cards["1234"]);
});

test("bad input leaves the manifest and files untouched", async (t) => {
  const { folder } = await fixture(t);
  const file = join(folder, "manifest.json");
  const before = await readFile(file);
  for (const input of ["0", "../123", "https://example.org/card?id=5", "https://duelingbook.com/card?id=5&id=6"]) {
    await assert.rejects(addOverframe(input, jpg, folder), /card ID/);
  }
  await assert.rejects(addOverframe("123", file, folder));
  assert.deepEqual(await readdir(folder), ["manifest.json"]);
  assert.deepEqual(await readFile(file), before);
});

test("reject animated PNGs even when the decoder only reports the first frame", async (t) => {
  const { folder } = await fixture(t);
  const file = join(folder, "animation.png");
  const apng = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACGFjVEwAAAACAAAAAPONk3AAAAAaZmNUTAAAAAAAAAABAAAAAQAAAAAAAAAAAAEACgAAWn8w0AAAAA1JREFUeJxj+M/A8B8ABQAB/4mZPR0AAAAaZmNUTAAAAAEAAAABAAAAAQAAAAAAAAAAAAEACgAAwQzaBAAAABFmZEFUAAAAAnicY2Bg+P8fAAMCAf/1e6XXAAAAAElFTkSuQmCC";
  await writeFile(file, Buffer.from(apng, "base64"));
  await assert.rejects(addOverframe("123", file, folder), /single, still/);
  assert.deepEqual((await checkManifest(folder)).cards, {});
});

test("manual edits cannot substitute renamed PNGs, different URLs, or new JPEGs", async (t) => {
  const { folder, save } = await fixture(t);
  const row = (path) => ({ imageUrl: root + path, revision: 1 });
  for (const path of ["123-v1.png", "123-v1.jpg", "123-v2.webp", "456-v1.webp"]) {
    await save({ 123: row(path) });
    await assert.rejects(checkManifest(folder), /Expected 123-v1.webp/);
  }
  await save({ 123: row("123-v1.webp") });
  await assert.rejects(checkManifest(folder), /ENOENT/);
  await writeFile(join(folder, "123-v1.webp"), await readFile(png));
  await assert.rejects(checkManifest(folder), /not WebP/);
});

test("keep the exact Aldones v1 asset and prevent accidental replacements", async (t) => {
  const { folder, save } = await fixture(t);
  const current = { 5995215: { imageUrl: root + "5995215-v1.jpg", revision: 1 } };
  await save(current);
  await writeFile(join(folder, "5995215-v1.jpg"), await readFile(jpg));
  await assert.rejects(addOverframe("5995215", png, folder), /Keeping Aldones/);
  assert.deepEqual((await checkManifest(folder)).cards, current);
  await save({ 5995215: { imageUrl: root + "5995215-v2.webp", revision: 2 } });
  await assert.rejects(checkManifest(folder), /original 5995215-v1.jpg/);
  await save(current);
  await writeFile(join(folder, "5995215-v1.jpg"), "changed");
  await assert.rejects(checkManifest(folder), /original 5995215-v1.jpg/);
});
