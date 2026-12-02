import type {
  DmScreenLinkStyle,
  DmScreenSide,
  DmScreenView,
  DmScreenWindow,
} from './schema';
import type {
  DmScreenAnchor,
  DmScreenAnchorDot,
  DmScreenCurveEnd,
  DmScreenLink,
  DmScreenLinkEnd,
  DmScreenLinkEndName,
  DmScreenLinkEnds,
  DmScreenLinkLook,
  DmScreenLinkStroke,
  DmScreenPoint,
  DmScreenPointReference,
  DmScreenRect,
  DmScreenTile,
} from './types';

import { minBy } from 'es-toolkit';

import { isDmScreenArea } from './areas';
import {
  DM_SCREEN_ANCHOR_CLASS,
  DM_SCREEN_AREA_LAYER,
  DM_SCREEN_LINK_ARROW,
  DM_SCREEN_LINK_CURVE,
  DM_SCREEN_LINK_DASHES,
  DM_SCREEN_LINK_DEFAULT,
  DM_SCREEN_LINK_HIT_WIDTH,
  DM_SCREEN_LINK_MARK_SELECTOR,
  DM_SCREEN_LINK_NO_ARROW,
  DM_SCREEN_LINK_PATH_PREFIX,
  DM_SCREEN_LINK_PATH_SEPARATOR,
  DM_SCREEN_LINK_RECT,
  DM_SCREEN_LINK_SELECTED_WIDTH,
  DM_SCREEN_LINK_TITLE,
  DM_SCREEN_LINK_WIDTH,
  DM_SCREEN_SIDE_NORMALS,
  DM_SCREEN_SIDES,
} from './constants';
import { dmScreenLinkPartsSchema } from './schema';
import { isDmScreenLinkPath } from './utils';

/**
 * Запись ширмы — соединение: линия между сторонами двух окон или областей.
 * @param screenWindow - запись ширмы
 */
export function isDmScreenLink(
  screenWindow: Pick<DmScreenWindow, 'path'>,
): boolean {
  return isDmScreenLinkPath(screenWindow.path);
}

/**
 * Запись ширмы — окно: запись сайта или заметка, а не область и не
 * соединение.
 * @param screenWindow - запись ширмы
 */
export function isDmScreenCard(
  screenWindow: Pick<DmScreenWindow, 'path'>,
): boolean {
  return !isDmScreenArea(screenWindow) && !isDmScreenLink(screenWindow);
}

/**
 * Путь соединения: в нём записано всё, что о линии нужно знать, — концы,
 * стиль и цвет. Своих полей для этого у записи ширмы нет.
 * @param link - концы, стиль и цвет линии
 */
export function createDmScreenLinkPath(link: Omit<DmScreenLink, 'id'>): string {
  return (
    DM_SCREEN_LINK_PATH_PREFIX
    + [
      link.from.id,
      link.from.side,
      link.to.id,
      link.to.side,
      link.style,
      link.color,
    ].join(DM_SCREEN_LINK_PATH_SEPARATOR)
  );
}

/**
 * Соединение, разобранное из записи ширмы. Запись другого вида или с
 * испорченным путём соединением не считается.
 * @param screenWindow - запись ширмы
 */
export function parseDmScreenLink(
  screenWindow: Pick<DmScreenWindow, 'id' | 'path'>,
): DmScreenLink | undefined {
  if (!isDmScreenLink(screenWindow)) {
    return undefined;
  }

  const linkParts = dmScreenLinkPartsSchema.safeParse(
    screenWindow.path
      .slice(DM_SCREEN_LINK_PATH_PREFIX.length)
      .split(DM_SCREEN_LINK_PATH_SEPARATOR),
  );

  if (!linkParts.success) {
    return undefined;
  }

  const [fromId, fromSide, toId, toSide, style, color] = linkParts.data;

  return {
    id: screenWindow.id,
    from: { id: fromId, side: fromSide },
    to: { id: toId, side: toSide },
    style,
    color,
  };
}

/**
 * Соединения ширмы, разобранные из её записей; испорченные пропускаются.
 * @param screenWindows - записи ширмы
 */
export function parseDmScreenLinks(
  screenWindows: ReadonlyArray<DmScreenWindow>,
): Array<DmScreenLink> {
  return screenWindows.flatMap((screenWindow) => {
    const link = parseDmScreenLink(screenWindow);

    return link ? [link] : [];
  });
}

/**
 * Запись ширмы для нового соединения обычного вида. Места на поле у линии
 * нет — она тянется за своими концами, — но сервер ждёт у записи размер,
 * поэтому он условный.
 * @param id - идентификатор соединения
 * @param from - откуда идёт линия
 * @param to - куда она приходит
 */
export function createDmScreenLinkRecord(
  id: string,
  from: DmScreenLinkEnd,
  to: DmScreenLinkEnd,
): DmScreenWindow {
  return {
    id,
    path: createDmScreenLinkPath({ from, to, ...DM_SCREEN_LINK_DEFAULT }),
    title: DM_SCREEN_LINK_TITLE,
    ...DM_SCREEN_LINK_RECT,
    layer: DM_SCREEN_AREA_LAYER,
    isMinimized: false,
  };
}

/**
 * Одинаковые ли концы линии: та же запись и та же сторона.
 * @param firstEnd - один конец
 * @param secondEnd - другой конец
 */
function isSameLinkEnd(
  firstEnd: DmScreenLinkEnd,
  secondEnd: DmScreenLinkEnd,
): boolean {
  return firstEnd.id === secondEnd.id && firstEnd.side === secondEnd.side;
}

/**
 * Соединяет ли уже какая-то линия эти две стороны — в любую сторону.
 * @param links - соединения ширмы
 * @param from - один конец
 * @param to - другой конец
 */
export function hasDmScreenLink(
  links: ReadonlyArray<DmScreenLink>,
  from: DmScreenLinkEnd,
  to: DmScreenLinkEnd,
): boolean {
  return links.some(
    (link) =>
      (isSameLinkEnd(link.from, from) && isSameLinkEnd(link.to, to))
      || (isSameLinkEnd(link.from, to) && isSameLinkEnd(link.to, from)),
  );
}

/**
 * Записи ширмы без одной из них и без линий, которые к ней шли: линия без
 * конца никуда не ведёт.
 * @param screenWindows - записи ширмы
 * @param id - окно, область или соединение, которое убирают
 */
export function removeDmScreenRecord(
  screenWindows: ReadonlyArray<DmScreenWindow>,
  id: string,
): Array<DmScreenWindow> {
  return screenWindows.filter((screenWindow) => {
    const link = parseDmScreenLink(screenWindow);

    return screenWindow.id !== id && link?.from.id !== id && link?.to.id !== id;
  });
}

/**
 * Точка на середине стороны прямоугольника: к ней крепится линия.
 * @param rect - окно или область на поле
 * @param side - сторона
 */
export function getDmScreenAnchorPoint(
  rect: DmScreenRect,
  side: DmScreenSide,
): DmScreenPoint {
  const normal = DM_SCREEN_SIDE_NORMALS[side];

  return {
    x: rect.x + (rect.width * (normal.x + 1)) / 2,
    y: rect.y + (rect.height * (normal.y + 1)) / 2,
  };
}

/**
 * Точки крепления прямоугольника: по одной на середине каждой стороны.
 * @param tile - окно или область на поле
 */
export function getDmScreenAnchors(tile: DmScreenTile): Array<DmScreenAnchor> {
  return DM_SCREEN_SIDES.map((side) => ({
    id: tile.id,
    side,
    point: getDmScreenAnchorPoint(tile, side),
  }));
}

/**
 * Расстояние между двумя точками.
 * @param firstPoint - одна точка
 * @param secondPoint - другая точка
 */
function getDistance(
  firstPoint: DmScreenPoint,
  secondPoint: DmScreenPoint,
): number {
  return Math.hypot(firstPoint.x - secondPoint.x, firstPoint.y - secondPoint.y);
}

/**
 * Совпадают ли две точки.
 * @param firstPoint - одна точка
 * @param secondPoint - другая точка
 */
function isSamePoint(
  firstPoint: DmScreenPoint,
  secondPoint: DmScreenPoint,
): boolean {
  return firstPoint.x === secondPoint.x && firstPoint.y === secondPoint.y;
}

/**
 * Ближайшая к указателю точка крепления чужой записи, если она не дальше
 * заданного расстояния: на неё линия «садится», когда её отпускают рядом.
 * @param pointer - где указатель
 * @param anchors - точки крепления всех окон и областей
 * @param ownerId - запись, от которой тянут линию: к себе она не крепится
 * @param maxDistance - дальше этого точка не притягивает
 */
export function findDmScreenNearestAnchor(
  pointer: DmScreenPoint,
  anchors: ReadonlyArray<DmScreenAnchor>,
  ownerId: string,
  maxDistance: number,
): DmScreenAnchor | undefined {
  return minBy(
    anchors.filter(
      (anchor) =>
        anchor.id !== ownerId
        && getDistance(anchor.point, pointer) <= maxDistance,
    ),
    (anchor) => getDistance(anchor.point, pointer),
  );
}

/**
 * Точка, через которую кривая выходит из своего конца: линия сначала идёт
 * от стороны наружу и только потом поворачивает к другому концу. Свободный
 * конец никуда не выступает.
 * @param curveEnd - конец линии
 * @param reach - как далеко линия идёт наружу
 */
function getCurveHandle(
  curveEnd: DmScreenCurveEnd,
  reach: number,
): DmScreenPoint {
  if (!curveEnd.side) {
    return curveEnd.point;
  }

  const normal = DM_SCREEN_SIDE_NORMALS[curveEnd.side];

  return {
    x: curveEnd.point.x + normal.x * reach,
    y: curveEnd.point.y + normal.y * reach,
  };
}

/** Точки изгиба кривой: у начала линии и у конца, куда она приходит. */
interface CurveHandles {
  fromHandle: DmScreenPoint;
  toHandle: DmScreenPoint;
}

/**
 * Обе точки изгиба кривой между концами линии.
 * @param from - начало линии
 * @param to - конец, куда она приходит
 */
function getCurveHandles(
  from: DmScreenCurveEnd,
  to: DmScreenCurveEnd,
): CurveHandles {
  const reach = Math.max(
    DM_SCREEN_LINK_CURVE.minReach,
    getDistance(from.point, to.point) * DM_SCREEN_LINK_CURVE.reachRatio,
  );

  return {
    fromHandle: getCurveHandle(from, reach),
    toHandle: getCurveHandle(to, reach),
  };
}

/**
 * Линия соединения как путь SVG: плавная кривая, которая выходит из сторон
 * под прямым углом. Свободный конец (его ещё тянут) просто приходит в точку
 * под указателем.
 * @param from - начало линии
 * @param to - конец, куда она приходит
 */
export function getDmScreenLinkCurve(
  from: DmScreenCurveEnd,
  to: DmScreenCurveEnd,
): string {
  const { fromHandle, toHandle } = getCurveHandles(from, to);

  return `M ${from.point.x} ${from.point.y} C ${fromHandle.x} ${fromHandle.y}, ${toHandle.x} ${toHandle.y}, ${to.point.x} ${to.point.y}`;
}

/**
 * Стрелка на конце, куда линия приходит, как путь SVG: два уса, которые
 * сходятся в точке конца и смотрят туда же, куда в этом месте идёт линия.
 * Если концы линии совпали, направления нет — и стрелки нет.
 * @param from - начало линии
 * @param to - конец, куда она приходит
 * @param size - длина усов на поле
 */
export function getDmScreenLinkArrow(
  from: DmScreenCurveEnd,
  to: DmScreenCurveEnd,
  size: number,
): string {
  const { fromHandle, toHandle } = getCurveHandles(from, to);

  // У свободного конца точка изгиба совпадает с ним самим: тогда линия
  // приходит со стороны изгиба у начала, а то и прямо от начала
  const arrowOrigin = [toHandle, fromHandle, from.point].find(
    (curvePoint) => !isSamePoint(curvePoint, to.point),
  );

  if (!arrowOrigin) {
    return DM_SCREEN_LINK_NO_ARROW;
  }

  const originDistance = getDistance(arrowOrigin, to.point);

  const direction = {
    x: (to.point.x - arrowOrigin.x) / originDistance,
    y: (to.point.y - arrowOrigin.y) / originDistance,
  };

  const backX = to.point.x - direction.x * size;
  const backY = to.point.y - direction.y * size;
  const spread = size * DM_SCREEN_LINK_ARROW.spread;

  return `M ${backX - direction.y * spread} ${backY + direction.x * spread} L ${to.point.x} ${to.point.y} L ${backX + direction.y * spread} ${backY - direction.x * spread}`;
}

/**
 * Обводка линии. Толщина и штрихи заданы в пикселях экрана, поэтому на
 * отдалённом поле линия не истончается.
 * @param style - сплошная, штрихи или точки
 * @param zoom - масштаб поля
 */
export function toDmScreenLinkStroke(
  style: DmScreenLinkStyle,
  zoom: number,
): DmScreenLinkStroke {
  const width = DM_SCREEN_LINK_WIDTH / zoom;

  return {
    width,
    selectedWidth: DM_SCREEN_LINK_SELECTED_WIDTH / zoom,
    arrowSize: DM_SCREEN_LINK_ARROW.size / zoom,
    hitWidth: DM_SCREEN_LINK_HIT_WIDTH / zoom,
    dashes: DM_SCREEN_LINK_DASHES[style]
      .map((dashLength) => dashLength * width)
      .join(' '),
  };
}

/**
 * Запись соединения с другим стилем или цветом: они лежат в её пути.
 * @param link - соединение
 * @param look - новый стиль, новый цвет или оба
 * @returns новый путь записи
 */
export function restyleDmScreenLink(
  link: DmScreenLink,
  look: DmScreenLinkLook,
): string {
  return createDmScreenLinkPath({ ...link, ...look });
}

/**
 * Концы линии на поле по тому, где сейчас стоят окна и области. Если один
 * из концов не на поле (окно свёрнуто), линии нет.
 * @param link - соединение
 * @param tiles - окна и области на поле по идентификаторам
 */
export function resolveDmScreenLinkEnds(
  link: DmScreenLink,
  tiles: ReadonlyMap<string, DmScreenRect>,
): DmScreenLinkEnds | undefined {
  const fromTile = tiles.get(link.from.id);
  const toTile = tiles.get(link.to.id);

  if (!fromTile || !toTile) {
    return undefined;
  }

  return {
    from: {
      point: getDmScreenAnchorPoint(fromTile, link.from.side),
      side: link.from.side,
    },
    to: {
      point: getDmScreenAnchorPoint(toTile, link.to.side),
      side: link.to.side,
    },
  };
}

/**
 * Концы линии, один из которых сейчас переставляют: он стоит не на своей
 * стороне, а под указателем или на точке, к которой притянулся.
 * @param ends - концы линии, как она проведена
 * @param endName - какой конец переставляют
 * @param movedEnd - где этот конец сейчас
 */
export function rerouteDmScreenLinkEnds(
  ends: DmScreenLinkEnds,
  endName: DmScreenLinkEndName,
  movedEnd: DmScreenCurveEnd,
): DmScreenLinkEnds {
  return endName === 'from'
    ? { from: movedEnd, to: ends.to }
    : { from: ends.from, to: movedEnd };
}

/**
 * Запись соединения, один конец которого переставили на другую сторону или
 * другое окно: концы лежат в её пути.
 * @param link - соединение
 * @param endName - какой конец переставили
 * @param anchor - куда он теперь крепится
 * @returns новый путь записи
 */
export function reattachDmScreenLink(
  link: DmScreenLink,
  endName: DmScreenLinkEndName,
  anchor: DmScreenLinkEnd,
): string {
  const movedEnd = { id: anchor.id, side: anchor.side };

  return createDmScreenLinkPath(
    endName === 'from'
      ? { ...link, from: movedEnd }
      : { ...link, to: movedEnd },
  );
}

/**
 * Точка поля на холсте при этом обзоре.
 * @param point - точка на поле
 * @param view - обзор
 */
export function toDmScreenCanvasPoint(
  point: DmScreenPoint,
  view: DmScreenView,
): DmScreenPoint {
  return {
    x: (point.x - view.x) * view.zoom,
    y: (point.y - view.y) * view.zoom,
  };
}

/**
 * Точки крепления, как их рисовать на холсте: где каждая стоит и какая из
 * них подсвечена — та, на которую линия сейчас сядет.
 * @param anchors - точки крепления на поле
 * @param target - точка, к которой линия притянулась
 * @param view - обзор
 */
export function toDmScreenAnchorDots(
  anchors: ReadonlyArray<DmScreenAnchor>,
  target: DmScreenLinkEnd | undefined,
  view: DmScreenView,
): Array<DmScreenAnchorDot> {
  const targetKey = target ? getDmScreenAnchorKey(target) : undefined;

  return anchors.map((anchor) => {
    const anchorKey = getDmScreenAnchorKey(anchor);

    return {
      key: anchorKey,
      anchor,
      style: getDmScreenPointStyle(toDmScreenCanvasPoint(anchor.point, view)),
      stateClass:
        anchorKey === targetKey
          ? DM_SCREEN_ANCHOR_CLASS.target
          : DM_SCREEN_ANCHOR_CLASS.idle,
    };
  });
}

/**
 * Нажали мимо линий и ручек на их концах: такое нажатие снимает выделение.
 * @param target - на что пришлось нажатие
 */
export function isOutsideDmScreenLink(target: EventTarget | null): boolean {
  return !(
    target instanceof Element && target.closest(DM_SCREEN_LINK_MARK_SELECTOR)
  );
}

/**
 * Ключ точки крепления в списке: запись и её сторона.
 * @param anchor - точка крепления
 */
export function getDmScreenAnchorKey(anchor: DmScreenLinkEnd): string {
  return `${anchor.id}:${anchor.side}`;
}

/**
 * Место точки на холсте для привязки `style`.
 * @param point - точка, px
 */
export function getDmScreenPointStyle(
  point: DmScreenPoint,
): Record<'left' | 'top', string> {
  return { left: `${point.x}px`, top: `${point.y}px` };
}

/**
 * Точка окна браузера как опора для всплывающего окна: у неё нет размера,
 * поэтому окно встаёт вплотную к ней.
 * @param point - точка в окне браузера
 */
export function toDmScreenPointReference(
  point: DmScreenPoint,
): DmScreenPointReference {
  return { getBoundingClientRect: () => new DOMRect(point.x, point.y) };
}
