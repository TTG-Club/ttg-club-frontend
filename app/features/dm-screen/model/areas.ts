import type { DmScreenWindow } from './schema';
import type { DmScreenPoint, DmScreenRect, DmScreenTile } from './types';

import { sortBy } from 'es-toolkit';

import {
  DM_SCREEN_AREA_BORDER,
  DM_SCREEN_AREA_LABEL_MIN_WIDTH,
  DM_SCREEN_AREA_MIN_DRAW,
  DM_SCREEN_AREA_SIZE,
} from './constants';
import { isDmScreenAreaPath } from './utils';
import { getDmScreenRectCenter, keepDmScreenWindowOnField } from './view';

/**
 * Запись ширмы — область: рамка с подписью, которая собирает окна в группу.
 * @param screenWindow - запись ширмы
 */
export function isDmScreenArea(
  screenWindow: Pick<DmScreenWindow, 'path'>,
): boolean {
  return isDmScreenAreaPath(screenWindow.path);
}

/**
 * Прямоугольник, растянутый между двумя точками: в какую сторону тянули,
 * не важно.
 * @param from - где нажали
 * @param to - где указатель сейчас
 */
export function getDmScreenDrawnRect(
  from: DmScreenPoint,
  to: DmScreenPoint,
): DmScreenRect {
  const left = Math.round(Math.min(from.x, to.x));
  const top = Math.round(Math.min(from.y, to.y));

  return {
    x: left,
    y: top,
    width: Math.round(Math.max(from.x, to.x)) - left,
    height: Math.round(Math.max(from.y, to.y)) - top,
  };
}

/**
 * Место новой области по нарисованному прямоугольнику. Слишком маленький
 * прямоугольник — это щелчок: область встаёт обычного размера от его угла.
 * За край поля область не выходит.
 * @param drawn - что нарисовали на поле
 */
export function toDmScreenAreaRect(drawn: DmScreenRect): DmScreenRect {
  const isClick =
    drawn.width < DM_SCREEN_AREA_MIN_DRAW
    || drawn.height < DM_SCREEN_AREA_MIN_DRAW;

  return keepDmScreenWindowOnField(
    isClick ? { ...drawn, ...DM_SCREEN_AREA_SIZE } : drawn,
  );
}

/**
 * Лежит ли точка внутри прямоугольника.
 * @param point - точка на поле
 * @param rect - прямоугольник на поле
 */
function isPointInside(point: DmScreenPoint, rect: DmScreenRect): boolean {
  return (
    point.x >= rect.x
    && point.x <= rect.x + rect.width
    && point.y >= rect.y
    && point.y <= rect.y + rect.height
  );
}

/**
 * Лежит ли прямоугольник внутри другого целиком.
 * @param nested - что проверяют
 * @param container - в чём оно должно лежать
 */
function isRectInside(nested: DmScreenRect, container: DmScreenRect): boolean {
  return (
    nested.x >= container.x
    && nested.y >= container.y
    && nested.x + nested.width <= container.x + container.width
    && nested.y + nested.height <= container.y + container.height
  );
}

/**
 * Место и размер записи ширмы вместе с её идентификатором.
 * @param screenWindow - окно или область
 */
function toTile(screenWindow: DmScreenTile): DmScreenTile {
  return {
    id: screenWindow.id,
    x: screenWindow.x,
    y: screenWindow.y,
    width: screenWindow.width,
    height: screenWindow.height,
  };
}

/**
 * Что едет вместе с областью. Окно входит в область, если в ней его
 * середина: окно, чуть вылезшее за рамку, всё равно её. Вложенная область —
 * только если лежит внутри целиком.
 * @param area - область, которую двигают
 * @param windows - окна ширмы, свёрнутые тоже: они развернутся там же
 * @param areas - все области ширмы
 */
export function getDmScreenAreaMembers(
  area: DmScreenTile,
  windows: ReadonlyArray<DmScreenWindow>,
  areas: ReadonlyArray<DmScreenWindow>,
): Array<DmScreenTile> {
  return [
    ...windows.filter((screenWindow) =>
      isPointInside(getDmScreenRectCenter(screenWindow), area),
    ),
    ...areas.filter(
      (nestedArea) =>
        nestedArea.id !== area.id && isRectInside(nestedArea, area),
    ),
  ].map(toTile);
}

/**
 * Сдвигает область вместе с её окнами. Область не уходит за край поля, а
 * окна едут ровно на столько же, на сколько она.
 * @param area - область до сдвига
 * @param members - что едет вместе с ней, до сдвига
 * @param delta - на сколько сдвинулся указатель на поле
 * @returns область и её окна на новых местах
 */
export function moveDmScreenArea(
  area: DmScreenTile,
  members: ReadonlyArray<DmScreenTile>,
  delta: DmScreenPoint,
): Array<DmScreenTile> {
  const movedArea = keepDmScreenWindowOnField({
    ...toTile(area),
    x: Math.round(area.x + delta.x),
    y: Math.round(area.y + delta.y),
  });

  const areaShift = { x: movedArea.x - area.x, y: movedArea.y - area.y };

  return [
    { id: area.id, ...movedArea },
    ...members.map((member) => ({
      id: member.id,
      ...keepDmScreenWindowOnField({
        ...member,
        x: member.x + areaShift.x,
        y: member.y + areaShift.y,
      }),
    })),
  ];
}

/**
 * Области в порядке отрисовки: большие ниже, поэтому вложенную область
 * видно и за её подпись можно взяться.
 * @param areas - области ширмы
 */
export function sortDmScreenAreas<Area extends DmScreenRect>(
  areas: ReadonlyArray<Area>,
): Array<Area> {
  return sortBy(areas, [(area) => -(area.width * area.height)]);
}

/**
 * Вид рамки области: на экране она одной толщины, как бы далеко ни было
 * поле.
 * @param zoom - масштаб поля
 */
export function getDmScreenAreaFrameStyle(
  zoom: number,
): Record<'borderWidth', string> {
  return { borderWidth: `${DM_SCREEN_AREA_BORDER / zoom}px` };
}

/**
 * Название области, которое пора записать, по тексту из поля ввода. Пустое
 * или прежнее название записывать незачем.
 * @param draftTitle - что набрано в поле
 * @param currentTitle - как область называется сейчас
 */
export function toDmScreenAreaTitle(
  draftTitle: string,
  currentTitle: string,
): string | undefined {
  const trimmedTitle = draftTitle.trim();

  return trimmedTitle && trimmedTitle !== currentTitle
    ? trimmedTitle
    : undefined;
}

/**
 * Выделяет текст поля ввода целиком: название чаще заменяют, чем
 * дописывают.
 * @param event - поле получило фокус
 */
export function selectDmScreenInputText(event: FocusEvent): void {
  if (event.target instanceof HTMLInputElement) {
    event.target.select();
  }
}

/**
 * Вид подписи области. Поле отдаляют, а подпись остаётся читаемой: она
 * увеличена обратно масштабу и не шире самой области на экране.
 * @param width - ширина области на поле, px
 * @param zoom - масштаб поля
 */
export function getDmScreenAreaLabelStyle(
  width: number,
  zoom: number,
): Record<'transform' | 'maxWidth', string> {
  return {
    transform: `scale(${1 / zoom})`,
    maxWidth: `${Math.max(DM_SCREEN_AREA_LABEL_MIN_WIDTH, width * zoom)}px`,
  };
}
