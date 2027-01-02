import { checkManifest } from "./overframes.js";

const { cards } = await checkManifest();
console.log(`Verified all ${Object.keys(cards).length} active overframe entries.`);
