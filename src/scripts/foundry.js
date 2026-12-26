import { labels, translate } from "./localization.js";

// Foundry dnd5e 6.2 NPC actor schema. Each feature owns its activity IDs.
const sizes = { tiny: "tiny", small: "sm", medium: "med", large: "lg", huge: "huge", gargantuan: "grg" };
const skillIds = {
	acrobatics: "acr", "animal handling": "ani", arcana: "arc", athletics: "ath",
	deception: "dec", history: "his", insight: "ins", intimidation: "itm",
	investigation: "inv", medicine: "med", nature: "nat", perception: "prc",
	performance: "prf", persuasion: "per", religion: "rel", "sleight of hand": "slt",
	stealth: "ste", survival: "sur"
};
const has = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const escape = text => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function trait(entries, group) {
	const value = [], custom = [];
	for (const entry of entries) {
		const key = entry.name || entry.type;
		if (key === "custom") {
			if (entry.custom) custom.push(entry.custom);
		} else if (!has(labels[group], key) || key === "fatigued") {
			if (key) custom.push(translate(group, key));
		} else {
			value.push(key === "deep speech" ? "deep" : key === "all" ? "ALL" : key);
		}
	}
	return { value: [...new Set(value)], custom: custom.join("; ") };
}

function distances(source, field) {
	const values = {}, special = [];
	for (const [key, raw] of Object.entries(source)) {
		if (!raw) continue;
		const match = String(raw).match(/^\s*(\d+)\s*(?:(?:ft|feet|фут(?:ов|а)?|фт)\.?)?\s*$/i);
		if (key === "other" || !match) special.push(String(raw));
		else values[key === "normal" ? "walk" : key] = field === "speeds" ? match[1] : Number(match[1]);
	}
	return { [field]: values, units: "ft", special: special.join("; ") };
}

function features(monster) {
	const items = [];
	for (const [entries, activation] of [
		[monster.traits, null], [monster.actions, "action"], [monster.bonus_actions, "bonus"],
		[monster.reactions, "reaction"], [monster.legendaryActions, "legendary"], [monster.lairActions, "lair"]
	]) {
		for (const entry of entries) {
			const activities = {};
			if (activation) {
				const id = "MonsterMakerAct1";
				activities[id] = { _id: id, type: "utility", activation: { type: activation, value: 1 } };
			}
			items.push({
				_id: "MonsterM" + String(items.length + 1).padStart(8, "0"),
				name: entry.name || "Особенность", type: "feat",
				system: {
					type: { value: "monster" },
					description: { value: entry.detail || "" },
					activities
				}
			});
		}
	}
	return items;
}

export function foundryActor(m, b) {
	const rating = String(m.challenge.rating);
	const fraction = rating.match(/^1\/([248])$/);
	const cr = fraction ? 1 / Number(fraction[1]) : Number(rating);
	const validCR = Number.isFinite(cr) && cr >= 0;
	const proficiency = validCR ? Math.max(2, Math.ceil(cr / 4) + 1) : 0;
	const abilities = {}, skills = {};
	const biography = [...m.notes];
	const offset = m.attack.isActive ? (m.attack.isActiveSmaller ? 14 : 22) : 0;
	for (const [key, ability] of Object.entries(m.abilities)) {
		const save = m.savingThrows.find(s => s.ability === key);
		const proficient = save && m.method === "manual" ? 1 : 0;
		const bonus = save ? save.modifier - offset - ability.modifier - proficient * proficiency : 0;
		abilities[key] = { value: ability.score, proficient, save: { roll: { bonus: String(bonus) } } };
	}
	for (const skill of b.skills) {
		if (skill.name === "custom") {
			const stat = m.skills.find(s => s.name === skill.custom.name);
			if (stat) biography.push(escape(stat.name) + " (" + stat.modifier + ")");
		} else if (has(skillIds, skill.name)) {
			const value = skill.proficiency === "expertise" ? 2 : skill.proficiency === "proficient" ? 1 : 0;
			skills[skillIds[skill.name]] = { value, roll: { bonus: String(value * (m.challenge.proficiency - proficiency) + (skill.adjustment || 0)) } };
		}
	}
	if (!validCR) biography.push("ПО " + escape(rating));
	if (m.ac.type) biography.push("КЗ — " + escape(m.ac.type));
	if (m.paragonActions) biography.push("Действия парагона — " + m.paragonActions);
	if (m.isQuickstart) {
		biography.push("Уровень " + m.description.level + ", опыт " + m.challenge.xp +
			", урон " + m.attack.damage + ", КС " + m.dc.primary + "/" + m.dc.secondary);
	}
	const hp = Number.isFinite(m.hp.average) ? Math.max(0, m.hp.average) : null;
	const ac = Number.isFinite(m.ac.value) ? Math.max(0, m.ac.value) : null;
	const type = has(labels.type, m.description.type) ? { value: m.description.type } :
		{ value: "custom", custom: m.description.type || "" };
	type.subtype = m.tags.join(", ");
	return {
		name: m.getName(), type: "npc",
		...(m.getImageUrl() ? { img: m.getImageUrl() } : {}),
		system: {
			abilities, skills,
			attributes: {
				ac: ac === null ? {} : { flat: ac, calcs: ["natural"] },
				hp: { value: hp, max: hp, formula: m.hp.roll || "" },
				init: { roll: { bonus: String(m.initiative - m.abilities.dex.modifier) } },
				movement: distances(b.speed, "speeds"),
				senses: distances(b.senses, "ranges")
			},
			details: {
				biography: { value: biography.join("<br>") },
				type, alignment: translate("alignment", m.getAlignment()) || "", cr: validCR ? cr : null
			},
			traits: {
				size: has(sizes, m.getSize()) ? sizes[m.getSize()] : "med",
				di: trait(b.immunities, "damage"), dr: trait(b.resistances, "damage"),
				dv: trait(b.vulnerabilities, "damage"), ci: trait(b.conditions, "condition"),
				languages: trait(b.languages, "language")
			},
			resources: {
				legact: { max: m.legendaryActionsPerRound || 0, spent: 0 },
				lair: { value: !!m.lairActions.length, initiative: m.lairActionsInitiative || 0 }
			}
		},
		items: features(m), effects: []
	};
}
