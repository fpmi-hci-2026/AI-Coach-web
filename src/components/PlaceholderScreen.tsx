"use client";

import { AlertTriangle } from "lucide-react";

interface PlaceholderScreenProps {
  title: string;
  description: string;
  planned: string[];
}

export function PlaceholderScreen({ title, description, planned }: PlaceholderScreenProps) {
  return (
    <div className="container">
      <header className="page-header">
        <p className="eyebrow">Следующие спринты</p>
        <h1 className="page-title">{title}</h1>
        <p className="page-subtitle">{description}</p>
      </header>

      <section className="state-card state-card--left" data-testid="placeholder-screen">
        <AlertTriangle size={28} aria-hidden="true" />
        <h2>Раздел ещё в разработке</h2>
        <p>
          Экран появится в следующих спринтах. Ниже — запланированный объём работ по плану
          проекта:
        </p>
        <ul className="planned-list">
          {planned.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
