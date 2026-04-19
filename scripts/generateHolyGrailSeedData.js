const fs = require('fs');
const path = require('path');
const vm = require('vm');

const defaultDataDir = 'C:/Program Files (x86)/Diablo II Resurrected/Data';
const dataDir = process.env.D2R_DATA_DIR || defaultDataDir;
const excelDir = path.join(dataDir, 'global', 'excel');
const defaultConstants105Path = path.resolve(__dirname, '..', '..', 'd2s', 'src', 'data', 'versions', '105_constant_data.ts');
const constants105Path = process.env.D2S_105_CONSTANTS_PATH || defaultConstants105Path;

const legacyDisplayAliases = {
	pompeswrath: "Pompeii's Wrath",
};

const legacyAliasesByCode = {
	pompeswrath: { code: '9mp', table: 'unique' },
};

function simplifyItemName(name) {
	return String(name || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
}

function readTsv(filePath) {
	const content = fs.readFileSync(filePath, 'utf8');
	const lines = content.split(/\r?\n/).filter((line) => line.trim().length > 0);
	if (lines.length === 0) return [];

	const headers = lines[0].split('\t');
	return lines.slice(1).map((line) => {
		const cols = line.split('\t');
		const row = {};
		headers.forEach((header, idx) => {
			row[header] = cols[idx] || '';
		});
		return row;
	});
}

function decodeName(name) {
	if (!name) return '';
	return name
		.replace(/\\(\d{2,3})/g, (_, code) => String.fromCharCode(parseInt(code, 10)))
		.replace(/\s+/g, ' ')
		.trim();
}

function normalizeItemName(name) {
	return name;
}

function loadConstants105() {
	if (!fs.existsSync(constants105Path)) {
		throw new Error(`d2s 105 constants not found: ${constants105Path}. Set D2S_105_CONSTANTS_PATH to override.`);
	}

	const source = fs.readFileSync(constants105Path, 'utf8');
	const assignIdx = source.indexOf('=');
	if (assignIdx === -1) {
		throw new Error(`Invalid constants file format: ${constants105Path}`);
	}

	let objectLiteral = source.slice(assignIdx + 1).trim();
	if (objectLiteral.endsWith(';')) {
		objectLiteral = objectLiteral.slice(0, -1);
	}

	return vm.runInNewContext(`(${objectLiteral})`, {});
}

function buildNamesByCode(entries) {
	const map = new Map();
	(entries || []).forEach((entry) => {
		if (!entry || !entry.c || !entry.n) return;
		const code = String(entry.c).toLowerCase();
		if (!map.has(code)) {
			map.set(code, []);
		}
		if (!map.get(code).includes(entry.n)) {
			map.get(code).push(entry.n);
		}
	});
	return map;
}

function levenshtein(a, b) {
	const m = a.length;
	const n = b.length;
	if (m === 0) return n;
	if (n === 0) return m;

	const dp = new Array(n + 1);
	for (let j = 0; j <= n; j++) dp[j] = j;

	for (let i = 1; i <= m; i++) {
		let prev = dp[0];
		dp[0] = i;
		for (let j = 1; j <= n; j++) {
			const tmp = dp[j];
			const cost = a[i - 1] === b[j - 1] ? 0 : 1;
			dp[j] = Math.min(
				dp[j] + 1,
				dp[j - 1] + 1,
				prev + cost
			);
			prev = tmp;
		}
	}

	return dp[n];
}

function pickCanonicalName(localName, code, namesByCode) {
	const candidates = namesByCode.get(String(code || '').toLowerCase()) || [];
	if (!candidates.length) return localName;
	if (candidates.length === 1) return candidates[0];

	const localSimple = simplifyItemName(localName);
	const exact = candidates.find((candidate) => simplifyItemName(candidate) === localSimple);
	if (exact) return exact;

	let best = candidates[0];
	let bestDistance = Number.MAX_SAFE_INTEGER;
	candidates.forEach((candidate) => {
		const distance = levenshtein(localSimple, simplifyItemName(candidate));
		if (distance < bestDistance) {
			bestDistance = distance;
			best = candidate;
		}
	});

	return best;
}

function ensure(obj, key) {
	if (!obj[key]) obj[key] = {};
	return obj[key];
}

function detectTier(row) {
	const code = (row.code || '').toLowerCase();
	const norm = (row.normcode || '').toLowerCase();
	const uber = (row.ubercode || '').toLowerCase();
	const ultra = (row.ultracode || '').toLowerCase();

	if (code && norm && code === norm) return 'normal';
	if (code && uber && code === uber) return 'exceptional';
	if (code && ultra && code === ultra) return 'elite';
	return 'all';
}

function mapArmorSubtype(type) {
	const t = (type || '').toLowerCase();
	if (['tors'].includes(t)) return 'chest';
	if (['helm', 'phlm', 'pelt', 'circ'].includes(t)) return 'helm';
	if (['shie', 'ashd', 'head'].includes(t)) return 'shield';
	if (['glov'].includes(t)) return 'gloves';
	if (['boot'].includes(t)) return 'boots';
	if (['belt'].includes(t)) return 'belt';
	return 'other';
}

function mapWeaponSubtype(type) {
	const t = (type || '').toLowerCase();
	const map = {
		axe: 'axe',
		bow: 'bow',
		xbow: 'crossbow',
		swor: 'sword',
		scep: 'scepter',
		wand: 'wand',
		staf: 'staff',
		club: 'club',
		mace: 'mace',
		hamm: 'hammer',
		knif: 'knife',
		spea: 'spear',
		pole: 'polearm',
		jave: 'javelin',
		tkni: 'throwing knife',
		taxe: 'throwing axe',
		abow: 'amazon bow',
		aspe: 'amazon spear',
		ajav: 'amazon javelin',
		orb: 'orb',
		h2h: 'assassin katars',
		h2h2: 'assassin katars',
	};
	return map[t] || 'other';
}

function mapOtherSubtype(type) {
	const t = (type || '').toLowerCase();
	if (t === 'ring') return 'rings';
	if (t === 'amul') return 'amulets';
	if (t === 'char') return 'charms';
	if (t === 'jewl' || t === 'gem') return 'jewels';
	if (['ashd', 'head'].includes(t)) return 'class';
	return 'misc';
}

function makeSeed(uniqueNamesByCode, setNamesByCode) {

	const uniqueRows = readTsv(path.join(excelDir, 'uniqueitems.txt'));
	const setItemRows = readTsv(path.join(excelDir, 'setitems.txt'));
	const armorRows = readTsv(path.join(excelDir, 'armor.txt'));
	const weaponRows = readTsv(path.join(excelDir, 'weapons.txt'));
	const miscRows = readTsv(path.join(excelDir, 'misc.txt'));

	const armorByCode = new Map(armorRows.map((r) => [(r.code || '').toLowerCase(), r]));
	const weaponByCode = new Map(weaponRows.map((r) => [(r.code || '').toLowerCase(), r]));
	const miscByCode = new Map(miscRows.map((r) => [(r.code || '').toLowerCase(), r]));

	const seed = {
		uniques: {
			armor: {},
			weapons: {},
			other: {},
		},
		sets: {},
	};

	for (const row of uniqueRows) {
		const code = (row.code || '').toLowerCase();
		const localName = normalizeItemName(decodeName(row.index || row['*ID']));
		const itemName = pickCanonicalName(localName, code, uniqueNamesByCode);
		const disabled = String(row.disabled || '').trim() === '1';
		if (!itemName || !code || disabled) continue;

		const armor = armorByCode.get(code);
		if (armor) {
			const subtype = mapArmorSubtype(armor.type);
			const tier = detectTier(armor);
			ensure(ensure(seed.uniques.armor, subtype), tier)[itemName] = {};
			continue;
		}

		const weapon = weaponByCode.get(code);
		if (weapon) {
			const subtype = mapWeaponSubtype(weapon.type);
			const tier = detectTier(weapon);
			ensure(ensure(seed.uniques.weapons, subtype), tier)[itemName] = {};
			continue;
		}

		const misc = miscByCode.get(code);
		if (misc) {
			const subtype = mapOtherSubtype(misc.type);
			ensure(ensure(seed.uniques.other, subtype), 'all')[itemName] = {};
			continue;
		}

		ensure(ensure(seed.uniques.other, 'misc'), 'all')[itemName] = {};
	}

	for (const row of setItemRows) {
		const code = (row.item || row.code || '').toLowerCase();
		const localName = decodeName(row.index || row['*ID']);
		const itemName = pickCanonicalName(localName, code, setNamesByCode);
		const setName = decodeName(row.set);
		const disabled = String(row.disabled || '').trim() === '1';
		if (!itemName || !setName || disabled) continue;

		ensure(seed.sets, setName)[itemName] = {};
	}

	return seed;
}

function flattenLeafKeys(object, keys = []) {
	Object.keys(object || {}).forEach((key) => {
		if (typeof object[key] === 'object' && Object.keys(object[key]).length > 0) {
			flattenLeafKeys(object[key], keys);
			return;
		}
		keys.push(key);
	});
	return keys;
}

function buildLegacyAliasMap(seed, uniqueNamesByCode, setNamesByCode) {
	const canonicalLeafNames = flattenLeafKeys(seed);
	const canonicalById = canonicalLeafNames.reduce((acc, itemName) => {
		acc[simplifyItemName(itemName)] = simplifyItemName(itemName);
		return acc;
	}, {});

	const aliases = {};

	Object.keys(legacyDisplayAliases).forEach((legacyId) => {
		const legacyMeta = legacyAliasesByCode[legacyId];
		const namesByCode = legacyMeta && legacyMeta.table === 'set' ? setNamesByCode : uniqueNamesByCode;
		const canonicalDisplayName = legacyDisplayAliases[legacyId];
		const canonicalName = legacyMeta
			? pickCanonicalName(canonicalDisplayName, legacyMeta.code, namesByCode)
			: canonicalDisplayName;
		const canonicalId = simplifyItemName(canonicalName);
		if (canonicalById[canonicalId]) {
			aliases[simplifyItemName(legacyId)] = canonicalId;
		}
	});

	return aliases;
}

function writeSeed(seed) {
	const outputPath = path.resolve(__dirname, '..', 'electron', 'lib', 'generatedHolyGrailSeedData.ts');
	const body = `// Auto-generated from D2R Excel tables by scripts/generateHolyGrailSeedData.js\n` +
		`// Source: ${dataDir.replace(/\\/g, '/')}\n` +
		`export const generatedHolyGrailSeedData = ${JSON.stringify(seed, null, 2)};\n`;
	fs.writeFileSync(outputPath, body, 'utf8');
	console.log(`Generated ${outputPath}`);
}

function writeAliases(aliases) {
	const outputPath = path.resolve(__dirname, '..', 'electron', 'lib', 'generatedHolyGrailSeedAliases.ts');
	const body = `// Auto-generated aliases from scripts/generateHolyGrailSeedData.js\n` +
		`// Source: ${dataDir.replace(/\\/g, '/')}\n` +
		`export const generatedHolyGrailSeedAliases: Record<string, string> = ${JSON.stringify(aliases, null, 2)};\n`;
	fs.writeFileSync(outputPath, body, 'utf8');
	console.log(`Generated ${outputPath}`);
}

(function main() {
	if (!fs.existsSync(excelDir)) {
		throw new Error(`D2R excel directory not found: ${excelDir}`);
	}
	const constants105 = loadConstants105();
	const uniqueNamesByCode = buildNamesByCode(constants105.unq_items);
	const setNamesByCode = buildNamesByCode(constants105.set_items);
	const seed = makeSeed(uniqueNamesByCode, setNamesByCode);
	const aliases = buildLegacyAliasMap(seed, uniqueNamesByCode, setNamesByCode);
	writeSeed(seed);
	writeAliases(aliases);
})();
