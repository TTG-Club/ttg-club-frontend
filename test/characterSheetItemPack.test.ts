import { describe, expect, it, vi } from 'vitest';

import { loadCatalogItem, loadMagicItem } from '~character-sheet/model';

/** Записи снаряжения в том виде, в каком их отдаёт справочник. */
const ENTRIES: Record<string, unknown> = {
  '/items/crossbow_bolt': {
    name: { rus: 'Арбалетные болты', eng: 'Crossbow Bolt' },
    weight: 1.5,
    price: '1.0 зм',
    description: ['{@b Количество:} 20 штук'],
  },
  '/items/bullet': {
    name: { rus: 'Пули', eng: 'Bullet' },
    weight: 2,
    price: '3.0 зм',
    description: ['10 штук'],
  },
  '/items/caltrop': {
    name: { rus: 'Калтропы', eng: 'Caltrop' },
    weight: 2,
    price: '1.0 зм',
    description: ['В сумке 20 штук калтропов, рассыпать их можно действием.'],
  },
  '/items/magic/moon-touched_sword': {
    name: { rus: 'Осенённый луной меч', eng: 'Moon-touched Sword' },
    typeRaw: 'MELE_WEAPON',
    price: { dmg: '75', xge: '20' },
    cost: { dmg: 'от 50 до 100 зм.', xge: '(1к6 + 1) * 10' },
    description: ['В темноте обнажённое лезвие этого меча излучает свет.'],
    special: ['любой меч'],
    consumed: false,
  },
};

vi.stubGlobal('useApi', () => (path: string) => {
  const key = Object.keys(ENTRIES).find((url) => path.endsWith(url));

  return key
    ? Promise.resolve(ENTRIES[key])
    : Promise.reject(new Error('Нет записи'));
});

/**
 * Предмет справочника по адресу.
 * @param url - адрес записи
 */
function loadItem(url: string) {
  return loadCatalogItem('item', { name: '', url, caption: '' });
}

describe('предмет, описанный упаковкой', () => {
  it('весит поштучно и приходит целой упаковкой', async () => {
    expect(await loadItem('/items/crossbow_bolt')).toMatchObject({
      quantity: 20,
      weight: 0.075,
      cost: '1.0 зм за 20 шт.',
    });

    expect(await loadItem('/items/bullet')).toMatchObject({
      quantity: 10,
      weight: 0.2,
    });
  });

  it('не делит вес, если число штук упомянуто в тексте', async () => {
    expect(await loadItem('/items/caltrop')).toMatchObject({
      quantity: 1,
      weight: 2,
      cost: '1.0 зм',
    });
  });
});

describe('магический предмет с ценой DMG и XGE', () => {
  it('добавляется на лист без случайной цены', async () => {
    const item = await loadMagicItem({
      name: '',
      url: '/items/magic/moon-touched_sword',
      caption: '',
    });

    expect(item).toMatchObject({
      name: 'Осенённый луной меч',
      quantity: 1,
      cost: '',
    });

    expect(item.weapon).not.toBeNull();
  });
});
