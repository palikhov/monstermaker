![Monster Maker Social Banner](./img/monster-maker-banner.jpg)

# Перевод на русский Giffyglyph's 5e Monster Maker Webapp

[![License: CC BY-NC-SA 4.0](https://img.shields.io/badge/License-CC%20BY--NC--SA%204.0-lightgrey.svg)](https://creativecommons.org/licenses/by-nc-sa/4.0/)
[![Support me on Patreon](https://img.shields.io/endpoint.svg?url=https%3A%2F%2Fshieldsio-patreon.vercel.app%2Fapi%3Fusername%3Dpalikhov%26type%3Dpatrons&style=flat-square)](https://patreon.com/palikhov)




## Features

* Swap out Challenge Ratings (CR) for easy-to-track **Monster Levels (ML)**.
* Build monsters of any level with simplified **Monster Stats**.
* Give your monsters some identity in combat with **Monster Roles**.
* Add simple **Traits & Powers** to create interesting variety in your combat.
* Save monsters in your own local **Monster Vault**.
* Export monsters to PNG, JSON, Foundry VTT, Improved Initiative, and GMBinder.
* Usable on any desktop, tablet, and mobile device.

## Обновление до 2.0.2

Существа и черновик хранятся в браузере. Для переноса на другой адрес или в другой профиль сначала откройте «Подземелье» и выберите «Экспортировать Подземелье в .json». Черновик из «Лаборатории» сохраните отдельно. На прежнем адресе в том же профиле браузера повторный импорт не нужен. Импорт добавляет записи, поэтому повторная загрузка одной библиотеки создаст дубликаты.

Редактор читает старые схемы v0 и v1, включая русские и английские значения. Обновление не меняет файлы на диске. При сохранении стандартные поля получают постоянные идентификаторы, а в интерфейсе отображаются русские подписи. Если старая версия уже перезаписала характеристики, восстановить их можно только из сохранившейся копии.

При изменениях редактор сохраняет в браузере предыдущую версию библиотеки, черновика и настроек, если хватает места. Если данные повреждены, он пробует восстановить доступные карточки и предлагает скачать исходные данные. Файл monster-recovery.json содержит исходные строки хранилища для ручного восстановления. Очистка данных редактора удаляет и локальные копии.

## Экспорт в Foundry VTT

В меню карточки или «Лаборатории» выберите «Экспорт в Foundry .json». Формат предназначен для NPC системы [D&D 5e 6.2.x](https://github.com/foundryvtt/dnd5e/tree/6.2.x). Действия передаются как особенности с описаниями и типами активации. Автоматические броски по тексту не создаются. Для проверки создайте пустого NPC и используйте [Import Data](https://foundryvtt.com/article/actors/). Импорт заменяет данные выбранного актёра. Для дальнейшего редактирования в Monster Maker храните и обычный JSON редактора.

## Локальная проверка

Используйте Node.js 22 или 24. Установите зависимости командой `npm ci`. Команда `npm test` проверяет логику и совместимость сохранений. Команда `npm run test:browser` собирает приложение и проверяет его в изолированном профиле установленного Chrome. Для проверки интерфейса нужен доступ к CDN. Команда `npm run build` создаёт статическую сборку в каталоге `dist`.


## Support
[Телеграм](https://t.me/+Vzmr78ddJWcAqRuL)


## Licensing

[![License: CC BY-NC-SA 4.0](https://img.shields.io/badge/License-CC%20BY--NC--SA%204.0-lightgrey.svg)](https://creativecommons.org/licenses/by-nc-sa/4.0/)

This work is licensed under a [Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International License](http://creativecommons.org/licenses/by-nc-sa/4.0/).
