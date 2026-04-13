const fs = require('fs');
const path = require('path');

const defaultDataDir = 'C:/Program Files (x86)/Diablo II Resurrected/Data';
const dataDir = process.env.D2R_DATA_DIR || defaultDataDir;
const excelDir = path.join(dataDir, 'global', 'excel');

function readTsv(filePath)
{
	const content = fs.readFileSync(filePath, 'utf8');
	const lines = content.split(/\r?\n/).filter((line) => line.trim().length > 0);
	if (lines.length === 0) return [];

	const headers = lines[0].split('\t');
	return lines.slice(1).map((line) =>
	{
		const cols = line.split('\t');
		const row = {};
		headers.forEach((header, idx) =>
		{
			row[header] = cols[idx] || '';
		});
		return row;
	});
}

function decodeName(name)
{
	if (!name) return '';
	return name
		.replace(/\\(\d{2,3})/g, (_, code) => String.fromCharCode(parseInt(code, 10)))
		.replace(/\s+/g, ' ')
		.trim();
}

function normalizeItemName(name)
{
	const overrides = {
		"Pompe's Wrath": "Pompeii's Wrath",
	};
	return overrides[name] || name;
}

function ensure(obj, key)
{
	if (!obj[key]) obj[key] = {};
	return obj[key];
}

function detectTier(row)
{
	const code = (row.code || '').toLowerCase();
	const norm = (row.normcode || '').toLowerCase();
	const uber = (row.ubercode || '').toLowerCase();
	const ultra = (row.ultracode || '').toLowerCase();

	if (code && norm && code === norm) return 'normal';
	if (code && uber && code === uber) return 'exceptional';
	if (code && ultra && code === ultra) return 'elite';
	return 'all';
}

function mapArmorSubtype(type)
{
	const t = (type || '').toLowerCase();
	if (['tors'].includes(t)) return 'chest';
	if (['helm', 'phlm', 'pelt', 'circ'].includes(t)) return 'helm';
	if (['shie', 'ashd', 'head'].includes(t)) return 'shield';
	if (['glov'].includes(t)) return 'gloves';
	if (['boot'].includes(t)) return 'boots';
	if (['belt'].includes(t)) return 'belt';
	return 'other';
}

function mapWeaponSubtype(type)
{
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

function mapOtherSubtype(type)
{
	const t = (type || '').toLowerCase();
	if (t === 'ring') return 'rings';
	if (t === 'amul') return 'amulets';
	if (t === 'char') return 'charms';
	if (t === 'jewl' || t === 'gem') return 'jewels';
	if (['ashd', 'head'].includes(t)) return 'class';
	return 'misc';
}

function makeSeed()
{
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
		const itemName = normalizeItemName(decodeName(row.index || row['*ID']));
		const code = (row.code || '').toLowerCase();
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
		const itemName = decodeName(row.index || row['*ID']);
		const setName = decodeName(row.set);
		const disabled = String(row.disabled || '').trim() === '1';
		if (!itemName || !setName || disabled) continue;

		ensure(seed.sets, setName)[itemName] = {};
	}

	return seed;
}

function writeSeed(seed)
{
	const outputPath = path.resolve(__dirname, '..', 'electron', 'lib', 'generatedHolyGrailSeedData.ts');
	const body = `// Auto-generated from D2R Excel tables by scripts/generateHolyGrailSeedData.js\n` +
		`// Source: ${dataDir.replace(/\\/g, '/')}\n` +
		`export const generatedHolyGrailSeedData = ${JSON.stringify(seed, null, 2)};\n`;
	fs.writeFileSync(outputPath, body, 'utf8');
	console.log(`Generated ${outputPath}`);
}

(function main()
{
	if (!fs.existsSync(excelDir)) {
		throw new Error(`D2R excel directory not found: ${excelDir}`);
	}
	const seed = makeSeed();
	writeSeed(seed);
})();
