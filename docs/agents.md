# Работа нескольких ИИ-агентов

Кратко правила стоят в `AGENTS.md` (раздел «Несколько агентов»). Здесь устройство и команды.

## Кто есть кто

| Агент | Где работает | Папка | Ветки | Зона по умолчанию |
|---|---|---|---|---|
| Get | Codex в VS Code, аккаунт Get | `D:\Diplom\.worktrees\get` | `get/<задача>` | код приложения: `app/`, `components/`, `lib/`, `proxy.ts` |
| English | Codex в VS Code, аккаунт English | `D:\Diplom\.worktrees\eng` | `eng/<задача>` | `supabase/`, данные задач, вопросы тестов, `messages/ru.json`, ручные прогоны |
| Claude Code | приложение Claude | `D:\Diplom\.claude\worktrees\<имя>` | `claude/<задача>` | ревью, документация, задачи по поручению автора |
| Автор | сам | `D:\Diplom` | `main` | слияние PR, `.env.local`, переменные Vercel |

Каждая папка в `.worktrees` и `.claude/worktrees` — это git worktree: отдельная рабочая копия того же репозитория со своей веткой, своими `node_modules` и своим `.env.local`. Два агента в разных папках не мешают друг другу файлами; встречаются только в Pull Request.

## Доска занятости

Файл `D:\Diplom\.agents\board.md` лежит вне git и общий для всех папок. Одна строка — одна занятая задача:

```
| get | get/step-10-deploy | Шаг 10a: деплой | app/, lib/, ROADMAP.md | 2026-12-14 18:30 |
```

Колонки: агент, ветка, задача, зоны (папки и общие файлы), время начала. Нет строки — агент свободен.

Codex по умолчанию пишет только в свою папку. Запись в `D:\Diplom\.agents` он попросит подтвердить: это нормально, разрешайте. Чтобы не подтверждать каждый раз, в `%USERPROFILE%\.codex\config.toml` можно добавить:

```toml
[sandbox_workspace_write]
writable_roots = ["D:\\Diplom\\.agents"]
```

## Команды (`scripts/agent.ps1`, запускать из своей папки)

```powershell
powershell -ExecutionPolicy Bypass -File scripts/agent.ps1 status
powershell -ExecutionPolicy Bypass -File scripts/agent.ps1 setup get     # один раз: создать папку агента
powershell -ExecutionPolicy Bypass -File scripts/agent.ps1 start get step-10-deploy "Шаг 10a: деплой" "app/, lib/"
powershell -ExecutionPolicy Bypass -File scripts/agent.ps1 claim get get/step-10-deploy "Шаг 10a: деплой" "app/, lib/"
powershell -ExecutionPolicy Bypass -File scripts/agent.ps1 release get
```

- `status` — доска и список папок с ветками.
- `setup <get|eng>` — создаёт `.worktrees/<агент>` от свежего `origin/main`, копирует `.env.local` из основной папки (значения не печатаются) и ставит зависимости `npm ci`.
- `start <агент> <ветка-коротко> "<задача>" "<зоны>"` — в папке агента: проверяет, что зоны не заняты и нет незакоммиченных правок, делает `git fetch`, создаёт ветку `<префикс>/<коротко>` от `origin/main` и пишет строку на доску.
- `claim` — только строка на доске (например, English подхватывает ветку Get).
- `release <агент>` — снимает строку агента.

## Цикл одной задачи

1. Автор даёт агенту промпт Т1 (см. `system/sistema-4-ii.md` в проекте Claude).
2. Агент: `AGENTS.md`, `ROADMAP.md`, две верхние записи `SESSIONS.md` → `agent.ps1 status` → `agent.ps1 start ...`.
3. Работа только в своей папке и ветке, только в своих зонах.
4. Конец: `npm run lint`, `npm run build`, запись в `SESSIONS.md` сверху, коммит, пуш ветки, PR в `main`, `agent.ps1 release`.
5. Claude проверяет PR, автор сливает. После слияния агент начинает следующую задачу снова от свежего `origin/main`.

## Если кончился лимит

Get остановился посреди задачи: он (или автор) коммитит и пушит то, что есть, с пометкой WIP и пишет запись в `SESSIONS.md`. English в своей папке: `git fetch`, `git switch get/<задача>` нельзя (ветка занята папкой Get), поэтому `git switch -c eng/<задача> origin/get/<задача>`, затем `agent.ps1 release get` и `agent.ps1 claim eng ...`. PR открывается из ветки English.

## Два аккаунта Codex одновременно

Codex хранит вход в `%USERPROFILE%\.codex`, один на компьютер. Обычно достаточно одного окна: выйти из Get и войти в English. Для редкой параллельной работы второе окно VS Code запускается с отдельной папкой входа (`CODEX_HOME`) и отдельным профилем VS Code; см. `scripts/open-eng.ps1`. Этот способ не проверен на практике: при первом запуске проверьте, что в окне English вход именно в English.
