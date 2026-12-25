/** Пункт меню сайта. */
export interface MenuItem {
  label: string;
  href: string;
  /** Иконка слева от подписи. */
  icon: string;
  /** Пункт ведёт на другой сайт и открывается в новой вкладке. */
  external?: boolean;
  /**
   * Пункт стоит и на главной: раздел — плиткой, инструмент — в ленте под
   * поиском.
   */
  onHome?: boolean;
  /** Пункт видят только модераторы и администраторы (инструмент в работе). */
  editorOnly?: boolean;
}

/** Раздел меню с заголовком. */
export interface MenuSection {
  label: string;
  items: Array<MenuItem>;
  /**
   * Раздел инструментов: самый длинный и растёт, поэтому стоит отдельно во всю
   * ширину меню, и новые пункты добавляют ряд снизу.
   */
  isTools?: boolean;
  /** Раздел стоит в одной колонке меню с предыдущим, под ним. */
  isBelowPrevious?: boolean;
}

/** Ссылка на соцсеть в подвале меню и в боковой панели. */
export interface SocialLink {
  label: string;
  url: string;
  icon: string;
}

/** Ссылка на поддержку проекта. */
export interface SupportLink extends SocialLink {
  /** Подпись рядом с иконкой. */
  title: string;
}
