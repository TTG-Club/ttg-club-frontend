import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  addSources,
  createEmptySheetDocument,
  getChoiceSearchPlaceholder,
  getClassSpellAbility,
  getMixedSearchHint,
  loadRaceSources,
  sheetClassDetailSchema,
} from '~character-sheet/model';

const SUBRACE_URL = '/races/elf/shadar_kai';

/** Свои особенности разновидности: приходят в `features` и в `skills`. */
const OWN_FEATURES = [
  {
    id: 1,
    name: 'Благословение Королевы Воронов',
    feature: true,
    mechanics: {
      counters: [{ key: 'blessing', name: 'Благословение', max: '1' }],
    },
  },
  {
    id: 2,
    name: 'Дополнительный язык',
    feature: true,
    mechanics: { choices: [{ key: 'language', type: 'LANGUAGE', count: 1 }] },
  },
];

/** Особенность основной расы: только в `skills`. */
const BASE_FEATURE = {
  id: 3,
  name: 'Обострённые чувства',
  feature: true,
  mechanics: { proficiencies: { skills: ['PERCEPTION'] } },
};

/**
 * Карточка класса или подкласса.
 * @param fields - поля карточки
 */
function makeClassDetail(fields: Record<string, unknown>) {
  return sheetClassDetailSchema.parse({
    name: { rus: 'Плут', eng: 'Rogue' },
    url: '/classes/rogue',
    source: { shortName: 'PHB', name: 'Книга игрока' },
    ...fields,
  });
}

describe('особенности разновидности расы', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('повтор из `skills` не заводит выборы и счётчики дважды', async () => {
    const card = {
      name: { rus: 'Эльф (шадар-кай)', eng: 'Shadar-kai' },
      features: OWN_FEATURES,
      // Повтор приходит без номера и с лишним пробелом в названии
      skills: [
        BASE_FEATURE,
        ...OWN_FEATURES.map((feature) => ({
          ...feature,
          id: null,
          name: `${feature.name} `,
        })),
      ],
    };

    vi.stubGlobal('useApi', () => () => Promise.resolve(card));

    const { sources } = await loadRaceSources(
      { name: 'Эльф (шадар-кай)', url: SUBRACE_URL, caption: '' },
      1,
    );

    expect(sources.map((source) => source.name)).toEqual([
      'Эльф (шадар-кай)',
      'Благословение Королевы Воронов',
      'Дополнительный язык',
      'Обострённые чувства',
    ]);

    expect(
      addSources(createEmptySheetDocument(), sources).resources,
    ).toHaveLength(1);
  });
});

describe('заклинательная характеристика класса по справочнику', () => {
  const rogue = makeClassDetail({
    spellAbility: 'INTELLIGENCE',
    spellcasterType: 'NONE',
  });

  const spellsTab = {
    name: 'Заклинания',
    url: '/filters/spells/rogue/arcane_trickster',
    type: 'spells',
    order: 2,
  };

  it('у класса без заклинаний её нет, пока не выбран магический подкласс', () => {
    expect(getClassSpellAbility(rogue, undefined)).toBeNull();
    expect(getClassSpellAbility(rogue, makeClassDetail({}))).toBeNull();

    expect(
      getClassSpellAbility(rogue, makeClassDetail({ tabs: [spellsTab] })),
    ).toBe('INTELLIGENCE');
  });

  it('у заклинателя — характеристика класса, своя у подкласса важнее', () => {
    const bard = makeClassDetail({
      spellAbility: 'CHARISMA',
      spellcasterType: 'FULL',
    });

    expect(getClassSpellAbility(bard, undefined)).toBe('CHARISMA');

    expect(
      getClassSpellAbility(rogue, makeClassDetail({ spellAbility: 'WISDOM' })),
    ).toBe('WISDOM');

    expect(getClassSpellAbility(undefined, undefined)).toBeNull();
  });
});

describe('подсказки поиска в выборе', () => {
  it('смешанный выбор называет только то, что можно взять', () => {
    expect(getMixedSearchHint(['tool'])).not.toContain('ружие');
    expect(getMixedSearchHint(['weapon'])).not.toContain('нструмент');
    expect(getMixedSearchHint(['tool', 'weapon'])).toContain('оружие');
  });

  it('про заклинание говорит только выбор заклинания', () => {
    expect(getChoiceSearchPlaceholder(['spell'])).toContain('заклинания');
    expect(getChoiceSearchPlaceholder(['tool'])).not.toContain('заклинания');
  });
});
