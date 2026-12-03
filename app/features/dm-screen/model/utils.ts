import type { DmScreenSnapPickerPosition, DmScreenWindow } from './schema';
import type {
  DmScreenAxisTile,
  DmScreenDivider,
  DmScreenGrid,
  DmScreenPoint,
  DmScreenRect,
  DmScreenRequest,
  DmScreenResizeEdges,
  DmScreenResizeLimits,
  DmScreenSection,
  DmScreenSize,
  DmScreenSnapLayout,
  DmScreenSnapTarget,
  DmScreenSnapZone,
  DmScreenSpan,
  DmScreenTile,
} from './types';

import { range, sortBy, uniq } from 'es-toolkit';

import {
  DM_SCREEN_AREA_PATH_PREFIX,
  DM_SCREEN_CASCADE_LENGTH,
  DM_SCREEN_CASCADE_STEP,
  DM_SCREEN_CLICK_OFFSET,
  DM_SCREEN_CONTROL_SELECTOR,
  DM_SCREEN_DIVIDER_TOLERANCE,
  DM_SCREEN_EDITABLE_SELECTOR,
  DM_SCREEN_GRID_GAP,
  DM_SCREEN_ICON,
  DM_SCREEN_LINK_PATH_PREFIX,
  DM_SCREEN_NOTE_PATH_PREFIX,
  DM_SCREEN_PATH,
  DM_SCREEN_SECTIONS,
  DM_SCREEN_SNAP_DISTANCE,
  DM_SCREEN_SNAP_EDGE_DISTANCE,
  DM_SCREEN_SNAP_HALVES,
  DM_SCREEN_SNAP_PICKER_DISTANCE,
  DM_SCREEN_SNAP_PICKER_OFFSET,
  DM_SCREEN_SNAP_PICKER_POSITION,
  DM_SCREEN_TEXT,
  DM_SCREEN_WINDOW_MARGIN,
  DM_SCREEN_WINDOW_MIN_SIZE,
  DM_SCREEN_WINDOW_SIZE,
} from './constants';

/** Конец адреса: строка запроса и якорь. */
const PATH_TAIL_PATTERN = /[?#].*$/;

/**
 * Свободное место холста: видимая часть поля без отступов по краям.
 * @param board - видимая часть поля
 */
export function getDmScreenArea(board: DmScreenRect): DmScreenRect {
  return {
    x: board.x + DM_SCREEN_WINDOW_MARGIN,
    y: board.y + DM_SCREEN_WINDOW_MARGIN,
    width: board.width - DM_SCREEN_WINDOW_MARGIN * 2,
    height: board.height - DM_SCREEN_WINDOW_MARGIN * 2,
  };
}

/**
 * Самый верхний слой среди окон.
 * @param windows - окна ширмы
 */
export function getDmScreenTopLayer(
  windows: ReadonlyArray<DmScreenWindow>,
): number {
  return windows.reduce(
    (top, screenWindow) => Math.max(top, screenWindow.layer),
    0,
  );
}

/**
 * Добавляет запись окном в список окон ширмы. Уже добавленная запись не
 * дублируется: её окно разворачивается и встаёт сверху.
 * @param windows - окна ширмы
 * @param request - запись, название и точка клика на поле
 * @param board - видимая часть поля
 * @param id - идентификатор нового окна
 * @returns новые окна, окно записи и появилось ли оно только что
 */
export function appendDmScreenWindow(
  windows: ReadonlyArray<DmScreenWindow>,
  request: DmScreenRequest,
  board: DmScreenRect,
  id: string,
): { windows: Array<DmScreenWindow>; windowId: string; isAdded: boolean } {
  const layer = getDmScreenTopLayer(windows) + 1;

  const existing = windows.find(
    (screenWindow) => screenWindow.path === request.path,
  );

  if (existing) {
    return {
      windows: windows.map((screenWindow) =>
        screenWindow.id === existing.id
          ? { ...screenWindow, isMinimized: false, layer }
          : screenWindow,
      ),
      windowId: existing.id,
      isAdded: false,
    };
  }

  const size = fitDmScreenWindowSize(board);

  const position = placeDmScreenWindow(
    board,
    size,
    request.origin,
    // Области и соединения окнами не считаются: лесенку они не сдвигают
    windows.filter(
      (screenWindow) =>
        !screenWindow.isMinimized
        && !isDmScreenAreaPath(screenWindow.path)
        && !isDmScreenLinkPath(screenWindow.path),
    ).length,
  );

  return {
    windows: [
      ...windows,
      {
        id,
        path: request.path,
        title: request.title,
        ...position,
        ...size,
        layer,
        isMinimized: false,
      },
    ],
    windowId: id,
    isAdded: true,
  };
}

/**
 * Ограничивает число отрезком; если отрезок пуст (окно больше холста),
 * отдаёт его начало.
 * @param value - число
 * @param min - начало отрезка
 * @param max - конец отрезка
 */
function clampToRange(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}

/**
 * Адрес записи без строки запроса и якоря.
 * @param path - адрес записи на сайте
 */
export function getDmScreenPathname(path: string): string {
  return path.replace(PATH_TAIL_PATTERN, '');
}

/**
 * Раздел записи по её адресу: самый длинный подходящий адрес раздела, чтобы
 * `/items/magic/x` достался магическим предметам, а не предметам. Сам адрес
 * раздела — не запись.
 * @param path - адрес записи на сайте
 */
export function resolveDmScreenSection(
  path: string,
): DmScreenSection | undefined {
  const pathname = getDmScreenPathname(path);

  const matches = DM_SCREEN_SECTIONS.filter((section) =>
    pathname.startsWith(`${section.path}/`),
  );

  return matches.reduce<DmScreenSection | undefined>(
    (longest, section) =>
      !longest || section.path.length > longest.path.length ? section : longest,
    undefined,
  );
}

/**
 * Начало адреса записи без вложенных страниц: `/classes/fighter` у
 * `/classes/fighter/champion`. Вкладки класса и подрасы — та же запись.
 * @param path - адрес записи на сайте
 */
export function getDmScreenEntryRoot(path: string): string | undefined {
  const section = resolveDmScreenSection(path);

  if (!section) {
    return undefined;
  }

  const [slug] = getDmScreenPathname(path)
    .slice(section.path.length + 1)
    .split('/');

  return slug ? `${section.path}/${slug}` : undefined;
}

/**
 * Можно ли добавить запись с этим адресом в ширму.
 * @param path - адрес записи на сайте
 */
export function isDmScreenPath(path: string): boolean {
  return resolveDmScreenSection(path) !== undefined;
}

/**
 * Размер нового окна: обычный, но не больше свободного места холста и не
 * меньше наименьшего окна.
 * @param board - видимая часть поля
 */
export function fitDmScreenWindowSize(board: DmScreenRect): DmScreenSize {
  const area = getDmScreenArea(board);

  return {
    width: Math.max(
      DM_SCREEN_WINDOW_MIN_SIZE.width,
      Math.min(DM_SCREEN_WINDOW_SIZE.width, area.width),
    ),
    height: Math.max(
      DM_SCREEN_WINDOW_MIN_SIZE.height,
      Math.min(DM_SCREEN_WINDOW_SIZE.height, area.height),
    ),
  };
}

/**
 * Место нового окна: рядом с точкой клика, а без неё — лесенкой от центра
 * холста. Окно целиком остаётся на видимой части поля.
 * @param board - видимая часть поля
 * @param size - размер окна
 * @param origin - точка клика на поле
 * @param index - сколько окон уже открыто
 */
export function placeDmScreenWindow(
  board: DmScreenRect,
  size: DmScreenSize,
  origin: DmScreenPoint | undefined,
  index: number,
): DmScreenPoint {
  const area = getDmScreenArea(board);
  const cascade = (index % DM_SCREEN_CASCADE_LENGTH) * DM_SCREEN_CASCADE_STEP;

  const preferred = origin
    ? {
        x: origin.x + DM_SCREEN_CLICK_OFFSET,
        y: origin.y + DM_SCREEN_CLICK_OFFSET,
      }
    : {
        x: area.x + (area.width - size.width) / 2 + cascade,
        y: area.y + (area.height - size.height) / 2 + cascade,
      };

  return {
    x: Math.round(
      clampToRange(preferred.x, area.x, area.x + area.width - size.width),
    ),
    y: Math.round(
      clampToRange(preferred.y, area.y, area.y + area.height - size.height),
    ),
  };
}

/**
 * Число колонок для сетки окон. Сначала — варианты, где клетка не меньше
 * минимального окна: из них берутся самые крупные клетки в долях обычного
 * окна (по меньшей доле, чтобы клетки не вытягивались в полосы). Если окон
 * так много, что такого варианта нет, берётся самый близкий к минимальному
 * окну.
 * @param count - сколько окон
 * @param area - свободное место
 */
function pickGridColumns(count: number, area: DmScreenSize): number {
  const cells = range(count).map((index) => {
    const columns = index + 1;
    const rows = Math.ceil(count / columns);

    return {
      columns,
      width: (area.width - DM_SCREEN_GRID_GAP * (columns - 1)) / columns,
      height: (area.height - DM_SCREEN_GRID_GAP * (rows - 1)) / rows,
    };
  });

  const fitting = cells.filter(
    (cell) =>
      cell.width >= DM_SCREEN_WINDOW_MIN_SIZE.width
      && cell.height >= DM_SCREEN_WINDOW_MIN_SIZE.height,
  );

  const [best] = fitting.length
    ? sortBy(fitting, [
        (cell) =>
          -Math.min(
            cell.width / DM_SCREEN_WINDOW_SIZE.width,
            cell.height / DM_SCREEN_WINDOW_SIZE.height,
          ),
      ])
    : sortBy(cells, [
        (cell) =>
          -Math.min(
            cell.width / DM_SCREEN_WINDOW_MIN_SIZE.width,
            cell.height / DM_SCREEN_WINDOW_MIN_SIZE.height,
          ),
      ]);

  return best?.columns ?? 1;
}

/**
 * Раскладывает окна ровной сеткой на свободном месте холста. Сетку задаёт
 * мастер; без неё колонок столько, чтобы клетки были крупнее всего, а рядов
 * — сколько нужно окнам. Меньше минимального окна клетки не становятся:
 * если сетка слишком частая или окон больше, чем клеток, лишние колонки и
 * ряды уходят за край холста.
 * @param ids - окна в порядке чтения: слева направо, сверху вниз
 * @param board - видимая часть поля
 * @param grid - сколько колонок и рядов в сетке
 */
export function arrangeDmScreenWindows(
  ids: ReadonlyArray<string>,
  board: DmScreenRect,
  grid?: DmScreenGrid,
): Array<DmScreenTile> {
  if (!ids.length) {
    return [];
  }

  const area = getDmScreenArea(board);
  const left = area.x;
  const top = area.y;

  const columns = grid?.columns ?? pickGridColumns(ids.length, area);
  const rows = grid?.rows ?? Math.ceil(ids.length / columns);

  // Клетка считается по своим краям, а не по ширине: иначе из-за округления
  // последняя колонка и нижний ряд не доходили бы до края холста. Меньше
  // минимального окна клетка не становится — тогда сетка уходит за край
  const columnStep = Math.max(
    DM_SCREEN_WINDOW_MIN_SIZE.width + DM_SCREEN_GRID_GAP,
    (area.width + DM_SCREEN_GRID_GAP) / columns,
  );

  const rowStep = Math.max(
    DM_SCREEN_WINDOW_MIN_SIZE.height + DM_SCREEN_GRID_GAP,
    (area.height + DM_SCREEN_GRID_GAP) / rows,
  );

  return ids.map((id, index) => {
    const column = index % columns;
    const row = Math.floor(index / columns);
    const x = left + Math.round(column * columnStep);
    const y = top + Math.round(row * rowStep);

    return {
      id,
      x,
      y,
      width:
        left + Math.round((column + 1) * columnStep) - DM_SCREEN_GRID_GAP - x,
      height: top + Math.round((row + 1) * rowStep) - DM_SCREEN_GRID_GAP - y,
    };
  });
}

/**
 * Страница ширмы пользователя.
 * @param id - идентификатор ширмы
 */
export function getDmScreenPagePath(id: string): string {
  return `${DM_SCREEN_PATH}/${encodeURIComponent(id)}`;
}

/**
 * Ближайшее к значению место из возможных, если оно не дальше расстояния
 * примагничивания; иначе значение как есть.
 * @param value - где окно сейчас
 * @param candidates - куда его можно притянуть
 */
function snapToNearest(
  value: number,
  candidates: ReadonlyArray<number>,
): number {
  const nearest = candidates.reduce<number | undefined>((best, candidate) => {
    const distance = Math.abs(candidate - value);

    if (distance > DM_SCREEN_SNAP_DISTANCE) {
      return best;
    }

    return best === undefined || distance < Math.abs(best - value)
      ? candidate
      : best;
  }, undefined);

  return nearest ?? value;
}

/**
 * Примагничивает перетаскиваемое окно: к краям свободного места холста и к
 * другим окнам — край к краю или рядом с промежутком сетки. По каждой оси
 * выбирается ближайший край в пределах расстояния примагничивания, иначе
 * окно остаётся, где его держат.
 * @param rect - где окно сейчас
 * @param others - остальные развёрнутые окна
 * @param board - видимая часть поля
 */
export function snapDmScreenWindow(
  rect: DmScreenRect,
  others: ReadonlyArray<DmScreenRect>,
  board: DmScreenRect,
): DmScreenPoint {
  const area = getDmScreenArea(board);
  const left = area.x;
  const right = area.x + area.width;
  const top = area.y;
  const bottom = area.y + area.height;

  const xCandidates = [
    left,
    right - rect.width,
    ...others.flatMap((other) => [
      // Левые и правые края вровень
      other.x,
      other.x + other.width - rect.width,
      // Рядом слева или справа с промежутком сетки
      other.x + other.width + DM_SCREEN_GRID_GAP,
      other.x - DM_SCREEN_GRID_GAP - rect.width,
    ]),
  ];

  const yCandidates = [
    top,
    bottom - rect.height,
    ...others.flatMap((other) => [
      other.y,
      other.y + other.height - rect.height,
      other.y + other.height + DM_SCREEN_GRID_GAP,
      other.y - DM_SCREEN_GRID_GAP - rect.height,
    ]),
  ];

  return {
    x: snapToNearest(rect.x, xCandidates),
    y: snapToNearest(rect.y, yCandidates),
  };
}

/**
 * Двигает одну сторону окна по одной оси; противоположная остаётся на
 * месте. Сторона примагничивается к краю холста, к краям соседних окон
 * (вровень или рядом с промежутком сетки) и к такой же длине, как у соседа.
 * @param span - отрезок окна по оси до растягивания
 * @param edge - какую сторону тянут: `-1` — начало, `1` — конец
 * @param delta - на сколько сдвинулся указатель
 * @param limits - свободное место холста по этой оси и наименьшая длина
 * окна
 * @param neighbours - отрезки соседних окон; без них сторона не магнитится
 */
function resizeDmScreenSpan(
  span: DmScreenSpan,
  edge: DmScreenResizeEdges['x'],
  delta: number,
  limits: DmScreenResizeLimits,
  neighbours?: ReadonlyArray<DmScreenSpan>,
): DmScreenSpan {
  const { area, minSize } = limits;
  const spanEnd = span.start + span.size;

  if (edge < 0) {
    const dragged = span.start + delta;

    const snapped = neighbours
      ? snapToNearest(dragged, [
          area.start,
          ...neighbours.flatMap((other) => [
            other.start,
            other.start + other.size,
            other.start + other.size + DM_SCREEN_GRID_GAP,
            spanEnd - other.size,
          ]),
        ])
      : dragged;

    const start = Math.min(snapped, spanEnd - minSize);

    return { start, size: spanEnd - start };
  }

  if (edge > 0) {
    const dragged = spanEnd + delta;

    const snapped = neighbours
      ? snapToNearest(dragged, [
          area.start + area.size,
          ...neighbours.flatMap((other) => [
            other.start + other.size,
            other.start,
            other.start - DM_SCREEN_GRID_GAP,
            span.start + other.size,
          ]),
        ])
      : dragged;

    return {
      start: span.start,
      size: Math.max(snapped, span.start + minSize) - span.start,
    };
  }

  return span;
}

/**
 * Меняет размер окна, которое тянут за сторону или угол. Противоположные
 * стороны остаются на месте, окно не становится меньше минимального.
 * Сторона, которую тянут, примагничивается: к краям свободного места
 * холста, к краям других окон и к такой же ширине или высоте, как у другого
 * окна. За край поля окно не выпускает тот, кто зовёт
 * (`keepDmScreenWindowOnField`).
 * @param start - окно до растягивания
 * @param edges - за какие стороны тянут
 * @param delta - на сколько сдвинулся указатель по полю
 * @param board - видимая часть поля
 * @param others - остальные развёрнутые окна; без них окно не магнитится
 */
export function resizeDmScreenWindow(
  start: DmScreenRect,
  edges: DmScreenResizeEdges,
  delta: DmScreenPoint,
  board: DmScreenRect,
  others?: ReadonlyArray<DmScreenRect>,
): DmScreenRect {
  const area = getDmScreenArea(board);

  const horizontal = resizeDmScreenSpan(
    { start: start.x, size: start.width },
    edges.x,
    delta.x,
    {
      area: { start: area.x, size: area.width },
      minSize: DM_SCREEN_WINDOW_MIN_SIZE.width,
    },
    others?.map((other) => ({ start: other.x, size: other.width })),
  );

  const vertical = resizeDmScreenSpan(
    { start: start.y, size: start.height },
    edges.y,
    delta.y,
    {
      area: { start: area.y, size: area.height },
      minSize: DM_SCREEN_WINDOW_MIN_SIZE.height,
    },
    others?.map((other) => ({ start: other.y, size: other.height })),
  );

  return {
    x: Math.round(horizontal.start),
    y: Math.round(vertical.start),
    width: Math.round(horizontal.size),
    height: Math.round(vertical.size),
  };
}

/**
 * Место раскладки на видимой части поля как есть, без оглядки на наименьшее
 * окно. Между соседними местами — промежуток сетки, у краёв холста —
 * обычный отступ.
 * @param zone - место раскладки в долях холста
 * @param board - видимая часть поля
 */
function getZoneBounds(
  zone: DmScreenSnapZone,
  board: DmScreenRect,
): DmScreenRect {
  const area = getDmScreenArea(board);

  // Промежуток добавлен к холсту и вычтен из каждого места: так он между
  // местами один и тот же, а у краёв холста его нет. Место считается по
  // своим краям, а не по ширине: иначе из-за округления промежуток между
  // соседними местами гулял бы на пиксель
  const width = area.width + DM_SCREEN_GRID_GAP;
  const height = area.height + DM_SCREEN_GRID_GAP;

  const x = area.x + Math.round(zone.x * width);
  const y = area.y + Math.round(zone.y * height);

  const right =
    area.x + Math.round((zone.x + zone.width) * width) - DM_SCREEN_GRID_GAP;

  const bottom =
    area.y + Math.round((zone.y + zone.height) * height) - DM_SCREEN_GRID_GAP;

  return { x, y, width: right - x, height: bottom - y };
}

/**
 * Прямоугольник места раскладки на поле: в пределах видимой его части, с
 * промежутком сетки между соседними местами. Меньше минимального окна место
 * не становится.
 * @param zone - место раскладки в долях холста
 * @param board - видимая часть поля
 */
export function getDmScreenZoneRect(
  zone: DmScreenSnapZone,
  board: DmScreenRect,
): DmScreenRect {
  const bounds = getZoneBounds(zone, board);

  return {
    ...bounds,
    width: Math.max(DM_SCREEN_WINDOW_MIN_SIZE.width, bounds.width),
    height: Math.max(DM_SCREEN_WINDOW_MIN_SIZE.height, bounds.height),
  };
}

/**
 * Помещается ли раскладка на холст: каждое её место не меньше минимального
 * окна. Иначе окна в соседних местах наезжали бы друг на друга.
 * @param layout - раскладка
 * @param board - видимая часть поля
 */
export function isDmScreenLayoutFitting(
  layout: DmScreenSnapLayout,
  board: DmScreenRect,
): boolean {
  return layout.zones.every((zone) => {
    const bounds = getZoneBounds(zone, board);

    return (
      bounds.width >= DM_SCREEN_WINDOW_MIN_SIZE.width
      && bounds.height >= DM_SCREEN_WINDOW_MIN_SIZE.height
    );
  });
}

/**
 * Половина холста, которую займёт окно, если его отпустить: указатель у
 * левого или правого края холста. Вдали от краёв — ничего.
 * @param pointer - где указатель на холсте
 * @param canvas - размер холста на экране
 */
export function getDmScreenEdgeTarget(
  pointer: DmScreenPoint,
  canvas: DmScreenSize,
): DmScreenSnapTarget | undefined {
  const [leftZone, rightZone] = DM_SCREEN_SNAP_HALVES.zones;

  if (leftZone && pointer.x <= DM_SCREEN_SNAP_EDGE_DISTANCE) {
    return { layout: DM_SCREEN_SNAP_HALVES, zone: leftZone };
  }

  if (rightZone && pointer.x >= canvas.width - DM_SCREEN_SNAP_EDGE_DISTANCE) {
    return { layout: DM_SCREEN_SNAP_HALVES, zone: rightZone };
  }

  return undefined;
}

/**
 * Находится ли указатель в полосе, где видна панель раскладок: у верха или
 * у низа холста. У скрытой панели полосы нет. Полоса не ниже самой панели:
 * до раскладок второго ряда указатель должен дотянуться, не спрятав панель.
 * Полоса считается по холсту на экране, а не по полю: отдалённое поле её не
 * раздвигает.
 * @param pointer - где указатель на холсте
 * @param canvas - размер холста на экране
 * @param position - где панель раскладок
 * @param pickerHeight - высота панели, px; пока её не мерили — ноль
 */
export function isDmScreenPickerBand(
  pointer: DmScreenPoint,
  canvas: DmScreenSize,
  position: DmScreenSnapPickerPosition,
  pickerHeight = 0,
): boolean {
  const band = Math.max(
    DM_SCREEN_SNAP_PICKER_DISTANCE,
    pickerHeight + DM_SCREEN_SNAP_PICKER_OFFSET * 2,
  );

  if (position === DM_SCREEN_SNAP_PICKER_POSITION.top) {
    return pointer.y < band;
  }

  if (position === DM_SCREEN_SNAP_PICKER_POSITION.bottom) {
    return pointer.y > canvas.height - band;
  }

  return false;
}

/**
 * Пришлось ли нажатие мимо кнопок и ссылок: с них окно не тянется и
 * двойным кликом не сворачивается.
 * @param target - на что нажали
 */
export function isOutsideDmScreenControl(target: EventTarget | null): boolean {
  return !(
    target instanceof Element && target.closest(DM_SCREEN_CONTROL_SELECTOR)
  );
}

/**
 * Место и размер прямоугольника холста для привязки `style`.
 * @param rect - прямоугольник, px
 */
export function getDmScreenRectStyle(
  rect: DmScreenRect,
): Record<'left' | 'top' | 'width' | 'height', string> {
  return {
    left: `${rect.x}px`,
    top: `${rect.y}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
  };
}

/**
 * Место и размер места раскладки внутри её миниатюры для привязки `style`:
 * в процентах от миниатюры.
 * @param zone - место в долях холста
 */
export function getDmScreenZoneStyle(
  zone: DmScreenSnapZone,
): Record<'left' | 'top' | 'width' | 'height', string> {
  return {
    left: `${zone.x * 100}%`,
    top: `${zone.y * 100}%`,
    width: `${zone.width * 100}%`,
    height: `${zone.height * 100}%`,
  };
}

/**
 * Подпись и иконка кнопки, которая переключает просмотр и правку заметки.
 * @param isEditing - заметка сейчас в правке
 */
export function getDmScreenNoteToggle(isEditing: boolean): {
  label: string;
  icon: string;
} {
  return isEditing
    ? { label: DM_SCREEN_TEXT.noteDone, icon: DM_SCREEN_ICON.noteDone }
    : { label: DM_SCREEN_TEXT.noteEdit, icon: DM_SCREEN_ICON.noteEdit };
}

/**
 * Окно вдоль оси: по горизонтали для вертикальной границы и по вертикали
 * для горизонтальной.
 * @param tile - окно
 * @param isVertical - граница вертикальная
 */
function toAxisTile(tile: DmScreenTile, isVertical: boolean): DmScreenAxisTile {
  return isVertical
    ? {
        id: tile.id,
        start: tile.x,
        end: tile.x + tile.width,
        crossStart: tile.y,
        crossEnd: tile.y + tile.height,
      }
    : {
        id: tile.id,
        start: tile.y,
        end: tile.y + tile.height,
        crossStart: tile.x,
        crossEnd: tile.x + tile.width,
      };
}

/**
 * Окно с новым отрезком вдоль оси; поперёк оси оно не меняется.
 * @param tile - окно
 * @param isVertical - граница вертикальная
 * @param start - начало окна по оси
 * @param end - конец окна по оси
 */
function withAxisSpan(
  tile: DmScreenTile,
  isVertical: boolean,
  start: number,
  end: number,
): DmScreenTile {
  const { id, x, y, width, height } = tile;

  return isVertical
    ? { id, x: start, y, width: end - start, height }
    : { id, x, y: start, width, height: end - start };
}

/**
 * Общие границы окон по одной оси. Соседи — окна, между которыми ровно
 * промежуток сетки и которые перекрываются поперёк оси. Граница идёт вдоль
 * общей части соседей. Соседи на одной
 * линии, стоящие друг за другом, делят одну границу: в сетке 2×2 она идёт
 * через весь холст.
 * @param tiles - окна вдоль оси
 * @param isVertical - границы вертикальные
 */
function getAxisDividers(
  tiles: ReadonlyArray<DmScreenAxisTile>,
  isVertical: boolean,
): Array<DmScreenDivider> {
  const pairs = tiles.flatMap((leading) =>
    tiles
      .filter(
        (trailing) =>
          trailing.id !== leading.id
          && Math.abs(trailing.start - leading.end - DM_SCREEN_GRID_GAP)
            <= DM_SCREEN_DIVIDER_TOLERANCE
          && trailing.crossStart < leading.crossEnd
          && leading.crossStart < trailing.crossEnd,
      )
      .map((trailing) => ({
        leading,
        trailing,
        // Граница — только там, где окна стоят друг против друга: полоска
        // на ней встаёт по центру общей части, а не сбоку от меньшего окна
        start: Math.max(leading.crossStart, trailing.crossStart),
        end: Math.min(leading.crossEnd, trailing.crossEnd),
      })),
  );

  return sortBy(pairs, [(pair) => pair.leading.end, 'start']).reduce<
    Array<DmScreenDivider>
  >((dividers, pair) => {
    const last = dividers.at(-1);

    const isSameDivider =
      last
      && Math.abs(last.position - pair.leading.end)
        <= DM_SCREEN_DIVIDER_TOLERANCE
      && pair.start
        <= last.end + DM_SCREEN_GRID_GAP + DM_SCREEN_DIVIDER_TOLERANCE;

    if (last && isSameDivider) {
      return [
        ...dividers.slice(0, -1),
        {
          ...last,
          end: Math.max(last.end, pair.end),
          leadingIds: uniq([...last.leadingIds, pair.leading.id]),
          trailingIds: uniq([...last.trailingIds, pair.trailing.id]),
        },
      ];
    }

    return [
      ...dividers,
      {
        key: `${isVertical ? 'x' : 'y'}:${pair.leading.end}:${pair.start}`,
        isVertical,
        position: pair.leading.end,
        start: pair.start,
        end: pair.end,
        leadingIds: [pair.leading.id],
        trailingIds: [pair.trailing.id],
      },
    ];
  }, []);
}

/**
 * Общие границы соседних окон: вертикальные и горизонтальные.
 * @param tiles - развёрнутые окна
 */
export function getDmScreenDividers(
  tiles: ReadonlyArray<DmScreenTile>,
): Array<DmScreenDivider> {
  return [true, false].flatMap((isVertical) =>
    getAxisDividers(
      tiles.map((tile) => toAxisTile(tile, isVertical)),
      isVertical,
    ),
  );
}

/**
 * Где указатель вдоль оси, по которой двигается граница: по горизонтали
 * для вертикальной и по вертикали для горизонтальной.
 * @param divider - граница
 * @param pointer - где указатель
 */
export function getDmScreenDividerPointer(
  divider: DmScreenDivider,
  pointer: DmScreenPoint,
): number {
  return divider.isVertical ? pointer.x : pointer.y;
}

/**
 * Прямоугольник общей границы на холсте: промежуток между окнами.
 * @param divider - граница
 * @param position - где граница сейчас; пока её тянут, она не на своём месте
 */
export function getDmScreenDividerRect(
  divider: DmScreenDivider,
  position: number = divider.position,
): DmScreenRect {
  return divider.isVertical
    ? {
        x: position,
        y: divider.start,
        width: DM_SCREEN_GRID_GAP,
        height: divider.end - divider.start,
      }
    : {
        x: divider.start,
        y: position,
        width: divider.end - divider.start,
        height: DM_SCREEN_GRID_GAP,
      };
}

/**
 * Сдвигает общую границу: окна перед ней растут или сжимаются концом, окна
 * за ней — началом, промежуток между ними остаётся. Граница не идёт дальше,
 * чем позволяет наименьший размер окон по обе стороны.
 * @param divider - граница
 * @param delta - на сколько сдвинулся указатель
 * @param tiles - развёрнутые окна
 * @returns новое место границы и окна, которые изменились
 */
export function moveDmScreenDivider(
  divider: DmScreenDivider,
  delta: number,
  tiles: ReadonlyArray<DmScreenTile>,
): { position: number; tiles: Array<DmScreenTile> } {
  const { isVertical } = divider;

  const minSize = isVertical
    ? DM_SCREEN_WINDOW_MIN_SIZE.width
    : DM_SCREEN_WINDOW_MIN_SIZE.height;

  const leading = tiles.filter((tile) => divider.leadingIds.includes(tile.id));

  const trailing = tiles.filter((tile) =>
    divider.trailingIds.includes(tile.id),
  );

  const min = Math.max(
    ...leading.map((tile) => toAxisTile(tile, isVertical).start + minSize),
  );

  const max =
    Math.min(
      ...trailing.map((tile) => toAxisTile(tile, isVertical).end - minSize),
    ) - DM_SCREEN_GRID_GAP;

  // Окнам уже некуда сжиматься: граница остаётся на месте
  const position =
    min > max
      ? divider.position
      : clampToRange(Math.round(divider.position + delta), min, max);

  return {
    position,
    tiles: [
      ...leading.map((tile) =>
        withAxisSpan(
          tile,
          isVertical,
          toAxisTile(tile, isVertical).start,
          position,
        ),
      ),
      ...trailing.map((tile) =>
        withAxisSpan(
          tile,
          isVertical,
          position + DM_SCREEN_GRID_GAP,
          toAxisTile(tile, isVertical).end,
        ),
      ),
    ],
  };
}

/**
 * Окно — заметка мастера, а не запись сайта.
 * @param path - путь окна
 */
export function isDmScreenNotePath(path: string): boolean {
  return path.startsWith(DM_SCREEN_NOTE_PATH_PREFIX);
}

/**
 * Путь новой заметки.
 * @param id - идентификатор заметки
 */
export function createDmScreenNotePath(id: string): string {
  return `${DM_SCREEN_NOTE_PATH_PREFIX}${id}`;
}

/**
 * Иконка окна: у заметки — своя, у записи — как у её раздела в меню.
 * @param path - путь окна
 */
export function getDmScreenWindowIcon(path: string): string {
  if (isDmScreenNotePath(path)) {
    return DM_SCREEN_ICON.note;
  }

  return resolveDmScreenSection(path)?.icon ?? DM_SCREEN_ICON.unknown;
}

/**
 * Запись ширмы — область (рамка с подписью), а не окно.
 * @param path - путь записи ширмы
 */
export function isDmScreenAreaPath(path: string): boolean {
  return path.startsWith(DM_SCREEN_AREA_PATH_PREFIX);
}

/**
 * Путь новой области.
 * @param id - идентификатор области
 */
export function createDmScreenAreaPath(id: string): string {
  return `${DM_SCREEN_AREA_PATH_PREFIX}${id}`;
}

/**
 * Запись ширмы — соединение (линия между окнами), а не окно.
 * @param path - путь записи ширмы
 */
export function isDmScreenLinkPath(path: string): boolean {
  return path.startsWith(DM_SCREEN_LINK_PATH_PREFIX);
}

/**
 * Нажали мимо элемента: не на него и не на то, что в нём лежит.
 * @param target - на что пришлось нажатие
 * @param element - элемент, мимо которого должны были нажать
 */
export function isOutsideDmScreenElement(
  target: EventTarget | null,
  element: HTMLElement | null,
): boolean {
  return !(target instanceof Node && element?.contains(target));
}

/**
 * Событие пришло из поля ввода или редактора: там клавиши набирают и
 * стирают текст, а не управляют ширмой.
 * @param target - откуда пришло событие
 */
export function isDmScreenEditableTarget(target: EventTarget | null): boolean {
  return (
    target instanceof Element
    && target.closest(DM_SCREEN_EDITABLE_SELECTOR) !== null
  );
}
