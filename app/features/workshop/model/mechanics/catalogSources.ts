import type { CatalogSearchSource } from '~character-sheet/model';

import {
  FEAT_SEARCH,
  OPTION_SEARCH,
  SPELL_SEARCH,
  TOOL_SEARCH,
  WEAPON_SEARCH,
} from '~character-sheet/model';
import { CLASSES_SECTION, classLinkSchema } from '~character/model';

/*
 * Разделы справочника, из которых редактор механики выбирает записи: те же
 * запросы поиска, что у листа персонажа. Ссылка сохраняется url и снимком
 * названия, вручную их больше не набирают.
 */

/** Классы: в списке раздела, без архетипов. */
export const MECHANICS_CLASS_SEARCH: CatalogSearchSource<
  typeof classLinkSchema
> = {
  listUrl: CLASSES_SECTION.listUrl,
  schema: classLinkSchema,
  toOptions: (link) => [
    {
      name: link.name.rus,
      url: link.url,
      caption: link.source.shortName,
    },
  ],
};

/** Раздел справочника для каждого вида ссылок механики. */
export const MECHANICS_CATALOG = {
  weapons: WEAPON_SEARCH,
  tools: TOOL_SEARCH,
  spells: SPELL_SEARCH,
  feats: FEAT_SEARCH,
  options: OPTION_SEARCH,
  classes: MECHANICS_CLASS_SEARCH,
} as const;

/**
 * Виды выбора, варианты которых — записи справочника (значение — url): они
 * добавляются поиском по разделу, а не кодом вручную.
 */
export const MECHANICS_CHOICE_CATALOG: Readonly<
  Record<string, CatalogSearchSource>
> = {
  SPELL: SPELL_SEARCH,
  CANTRIP: SPELL_SEARCH,
  FEAT: FEAT_SEARCH,
  OPTION: OPTION_SEARCH,
  TOOL: TOOL_SEARCH,
};
