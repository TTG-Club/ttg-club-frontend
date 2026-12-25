import type { MenuSection } from '~infrastructure/navigation/model';

import { describe, expect, it } from 'vitest';

import {
  getMenuColumns,
  MENU_SECTIONS,
} from '~infrastructure/navigation/model';

/**
 * Названия разделов по колонкам.
 * @param menuSections - разделы меню
 */
function getColumnLabels(
  menuSections: Array<MenuSection>,
): Array<Array<string>> {
  return getMenuColumns(menuSections).map((columnSections) =>
    columnSections.map((section) => section.label),
  );
}

describe('колонки меню', () => {
  it('раскладывает разделы сайта на четыре колонки без инструментов', () => {
    expect(getColumnLabels(MENU_SECTIONS)).toEqual([
      ['Персонаж'],
      ['Предметы'],
      ['Мастерская', 'База знаний'],
      ['Virtual TTG', 'Инструкции'],
    ]);
  });

  it('первый раздел открывает колонку, даже если отмечен стоять под предыдущим', () => {
    expect(
      getColumnLabels([{ label: 'А', items: [], isBelowPrevious: true }]),
    ).toEqual([['А']]);
  });
});
