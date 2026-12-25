// Verifies the published catalog: what the plugin downloads must match what
// index.json promises. Run with plain Node (no dependencies):
//
//   node .github/scripts/verify-catalog.mjs
//
// Checks:
//   1. index.json parses, schemaVersion is 1, every key equals its entry's id.
//   2. Every entry's path exists and its sha256 matches the entry's checksum
//      (byte-exact, same algorithm as the plugin's checksum.ts).
//   3. Every listed script loads under require() and exposes the envelope
//      { run, paste? } with run as a function.
//   4. No .cjs file in the repository root is missing from index.json.

import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const root = resolve(process.argv[2] ?? ".");
const require = createRequire(join(root, "index.json"));
const errors = [];

function fail(message) {
	errors.push(message);
}

function sha256Bytes(bytes) {
	return "sha256:" + createHash("sha256").update(bytes).digest("hex");
}

function checkEnvelope(id, path) {
	let envelope;
	try {
		const loaded = require(join(root, path));
		envelope = loaded && loaded.__esModule && loaded.default ? loaded.default : loaded;
	} catch (error) {
		fail(`${id}: require() failed: ${error.message}`);
		return;
	}
	if (typeof envelope?.run !== "function") {
		fail(`${id}: envelope has no run function`);
	}
	if (envelope?.paste !== undefined) {
		if (typeof envelope.paste.canHandle !== "function") {
			fail(`${id}: paste.canHandle is not a function`);
		}
		if (typeof envelope.paste.priority !== "number") {
			fail(`${id}: paste.priority is not a number`);
		}
	}
}

function checkEntry(key, entry, listedPaths) {
	if (entry?.id !== key) {
		fail(`${key}: key does not match id "${entry?.id}"`);
	}
	if (typeof entry?.path !== "string" || entry.path.length === 0) {
		fail(`${key}: path is missing`);
		return;
	}
	listedPaths.add(entry.path);
	const file = join(root, entry.path);
	if (!existsSync(file)) {
		fail(`${key}: ${entry.path} does not exist`);
		return;
	}
	const actual = sha256Bytes(readFileSync(file));
	if (actual !== entry.checksum) {
		fail(`${key}: checksum mismatch — index ${entry.checksum}, file ${actual}`);
	}
	checkEnvelope(key, entry.path);
}

function main() {
	let index;
	try {
		index = JSON.parse(readFileSync(join(root, "index.json"), "utf8"));
	} catch (error) {
		fail(`index.json: ${error.message}`);
		return;
	}
	if (index.schemaVersion !== 1) {
		fail(`index.json: schemaVersion is ${index.schemaVersion}, expected 1`);
	}
	if (typeof index.scripts !== "object" || index.scripts === null) {
		fail("index.json: scripts is missing");
		return;
	}
	const listedPaths = new Set();
	for (const [key, entry] of Object.entries(index.scripts)) {
		checkEntry(key, entry, listedPaths);
	}
	for (const name of readdirSync(root)) {
		if (name.endsWith(".cjs") && !listedPaths.has(name)) {
			fail(`${name}: not listed in index.json`);
		}
	}
	console.log(`Checked ${Object.keys(index.scripts).length} catalog entries.`);
}

main();
if (errors.length > 0) {
	for (const message of errors) {
		console.error(`::error::${message}`);
	}
	process.exit(1);
}
console.log("Catalog OK.");
