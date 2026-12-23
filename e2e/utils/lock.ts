import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Межпроцессная блокировка для тестов, меняющих общее глобальное состояние
 * (например, активный профиль весов). Работает через эксклюзивное создание файла
 * в os.tmpdir(): воркеры Playwright и parallel-проекты видят один и тот же lock.
 */
export async function acquireLock(name: string, timeoutMs = 45000): Promise<() => void> {
  const safeName = name.replace(/[^a-z0-9_-]/gi, "_");
  const lockPath = path.join(os.tmpdir(), `ai-coach-e2e-${safeName}.lock`);
  const startedAt = Date.now();

  for (;;) {
    try {
      const fd = fs.openSync(lockPath, "wx");
      fs.writeSync(fd, `${process.pid}:${Date.now()}`);
      fs.closeSync(fd);
      return () => {
        try {
          fs.unlinkSync(lockPath);
        } catch {
          // блокировка уже снята
        }
      };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") {
        throw error;
      }
      try {
        const stat = fs.statSync(lockPath);
        // Защита от «зависшей» блокировки упавшего процесса.
        if (Date.now() - stat.mtimeMs > 90_000) {
          fs.unlinkSync(lockPath);
          continue;
        }
      } catch {
        // блокировку сняли между попытками — пробуем снова
      }
      if (Date.now() - startedAt > timeoutMs) {
        throw new Error(`Не удалось получить блокировку «${name}» за ${timeoutMs} мс`);
      }
      await new Promise((resolve) => setTimeout(resolve, 40 + Math.floor(Math.random() * 60)));
    }
  }
}

export async function withLock<T>(
  name: string,
  fn: () => Promise<T>,
  timeoutMs = 45000,
): Promise<T> {
  const release = await acquireLock(name, timeoutMs);
  try {
    return await fn();
  } finally {
    release();
  }
}
