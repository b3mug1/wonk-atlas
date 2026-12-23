# WONK Atlas «Путь к цели» Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Статическое веб-приложение: ученик выбирает трудную тему, проходит до 5 вопросов и получает маршрут повторения на карте.

**Architecture:** `src/core` — чистые функции (граф, проверка, маршрут, layout) без React. `src/data` — демо-набор. `src/ui` — панели и карта React Flow поверх одного Zustand-store.

**Tech Stack:** React, TypeScript, Vite (шаблон `react-ts`), `@xyflow/react` 13, `@dagrejs/dagre` 3, Zustand 5, Vitest, Testing Library, jsdom. Стили — обычный CSS с переменными.

**Spec:** `docs/superpowers/specs/2026-12-23-wonk-atlas-design.md`

## Global Constraints

- Feature freeze вечером 27.12, сдача 28.12.
- Без backend, логина, AI, localStorage.
- Каждая видимая строка есть на `ru` и `kk`.
- Статус всегда = значок + текст, не только цвет. Красный для пробелов не используется.
- Не больше 5 вопросов; не больше 15 узлов на карте.
- Кнопки не меньше 44×44 px.
- React Flow 13 отличается от 12: `useStore` удалён, `applyNodeChanges` не экспортируется. Не копировать код из старых туториалов.

## Review Focus

1. Двойной клик по ответу: второй клик не должен засчитаться следующему вопросу (Task 3).
2. Смена ученика или цели во время проверки: проверка начинается заново, без старых статусов (Task 5).
3. Лимит 5 кончился: непроверенное видно как «стоит проверить», а не как пробел или «пробелов нет» (Task 3, 5).
4. Длинные казахские названия не выходят за карточку 216×64 (Task 6, проверка в браузере).
5. Ошибка в данных (нет перевода, цикл, нет вопроса): понятный экран ошибки, а не пустая карта (Task 2, 5).

## File Structure

```
wonk-atlas/
  src/core/{types,graph,diagnosis,view,layout}.ts   + *.test.ts
  src/data/{dataset,validate}.ts                    + validate.test.ts
  src/i18n.ts                                       + i18n.test.ts
  src/store.ts                                      + store.test.ts
  src/ui/{App,Header,GoalPicker,QuestionPanel,RoutePanel,PathMap,SkillNode,LensView,StatusIcon}.tsx
  src/styles.css
  docs/  (копия спецификации и плана)
```

## По дням

| День | Задачи |
| --- | --- |
| Ср 23 | 1, начать 2 |
| Чт 24 | 2, 3, 4 |
| Пт 25 | 5, 6 |
| Сб 26 | 7, первая выкладка |
| Вс 27 | 8, 9, тест на людях, freeze |
| Пн 28 | только критичные баги, сдача |

Если к вечеру 26 сквозной сценарий не работает, задачи 8 и 9 отменяются.

---

### Task 1: Каркас, стили, словарь

**Files:** Create `wonk-atlas/` (папку выбирает владелец проекта), `src/styles.css`, `src/i18n.ts`, `src/i18n.test.ts`

**Interfaces — Produces:** `type Lang = 'ru' | 'kk'`; `type L10n = { ru: string; kk: string }`; `const ui: Record<UiKey, L10n>`; `tr(text: L10n, lang: Lang): string`

- [ ] `npm create vite@latest wonk-atlas -- --template react-ts`, затем `npm i @xyflow/react@^13 @dagrejs/dagre@^3 zustand@^5` и `npm i -D vitest jsdom @testing-library/react`; `git init`; добавить script `"test": "vitest run"`.
- [ ] Тест `every ui string has both languages`: для каждого значения `ui` — `ru.trim()` и `kk.trim()` не пустые. Запустить `npm test` → FAIL.
- [ ] Создать `ui` с ключами: `pickTitle` («Что не получается?»), `question` («Вопрос»), `atMost` («не больше 5»), `dontKnow` («Не знаю»), `routeTitle` («Твой маршрут»), `noGaps` («Пробелов не нашли, начни с самой темы»), `byShortCheck` («По результатам короткой проверки»), `neededFor` («Нужно для темы»), `demoData` («Демо-данные»), `reset` («Начать заново»), `mastered` («Освоено»), `practice` («Нужна практика»), `check` («Стоит проверить»), `notYet` («Ещё не изучал»), `goal` («Моя цель»), `student` («Ученик»), `search` («Найти тему»), `dataError` («Ошибка в данных»). Казахские строки помечать комментарием `// kk: проверить`.
- [ ] В `styles.css` объявить CSS-переменные из раздела «Стиль» спецификации; фон `--bg`, шрифт `Inter, system-ui, sans-serif`.
- [ ] `npm test` → PASS; `npm run build` → без ошибок. Commit `chore: scaffold, tokens, i18n`.

### Task 2: Типы, демо-данные, проверка данных

**Files:** Create `src/core/types.ts`, `src/data/dataset.ts`, `src/data/validate.ts`, `src/data/validate.test.ts`

**Interfaces — Produces:**

```ts
type Status = 'mastered' | 'practice' | 'unknown';
interface Skill { id: string; title: L10n; material: L10n }
interface Edge { from: string; to: string; why: L10n }          // from нужен для to
interface Question { skillId: string; text: L10n; options: L10n[]; correct: number }
interface Student { id: string; name: L10n; statuses: Record<string, Status> } // нет ключа = unknown
interface Dataset { skills: Skill[]; edges: Edge[]; questions: Question[]; goals: string[]; students: Student[] }
export const dataset: Dataset;
export function validate(d: Dataset): string[];                  // пусто = всё верно
```

- [ ] Тесты: `demo dataset is valid` (`validate(dataset)` равно `[]`, `skills.length` 25, `goals.length` 3); и по одному на каждую ошибку: дубль id; связь на несуществующий навык; цикл `a→b→a`; предок цели без вопроса; `correct` вне диапазона; пустой `kk`. Каждый ожидает непустой результат с id виновника. Запустить → FAIL.
- [ ] `validate`: проверки выше; цикл искать DFS с тремя цветами.
- [ ] Заполнить `dataset`. Навыки и их зависимости (`id ← от чего зависит`):

| id | Название (ru) | Зависит от | Вопрос | Верно | Неверные |
| --- | --- | --- | --- | --- | --- |
| neg | Отрицательные числа | — | (−7) + 3 | −4 | 4; −10 |
| order | Порядок действий | neg | 2 + 3 · (−4) | −10 | −20; 10 |
| lcm | НОК и НОД | order | НОК(6, 8) | 24 | 48; 2 |
| fractions | Обыкновенные дроби | lcm | 1/2 + 1/3 | 5/6 | 2/5; 1/6 |
| powers | Свойства степеней | order | a³ · a² | a⁵ | a⁶; 2a⁵ |
| monomials | Одночлены | powers | 3x² · 2x | 6x³ | 5x³; 6x² |
| sqrt | Квадратный корень | powers | √49 + √9 | 10 | √58; 58 |
| subst | Подстановка значений | order | x² − 2x при x = −3 | 15 | 3; −15 |
| like | Подобные слагаемые | order | 5x − 2x + 3 | 3x + 3 | 6x; 3x − 3 |
| brackets | Раскрытие скобок | like | −2(x − 5) | −2x + 10 | −2x − 10; −2x − 5 |
| polymult | Умножение многочленов | brackets, monomials | (x + 2)(x + 3) | x² + 5x + 6 | x² + 6; x² + 6x + 5 |
| shortmult | Формулы сокращённого умножения | polymult | (a − 3)² | a² − 6a + 9 | a² − 9; a² + 9 |
| common | Общий множитель | brackets, monomials | Разложи 6x² + 9x | 3x(2x + 3) | 3x(2x + 9); 6x(x + 3) |
| factor | Разложение на множители | common, shortmult | Разложи x² + 5x + 6 | (x + 2)(x + 3) | (x + 1)(x + 6); (x − 2)(x − 3) |
| lineq | Линейные уравнения | brackets, fractions | 3x − 4 = 11 | x = 5 | x = 7/3; x = −5 |
| discr | Дискриминант | sqrt, subst | D для x² − 5x + 6 = 0 | 1 | 49; −1 |
| **quad** (цель) | Квадратные уравнения | factor, discr, lineq | x² − 5x + 6 = 0 | 2 и 3 | −2 и −3; 1 и 6 |
| algfrac | Алгебраические дроби | fractions, factor | (x² − 4)/(x − 2), x ≠ 2 | x + 2 | x − 2; x² − 2 |
| denom | Общий знаменатель | algfrac | 1/x + 1/(x + 1) | (2x + 1)/(x(x + 1)) | 2/(2x + 1); 1/(x(x + 1)) |
| domain | Допустимые значения | subst, lineq | 5/(x − 3) не определено при | x = 3 | x = −3; x = 0 |
| **rational** | Дробно-рациональные уравнения | denom, domain, quad | цель | | |
| numline | Числовые промежутки | order | Число из (−2; 4] | 4 | −2; 5 |
| linineq | Линейные неравенства | lineq, numline | −2x > 6 | x < −3 | x > −3; x < 3 |
| signs | Метод интервалов | factor, numline | (x − 1)(x − 4) < 0 | (1; 4) | (−∞; 1) ∪ (4; +∞); [1; 4] |
| **quadineq** | Квадратные неравенства | quad, signs, linineq | цель | | |

  Связи добавлять в `edges` в порядке колонки «Зависит от»: от этого порядка зависит порядок вопросов. У `quad` вопрос нужен, потому что он входит в цепочку `rational` и `quadineq`; у `rational` и `quadineq` вопросов нет.
  Позицию верного варианта (`correct`) чередовать между вопросами. Для каждого навыка `material`: 1–2 предложения с одним примером; для связи `why`: одно предложение.
  Ученики (всё не названное — unknown):
  `s1`: mastered = neg, order, lcm, fractions, powers, monomials, sqrt, subst, like, brackets, polymult, common, lineq, discr.
  `s2`: mastered = neg, order, lcm, fractions, powers, monomials, subst, like, brackets, polymult, shortmult, common, factor, lineq.
- [ ] `npm test` → PASS. Commit `feat: demo dataset and validation`.
- [ ] Отдать таблицу на проверку учителю или сильному в математике, казахские тексты — носителю языка. Правки внести до 26.12.

### Task 3: Проверка и маршрут

**Files:** Create `src/core/graph.ts`, `src/core/diagnosis.ts`, `src/core/diagnosis.test.ts`

**Interfaces — Consumes:** `Dataset`, `Status`. **Produces:**

```ts
export interface Graph { prereqs(id: string): string[]; order: string[] }   // order = id в порядке dataset.skills
export function buildGraph(d: Dataset): Graph;                              // prereqs в порядке dataset.edges
export const LIMIT = 5;
export interface Session { goalId: string; statuses: Record<string, Status>; queue: string[]; asked: string[] }
export function startSession(g: Graph, goalId: string, statuses: Record<string, Status>): Session;
export function currentSkill(s: Session): string | null;                    // null = проверка окончена
export function answer(g: Graph, s: Session, skillId: string, correct: boolean): Session;
export interface Route { steps: string[]; unverified: string[]; noGaps: boolean }
export function route(g: Graph, s: Session): Route;
```

- [ ] Тесты на `dataset`:

```ts
const g = buildGraph(dataset);
const start = (id: string) => startSession(g, 'quad', dataset.students.find(s => s.id === id)!.statuses);
const wrong = (s: Session) => answer(g, s, currentSkill(s)!, false);
const right = (s: Session) => answer(g, s, currentSkill(s)!, true);

test('s1 goes deeper only after a mistake', () => {
  let s = start('s1');
  expect(currentSkill(s)).toBe('factor');
  s = wrong(s);
  expect(currentSkill(s)).toBe('shortmult');
  s = wrong(s);
  expect(currentSkill(s)).toBeNull();
  expect(route(g, s)).toEqual({ steps: ['shortmult', 'factor', 'quad'], unverified: [], noGaps: false });
});
test('s2 gets a different route', () => {
  const s = wrong(wrong(start('s2')));
  expect(route(g, s).steps).toEqual(['sqrt', 'discr', 'quad']);
});
test('all correct means no gaps', () => {
  const s = right(start('s1'));
  expect(route(g, s)).toEqual({ steps: ['quad'], unverified: [], noGaps: true });
});
test('stale double click is ignored', () => {
  const s = wrong(start('s1'));
  expect(answer(g, s, 'factor', false)).toEqual(s);
});
test('limit leaves the rest unverified, not as gaps', () => {
  let s = startSession(g, 'quad', {});
  while (currentSkill(s)) s = wrong(s);
  expect(s.asked).toHaveLength(5);
  const r = route(g, s);
  expect(r.unverified.length).toBeGreaterThan(0);
  expect(r.steps.filter(id => r.unverified.includes(id))).toEqual([]);
  expect(r.noGaps).toBe(false);
});
test('shared prerequisite is asked once', () => {
  let s = startSession(g, 'quadineq', {});
  while (currentSkill(s)) s = wrong(s);
  expect(new Set(s.asked).size).toBe(s.asked.length);
});
test('practice from profile is a step without a question, its prerequisites are checked', () => {
  const s = startSession(g, 'quad', { factor: 'practice', discr: 'mastered', lineq: 'mastered', common: 'mastered' });
  expect(currentSkill(s)).toBe('shortmult');
  expect(route(g, s).steps).toContain('factor');
});
```

- [ ] `npm test` → FAIL.
- [ ] Реализовать. Алгоритм, который сигнатуры не определяют:

```ts
// какие навыки спросить вместо списка ids
function expand(g, ids, statuses, asked, seen = new Set<string>()): string[] {
  return ids.flatMap(id => {
    if (seen.has(id)) return [];
    seen.add(id);
    const st = statuses[id] ?? 'unknown';
    if (st === 'mastered') return [];
    if (st === 'practice') return expand(g, g.prereqs(id), statuses, asked, seen);
    return asked.includes(id) ? [] : [id];
  });
}
// ошибка:  queue = unique([...expand(prereqs(skillId)), ...queue.slice(1)])
// верно:   queue = queue.slice(1)
```

  `currentSkill` = `null`, если `asked.length >= LIMIT` или очередь пуста. `route`: обход от цели по `prereqs`, не заходя за `mastered`; `steps` = достижимые `practice` в топологическом порядке (основа первой, при равенстве по `g.order`) + цель; `unverified` = остаток `queue`; `noGaps` = `steps.length === 1 && unverified.length === 0`.
- [ ] `npm test` → PASS. Commit `feat: diagnosis and route`.

### Task 4: Видимые узлы и layout

**Files:** Create `src/core/view.ts`, `src/core/layout.ts`, `src/core/view.test.ts`

**Interfaces — Consumes:** `Graph`, `Session`, `route`. **Produces:**

```ts
export const MAX_NODES = 15; export const NODE = { width: 216, height: 64 };
export type Display = 'goal' | 'mastered' | 'practice' | 'check' | 'notYet';
export function visibleIds(g: Graph, s: Session, expanded: string[]): string[];
export function displayStatus(g: Graph, s: Session, id: string): Display;
export function layout(ids: string[], edges: Edge[]): Record<string, { x: number; y: number }>;
```

- [ ] Тесты: `visibleIds` для s1 на старте = цель + `factor`, `discr`, `lineq`; после ошибки по `factor` содержит `shortmult`; при всех `expanded` длина ≤ 15 и все `route().steps` присутствуют. `displayStatus`: цель → `goal`; unknown в цепочке цели → `check`; unknown, раскрытый под освоенным → `notYet`. `layout`: `y` у `shortmult` больше, чем у `factor` (основа ниже); координаты двух узлов не совпадают.
- [ ] `npm test` → FAIL.
- [ ] `visibleIds`: цель, затем маршрут, затем прямые зависимости цели, зависимости узлов `practice`, зависимости `expanded`; без дублей, обрезать до 15. `layout`: `import { Graph, layout } from '@dagrejs/dagre'`, `rankdir: 'BT'`, рёбра `from → to`, переводить центр узла в левый верхний угол.
- [ ] `npm test` → PASS. Commit `feat: visible nodes and layout`.

### Task 5: Store и панели

**Files:** Create `src/store.ts`, `src/store.test.ts`, `src/ui/{App,Header,GoalPicker,QuestionPanel,RoutePanel,StatusIcon}.tsx`; Modify `src/main.tsx`

**Interfaces — Produces:**

```ts
useApp: { lang: Lang; studentId: string; goalId: string | null; session: Session | null; expanded: string[];
  setLang(l: Lang): void; setStudent(id: string): void; pickGoal(id: string): void;
  answer(skillId: string, correct: boolean): void; toggleExpand(id: string): void; reset(): void }
StatusIcon({ status }: { status: Display })      // SVG: галочка, круговая стрелка, пунктир с «?», пустой круг, флаг
```

- [ ] Тесты store: `setStudent` и `pickGoal` во время проверки дают новую сессию с `asked: []` и пустым `expanded`; `setLang` не меняет `session`; `reset` возвращает `goalId: null`. `npm test` → FAIL.
- [ ] Реализовать store и панели. `QuestionPanel`: «Вопрос N, не больше 5», 3 варианта и «Не знаю» (= ошибка), вызывает `answer(currentSkill, …)` с id навыка, для которого отрисован. `RoutePanel`: пронумерованные шаги, «Нужно для темы X», `material`, подпись `byShortCheck`; `noGaps` → текст `noGaps`; `unverified` — отдельный список «Стоит проверить». `Header`: RU | ҚАЗ, выбор ученика, сброс, метка «Демо-данные». `App`: если `validate(dataset)` не пуст — экран `dataError` со списком.
- [ ] `npm test` → PASS; `npm run dev`, в браузере пройти s1 и s2 до маршрута на обоих языках. Commit `feat: panels and check flow`.

### Task 6: Карта

**Files:** Create `src/ui/PathMap.tsx`, `src/ui/SkillNode.tsx`; Modify `src/ui/App.tsx`, `src/styles.css`

**Interfaces — Consumes:** `visibleIds`, `displayStatus`, `layout`, `route`, `useApp`, `StatusIcon`.

- [ ] `SkillNode`: кнопка 216×64, значок, название до 2 строк, номер шага маршрута. `Handle` скрытые: `source` на `Position.Top`, `target` на `Position.Bottom` (основа снизу).
- [ ] `PathMap`: `ReactFlow` с `nodeTypes`, объявленными вне компонента; узлам задать `width`, `height` из `NODE`; `nodesDraggable={false}`, `nodesConnectable={false}`, `forceColorMode="light"`, `fitView`; `onNodeClick` → `toggleExpand` и показ `why` связи. Рёбра маршрута: `--primary`, толщина 5; остальные `--border`, 2. Импорт `@xyflow/react/style.css`.
- [ ] Проверить в браузере: все узлы видны; основа внизу; после ответа карта обновилась; на ҚАЗ ни одно название из 25 не выходит за карточку; в консоли нет ошибок. Если узлы не появляются, подключить `onNodesChange={c => setNodes(n => c.applyTo(n))}`.
- [ ] Commit `feat: path map`.

### Task 7: Сквозной сценарий и выкладка

- [ ] Пройти по разделу «Готово, когда»: оба ученика, смена языка посреди проверки, ширина 375 px (панель и список под картой).
- [ ] Контраст текста не ниже 4,5:1; фиолетовый мелкий текст — `--primary-strong`; фокус виден.
- [ ] `npm test && npm run build`, затем `npm run preview` → тот же сценарий на сборке.
- [ ] Выложить `dist/` на статический хостинг. Хостинг и публичность ссылки выбирает владелец проекта: сначала уточнить у организаторов, можно ли публиковать.
- [ ] Commit `chore: release candidate`.

### Task 8 (Should): Мобильный вид

**Files:** Create `src/ui/LensView.tsx`; Modify `src/ui/App.tsx`

- [ ] `LensView` при ширине < 768 px вместо `PathMap`: выбранная тема в центре, выше нет карты, блоки «Сначала нужно» и «Дальше откроется», панель снизу. Клик по соседу делает его центром; «назад» возвращает к цели.
- [ ] Проверить на 375×812: нет горизонтальной прокрутки, кнопки ≥ 44 px. Commit `feat: mobile lens view`.

### Task 9 (Should): Анимации, поиск, клавиатура

- [ ] Узлы появляются по уровням с задержкой 150 мс, статус меняется за 300 мс, линия маршрута рисуется за 600 мс; при `prefers-reduced-motion: reduce` — сразу.
- [ ] Поиск в `GoalPicker` по названию на текущем языке; тема без пути-цели открывается как цель.
  Проверка: все 25 навыков можно выбрать; для навыка без зависимостей сразу показывается «Пробелов не нашли».
- [ ] Пройти весь сценарий только клавиатурой (Tab, Enter).
- [ ] Commit `feat: motion, search, keyboard`.

### Вечер 27.12: тест и freeze

- [ ] 3–5 человек без подсказок: находят ли первый шаг; что они почувствовали, увидев «нужна практика». Записать ответы, исправить только то, что мешает пройти путь.
- [ ] Записать видео демо на случай проблем с live.
