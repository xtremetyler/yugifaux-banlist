import { createHash } from "node:crypto";
import { readFile, readdir, rename, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

export const directory = fileURLToPath(new URL("../../overframes/", import.meta.url));
const publicRoot = "https://xtremetyler.github.io/yugifaux-banlist/overframes/";
const aldonesId = "5995215";
const aldonesFile = "5995215-v1.jpg";
const aldonesHash = "cbc15981fa587cc2f492c99d1764831f20ffbd3bd687e3512ee990daf795c884";

function validId(id) {
  return /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id));
}

function cardId(input) {
  if (validId(input)) return String(input);
  if (!URL.canParse(input)) throw new Error("Use a numeric card ID or a DuelingBook card link.");
  const link = new URL(input);
  const ids = link.searchParams.getAll("id");
  if (["https://duelingbook.com", "https://www.duelingbook.com"].includes(link.origin)
      && /^\/card\/?$/.test(link.pathname) && ids.length === 1 && validId(ids[0])) return ids[0];
  throw new Error("Use a numeric card ID or a DuelingBook card link.");
}

// Sharp can expose just the first frame of an APNG. Its animation control
// chunk always precedes the first image data chunk.
function animatedPng(buffer) {
  for (let offset = 8; offset + 12 <= buffer.length; offset += buffer.readUInt32BE(offset) + 12) {
    const type = buffer.toString("latin1", offset + 4, offset + 8);
    if (type === "acTL") return true;
    if (type === "IDAT") break;
  }
  return false;
}

async function inspect(buffer) {
  const info = await sharp(buffer).metadata();
  if (!["png", "jpeg", "webp"].includes(info.format) || (info.pages ?? 1) !== 1 ||
      (info.format === "png" && animatedPng(buffer))) {
    throw new Error("Expected a single, still PNG, JPEG or WebP frame.");
  }
  return info;
}

export async function checkManifest(folder = directory) {
  const manifest = JSON.parse(await readFile(join(folder, "manifest.json"), "utf8"));
  const { cards } = manifest;
  if (manifest.schemaVersion !== 1 || !cards || typeof cards !== "object" || Array.isArray(cards)) {
    throw new Error("Invalid overframe manifest.");
  }
  for (const [id, entry] of Object.entries(cards)) {
    const revision = entry?.revision;
    if (!validId(id) || !Number.isSafeInteger(revision) || revision < 1) {
      throw new Error(`Invalid card ID or revision for ${id}.`);
    }
    // Keep the approved original for Damned King Aldones.
    if (id === aldonesId) {
      const bytes = await readFile(join(folder, aldonesFile));
      if (revision !== 1 || entry.imageUrl !== publicRoot + aldonesFile ||
          createHash("sha256").update(bytes).digest("hex") !== aldonesHash) {
        throw new Error(`Aldones must use the original ${aldonesFile}.`);
      }
      continue;
    }
    const filename = `${id}-v${revision}.webp`;
    if (entry.imageUrl !== publicRoot + filename) {
      throw new Error(`Expected ${filename} under ${publicRoot}. Run node tools/overframes/add.js.`);
    }
    const bytes = await readFile(join(folder, filename));
    if ((await inspect(bytes)).format !== "webp") throw new Error(`${filename} is not WebP.`);
    await sharp(bytes).raw().toBuffer(); // Fully decode to catch truncated files.
  }
  return manifest;
}

export async function addOverframe(input, source, folder = directory) {
  const id = cardId(input);
  if (id === aldonesId) throw new Error(`Keeping Aldones on ${aldonesFile}. No changes made.`);
  const bytes = await readFile(source);
  const info = await inspect(bytes);
  // Keep clean WebPs byte-for-byte. Do not publish camera metadata or a raw source.
  const webp = info.format === "webp" && !info.exif && !info.xmp && !info.iptc
    ? bytes
    : await sharp(bytes).autoOrient().webp({ quality: 92, smartSubsample: true, effort: 4 }).toBuffer();
  await sharp(webp).raw().toBuffer();

  const manifestPath = join(folder, "manifest.json");
  const pending = manifestPath + ".tmp";
  // Serialize imports and expose the new mapping only after the asset exists.
  await writeFile(pending, "", { flag: "wx" });
  try {
    const manifest = await checkManifest(folder);
    // Withdrawn frames and images already staged on Pages reserve their revisions too.
    let revision = manifest.cards[id]?.revision ?? 0;
    for (const name of await readdir(folder)) {
      const match = /^(\d+)-v(\d+)\.(?:png|jpe?g|webp)$/i.exec(name);
      if (match?.[1] === id) revision = Math.max(revision, Number(match[2]));
    }
    revision++;
    if (!Number.isSafeInteger(revision)) throw new Error("Invalid next revision.");
    const filename = `${id}-v${revision}.webp`;
    const imageUrl = publicRoot + filename;
    manifest.cards[id] = { imageUrl, revision };
    await writeFile(pending, JSON.stringify(manifest, null, 2) + "\n");
    await writeFile(join(folder, filename), webp, { flag: "wx" });
    await rename(pending, manifestPath);
    return { filename, url: `${imageUrl}?v=${revision}`, size: webp.length };
  } catch (error) {
    await unlink(pending);
    throw error;
  }
}
