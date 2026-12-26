// Stable file and form identifiers. Russian labels from older saves are accepted on read.
export const labels = {
	"size": {
		"tiny": "Крошечный",
		"small": "Маленький",
		"medium": "Средний",
		"large": "Большой",
		"huge": "Огромный",
		"gargantuan": "Гигантский"
	},
	"type": {
		"aberration": "Аберрация",
		"beast": "Животное",
		"celestial": "Небожитель",
		"construct": "Конструкт",
		"dragon": "Дракон",
		"elemental": "Элементаль",
		"fey": "Фея",
		"fiend": "Исчадие",
		"giant": "Великан",
		"humanoid": "Гуманоид",
		"monstrosity": "Монстр",
		"ooze": "Слизь",
		"plant": "Растение",
		"undead": "Нежить"
	},
	"alignment": {
		"lawful good": "Законно Доброе",
		"neutral good": "Нейтрально Доброе",
		"chaotic good": "Хаотично Доброе",
		"lawful neutral": "Законно Нейтральное",
		"neutral": "Нейтральное",
		"chaotic neutral": "Хаотично Нейтральное",
		"lawful evil": "Законно Злое",
		"neutral evil": "Нейтрально Злое",
		"chaotic evil": "Хаотично Злое",
		"unaligned": "Без мировоззрения"
	},
	"skill": {
		"custom": "Пользовательский",
		"acrobatics": "Акробатика",
		"animal handling": "Обращение с животными",
		"arcana": "Магия",
		"athletics": "Атлетика",
		"deception": "Обман",
		"history": "История",
		"insight": "Проницательность",
		"intimidation": "Устрашение",
		"investigation": "Анализ",
		"medicine": "Медицина",
		"nature": "Природа",
		"perception": "Восприятие",
		"performance": "Выступление",
		"persuasion": "Убеждение",
		"religion": "Религия",
		"sleight of hand": "Ловкость рук",
		"stealth": "Скрытность",
		"survival": "Выживание"
	},
	"damage": {
		"custom": "Пользовательский",
		"acid": "Кислота",
		"bludgeoning": "Дробящий",
		"cold": "Холод",
		"fire": "Огонь",
		"force": "Силовой",
		"lightning": "Молния",
		"necrotic": "Некротический",
		"piercing": "Колющий",
		"poison": "Яд",
		"psychic": "Психический",
		"radiant": "Лучистый",
		"slashing": "Режущий",
		"thunder": "Гром"
	},
	"condition": {
		"custom": "Пользовательское",
		"blinded": "Ослеплённое",
		"charmed": "Обворожённое",
		"deafened": "Оглохшее",
		"exhaustion": "Истощение",
		"fatigued": "Уставшее",
		"frightened": "Испуганное",
		"grappled": "Схваченное",
		"incapacitated": "Недееспособное",
		"invisible": "Невидимое",
		"paralyzed": "Парализованное",
		"petrified": "Окаменевшее",
		"poisoned": "Отравленное",
		"prone": "Распластанное (сбито с ног)",
		"restrained": "Обездвиженное (опутанное)",
		"stunned": "Оглушенное",
		"unconscious": "Без сознания"
	},
	"language": {
		"custom": "Пользовательский",
		"all": "Все",
		"abyssal": "Бездны",
		"aquan": "Акван",
		"auran": "Ауран",
		"celestial": "Небесный",
		"common": "Общий",
		"deep speech": "Глубинная речь",
		"draconic": "Драконический",
		"druidic": "Друидический",
		"dwarvish": "Дварфийский",
		"elvish": "Эльфийский",
		"giant": "Великаний",
		"gnomish": "Гномий",
		"goblin": "Гоблинский",
		"gnoll": "Гнолльский",
		"halfling": "Халфлингский",
		"ignan": "Игнан",
		"infernal": "Инфернальный",
		"orc": "Орочий",
		"primordial": "Первостихийный",
		"sylvan": "Сильван",
		"terran": "Терран",
		"undercommon": "Подземный общий"
	}
};

const lookup = {};
for (const [group, entries] of Object.entries(labels)) {
	lookup[group] = new Map();
	for (const [key, value] of Object.entries(entries)) {
		lookup[group].set(key, key);
		lookup[group].set(value.toLowerCase(), key);
	}
}
lookup.type.set("абберация", "aberration");
lookup.condition.set("unconcious", "unconscious");

export function normalize(group, value) {
	if (typeof value !== "string") return value;
	return lookup[group].get(value.trim().toLowerCase()) || value;
}

export function translate(group, value) {
	return Object.prototype.hasOwnProperty.call(labels[group], value) ? labels[group][value] : value;
}
