"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Bot,
  Check,
  ClipboardList,
  Copy,
  Database,
  KeyRound,
  Lock,
  Play,
  Server,
  ShieldCheck,
  Terminal,
  Wrench,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

interface CodeBlockProps {
  id: string;
  code: string;
  label?: string;
}

function CodeBlock({ id, code, label }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="command-card" data-testid={`assistant-code-${id}`}>
      <div className="command-card__header">
        <span className="command-card__label">
          <Terminal size={16} aria-hidden="true" />
          {label ?? "PowerShell"}
        </span>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => void handleCopy()}
          aria-label={copied ? "Скопировано" : "Копировать команды"}
          data-testid={`assistant-copy-${id}`}
        >
          {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
          <span>{copied ? "Скопировано" : "Копировать"}</span>
        </button>
      </div>
      <pre className="code-block">
        <code>{code}</code>
      </pre>
    </div>
  );
}

const TOOLS = [
  {
    name: "request_safe_workout_plan",
    description:
      "Генерирует безопасный план через общее ядро backend (SafetyFilter → k-NN/веса → TemplateEngine) и сохраняет тренировку в историю. Уровень, инвентарь и ограничения берутся из профиля пользователя.",
    args: "user_id: int · target_muscles: list[str] (1–8) · duration: int (30–120) · intensity_preference?: str | null",
    result:
      "workout_id, применённые ограничения, заблокированные флаги, слоты с workout_item_id, XAI-объяснения и заминка.",
  },
  {
    name: "find_exercise_replacement",
    description:
      "Подбирает безопасный аналог для элемента плана с той же целевой мышцей и типом слота. Проверяет, что тренировка принадлежит пользователю.",
    args: "user_id: int · workout_item_id: int · reason?: str | null",
    result: "workout_item_id, исходное и новое упражнение, XAI и пояснение по безопасности.",
  },
  {
    name: "log_coaching_feedback",
    description:
      "Сохраняет субъективную оценку нагрузки RPE (1–10) или пропуск (−1) для элемента тренировки. Значение 0 и чужие тренировки отклоняются.",
    args: "user_id: int · workout_item_id: int · perceived_effort: int (1–10 или −1) · comment?: str | null",
    result: "success, rating, is_skipped, сообщение.",
  },
  {
    name: "register_injury_constraint",
    description:
      "Привязывает медицинское ограничение из справочника к профилю пользователя. Новые ограничения не придумываются: название должно существовать в классификаторе (Knee, Spine, Shoulder).",
    args: "user_id: int · injury_name: str",
    result: "registered_injury, safety_flag и напоминание, что ограничение действует во всех следующих планах.",
  },
];

const RESOURCES = [
  {
    uri: "profile://user/{user_id}",
    title: "Профиль атлета",
    description:
      "Уровень, доступный инвентарь и активные ограничения с флагами. Пароли и хеши не возвращаются.",
  },
  {
    uri: "guidelines://safety-rules",
    title: "Правила безопасности",
    description:
      "Матрица «ограничение → запрещённый флаг → запрещённые и рекомендованные движения» и инструкции агенту.",
  },
  {
    uri: "history://user/{user_id}/recent-sessions",
    title: "Недавние тренировки",
    description:
      "До 5 последних тренировок пользователя со слотами, оценками, комментариями и признаками пропуска.",
  },
];

const PROMPTS = [
  {
    name: "workout_consultation",
    args: "user_id: int · target_muscles: str · duration: int",
    description:
      "Предтренировочный брифинг: прочитать профиль и правила безопасности, вызвать request_safe_workout_plan и объяснить, какие упражнения исключены.",
  },
  {
    name: "exercise_troubleshooting",
    args: "user_id: int · workout_item_id: int · discomfort_description: str",
    description:
      "Сценарий при дискомфорте: попросить прекратить подход через боль и вызвать find_exercise_replacement для безопасной замены.",
  },
  {
    name: "post_workout_debrief",
    args: "user_id: int · workout_id: int",
    description:
      "Опрос после тренировки (тяжесть 1–10, боль/дискомфорт) и сохранение оценки через log_coaching_feedback.",
  },
];

const EXAMPLE_PROMPTS = [
  "Прочитай guidelines://safety-rules и profile://user/2. Подбери безопасный план на 45 минут для Quadriceps и Glutes с учётом ограничений профиля и объясни, почему каждое упражнение безопасно.",
  "Пользователю 2 стало больно в спине при выполнении элемента плана 501. Прекрати рекомендации по этому слоту и подбери безопасную замену через find_exercise_replacement.",
  "Проведи разбор последней тренировки пользователя 2 из history://user/2/recent-sessions: спроси оценку тяжести от 1 до 10 и сохрани ответ через log_coaching_feedback.",
  "Пользователь 2 сообщил о новом ограничении Spine (Позвоночник). Зарегистрируй его через register_injury_constraint и перечисли, какие флаги нагрузки теперь блокируются.",
];

export function AssistantView() {
  const { user } = useAuth();
  const userIdHint = user?.id ?? "<ваш id>";

  return (
    <div className="container assistant-view" data-testid="assistant-page">
      <header className="page-header assistant-hero">
        <div>
          <p className="eyebrow">ИИ-помощник и MCP</p>
          <h1 className="page-title">ИИ-помощник на базе MCP-сервера</h1>
          <p className="page-subtitle">
            AI Coach использует Model Context Protocol (MCP), чтобы ИИ-агент мог безопасно
            запрашивать планы тренировок, подбирать замены, сохранять обратную связь и читать
            профиль — только через инструменты backend и с записью каждого вызова в журнал аудита.
          </p>
          <p className="card__text">
            Внешний LLM API-ключ для веб-приложения не требуется: MCP-сервер работает с
            PostgreSQL проекта и запускается локально по stdio или streamable-http, а подключать
            к нему можно любого MCP-совместимого клиента или MCP Inspector.
          </p>
        </div>
        <div className="assistant-hero__badges" role="group" aria-label="Ключевые свойства ИИ-помощника">
          <span className="badge badge--primary">
            <Bot size={14} aria-hidden="true" />4 инструмента
          </span>
          <span className="badge badge--success">
            <ShieldCheck size={14} aria-hidden="true" />
            SafetyFilter 100%
          </span>
          <span className="badge badge--neutral">
            <ClipboardList size={14} aria-hidden="true" />3 ресурса · 3 промпта
          </span>
        </div>
      </header>

      <nav className="assistant-toc" aria-label="Разделы страницы ИИ-помощника">
        <a href="#assistant-quickstart">Быстрый старт</a>
        <a href="#assistant-tools">Инструменты</a>
        <a href="#assistant-resources">Ресурсы и промпты</a>
        <a href="#assistant-inspector">MCP Inspector</a>
        <a href="#assistant-examples">Примеры запросов</a>
        <a href="#assistant-security">Безопасность и ограничения</a>
      </nav>

      <section className="card assistant-section" id="assistant-quickstart" aria-labelledby="assistant-quickstart-title" data-testid="assistant-quickstart">
        <h2 id="assistant-quickstart-title" className="section-title">
          <Server size={22} aria-hidden="true" />
          Быстрый старт MCP-сервера
        </h2>
        <p className="card__text">
          Команды выполняются из корня репозитория <code>AI-Coach-backend</code> в PowerShell.
          Понадобятся Python 3.11+, запущенный PostgreSQL 16+ и заполненный <code>.env</code>{" "}
          (см. <code>.env.example</code>; секреты не коммитьте). Миграции, seed и импорт датасета
          должны быть уже применены — они же автоматически выполняются при старте Docker-стека.
        </p>
        <div className="commands-grid">
          <CodeBlock
            id="prepare"
            label="1. Окружение и подготовка БД (PowerShell)"
            code={`cd "путь\\к\\AI-Coach-backend"
python -m venv .venv
.\\.venv\\Scripts\\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env   # заполните DATABASE_URL, SECRET_KEY, SEED_*_PASSWORD
python -m alembic upgrade head
python scripts/seed_db.py
python scripts/import_csv.py`}
          />
          <CodeBlock
            id="stdio"
            label="2. Запуск MCP по stdio (для Inspector и локальных клиентов)"
            code={`.\\venv\\Scripts\\python.exe -m mcp_server.server`}
          />
          <CodeBlock
            id="http"
            label="3. Запуск MCP по streamable-http"
            code={`$env:MCP_TRANSPORT = "http"
$env:MCP_PORT = "8001"
.\\venv\\Scripts\\python.exe -m mcp_server.server
# HTTP endpoint: http://127.0.0.1:8001/mcp`}
          />
          <CodeBlock
            id="docker"
            label="4. Запуск через Docker Compose (api + db + mcp)"
            code={`docker compose up -d --build
docker compose ps
# REST API: http://127.0.0.1:8000/docs · MCP HTTP: http://127.0.0.1:8001/mcp`}
          />
        </div>
        <p className="field-hint">
          На Linux/macOS активация окружения выглядит как <code>source .venv/bin/activate</code>,
          а Python — <code>.venv/bin/python -m mcp_server.server</code>. Переменные{" "}
          <code>MCP_TRANSPORT</code>, <code>MCP_PORT</code> (по умолчанию 8001),{" "}
          <code>MCP_HOST</code> (по умолчанию 127.0.0.1) и <code>MCP_ACTOR</code> (по умолчанию
          mcp-agent) задаются в окружении.
        </p>
      </section>

      <section className="assistant-section" id="assistant-tools" aria-labelledby="assistant-tools-title" data-testid="assistant-tools">
        <h2 id="assistant-tools-title" className="section-title">
          <Wrench size={22} aria-hidden="true" />
          Инструменты (MCP Tools)
        </h2>
        <p className="card__text">
          Каждый вызов инструмента выполняется в транзакции и пишется в{" "}
          <code>agent_audit_log</code> с актором <code>mcp-agent</code>; ошибки и отказы получают
          статусы <code>error</code> и <code>denied</code>, секретные поля маскируются.
        </p>
        <div className="assistant-grid">
          {TOOLS.map((tool) => (
            <article key={tool.name} className="card assistant-card" data-testid={`assistant-tool-${tool.name}`}>
              <h3 className="card__title assistant-card__title">
                <code>{tool.name}</code>
              </h3>
              <p className="card__text">{tool.description}</p>
              <dl className="info-list info-list--compact">
                <div>
                  <dt>Аргументы</dt>
                  <dd>
                    <code>{tool.args}</code>
                  </dd>
                </div>
                <div>
                  <dt>Результат</dt>
                  <dd>{tool.result}</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
        <div className="alert alert--warning" role="note">
          <AlertTriangle size={18} aria-hidden="true" />
          <span>
            Ваш числовой ID пользователя показан в{" "}
            <Link prefetch={false} href="/profile" className="text-link">
              профиле
            </Link>{" "}
            (сейчас: <strong data-testid="assistant-user-id">{userIdHint}</strong>). В аргументах
            инструментов user_id передаётся явно; backend проверяет владельца тренировки и
            отклоняет чужие элементы плана.
          </span>
        </div>
      </section>

      <section className="assistant-section" id="assistant-resources" aria-labelledby="assistant-resources-title" data-testid="assistant-resources">
        <div className="section-header">
          <h2 id="assistant-resources-title" className="section-title">
            <BookOpen size={22} aria-hidden="true" />
            Ресурсы и промпты
          </h2>
        </div>
        <div className="assistant-grid">
          {RESOURCES.map((resource) => (
            <article key={resource.uri} className="card assistant-card" data-testid={`assistant-resource-${resource.uri.split("://")[0]}`}>
              <h3 className="card__title assistant-card__title">
                <Database size={18} aria-hidden="true" />
                <code>{resource.uri}</code>
              </h3>
              <p className="assistant-card__subtitle">{resource.title}</p>
              <p className="card__text">{resource.description}</p>
            </article>
          ))}
        </div>
        <div className="assistant-grid assistant-grid--prompts">
          {PROMPTS.map((prompt) => (
            <article key={prompt.name} className="card assistant-card" data-testid={`assistant-prompt-${prompt.name}`}>
              <h3 className="card__title assistant-card__title">
                <Play size={18} aria-hidden="true" />
                <code>{prompt.name}</code>
              </h3>
              <p className="assistant-card__subtitle">
                Аргументы: <code>{prompt.args}</code>
              </p>
              <p className="card__text">{prompt.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="card assistant-section" id="assistant-inspector" aria-labelledby="assistant-inspector-title" data-testid="assistant-inspector">
        <h2 id="assistant-inspector-title" className="section-title">
          <Bot size={22} aria-hidden="true" />
          Подключение и отладка через MCP Inspector
        </h2>
        <p className="card__text">
          MCP Inspector — официальный веб-интерфейс и CLI для проверки серверов MCP. Он запускает
          сервер по stdio и показывает список tools, resources и prompts без подключения внешней
          LLM.
        </p>
        <div className="commands-grid">
          <CodeBlock
            id="inspector-ui"
            label="Веб-интерфейс MCP Inspector"
            code={`npx @modelcontextprotocol/inspector .\\.venv\\Scripts\\python.exe -m mcp_server.server`}
          />
          <CodeBlock
            id="inspector-cli"
            label="CLI: список инструментов"
            code={`npx @modelcontextprotocol/inspector --cli ".\\.venv\\Scripts\\python.exe -m mcp_server.server" --method tools/list`}
          />
          <CodeBlock
            id="inspector-call"
            label="CLI: пример вызова инструмента"
            code={`npx @modelcontextprotocol/inspector --cli ".\\.venv\\Scripts\\python.exe -m mcp_server.server" --method tools/call --tool-name request_safe_workout_plan --tool-arg user_id=${user?.id ?? 1} --tool-arg 'target_muscles=["Quadriceps","Glutes"]' --tool-arg duration=45`}
          />
          <CodeBlock
            id="client-config"
            label="Пример конфигурации MCP-клиента (stdio)"
            code={`{
  "mcpServers": {
    "ai-fitness-coach": {
      "command": "<ABS_PATH_TO_AI-Coach-backend>\\\\.venv\\\\Scripts\\\\python.exe",
      "args": ["-m", "mcp_server.server"],
      "cwd": "<ABS_PATH_TO_AI-Coach-backend>"
    }
  }
}`}
          />
        </div>
        <p className="field-hint">
          Для streamable-http транспорта в Inspector выберите тип подключения Streamable HTTP и
          адрес <code>http://127.0.0.1:8001/mcp</code>. В некоторых версиях CLI флаг списка
          инструментов называется <code>--method tools/list</code>; точный синтаксис смотрите в
          справке <code>npx @modelcontextprotocol/inspector --help</code>.
        </p>
      </section>

      <section className="card assistant-section" id="assistant-examples" aria-labelledby="assistant-examples-title" data-testid="assistant-examples">
        <h2 id="assistant-examples-title" className="section-title">
          <ClipboardList size={22} aria-hidden="true" />
          Примеры запросов и промптов
        </h2>
        <p className="card__text">
          Примеры для MCP-клиента или агента. Номера пользователей и элементов плана замените на
          реальные из вашего профиля и истории (страницы «Профиль» и «История тренировок»).
        </p>
        <div className="examples-list">
          {EXAMPLE_PROMPTS.map((prompt, index) => (
            <div key={prompt} className="example-prompt" data-testid={`assistant-example-prompt-${index + 1}`}>
              <span className="badge badge--primary">Пример {index + 1}</span>
              <p>{prompt}</p>
            </div>
          ))}
        </div>
        <CodeBlock
          id="example-args"
          label="Пример JSON-аргументов для request_safe_workout_plan"
          code={`{
  "user_id": ${user?.id ?? 1},
  "target_muscles": ["Quadriceps", "Glutes"],
  "duration": 45,
  "intensity_preference": "умеренная нагрузка, без осевой нагрузки на спину"
}`}
        />
        <p className="field-hint">
          Уровень подготовки, инвентарь и ограничения инструмент берёт из профиля пользователя
          (их можно изменить на странице «Профиль»). Поле <code>intensity_preference</code> —
          необязательное текстовое пожелание, которое фиксируется в аудите.
        </p>
      </section>

      <section className="card assistant-section" id="assistant-security" aria-labelledby="assistant-security-title" data-testid="assistant-security">
        <h2 id="assistant-security-title" className="section-title">
          <Lock size={22} aria-hidden="true" />
          Безопасность и ограничения
        </h2>
        <ul className="security-list">
          <li>
            <ShieldCheck size={18} aria-hidden="true" />
            <span>
              <strong>Безопасность плана.</strong> И MCP-инструменты, и REST-генерация используют
              один сервисный слой: SafetyFilter исключает упражнения с активными запрещёнными
              флагами (Spine_Load, Knee_Load, Overhead_Mvmt) до ранжирования. Гарантия контракта —
              0% противопоказанных упражнений в плане при корректном профиле.
            </span>
          </li>
          <li>
            <Lock size={18} aria-hidden="true" />
            <span>
              <strong>Доступ к БД.</strong> MCP-сервер работает с PostgreSQL напрямую через
              сервисы backend, без JWT-проверки на транспорте stdio. Запускайте его только в
              доверенной локальной среде; streamable-http по умолчанию слушает только{" "}
              <code>127.0.0.1:8001</code> — не публикуйте порт 8001 в интернет и не указывайте
              боевые секреты в конфигурации клиента.
            </span>
          </li>
          <li>
            <KeyRound size={18} aria-hidden="true" />
            <span>
              <strong>Чужой доступ и секреты.</strong> Инструменты проверяют, что тренировка и
              элемент плана принадлежат указанному user_id. Пароли и секретные поля не возвращаются
              и маскируются в журнале аудита; файл <code>.env</code> не коммитится. В production
              (<code>APP_ENV=production</code>) токен сброса пароля не пишется в лог.
            </span>
          </li>
          <li>
            <AlertTriangle size={18} aria-hidden="true" />
            <span>
              <strong>Ограничения.</strong> Нет внешнего LLM API-ключа и платного провайдера;
              MCP-сервер сам не вызывает языковую модель и не ставит медицинских диагнозов.
              Инструмент register_injury_constraint принимает только ограничения из справочника
              (Knee, Spine, Shoulder). Лимитер запросов действует на REST{" "}
              <code>/api/users/*</code> и не распространяется на MCP-вызовы.
            </span>
          </li>
          <li>
            <AlertTriangle size={18} aria-hidden="true" />
            <span>
              <strong>Медицинская оговорка.</strong> Рекомендации носят информационный характер и
              не заменяют консультацию врача. При острой боли или травме прекратите тренировку.
            </span>
          </li>
        </ul>
        <p className="field-hint">
          Проверить журнал вызовов MCP-агента можно в разделе «Аудит» панели администратора
          (GET /api/admin/audit-log, фильтр action = название инструмента, актор mcp-agent).
        </p>
      </section>
    </div>
  );
}
