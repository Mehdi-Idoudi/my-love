import { readFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const labels = JSON.parse(await readFile(new URL("../src/lib/city/sign-labels.json", import.meta.url), "utf8"));
const escapeXml = (value) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const cells = labels.map((label, index) => {
  const x = (index % 4) * 256;
  const y = Math.floor(index / 4) * 64;
  return `<g transform="translate(${x} ${y})">
    <rect width="256" height="64" fill="#334843"/>
    <rect x="5" y="5" width="246" height="54" fill="none" stroke="#bba57a" stroke-width="2"/>
    <text x="128" y="40" text-anchor="middle" font-family="Georgia, serif" font-size="23" fill="#ead8ae">${escapeXml(label)}</text>
  </g>`;
}).join("");
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="256">
  <rect width="1024" height="256" fill="#334843"/>${cells}</svg>`;
const directory = new URL("../public/city/", import.meta.url);
await mkdir(directory, { recursive: true });
await sharp(Buffer.from(svg)).webp({ lossless: true, effort: 6 }).toFile(fileURLToPath(new URL("storefront-atlas.webp", directory)));
