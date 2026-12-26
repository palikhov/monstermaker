// Keep the original keys so an existing installation needs no destructive migration.
const keys = ["laboratory", "monsters", "settings"];
const damaged = new Map();
const notices = new Set();
let onNotice = () => {};

export function notify(message) {
	notices.add(message);
	onNotice([...notices]);
}

export function observeNotices(callback) {
	onNotice = callback;
	callback([...notices]);
}

export function damagedData() {
	return Object.fromEntries(damaged);
}

export function readStored(key, decode, defaults, salvage) {
	let raw;
	try {
		raw = localStorage.getItem(key);
	} catch {
		notify("Браузер запретил доступ к хранилищу. Экспортируйте изменения в JSON.");
		return defaults();
	}
	if (raw === null) return defaults();
	try {
		return decode(JSON.parse(raw));
	} catch {
		damaged.set(key, raw);
		let backup;
		try {
			const saved = localStorage.getItem(key + ".backup");
			if (saved !== null) backup = decode(JSON.parse(saved));
		} catch { /* The previous copy can also be unreadable. */ }
		if (salvage) {
			try {
				const partial = salvage(JSON.parse(raw), backup);
				if (partial.length) {
					notify("Часть библиотеки повреждена. Загружены доступные карточки. Скачайте исходные данные для проверки.");
					return partial;
				}
			} catch { /* Fall back to the previous complete copy. */ }
		}
		if (backup !== undefined) {
			notify("Обнаружены повреждённые данные. Загружена предыдущая копия.");
			return backup;
		}
		notify("Часть данных не удалось прочитать. Скачайте исходные данные для восстановления.");
		return defaults();
	}
}

// Only update application state after the primary write succeeds.
export function writeStored(key, value, backup = true) {
	try {
		const raw = JSON.stringify(value);
		const previous = localStorage.getItem(key);
		if (previous === raw) return true;
		const recovering = damaged.has(key) && previous === damaged.get(key);
		if (recovering) {
			// Never replace a damaged original without retaining a copy first.
			localStorage.setItem(key + ".damaged", previous);
		}
		localStorage.setItem(key, raw);
		if (backup && !recovering && previous !== null) {
			// A failed backup must never prevent the primary save.
			try {
				localStorage.setItem(key + ".backup", previous);
			} catch {
				notify("Недостаточно места для резервной копии. Скачайте библиотеку в JSON.");
			}
		}
		return true;
	} catch {
		notify("Изменения не сохранены. Проверьте доступ и свободное место в браузере. Скачайте JSON перед уходом со страницы.");
		return false;
	}
}

export function clearStored() {
	try {
		for (const key of keys) {
			for (const suffix of ["", ".backup", ".damaged"]) localStorage.removeItem(key + suffix);
		}
		damaged.clear();
		notices.clear();
		onNotice([]);
		return true;
	} catch {
		notify("Не удалось очистить локальные данные.");
		return false;
	}
}
