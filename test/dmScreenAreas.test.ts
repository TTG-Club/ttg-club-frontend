import type { DmScreenWindow } from '~dm-screen/model';

import { describe, expect, it } from 'vitest';

import {
  createDmScreenAreaPath,
  DM_SCREEN_AREA_SIZE,
  DM_SCREEN_FIELD,
  dmScreenWindowListSchema,
  getDmScreenAreaFrameStyle,
  getDmScreenAreaLabelStyle,
  getDmScreenAreaMembers,
  getDmScreenDrawnRect,
  isDmScreenArea,
  moveDmScreenArea,
  sortDmScreenAreas,
  toDmScreenAreaRect,
  toDmScreenAreaTitle,
} from '~dm-screen/model';

/**
 * Запись ширмы для проверок.
 * @param id - идентификатор
 * @param rect - место и размер
 * @param patch - остальные поля, если они важны проверке
 */
function createWindow(
  id: string,
  rect: Pick<DmScreenWindow, 'x' | 'y' | 'width' | 'height'>,
  patch: Partial<DmScreenWindow> = {},
): DmScreenWindow {
  return {
    id,
    path: `/spells/${id}`,
    title: id,
    layer: 1,
    isMinimized: false,
    ...rect,
    ...patch,
  };
}

/**
 * Область для проверок.
 * @param id - идентификатор
 * @param rect - место и размер
 */
function createArea(
  id: string,
  rect: Pick<DmScreenWindow, 'x' | 'y' | 'width' | 'height'>,
): DmScreenWindow {
  return createWindow(id, rect, { path: createDmScreenAreaPath(id), layer: 0 });
}

describe('области ширмы', () => {
  const area = createArea('area', { x: 0, y: 0, width: 1000, height: 800 });

  it('отличает область от окна и заметки', () => {
    expect(isDmScreenArea(area)).toBe(true);
    expect(isDmScreenArea({ path: '/spells/fireball' })).toBe(false);
    expect(isDmScreenArea({ path: 'note:1' })).toBe(false);
  });

  it('проходит ту же проверку хранения, что и окна', () => {
    expect(dmScreenWindowListSchema.safeParse([area]).success).toBe(true);
  });

  it('рисует прямоугольник в любую сторону', () => {
    expect(getDmScreenDrawnRect({ x: 300, y: 200 }, { x: 100, y: 50 })).toEqual(
      {
        x: 100,
        y: 50,
        width: 200,
        height: 150,
      },
    );
  });

  it('щелчок без протяжки ставит область обычного размера', () => {
    expect(toDmScreenAreaRect({ x: 40, y: 60, width: 3, height: 0 })).toEqual({
      x: 40,
      y: 60,
      ...DM_SCREEN_AREA_SIZE,
    });
  });

  it('нарисованная область не выходит за край поля', () => {
    const right = DM_SCREEN_FIELD.x + DM_SCREEN_FIELD.width;

    const rect = toDmScreenAreaRect({
      x: right - 100,
      y: 0,
      width: 400,
      height: 300,
    });

    expect(rect.x + rect.width).toBe(right);
  });

  it('берёт с собой окна, чья середина в области', () => {
    const inside = createWindow('inside', {
      x: 100,
      y: 100,
      width: 300,
      height: 300,
    });

    // Вылезло за рамку, но середина ещё внутри
    const peeking = createWindow('peeking', {
      x: 800,
      y: 100,
      width: 300,
      height: 300,
    });

    const outside = createWindow('outside', {
      x: 1200,
      y: 100,
      width: 300,
      height: 300,
    });

    const members = getDmScreenAreaMembers(
      area,
      [inside, peeking, outside],
      [area],
    );

    expect(members.map((member) => member.id)).toEqual(['inside', 'peeking']);
  });

  it('свёрнутые окна едут с областью', () => {
    const rect = { x: 100, y: 100, width: 300, height: 300 };

    const members = getDmScreenAreaMembers(
      area,
      [createWindow('minimized', rect, { isMinimized: true })],
      [area],
    );

    expect(members.map((member) => member.id)).toEqual(['minimized']);
  });

  it('берёт вложенную область только целиком', () => {
    const nested = createArea('nested', {
      x: 100,
      y: 100,
      width: 300,
      height: 300,
    });

    const crossing = createArea('crossing', {
      x: 600,
      y: 100,
      width: 600,
      height: 300,
    });

    const members = getDmScreenAreaMembers(area, [], [area, nested, crossing]);

    expect(members.map((member) => member.id)).toEqual(['nested']);
  });

  it('двигает область и её окна на одно и то же расстояние', () => {
    const member = { id: 'inside', x: 100, y: 100, width: 300, height: 300 };

    expect(moveDmScreenArea(area, [member], { x: 50.4, y: -20 })).toEqual([
      { id: 'area', x: 50, y: -20, width: 1000, height: 800 },
      { id: 'inside', x: 150, y: 80, width: 300, height: 300 },
    ]);
  });

  it('у края поля область останавливается, и окна вместе с ней', () => {
    const edge = createArea('edge', {
      x: DM_SCREEN_FIELD.x + 30,
      y: 0,
      width: 1000,
      height: 800,
    });

    const member = {
      id: 'inside',
      x: edge.x + 100,
      y: 100,
      width: 300,
      height: 300,
    };

    const [movedArea, movedMember] = moveDmScreenArea(edge, [member], {
      x: -500,
      y: 0,
    });

    expect(movedArea?.x).toBe(DM_SCREEN_FIELD.x);
    expect(movedMember?.x).toBe(member.x - 30);
  });

  it('рисует большие области под маленькими', () => {
    const small = createArea('small', { x: 0, y: 0, width: 300, height: 300 });

    expect(
      sortDmScreenAreas([small, area]).map((sortedArea) => sortedArea.id),
    ).toEqual(['area', 'small']);
  });

  it('подпись на отдалённом поле увеличена обратно масштабу', () => {
    expect(getDmScreenAreaLabelStyle(1000, 0.5)).toEqual({
      transform: 'scale(2)',
      maxWidth: '500px',
    });
  });

  it('рамка на отдалённом поле остаётся той же толщины на экране', () => {
    expect(getDmScreenAreaFrameStyle(0.5)).toEqual({ borderWidth: '4px' });
  });

  it('записывает только новое непустое название', () => {
    expect(toDmScreenAreaTitle('  Бой  ', area.title)).toBe('Бой');
    expect(toDmScreenAreaTitle('   ', area.title)).toBeUndefined();
    expect(toDmScreenAreaTitle(area.title, area.title)).toBeUndefined();
  });
});
