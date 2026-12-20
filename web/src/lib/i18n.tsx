"use client";
import { createContext, useContext, useEffect, useState } from "react";

export type Lang = "uk" | "en";

const dict = {
  uk: {
    tagline: "Світ можливостей. Відкритий для тебе.",
    heroA: "Знайди",
    heroB: "які змінять твоє життя",
    rotating: ["стипендії", "хакатони", "обміни", "стажування", "літні школи"],
    heroSub: "Openly щодня перевіряє десятки джерел в Україні, Європі та США і показує тільки те, куди ти справді можеш подати.",
    iAm: "Я —",
    citizenOf: "громадянин",
    study: "навчаюсь",
    interested: "мене цікавить",
    levels: { any: "будь-де", school: "у школі", bachelor: "на бакалавраті", master: "у магістратурі", phd: "в аспірантурі", graduate: "вже випускник" },
    fields: { any: "будь-що", stem: "наука і STEM", it: "IT", business: "бізнес", economics: "економіка", social: "суспільні науки", humanities: "гуманітарні науки", arts: "мистецтво і дизайн", law: "право", health: "медицина", environment: "клімат і екологія", media: "медіа" },
    types: { all: "Усе", scholarship: "Стипендії", exchange: "Обміни", summer_school: "Літні школи", hackathon: "Хакатони", competition: "Конкурси", internship: "Стажування", fellowship: "Феловшипи", conference: "Конференції", course: "Курси", volunteering: "Волонтерство", grant: "Гранти" },
    type1: { scholarship: "Стипендія", exchange: "Обмін", summer_school: "Літня школа", hackathon: "Хакатон", competition: "Конкурс", internship: "Стажування", fellowship: "Феловшип", conference: "Конференція", course: "Курс", volunteering: "Волонтерство", grant: "Грант" },
    funding: { full: "Повне фінансування", partial: "Часткове фінансування", stipend: "Оплачувано", fee: "Платно", free: "Безкоштовно", prize: "Призи" },
    search: "Пошук: назва, країна, організатор…",
    onlyMine: "Тільки куди я можу подати",
    stats: { live: "відкритих можливостей", countries: "країн", soon: "закриваються цього тижня" },
    found: (n: number) => `${n} ${plural(n, "можливість", "можливості", "можливостей")} для тебе`,
    empty: "Нічого не знайшлося. Спробуй прибрати фільтр.",
    days: (n: number) => n <= 0 ? "Сьогодні останній день" : `${n} ${plural(n, "день", "дні", "днів")}`,
    left: "лишилось",
    rolling: "Без дедлайну",
    eligible: "Ти можеш подати",
    maybe: "Перевір умови",
    notEligible: "Не для твого громадянства",
    save: "Зберегти", saved: "Збережено",
    apply: "Подати заявку",
    more: "Детальніше на",
    calendar: "Додати дедлайн у календар",
    deadline: "Дедлайн", where: "Де", who: "Хто може подати", benefit: "Що ти отримаєш", level: "Рівень", age: "Вік", start: "Старт", lang: "Мова",
    everyone: "Громадяни будь-якої країни",
    back: "← Усі можливості",
    source: "Знайдено на",
    disclaimer: "Openly автоматично збирає можливості з відкритих джерел кожні 2 дні. Завжди перевіряй умови на офіційному сайті перед подачею.",
    savedTitle: "Мої дедлайни",
    savedEmpty: "Ти ще нічого не зберіг. Натисни ♡ на картці — і вона з'явиться тут.",
    levelNames: { school: "Школярі", bachelor: "Бакалаврат", master: "Магістратура", phd: "Аспірантура", graduate: "Випускники" },
    updated: "Оновлено",
    sub: {
      digestA: "Щопонеділка —", digestB: "5 нових можливостей під тебе",
      digestSub: "Підберемо за твоїм громадянством, рівнем та інтересами. І нагадаємо про збережені дедлайни.",
      deadlineTitle: "Нагадати про дедлайн",
      deadlineSub: "Напишемо за 7 днів і за 1 день до кінця подачі.",
      cta: "Підписатися",
      checkInbox: "Перевір пошту і підтверди підписку.",
      privacy: "Без спаму. Відписатися можна в один клік у кожному листі.",
      remindPrompt: "Нагадати на пошту за 7 днів і за 1 день до дедлайну?",
      remindBtn: "Нагадати",
      willRemind: (e: string) => `✓ Нагадаємо на ${e} за 7 днів і за 1 день до дедлайну.`,
    },
  },
  en: {
    tagline: "A world of opportunities. Open to you.",
    heroA: "Find",
    heroB: "that will change your life",
    rotating: ["scholarships", "hackathons", "exchanges", "internships", "summer schools"],
    heroSub: "Openly checks dozens of sources across Ukraine, Europe and the US every day and shows only what you can actually apply to.",
    iAm: "I'm",
    citizenOf: "a citizen of",
    study: "studying",
    interested: "into",
    levels: { any: "anywhere", school: "at school", bachelor: "for a bachelor's", master: "for a master's", phd: "for a PhD", graduate: "— already graduated" },
    fields: { any: "anything", stem: "science & STEM", it: "tech", business: "business", economics: "economics", social: "social sciences", humanities: "humanities", arts: "arts & design", law: "law", health: "health", environment: "climate", media: "media" },
    types: { all: "All", scholarship: "Scholarships", exchange: "Exchanges", summer_school: "Summer schools", hackathon: "Hackathons", competition: "Competitions", internship: "Internships", fellowship: "Fellowships", conference: "Conferences", course: "Courses", volunteering: "Volunteering", grant: "Grants" },
    type1: { scholarship: "Scholarship", exchange: "Exchange", summer_school: "Summer school", hackathon: "Hackathon", competition: "Competition", internship: "Internship", fellowship: "Fellowship", conference: "Conference", course: "Course", volunteering: "Volunteering", grant: "Grant" },
    funding: { full: "Fully funded", partial: "Partially funded", stipend: "Paid", fee: "Fee required", free: "Free", prize: "Prizes" },
    search: "Search: title, country, organizer…",
    onlyMine: "Only ones I can apply to",
    stats: { live: "open opportunities", countries: "countries", soon: "closing this week" },
    found: (n: number) => `${n} ${n === 1 ? "opportunity" : "opportunities"} for you`,
    empty: "Nothing here. Try removing a filter.",
    days: (n: number) => n <= 0 ? "Last day today" : `${n} ${n === 1 ? "day" : "days"}`,
    left: "left",
    rolling: "No deadline",
    eligible: "You can apply",
    maybe: "Check eligibility",
    notEligible: "Not for your citizenship",
    save: "Save", saved: "Saved",
    apply: "Apply now",
    more: "Details on",
    calendar: "Add deadline to calendar",
    deadline: "Deadline", where: "Where", who: "Who can apply", benefit: "What you get", level: "Level", age: "Age", start: "Starts", lang: "Language",
    everyone: "Citizens of any country",
    back: "← All opportunities",
    source: "Found on",
    disclaimer: "Openly collects opportunities from open sources every 2 days. Always check the rules on the official website before applying.",
    savedTitle: "My deadlines",
    savedEmpty: "Nothing saved yet. Tap ♡ on a card and it will show up here.",
    levelNames: { school: "School students", bachelor: "Bachelor's", master: "Master's", phd: "PhD", graduate: "Graduates" },
    updated: "Updated",
    sub: {
      digestA: "Every Monday —", digestB: "5 new opportunities for you",
      digestSub: "Picked for your citizenship, level and interests. Plus reminders for the deadlines you saved.",
      deadlineTitle: "Remind me about the deadline",
      deadlineSub: "We'll email you 7 days and 1 day before applications close.",
      cta: "Subscribe",
      checkInbox: "Check your inbox and confirm.",
      privacy: "No spam. Unsubscribe in one click from any email.",
      remindPrompt: "Get an email 7 days and 1 day before the deadline?",
      remindBtn: "Remind me",
      willRemind: (e: string) => `✓ We'll remind you at ${e} 7 days and 1 day before.`,
    },
  },
};

function plural(n: number, one: string, few: string, many: string) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
  return many;
}

export type Dict = typeof dict.uk;

const Ctx = createContext<{ lang: Lang; t: Dict; setLang: (l: Lang) => void }>({
  lang: "uk", t: dict.uk, setLang: () => {},
});

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>("uk");
  useEffect(() => {
    try {
      const saved = localStorage.getItem("openly.lang") as Lang | null;
      if (saved === "en" || saved === "uk") setLangState(saved);
      else if (!navigator.language.startsWith("uk") && !navigator.language.startsWith("ru")) setLangState("en");
    } catch {}
  }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  const setLang = (l: Lang) => {
    setLangState(l);
    try { localStorage.setItem("openly.lang", l); } catch {}
  };
  return <Ctx.Provider value={{ lang, t: dict[lang] as Dict, setLang }}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);
