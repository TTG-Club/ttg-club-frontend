import type { ClassStartingEquipmentLine } from '~character/model';

import { describe, expect, it } from 'vitest';

import {
  getBackgroundStartingEquipment,
  getChosenCoins,
  getEquipmentChoiceKey,
  resolveChosenEquipment,
} from '~character-sheet/model';
import {
  backgroundDetailSchema,
  getBackgroundEquipment,
  getStartingEquipmentInlineMarkup,
} from '~character/model';
import {
  backgroundFormSchema,
  createBackgroundForm,
  getBackgroundPayload,
  parseStartingEquipmentText,
  parseWorkshopBackground,
  splitStartingEquipmentList,
} from '~workshop/model';

/** Снаряжение прислужника данными: набор с монетами и выбор из категорий. */
const STRUCTURED: Array<ClassStartingEquipmentLine> = [
  {
    options: [
      {
        items: [
          {
            kind: 'ITEM',
            section: 'ITEM',
            url: '/items/holy-symbol',
            name: 'Священный символ',
            quantity: 1,
            description: null,
            category: null,
          },
          {
            kind: 'ITEM',
            section: null,
            url: null,
            name: 'Палочки благовоний',
            quantity: 5,
            description: null,
            category: null,
          },
        ],
        coins: 15,
      },
    ],
  },
  {
    options: [
      {
        items: [
          {
            kind: 'CHOICE',
            section: null,
            url: null,
            name: 'Музыкальный инструмент',
            quantity: 1,
            description: null,
            category: 'INSTRUMENT',
          },
        ],
        coins: null,
      },
      {
        items: [
          {
            kind: 'ITEM',
            section: null,
            url: null,
            name: 'Молитвенник',
            quantity: 1,
            description: null,
            category: null,
          },
        ],
        coins: null,
      },
    ],
  },
];

/** Перечисление снаряжения прислужника, как его хранит справочник. */
const ACOLYTE_EQUIPMENTS = [
  'молитвенник или молитвенный барабан',
  '5 палочек благовоний',
  '{@item комплект обычной одежды | url:Common_Clothes}',
  'поясной {@item кошель | url:Pouch} с 15 зм.',
];

const BACKGROUND = {
  id: 3,
  name: { rus: 'Прислужник', eng: 'Acolyte' },
  equipments: ['Священный символ'],
  startGold: 15,
  description: ['Описание'],
  startingEquipment: STRUCTURED,
};

describe('стартовое снаряжение предыстории на странице', () => {
  it('карточка разбирает поле, отсутствие — null', () => {
    const detail = backgroundDetailSchema.parse({
      ...BACKGROUND,
      startingEquipment: [...STRUCTURED, { options: [] }],
    });

    expect(detail.startingEquipment).toEqual(STRUCTURED);

    expect(
      backgroundDetailSchema.parse({ ...BACKGROUND, startingEquipment: null })
        .startingEquipment,
    ).toBeNull();
  });

  it('данные выводятся строкой вместо текста, иначе — текст', () => {
    const detail = backgroundDetailSchema.parse(BACKGROUND);

    expect(getBackgroundEquipment(detail)).toEqual([
      '{@link священный символ | url:/items/holy-symbol} и 5 палочки благовоний + 15 зм; '
        + 'а) любой музыкальный инструмент или б) молитвенник',
    ]);

    expect(
      getBackgroundEquipment(
        backgroundDetailSchema.parse({ ...BACKGROUND, startingEquipment: [] }),
      ),
    ).toEqual(['Священный символ']);
  });

  it('пустые строки не выводятся', () => {
    expect(getStartingEquipmentInlineMarkup([])).toEqual([]);
  });
});

describe('стартовое снаряжение предыстории в мастерской', () => {
  it('перечисление делится запятыми вне маркеров', () => {
    expect(
      splitStartingEquipmentList(
        'футляр, {@item кошель, большой | url:pouch}, , зимнее одеяло',
      ),
    ).toEqual([
      'футляр',
      '{@item кошель, большой | url:pouch}',
      'зимнее одеяло',
    ]);
  });

  it('разбор из текста: перечисление одним блоком, «или» — варианты', () => {
    const lines = parseStartingEquipmentText(
      [ACOLYTE_EQUIPMENTS.join(', ')],
      'background',
    );

    expect(lines).toHaveLength(4);

    expect(lines[0]?.options.map((option) => option.items[0]?.name)).toEqual([
      'молитвенник',
      'молитвенный барабан',
    ]);

    expect(lines[1]?.options[0]?.items[0]).toMatchObject({
      kind: 'ITEM',
      url: null,
      quantity: 5,
    });

    expect(lines[3]?.options[0]?.items).toEqual([
      {
        kind: 'ITEM',
        section: 'ITEM',
        url: '/items/Pouch',
        name: 'кошель',
        quantity: 1,
        description: '',
        category: null,
      },
    ]);
  });

  it('у класса текст без списка не разбирается, у предыстории — да', () => {
    expect(parseStartingEquipmentText(['футляр'], 'class')).toEqual([]);

    expect(parseStartingEquipmentText(['футляр'], 'background')).toHaveLength(
      1,
    );
  });

  it('форма и обратно, пустое снаряжение отправляется пустым списком', () => {
    const form = createBackgroundForm(parseWorkshopBackground(BACKGROUND));

    expect(form.startingEquipment[0]?.options[0]?.items[0]?.description).toBe(
      '',
    );

    expect(getBackgroundPayload(form, undefined)).toMatchObject({
      startGold: 15,
      startingEquipment: STRUCTURED,
    });

    expect(
      getBackgroundPayload(createBackgroundForm(), undefined).startingEquipment,
    ).toEqual([]);

    expect(
      createBackgroundForm(
        parseWorkshopBackground({
          ...BACKGROUND,
          startingEquipment: undefined,
        }),
      ).startingEquipment,
    ).toEqual([]);
  });

  it('проверка формы: вариант без позиций и монет — ошибка', () => {
    const form = createBackgroundForm(parseWorkshopBackground(BACKGROUND));

    expect(backgroundFormSchema.safeParse(form).success).toBe(true);

    const result = backgroundFormSchema.safeParse({
      ...form,
      startingEquipment: [{ options: [{ items: [], coins: null }] }],
    });

    expect(result.success).toBe(false);

    expect(result.error?.issues[0]?.path).toEqual([
      'startingEquipment',
      0,
      'options',
      0,
      'items',
    ]);
  });
});

describe('стартовое снаряжение предыстории в мастере листа', () => {
  it('данные важнее текста, без данных — разбор текста', () => {
    const fromData = getBackgroundStartingEquipment(
      STRUCTURED,
      ACOLYTE_EQUIPMENTS,
    );

    expect(fromData).toHaveLength(2);
    expect(fromData[0]?.options[0]?.coins).toBe(15);

    expect(fromData[1]?.options.map((option) => option.label)).toEqual([
      'любой музыкальный инструмент',
      'молитвенник',
    ]);

    expect(
      getBackgroundStartingEquipment(null, ACOLYTE_EQUIPMENTS),
    ).toHaveLength(4);

    expect(getBackgroundStartingEquipment([], [])).toEqual([]);
  });

  it('выбор из категории и монеты выбранных вариантов', () => {
    const lines = getBackgroundStartingEquipment(STRUCTURED, []);
    const choices = [0, 0];

    const chosen = resolveChosenEquipment(lines, choices, {
      [getEquipmentChoiceKey(1, 0, 0)]: {
        name: 'Лютня',
        url: '/items/lute',
        caption: '',
      },
    });

    expect(chosen.map((item) => [item.name, item.url, item.quantity])).toEqual([
      ['Священный символ', '/items/holy-symbol', 1],
      ['Палочки благовоний', null, 5],
      ['Лютня', '/items/lute', 1],
    ]);

    expect(getChosenCoins(lines, choices)).toBe(15);
    expect(getChosenCoins(lines, [0, 1])).toBe(15);
  });
});
