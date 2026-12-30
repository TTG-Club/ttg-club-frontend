import { describe, expect, it } from 'vitest';

import {
  getVisibleMenuSections,
  MENU_SECTIONS,
} from '~infrastructure/navigation/model';

const SHEET_HREF = '/tools/character-sheet';

describe('пункты меню только для редакторов', () => {
  it('лист персонажа видят все посетители', () => {
    const hrefs = getVisibleMenuSections(MENU_SECTIONS, false).flatMap(
      (section) => section.items.map((item) => item.href),
    );

    expect(hrefs).toContain(SHEET_HREF);
  });

  it('закрытый пункт видят только редакторы', () => {
    const menuSections = [
      {
        label: 'Раздел',
        items: [
          { label: 'А', href: '/a', icon: 'tabler:point', editorOnly: true },
          { label: 'Б', href: '/b', icon: 'tabler:point' },
        ],
      },
    ];

    const getHrefs = (isEditor: boolean): Array<string> =>
      getVisibleMenuSections(menuSections, isEditor).flatMap((section) =>
        section.items.map((item) => item.href),
      );

    expect(getHrefs(false)).toEqual(['/b']);
    expect(getHrefs(true)).toEqual(['/a', '/b']);
  });

  it('опустевший раздел скрывается', () => {
    const sections = getVisibleMenuSections(
      [
        {
          label: 'Закрытый',
          items: [
            { label: 'А', href: '/a', icon: 'tabler:point', editorOnly: true },
          ],
        },
      ],
      false,
    );

    expect(sections).toEqual([]);
  });
});
