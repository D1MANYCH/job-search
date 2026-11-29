# Селекторы hh.ru для автоотклика (разведка 2026-11-30)

hh.ru перенаправляет на поддомен региона (khabarovsk.hh.ru и т.п.) — работать по относительным путям.

## Поиск
- URL: `/search/vacancy?text=<фраза>&work_format=REMOTE&area=113&search_period=3&order_by=publication_time&page=<N>` (page с 0, ~50 карточек на страницу).
- Следующая страница: `[data-qa="pager-next"]` (href).
- Карточка: `[data-qa~="vacancy-serp__vacancy"]` (атрибут data-qa содержит несколько значений через пробел).
- Заголовок и ссылка: `a[data-qa="serp-item__title"]`, id — `/vacancy/(\d+)` из href.
- Компания: `[data-qa="vacancy-serp__vacancy-employer-text"]`.
- Удалёнка: `[data-qa="vacancy-label-work-schedule-remote"]`.
- Отклик без резюме возможен: `[data-qa="vacancy-label-no-resume"]`.
- Зарплата: отдельного data-qa в карточке нет — регэксп по innerText карточки (`от|до N ₽`).
- Кнопка отклика: `a[data-qa="vacancy-serp__vacancy_response"]`, href `/applicant/vacancy_response?vacancyId=<id>&employerId=<id>`.

## Страница вакансии `/vacancy/<id>`
- `vacancy-title`, `vacancy-salary`, `vacancy-company-name`, `vacancy-description` (data-qa).
- Кнопка отклика: `[data-qa="vacancy-response-link-top"]`.

## Уже откликались
- `/applicant/negotiations`: `[data-qa="negotiations-item"]`, ссылка `a[href*="/vacancy/<id>"]`; есть пагинация. Сверять id перед откликом.

## Резюме
- `/applicant/resumes`: `[data-qa="resume"]`, `[data-qa="resume-title"]`, `[data-qa^="resume-card-link-<hash>"]`. У пользователя 2 резюме → при отклике открывается окно выбора.

## Форма отклика `/applicant/vacancy_response?vacancyId=<id>` (для вакансий с анкетой — отдельная страница)
- Анкета работодателя: `[data-qa="employer-asking-for-test"]`, hidden `testRequired`, поля `task_<id>_text` / radio `task_<id>` → ПРОПУСКАТЬ.
- Выбранное резюме: `[data-qa="resume-title"]` (кнопка, по клику — выбор), `[data-qa="resume-detail"]` (зарплата резюме).
- Блок видимости: `[data-qa="hidden-resume-warning"]` — «поменяйте видимость резюме на „Видно всем работодателям…“» → откликнуться нельзя, остановить и сообщить.
- Письмо: `[data-qa="vacancy-response-letter-toggle"]` («Сопроводительное письмо — Добавить») → раскрывает textarea (селектор уточнить в A-3).
- Отправка: `button[type=submit][data-qa="vacancy-response-submit-popup"]`.
- Вакансия: `[data-qa="vacancy-credentials"]`.

## Окно отклика без анкеты — НЕ ИЗУЧЕНО
Обе проверенные вакансии были с анкетой. Для вакансий без анкеты кнопка, вероятно, открывает модальное окно `[role="dialog"]` с теми же data-qa — проверить в A-3 режимом «заполнить, не отправлять». Капча и сообщение о дневном лимите не встречались.
