import Link from "next/link";
import type { Metadata } from "next";
import { Dumbbell, LogIn, Search, ShieldCheck, UserPlus } from "lucide-react";
import { BrandMark } from "@/components/Logo";

export const metadata: Metadata = {
  title: "AI Coach — персональные и безопасные тренировки",
};

const FEATURES = [
  {
    icon: ShieldCheck,
    title: "Безопасность прежде всего",
    text: "Учитываем медицинские ограничения и исключаем противопоказанные упражнения.",
  },
  {
    icon: Dumbbell,
    title: "Персональный план",
    text: "Подбираем нагрузку под уровень подготовки, доступный инвентарь и длительность занятия.",
  },
  {
    icon: Search,
    title: "Понятный каталог",
    text: "Ищите упражнения по мышцам, оборудованию, уровню и типу тренировки.",
  },
];

export default function HomePage() {
  return (
    <div className="landing">
      <header className="landing-header">
        <div className="landing-header__inner">
          <Link prefetch={false} href="/" className="brand" aria-label="AI Coach — на главную">
            <span className="brand__icon" aria-hidden="true">
              <BrandMark size={34} />
            </span>
            <span className="brand__text">AI Coach</span>
          </Link>
          <nav className="landing-nav" aria-label="Вход и регистрация">
            <Link prefetch={false} href="/login" className="btn btn-secondary btn-sm" data-testid="home-login-link">
              <LogIn size={16} aria-hidden="true" />
              <span>Войти</span>
            </Link>
            <Link prefetch={false} href="/register" className="btn btn-primary btn-sm" data-testid="home-register-link">
              <UserPlus size={16} aria-hidden="true" />
              <span>Регистрация</span>
            </Link>
          </nav>
        </div>
      </header>

      <main id="main-content" className="landing-main">
        <section className="hero">
          <p className="eyebrow">AI-фитнес-ассистент</p>
          <h1 className="hero__title">Безопасные тренировки, подобранные под вас</h1>
          <p className="hero__text">
            AI Coach формирует персональный план с учётом целевых мышц, длительности занятия,
            уровня подготовки, доступного инвентаря и медицинских ограничений. Каждое
            упражнение можно изучить в каталоге и понять, почему оно рекомендовано.
          </p>
          <div className="hero__actions">
            <Link prefetch={false} href="/register" className="btn btn-primary btn-lg" data-testid="home-start-link">
              <UserPlus size={20} aria-hidden="true" />
              <span>Начать бесплатно</span>
            </Link>
            <Link prefetch={false} href="/catalog" className="btn btn-secondary btn-lg" data-testid="home-catalog-link">
              <Search size={20} aria-hidden="true" />
              <span>Открыть каталог</span>
            </Link>
          </div>
        </section>

        <section className="features" aria-labelledby="features-title">
          <h2 id="features-title" className="features__title">
            Что умеет AI Coach
          </h2>
          <div className="features__grid">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <article key={feature.title} className="feature-card">
                  <span className="feature-card__icon" aria-hidden="true">
                    <Icon size={24} />
                  </span>
                  <h3 className="feature-card__title">{feature.title}</h3>
                  <p className="feature-card__text">{feature.text}</p>
                </article>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-footer__inner">
          <span>AI Coach — учебный проект по проектированию человеко-машинных интерфейсов</span>
        </div>
      </footer>
    </div>
  );
}
