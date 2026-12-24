import type { MenuSection } from './types';

import { MENU_DEFAULT_ICON, MENU_SECTIONS } from './constants';

/** Иконки пунктов меню по адресу. */
const MENU_ICONS_BY_HREF: ReadonlyMap<string, string> = new Map(
  MENU_SECTIONS.flatMap((section) => section.items).map((menuItem) => [
    menuItem.href,
    menuItem.icon,
  ]),
);

/**
 * Иконка раздела сайта — та же, что у его пункта в меню.
 *
 * @param href - адрес раздела
 * @returns иконка пункта; общая, если такого адреса в меню нет
 */
export function getMenuLinkIcon(href: string): string {
  return MENU_ICONS_BY_HREF.get(href) ?? MENU_DEFAULT_ICON;
}

/**
 * Разделы меню, которые видит посетитель: пункты «только для редакторов»
 * остаются лишь у модераторов и администраторов, опустевшие разделы скрыты.
 *
 * @param menuSections - разделы меню сайта
 * @param isEditor - посетитель — модератор или администратор
 * @returns разделы с доступными пунктами
 */
export function getVisibleMenuSections(
  menuSections: Array<MenuSection>,
  isEditor: boolean,
): Array<MenuSection> {
  if (isEditor) {
    return menuSections;
  }

  return menuSections
    .map((menuSection) => ({
      ...menuSection,
      items: menuSection.items.filter((menuItem) => !menuItem.editorOnly),
    }))
    .filter((menuSection) => menuSection.items.length > 0);
}

/**
 * Раскладывает разделы меню по колонкам: раздел открывает новую колонку либо,
 * с `isBelowPrevious`, встаёт под предыдущий. Инструменты в колонки не входят —
 * они стоят в меню отдельно.
 *
 * @param menuSections - видимые посетителю разделы меню
 * @returns колонки разделов в порядке меню
 */
export function getMenuColumns(
  menuSections: Array<MenuSection>,
): Array<Array<MenuSection>> {
  return menuSections
    .filter((menuSection) => !menuSection.isTools)
    .reduce<Array<Array<MenuSection>>>((columns, menuSection) => {
      const lastColumn = columns.at(-1);

      return menuSection.isBelowPrevious && lastColumn
        ? [...columns.slice(0, -1), [...lastColumn, menuSection]]
        : [...columns, [menuSection]];
    }, []);
}
