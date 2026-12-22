import { describe, expect, it } from 'vitest';

import { createEmptySheetDocument } from '~character-sheet/model';
import {
  createPdfSheet,
  getPdfFeatureRows,
} from '~character-sheet/model/pdf/data';

describe('умения расы в PDF', () => {
  it('умения расы идут строками в группе расы с описанием', () => {
    const document = {
      ...createEmptySheetDocument(),
      race: { name: 'Голиаф', url: '/races/goliath' },
    };

    const sheet = createPdfSheet(
      { name: 'Голиаф-воин', document },
      {
        classes: new Map(),
        spells: new Map(),
        items: new Map(),
        raceTraits: [
          {
            id: '7',
            name: 'Выносливость камня',
            description: ['Вы можете сосредоточиться.'],
          },
        ],
      },
    );

    expect(getPdfFeatureRows(sheet)).toEqual([
      {
        name: 'Выносливость камня',
        source: 'Голиаф',
        origin: 'race',
        choice: '',
        description: ['Вы можете сосредоточиться.'],
      },
    ]);
  });
});
