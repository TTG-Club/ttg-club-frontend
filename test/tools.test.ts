import type { AbilityCalcShare } from '~tools/ability-calc/model';

import { describe, expect, it } from 'vitest';

import {
  buildScoresQuery,
  buildSettingsQuery,
  parseAbilityQuery,
} from '~tools/ability-calc/model';
import {
  ABILITY_SETTINGS_DEFAULT,
  assignUnique,
  buildAbilityRows,
  buildAssignedScores,
  buildEncounterRequest,
  buildNameRaceGroups,
  buildNamesRequest,
  buildRaceBonuses,
  clampPointBuyScores,
  formatLootPrice,
  getDefaultSources,
  getLootCountLabel,
  getNameSharedHint,
  getPointBuyItems,
  getPointBuySpent,
  getPointsWord,
  getRaceBonusSlots,
  getRollKeys,
  getRollValues,
  getTavernRequest,
  getTavernTags,
  getTraderPrice,
  getTreasuryCoins,
  groupLoot,
  isSplitBonus,
  normalizeToolCount,
  parseLootPrice,
  parseTavernVisitors,
  patchTavern,
  resolveRaceChoice,
  resolveTavernSettings,
  toggleRequired,
} from '~tools/model';

describe('normalizeToolCount', () => {
  it('держит количество в пределах, которые принимает бэкенд', () => {
    expect(normalizeToolCount(undefined)).toBe(1);
    expect(normalizeToolCount(0)).toBe(1);
    expect(normalizeToolCount(5.7)).toBe(5);
    expect(normalizeToolCount(500)).toBe(99);
  });
});

describe('toggleRequired', () => {
  it('добавляет и снимает книгу, но последнюю оставляет', () => {
    expect(toggleRequired(['PHB'], 'TCE')).toEqual(['PHB', 'TCE']);
    expect(toggleRequired(['PHB', 'TCE'], 'PHB')).toEqual(['TCE']);
    expect(toggleRequired(['PHB'], 'PHB')).toEqual(['PHB']);
  });
});

describe('getDefaultSources', () => {
  it('выбирает PHB, а без неё первую книгу', () => {
    expect(getDefaultSources(['TCE', 'PHB'], 'PHB')).toEqual(['PHB']);
    expect(getDefaultSources(['TCE'], 'PHB')).toEqual(['TCE']);
    expect(getDefaultSources([], 'PHB')).toEqual([]);
  });
});

describe('buildEncounterRequest', () => {
  it('не шлёт пустые поля, чтобы бэкенд выбрал их сам', () => {
    expect(buildEncounterRequest(undefined, undefined)).toEqual({});

    expect(buildEncounterRequest(2, 'FOREST')).toEqual({
      level: 2,
      environment: 'FOREST',
    });
  });
});

describe('buildNameRaceGroups', () => {
  it('ставит расы без подрас первой группой, а подрасы — под своей расой', () => {
    expect(
      buildNameRaceGroups([
        { id: 1, name: 'Эльф', parentId: null, available: false },
        { id: 2, name: 'Лесной эльф', parentId: 1, available: true },
        { id: 3, name: 'Высший эльф', parentId: 1, available: true },
        { id: 4, name: 'Человек', parentId: null, available: true },
        { id: 5, name: 'Дварф', parentId: null, available: true },
        { id: 6, name: 'Горный дварф', parentId: 5, available: true },
      ]),
    ).toEqual([
      [{ label: 'Человек', value: 4 }],
      [
        { label: 'Дварф', value: 5 },
        { label: 'Горный дварф', value: 6, class: 'ps-6' },
      ],
      [
        { label: 'Эльф', type: 'label' },
        { label: 'Высший эльф', value: 3 },
        { label: 'Лесной эльф', value: 2 },
      ],
    ]);
  });
});

describe('buildNamesRequest', () => {
  it('для одного персонажа просит одно имя, без рас — любую расу', () => {
    expect(
      buildNamesRequest({
        type: 'SINGLE',
        components: ['NAME'],
        count: 10,
        raceIds: [],
        sexes: ['MALE'],
      }),
    ).toEqual({
      type: 'SINGLE',
      components: ['NAME'],
      count: 1,
      raceIds: null,
      sexes: ['MALE'],
    });

    expect(
      buildNamesRequest({
        type: 'FAMILY',
        components: ['NAME'],
        count: 4,
        raceIds: [2],
        sexes: ['MALE', 'FEMALE'],
      }).count,
    ).toBe(4);
  });
});

describe('getNameSharedHint', () => {
  it('подсказывает только для семьи, клана и дома', () => {
    expect(getNameSharedHint('GROUP')).toBeUndefined();
    expect(getNameSharedHint('CLAN')).toContain('клан');
  });
});

function lootItem(rus: string, price?: number) {
  return {
    name: { rus, eng: rus },
    price,
  };
}

describe('groupLoot', () => {
  const items = [
    lootItem('Зелье', 50),
    lootItem('Свиток', 100),
    lootItem('Зелье', 75),
    lootItem('Зелье', 50),
  ];

  const getPrice = (item: { price?: number }) => item.price;

  it('без группировки оставляет каждый предмет отдельно', () => {
    expect(
      groupLoot(items, getPrice, { isGrouped: false, isMaxPrice: false }),
    ).toHaveLength(4);
  });

  it('сливает одинаковые и берёт среднюю из разных цен', () => {
    const [potion, scroll] = groupLoot(items, getPrice, {
      isGrouped: true,
      isMaxPrice: false,
    });

    expect(potion).toMatchObject({ count: 3, price: 63 });
    expect(scroll).toMatchObject({ count: 1, price: 100 });
  });

  it('с максимальной ценой берёт наибольшую', () => {
    const [potion] = groupLoot(items, getPrice, {
      isGrouped: true,
      isMaxPrice: true,
    });

    expect(potion?.price).toBe(75);
  });

  it('без цен оставляет группу без цены', () => {
    const [potion] = groupLoot([lootItem('Зелье')], getPrice, {
      isGrouped: true,
      isMaxPrice: false,
    });

    expect(potion?.price).toBeUndefined();
  });
});

describe('parseLootPrice', () => {
  it('читает цену строкой и пропускает пустую', () => {
    expect(parseLootPrice('1500')).toBe(1500);
    expect(parseLootPrice(null)).toBeUndefined();
    expect(parseLootPrice('')).toBeUndefined();
    expect(parseLootPrice('(100) / 2')).toBeUndefined();
  });
});

describe('getTraderPrice', () => {
  it('берёт цену выбранной книги', () => {
    const item = {
      name: { rus: 'Зелье', eng: 'Potion' },
      url: '/items/magic/potion',
      rarity: { type: 'common', name: 'обычный' },
      price: { dmg: '40', xge: '60' },
    };

    expect(getTraderPrice(item, 'XGE')).toBe(60);
    expect(getTraderPrice(item, undefined)).toBeUndefined();
  });
});

describe('formatLootPrice и getLootCountLabel', () => {
  it('пишут цену с разрядами и количество только для группы', () => {
    expect(formatLootPrice(12500)).toBe('12\u00A0500 зм');
    expect(getLootCountLabel(1)).toBeUndefined();
    expect(getLootCountLabel(3)).toBe('×3');
  });
});

describe('getTreasuryCoins', () => {
  it('ставит ноль на месте отсутствующих монет', () => {
    expect(
      getTreasuryCoins({ gold: 12, copper: null }).map((coin) => coin.value),
    ).toEqual([0, 0, 0, 12, 0]);
  });
});

describe('assignUnique', () => {
  it('ставит выбор в ячейку и снимает его с другой', () => {
    expect(assignUnique(['A', undefined, 'B'], 1, 'A')).toEqual([
      undefined,
      'A',
      'B',
    ]);

    expect(assignUnique(['A', 'B'], 0, undefined)).toEqual([undefined, 'B']);
  });
});

describe('buildAssignedScores', () => {
  it('берёт только назначенные значения', () => {
    expect(
      buildAssignedScores(
        [15, 14, undefined],
        ['WISDOM', undefined, 'CHARISMA'],
      ),
    ).toEqual({ WISDOM: 15 });
  });
});

describe('«покупка» значений', () => {
  const scores = {
    STRENGTH: 15,
    DEXTERITY: 15,
    CONSTITUTION: 15,
    INTELLIGENCE: 8,
    WISDOM: 8,
    CHARISMA: 8,
  };

  it('считает потраченные очки', () => {
    expect(getPointBuySpent(scores)).toBe(27);
  });

  it('подписывает разницу и отключает недоступное', () => {
    const items = getPointBuyItems(scores, 'WISDOM');

    expect(items[0]).toEqual({ label: '8', value: 8, disabled: false });
    expect(items[1]).toMatchObject({ label: '9 (+1 очко)', disabled: true });

    expect(getPointBuyItems(scores, 'STRENGTH')[0]?.label).toBe('8 (−9 очков)');
  });

  it('предлагает значения в границах из настроек', () => {
    const settings = { points: 40, min: 7, max: 17 };
    const items = getPointBuyItems({ STRENGTH: 8 }, 'STRENGTH', settings);

    expect(items.map((item) => item.value)).toEqual([
      7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17,
    ]);

    expect(items[0]?.label).toBe('7 (−1 очко)');
    expect(items.at(-1)?.label).toBe('17 (+15 очков)');
  });

  it('разрешает понизить значение при перерасходе очков', () => {
    const settings = { points: 10, min: 8, max: 15 };
    const items = getPointBuyItems(scores, 'STRENGTH', settings);

    expect(items.every((item) => !item.disabled)).toBe(true);

    expect(
      getPointBuyItems(scores, 'WISDOM', settings)
        .filter((item) => !item.disabled)
        .map((item) => item.value),
    ).toEqual([8]);
  });

  it('держит значения в новых границах', () => {
    expect(
      clampPointBuyScores({ STRENGTH: 15 }, { points: 27, min: 10, max: 13 }),
    ).toMatchObject({ STRENGTH: 13, WISDOM: 10 });
  });

  it('склоняет «очко»', () => {
    expect(getPointsWord(1)).toBe('очко');
    expect(getPointsWord(3)).toBe('очка');
    expect(getPointsWord(7)).toBe('очков');
  });
});

describe('бонусы расы', () => {
  const human = [
    { key: 'CHARISMA', name: 'Харизма', value: 2 },
    { key: 'ONE', name: 'к одной', value: 1 },
    { key: 'CHOICE', name: 'к другой', value: 1 },
  ];

  const tasha = [{ key: 'CHOICE_DOUBLE', name: '+2 и +1', value: 0 }];

  it('раскладывает бонусы на выбор по ячейкам', () => {
    expect(getRaceBonusSlots(human, undefined)).toEqual([1, 1]);

    expect(
      getRaceBonusSlots(
        [{ key: 'CHOICE_UNIQUE', name: 'к 2 другим', value: 1 }],
        undefined,
      ),
    ).toEqual([1, 1]);

    expect(isSplitBonus(tasha)).toBe(true);
    expect(getRaceBonusSlots(tasha, 'FOR_TWO')).toEqual([2, 1]);
    expect(getRaceBonusSlots(tasha, 'FOR_THREE')).toEqual([1, 1, 1]);
  });

  it('складывает заданные и выбранные бонусы', () => {
    expect(buildRaceBonuses(human, [1, 1], ['CHARISMA', 'WISDOM'])).toEqual({
      CHARISMA: 3,
      WISDOM: 1,
    });
  });
});

describe('броски по порядку', () => {
  const rolls = [9, 16, 12, 14, 8, 11];

  it('сортирует броски, если порядок не важен', () => {
    expect(getRollValues(rolls, false)).toEqual([16, 14, 12, 11, 9, 8]);
    expect(getRollKeys(['WISDOM'], false)).toEqual(['WISDOM']);
  });

  it('отдаёт броски характеристикам в порядке следования', () => {
    expect(
      buildAssignedScores(
        getRollValues(rolls, true),
        getRollKeys(['WISDOM'], true),
      ),
    ).toEqual({
      STRENGTH: 9,
      DEXTERITY: 16,
      CONSTITUTION: 12,
      INTELLIGENCE: 14,
      WISDOM: 8,
      CHARISMA: 11,
    });
  });
});

describe('resolveRaceChoice', () => {
  const races = [
    {
      name: { rus: 'Эльф', eng: 'Elf' },
      url: '/races/elf',
      abilities: [{ key: 'DEXTERITY', name: 'Ловкость', value: 2 }],
      subraces: [
        {
          name: { rus: 'Высший', eng: 'High' },
          url: '/races/elf/high',
          abilities: [
            { key: 'DEXTERITY', name: 'Ловкость', value: 2 },
            { key: 'INTELLIGENCE', name: 'Интеллект', value: 1 },
          ],
        },
      ],
    },
    {
      name: { rus: 'Своё происхождение', eng: 'Custom' },
      url: '/races/custom',
      abilities: [{ key: 'CHOICE_DOUBLE', name: '+2 и +1', value: 0 }],
    },
  ];

  it('берёт бонусы подрасы, а после отмены — расы', () => {
    const choice = { raceUrl: '/races/elf', keys: [] };

    expect(
      resolveRaceChoice(races, { ...choice, subraceUrl: '/races/elf/high' })
        .bonuses,
    ).toEqual({ DEXTERITY: 2, INTELLIGENCE: 1 });

    expect(resolveRaceChoice(races, choice).bonuses).toEqual({ DEXTERITY: 2 });
  });

  it('без расы бонусов и ячеек нет', () => {
    expect(resolveRaceChoice(races, { keys: ['WISDOM'] })).toMatchObject({
      slots: [],
      bonuses: {},
    });
  });

  it('распределяет набор, начиная с «+2 и +1»', () => {
    expect(
      resolveRaceChoice(races, {
        raceUrl: '/races/custom',
        keys: ['WISDOM', 'CHARISMA'],
      }),
    ).toMatchObject({
      split: 'FOR_TWO',
      bonuses: { WISDOM: 2, CHARISMA: 1 },
    });
  });
});

describe('ссылки калькулятора характеристик', () => {
  const empty = parseAbilityQuery({});

  const settings = {
    pointBuy: { points: 30, min: 7, max: 16 },
    standard: [16, 14, 13, 12, 10, 9],
    isRollOrder: true,
  };

  /** Открывает собранную ссылку. */
  const reopen = (share: AbilityCalcShare) =>
    parseAbilityQuery(buildScoresQuery(share));

  it('без параметров открывает обычные настройки', () => {
    expect(empty.settings).toEqual(ABILITY_SETTINGS_DEFAULT);
    expect(empty.state.method).toBe('random');
    expect(buildSettingsQuery(empty.settings)).toEqual({});
  });

  it('передаёт настройки без характеристик', () => {
    const query = buildSettingsQuery(settings);

    expect(query).toEqual({
      points: '30',
      min: '7',
      max: '16',
      array: '16,14,13,12,10,9',
      order: '1',
    });

    expect(parseAbilityQuery(query).settings).toEqual(settings);
  });

  it('передаёт «покупку» вместе с границами и расой', () => {
    const share: AbilityCalcShare = {
      settings,
      state: {
        ...empty.state,
        method: 'pointBuy',
        race: {
          raceUrl: '/races/custom',
          split: 'FOR_THREE',
          keys: [
            'WISDOM',
            undefined,
            'STRENGTH',
            undefined,
            undefined,
            undefined,
          ],
        },
        pointBuy: {
          STRENGTH: 16,
          DEXTERITY: 7,
          CONSTITUTION: 12,
          INTELLIGENCE: 8,
          WISDOM: 8,
          CHARISMA: 8,
        },
      },
    };

    expect(reopen(share)).toEqual(share);
  });

  it('передаёт броски и стандартный набор с распределением', () => {
    const random: AbilityCalcShare = {
      settings: empty.settings,
      state: {
        ...empty.state,
        rolls: [9, 16, 12, 14, 8, 11],
        randomKeys: [
          'DEXTERITY',
          'WISDOM',
          undefined,
          undefined,
          undefined,
          'STRENGTH',
        ],
      },
    };

    const standard: AbilityCalcShare = {
      settings: empty.settings,
      state: {
        ...empty.state,
        method: 'standard',
        standardKeys: random.state.randomKeys,
      },
    };

    expect(reopen(random)).toEqual(random);
    expect(reopen(standard)).toEqual(standard);
  });

  it('отбрасывает неверные параметры', () => {
    const { settings: parsed, state } = parseAbilityQuery({
      points: '-5',
      min: '16',
      max: '10',
      array: '15,14,99,12,10,8',
      order: '',
      method: 'magic',
      rolls: '18,18,18',
      keys: 'str,str,luck',
      split: null,
    });

    expect(parsed).toEqual(ABILITY_SETTINGS_DEFAULT);
    expect(state.method).toBe('random');
    expect(state.rolls.every((value) => value === undefined)).toBe(true);

    expect(state.randomKeys).toEqual([
      'STRENGTH',
      undefined,
      undefined,
      undefined,
      undefined,
      undefined,
    ]);

    expect(state.race.split).toBeUndefined();
  });
});

describe('buildAbilityRows', () => {
  it('считает итог и модификатор только при значении', () => {
    const rows = buildAbilityRows(
      { STRENGTH: 15 },
      { STRENGTH: 2, DEXTERITY: 1 },
    );

    expect(rows[0]).toMatchObject({ total: 17, modifier: '+3' });
    expect(rows[1]?.bonus).toBe(1);
    expect(rows[1]?.total).toBeUndefined();
  });
});

describe('tavern', () => {
  const base = {
    type: 'INN',
    habitat: 'FOREST',
    serviceLevel: 'CHEAP',
    visitors: 3,
  } as const;

  const tavern = {
    ...base,
    name: 'Пьяный дракон',
    menu: '',
    atmosphere: '',
    rumors: '',
    event: '',
    tables: '',
    bartender: '',
  };

  it('оставляет выбранные настройки и дополняет пустые', () => {
    const settings = resolveTavernSettings({ type: 'CAFE' });

    expect(settings.type).toBe('CAFE');
    expect(settings.habitat).toBeTypeOf('string');
    expect(settings.serviceLevel).toBeTypeOf('string');
  });

  it('читает заполненность зала из атмосферы', () => {
    expect(
      parseTavernVisitors('<div data-visitors="4"><h5>Шумно</h5></div>'),
    ).toBe(4);

    expect(parseTavernVisitors('<div>Тихо</div>')).toBe(0);
  });

  it('собирает запрос части по настройкам', () => {
    expect(getTavernRequest('atmosphere', base)).toEqual({
      path: 'atmosphere/',
      query: {},
    });

    expect(getTavernRequest('tables', base)).toEqual({
      path: 'tables',
      query: {
        tavernaType: 'INN',
        atmosphereVisitors: 3,
        serviceLevel: 'CHEAP',
        habitat: 'FOREST',
      },
    });
  });

  it('меняет часть, а с атмосферой и заполненность зала', () => {
    expect(patchTavern(tavern, 'menu', '<p>Эль</p>').menu).toBe('<p>Эль</p>');

    const patched = patchTavern(
      tavern,
      'atmosphere',
      '<div data-visitors="5"></div>',
    );

    expect(patched.visitors).toBe(5);
    expect(tavern.visitors).toBe(3);
  });

  it('подписывает тип, территорию и уровень', () => {
    expect(getTavernTags(base)).toEqual([
      'Постоялый двор / таверна',
      'Лес',
      'Дешёвое',
    ]);
  });
});
