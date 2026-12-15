export type ResourceRoute =
  | "/faq"
  | "/towers"
  | "/progress"
  | "/walkthroughs"
  | "/battle-power"
  | "/mob-levels"
  | "/heroes"
  | "/defenses"
  | "/videos";

export type ResourceSection = {
  to: ResourceRoute;
  icon: string;
  title: string;
  subtitle: string;
};

export const RESOURCE_BACK_LINKS = {
  "/faq": { label: "На головну", to: "/" },
  "/progress": { label: "На головну", to: "/" },
  "/walkthroughs": { label: "На головну", to: "/" },
  "/battle-power": { label: "Назад", to: "/progress" },
  "/mob-levels": { label: "Назад", to: "/progress" },
  "/heroes": { label: "Назад", to: "/progress" },
  "/defenses": { label: "Назад", to: "/walkthroughs" },
  "/videos": { label: "Назад", to: "/walkthroughs" },
} as const;

export const LANDING_SECTIONS: ResourceSection[] = [
  {
    to: "/towers",
    icon: "🏰",
    title: "Вежі",
    subtitle: "GvG · 48 позицій веж",
  },
  {
    to: "/progress",
    icon: "💪",
    title: "БС, моби та герої",
    subtitle: "Бойова сила · рівні мобів · колекція героїв",
  },
  {
    to: "/walkthroughs",
    icon: "🎯",
    title: "Проходки",
    subtitle: "База проходок · відео проходок",
  },
  {
    to: "/faq",
    icon: "📖",
    title: "FAQ та гайди",
    subtitle: "Покрокові інструкції · завантаження PDF",
  },
];

export const PLAYER_PROGRESS_SECTIONS: ResourceSection[] = [
  {
    to: "/battle-power",
    icon: "💪",
    title: "Бойова Сила",
    subtitle: "Збереження бойової сили учасників",
  },
  {
    to: "/mob-levels",
    icon: "👾",
    title: "Рівні мобів",
    subtitle: "Перегляд і редагування мобів учасників",
  },
  {
    to: "/heroes",
    icon: "⚔️",
    title: "Мої герої",
    subtitle: "Колекція героїв і рівні пробудження",
  },
];

export const WALKTHROUGH_SECTIONS: ResourceSection[] = [
  {
    to: "/defenses",
    icon: "🛡",
    title: "База проходок",
    subtitle: "Скріншоти · коди проходок · пошук по героях",
  },
  {
    to: "/videos",
    icon: "🎥",
    title: "Відео проходок",
    subtitle: "Пошук відео з Telegram по героях",
  },
];
