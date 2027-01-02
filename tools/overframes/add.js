import { addOverframe } from "./overframes.js";

const args = process.argv.slice(2);
try {
  if (args.length !== 2) {
    throw new Error('Usage: node tools/overframes/add.js <card-id-or-link> "<image-path>"');
  }
  const { filename, size, url } = await addOverframe(...args);
  console.log(`Prepared overframes/${filename} (${size} bytes) and overframes/manifest.json locally.`);
  console.log(`Publish the image first. Verify ${url} before publishing the manifest.`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
