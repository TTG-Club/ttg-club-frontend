import type {
  DmScreenLinkColor,
  DmScreenLinkStyle,
  DmScreenSide,
  DmScreenSnapPickerPosition,
  DmScreenView,
} from './schema';
import type {
  DmScreenLinkColorOption,
  DmScreenLinkEndName,
  DmScreenLinkLook,
  DmScreenLinkStyleOption,
  DmScreenPoint,
  DmScreenRect,
  DmScreenResizeHandle,
  DmScreenSection,
  DmScreenSnapLayout,
  DmScreenSnapPickerOption,
  DmScreenSnapZone,
} from './types';

import { range } from 'es-toolkit';

import { DM_SCREEN_PAGE_PATH, DM_SCREEN_PAGE_TITLE } from '~/shared/consts';
import { BESTIARY_SECTION } from '~bestiary/model';
import {
  BACKGROUNDS_SECTION,
  CLASSES_SECTION,
  FEATS_SECTION,
  OPTIONS_SECTION,
  RACES_SECTION,
  SPELLS_SECTION,
} from '~character/model';
import {
  DM_SCREEN_MENU_ICON,
  getMenuLinkIcon,
} from '~infrastructure/navigation/model';
import {
  ARMORS_SECTION,
  ITEMS_SECTION,
  MAGIC_ITEMS_SECTION,
  WEAPONS_SECTION,
} from '~inventory/model';
import {
  BOOKS_SECTION,
  GODS_SECTION,
  RULES_SECTION,
  SCREENS_SECTION,
} from '~wiki/model';

import { dmScreenSnapPickerPositionSchema } from './schema';

/** Страница ширмы. */
export const DM_SCREEN_PATH = DM_SCREEN_PAGE_PATH;

export const DM_SCREEN_TITLE = DM_SCREEN_PAGE_TITLE;

/** Имя ширмы в учёте работы с инструментами; общее с сайтом 2024. */
export const DM_SCREEN_USAGE_FEATURE = 'dm-screen';

/** Старый адрес черт: записи по нему тоже открываются в ширме. */
export const DM_SCREEN_TRAITS_PATH = '/traits';

/**
 * Разделы, чьи записи открываются в окнах ширмы: адрес раздела — начало
 * адреса записи, ключ — ключ загруженной записи в данных Nuxt, иконка — как
 * у раздела в меню.
 */
export const DM_SCREEN_SECTIONS: ReadonlyArray<DmScreenSection> = [
  SPELLS_SECTION,
  FEATS_SECTION,
  {
    ...FEATS_SECTION,
    path: DM_SCREEN_TRAITS_PATH,
    iconPath: FEATS_SECTION.path,
  },
  BACKGROUNDS_SECTION,
  OPTIONS_SECTION,
  RACES_SECTION,
  CLASSES_SECTION,
  WEAPONS_SECTION,
  ARMORS_SECTION,
  ITEMS_SECTION,
  MAGIC_ITEMS_SECTION,
  BESTIARY_SECTION,
  GODS_SECTION,
  RULES_SECTION,
  BOOKS_SECTION,
  SCREENS_SECTION,
].map((section) => ({
  key: section.key,
  path: section.path,
  icon: getMenuLinkIcon(
    'iconPath' in section ? section.iconPath : section.path,
  ),
}));

/** Ручки ширм пользователя на сервере. */
export const DM_SCREENS_API_URL = '/api/v1/dm-screens';

/** Имя ширмы: сколько символов можно. */
export const DM_SCREEN_NAME_MAX_LENGTH = 64;

/** Имя ширмы, которую сайт создаёт сам: при первом «В ширму» и переносе. */
export const DM_SCREEN_DEFAULT_NAME = 'Моя ширма';

/** Пауза перед сохранением ширмы на сервер после изменения окон, мс. */
export const DM_SCREEN_SAVE_DELAY = 800;

/**
 * Начало пути окна-заметки: у заметки нет страницы на сайте, путь только
 * отличает её от записей.
 */
export const DM_SCREEN_NOTE_PATH_PREFIX = 'note:';

/**
 * Сколько записей помещается на ширму: окна, области и соединения вместе.
 * Столько же принимает сервер.
 */
export const DM_SCREEN_WINDOW_LIMIT = 100;

/** Сколько символов в названии окна или области принимает сервер. */
export const DM_SCREEN_TITLE_MAX_LENGTH = 256;

/**
 * Начало пути области — рамки с подписью, которая собирает окна в группу.
 * Страницы на сайте у области нет; путь начинается с «/», потому что другие
 * пути, кроме заметок, сервер не принимает.
 */
export const DM_SCREEN_AREA_PATH_PREFIX = '/dm-screen-area/';

/** Размер области, если её не растянули, а просто щёлкнули по полю, px. */
export const DM_SCREEN_AREA_SIZE = { width: 640, height: 480 } as const;

/**
 * Меньше этого по любой стороне область не рисуют, px: такой жест — щелчок,
 * и область встаёт обычного размера.
 */
export const DM_SCREEN_AREA_MIN_DRAW = 24;

/** Слой области: она лежит под окнами, в их порядке слоёв не участвует. */
export const DM_SCREEN_AREA_LAYER = 0;

/** Толщина рамки области на экране, px: от отдаления поля не зависит. */
export const DM_SCREEN_AREA_BORDER = 2;

/** Уже этого подпись области не сжимается, px на экране. */
export const DM_SCREEN_AREA_LABEL_MIN_WIDTH = 140;

/** Клавиша, которая отменяет рисование области. */
export const DM_SCREEN_AREA_CANCEL_KEY = 'Escape';

/** Клавиша, которая выключает режим соединения: та же, что у области. */
export const DM_SCREEN_LINK_CANCEL_KEY = DM_SCREEN_AREA_CANCEL_KEY;

/**
 * Кнопки «Нарисовать область» и «Соединить линией» в шапке: нажаты, пока
 * мастер рисует область или тянет линии.
 */
export const DM_SCREEN_TOOL_TOGGLE = {
  active: { color: 'primary', variant: 'soft' },
  idle: { color: 'neutral', variant: 'outline' },
} as const;

/**
 * Начало пути соединения — линии между сторонами двух окон или областей.
 * Дальше в пути записаны концы линии, её стиль и цвет; начинается он с «/»
 * по той же причине, что путь области.
 */
export const DM_SCREEN_LINK_PATH_PREFIX = '/dm-screen-link/';

/** Чем разделены части пути соединения. */
export const DM_SCREEN_LINK_PATH_SEPARATOR = '/';

/** Стороны окна и области по часовой стрелке: у каждой своя точка крепления. */
export const DM_SCREEN_SIDES: ReadonlyArray<DmScreenSide> = [
  'top',
  'right',
  'bottom',
  'left',
];

/** Куда смотрит каждая сторона: единичный шаг наружу от окна. */
export const DM_SCREEN_SIDE_NORMALS: Readonly<
  Record<DmScreenSide, DmScreenPoint>
> = {
  top: { x: 0, y: -1 },
  right: { x: 1, y: 0 },
  bottom: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
};

/** Вид новой линии, пока мастер его не поменял. */
export const DM_SCREEN_LINK_DEFAULT: Required<DmScreenLinkLook> = {
  style: 'solid',
  color: 'neutral',
};

/**
 * Условные место и размер записи соединения: линия тянется за своими
 * концами, но сервер ждёт у записи положение и размер больше нуля.
 */
export const DM_SCREEN_LINK_RECT: DmScreenRect = {
  x: 0,
  y: 0,
  width: 1,
  height: 1,
};

/** Толщина линии соединения на экране, px. */
export const DM_SCREEN_LINK_WIDTH = 2;

/** Толщина подсветки под выделенной линией на экране, px. */
export const DM_SCREEN_LINK_SELECTED_WIDTH = 8;

/**
 * Стрелка на конце, куда линия приходит: длина усов на экране, px, и на
 * какую долю этой длины они расходятся в стороны.
 */
export const DM_SCREEN_LINK_ARROW = { size: 11, spread: 0.55 } as const;

/** Путь стрелки, когда направления у линии нет: рисовать нечего. */
export const DM_SCREEN_LINK_NO_ARROW = '';

/** Концы линии по порядку: начало и тот, куда она приходит. */
export const DM_SCREEN_LINK_END_NAMES: ReadonlyArray<DmScreenLinkEndName> = [
  'from',
  'to',
];

/** Противоположный конец линии. */
export const DM_SCREEN_LINK_OPPOSITE_END: Readonly<
  Record<DmScreenLinkEndName, DmScreenLinkEndName>
> = { from: 'to', to: 'from' };

/** Атрибут, которым отмечены линии и ручки на их концах. */
const LINK_MARK_ATTRIBUTE = 'data-dm-screen-link';

/**
 * Отметка линии и ручек на её концах: нажатие на них выделение не снимает,
 * нажатие мимо — снимает.
 */
export const DM_SCREEN_LINK_MARK = { [LINK_MARK_ATTRIBUTE]: '' } as const;

/** По чему находят линию и её ручки под указателем. */
export const DM_SCREEN_LINK_MARK_SELECTOR = `[${LINK_MARK_ATTRIBUTE}]`;

/**
 * Название записи соединения: у линии названия нет, но сервер ждёт у записи
 * строку.
 */
export const DM_SCREEN_LINK_TITLE = '';

/** Клавиши, которые убирают выделенную линию. */
export const DM_SCREEN_LINK_REMOVE_KEYS = ['Delete', 'Backspace'];

/** Ширина полосы вокруг линии, в которой её ловит указатель, px на экране. */
export const DM_SCREEN_LINK_HIT_WIDTH = 16;

/**
 * Штрихи линии в долях её толщины: длина штриха и промежутка. Концы штрихов
 * скруглены, поэтому штрих нулевой длины рисуется точкой.
 */
export const DM_SCREEN_LINK_DASHES: Readonly<
  Record<DmScreenLinkStyle, ReadonlyArray<number>>
> = {
  solid: [],
  dashed: [5, 4],
  dotted: [0, 3],
};

/**
 * Изгиб линии: как далеко она идёт от стороны наружу, прежде чем повернуть
 * к другому концу, — доля расстояния между концами, но не меньше заданного.
 */
export const DM_SCREEN_LINK_CURVE = { minReach: 40, reachRatio: 0.4 } as const;

/** С какого расстояния точка крепления притягивает линию, px на экране. */
export const DM_SCREEN_LINK_SNAP_DISTANCE = 28;

/** Вид точки крепления: обычная и та, на которую линия сейчас сядет. */
export const DM_SCREEN_ANCHOR_CLASS = {
  idle: 'bg-default',
  target: 'scale-150 bg-primary',
} as const;

/** Вид кнопки стиля и кружка цвета в настройке линии: выбранные и нет. */
export const DM_SCREEN_LINK_PICK_CLASS = {
  picked: 'ring-2 ring-primary ring-offset-2 ring-offset-default',
  idle: '',
} as const;

/** Кнопка стиля линии: у выбранного стиля она подсвечена. */
export const DM_SCREEN_LINK_STYLE_VARIANT = {
  picked: 'soft',
  idle: 'ghost',
} as const;

/** Стили линии в окне её настройки. */
export const DM_SCREEN_LINK_STYLE_OPTIONS: ReadonlyArray<DmScreenLinkStyleOption> =
  [
    { style: 'solid', label: 'Сплошная', icon: 'tabler:line' },
    { style: 'dashed', label: 'Штрихами', icon: 'tabler:line-dashed' },
    { style: 'dotted', label: 'Точками', icon: 'tabler:line-dotted' },
  ];

/** Цвета линии в окне её настройки: цвета темы сайта. */
export const DM_SCREEN_LINK_COLOR_OPTIONS: ReadonlyArray<DmScreenLinkColorOption> =
  [
    {
      color: 'neutral',
      label: 'Серый',
      swatchClass: 'bg-inverted/50',
    },
    {
      color: 'primary',
      label: 'Основной',
      swatchClass: 'bg-primary',
    },
    {
      color: 'secondary',
      label: 'Дополнительный',
      swatchClass: 'bg-secondary',
    },
    {
      color: 'success',
      label: 'Зелёный',
      swatchClass: 'bg-success',
    },
    {
      color: 'info',
      label: 'Синий',
      swatchClass: 'bg-info',
    },
    {
      color: 'warning',
      label: 'Жёлтый',
      swatchClass: 'bg-warning',
    },
    {
      color: 'error',
      label: 'Красный',
      swatchClass: 'bg-error',
    },
  ];

/** Класс цвета линии по её цвету. */
export const DM_SCREEN_LINK_LINE_CLASS: Readonly<
  Record<DmScreenLinkColor, string>
> = {
  neutral: 'text-muted',
  primary: 'text-primary',
  secondary: 'text-secondary',
  success: 'text-success',
  info: 'text-info',
  warning: 'text-warning',
  error: 'text-error',
};

/** Сколько символов разметки помещается в заметку. */
export const DM_SCREEN_NOTE_MAX_LENGTH = 20000;

/** Высота редактора заметки в строках. */
export const DM_SCREEN_NOTE_EDITOR_ROWS = 10;

/** Пауза перед записью текста заметки, пока его набирают, мс. */
export const DM_SCREEN_NOTE_SAVE_DELAY = 400;

/** Ключ окон ширмы в localStorage. */
export const DM_SCREEN_STORAGE_KEY = 'dm-screen:windows';

/** Ключ копии ширмы из аккаунта в localStorage. */
export const DM_SCREEN_CACHE_STORAGE_KEY = 'dm-screen:account-screen';

/** Размер нового окна, px. */
export const DM_SCREEN_WINDOW_SIZE = { width: 480, height: 600 } as const;

/**
 * Меньше этого окно не сжимается, px: видны шапка и начало записи.
 */
export const DM_SCREEN_WINDOW_MIN_SIZE = { width: 240, height: 120 } as const;

/** Отступ окон от краёв холста, px. */
export const DM_SCREEN_WINDOW_MARGIN = 8;

/**
 * Ширина боковой панели сайта (`--navbar-width` без безопасной зоны), px:
 * холст начинается правее неё.
 */
export const DM_SCREEN_LEFT_INSET = 64;

/**
 * Высота шапки ширмы в одну строку вместе с полосой под ней, px: отступ
 * страницы, строка кнопок, отступ до полосы и сама полоса. Холст начинается
 * под ней.
 */
export const DM_SCREEN_HEADER_HEIGHT = 65;

/**
 * Размер холста, пока ширма не открыта: запись кладут на неё с другой
 * страницы. Из окна браузера вычитаются боковая панель сайта и шапка ширмы.
 */
export const DM_SCREEN_CANVAS_INSET = {
  width: DM_SCREEN_LEFT_INSET,
  height: DM_SCREEN_HEADER_HEIGHT,
} as const;

/**
 * Поле ширмы: место, на котором стоят окна. Оно намного больше экрана, но
 * не бесконечно: за его края не уходят ни окна, ни обзор. Начало координат
 * — там, где был угол окна браузера у прежней ширмы без поля, поэтому
 * старые окна остаются возле середины поля.
 */
export const DM_SCREEN_FIELD: DmScreenRect = {
  x: -7200,
  y: -4550,
  width: 16000,
  height: 10000,
};

/** Ключ обзора ширмы (сдвиг и масштаб поля) в localStorage. */
export const DM_SCREEN_VIEW_STORAGE_KEY = 'dm-screen:view';

/**
 * Обзор, пока мастер его не менял: без отдаления, а в углу холста — та
 * точка поля, где холст начинался у прежней ширмы (под шапкой, правее
 * боковой панели). Окна, расставленные до появления поля, стоят на экране
 * там же, где стояли.
 */
export const DM_SCREEN_VIEW_DEFAULT: DmScreenView = {
  x: DM_SCREEN_LEFT_INSET,
  y: DM_SCREEN_HEADER_HEIGHT,
  zoom: 1,
};

/**
 * Масштаб поля: пределы (ближе, чем один к одному, поле не подходит), шаг
 * кнопок и скорость колёсика. Колёсико, которое считает строками, а не
 * пикселями, переводится в пиксели высотой строки.
 */
export const DM_SCREEN_ZOOM = {
  min: 0.2,
  max: 1,
  step: 1.25,
  wheelRate: 0.0015,
  wheelLineHeight: 32,
} as const;

/** Отступ от краёв холста, когда обзор подгоняют под все окна, px. */
export const DM_SCREEN_FIT_PADDING = 48;

/** Кнопки мыши: основной тянут пустое место поля, средней — где угодно. */
export const DM_SCREEN_POINTER_BUTTON = { main: 0, middle: 1 } as const;

/** Курсор холста, пока поле тянут. */
export const DM_SCREEN_PANNING_CLASS = 'cursor-grabbing';

/**
 * Точки на пустом месте поля: шаг на поле и наименьший шаг на экране, px.
 * Когда поле отдалено и точки сливаются, шаг удваивается. Сама точка —
 * фоновый рисунок цветом рамок темы.
 */
export const DM_SCREEN_BACKDROP = {
  step: 32,
  minStep: 20,
  image:
    'radial-gradient(circle, var(--ui-border-accented) 1px, transparent 1px)',
} as const;

/** Ключ настройки «показывать миникарту» в localStorage. */
export const DM_SCREEN_MINIMAP_STORAGE_KEY = 'dm-screen:minimap';

/** Размер миникарты, px: те же пропорции, что у поля. */
export const DM_SCREEN_MINIMAP_SIZE = { width: 208, height: 130 } as const;

/** Отступ поля от краёв миникарты, px: поле занимает её целиком. */
export const DM_SCREEN_MINIMAP_PADDING = 0;

/** Наименьший масштаб миникарты: поле помещается на неё целиком. */
export const DM_SCREEN_MINIMAP_MIN_ZOOM = 0.001;

/** Вид кнопки миникарты: нажата, пока миникарта видна. */
export const DM_SCREEN_MINIMAP_TOGGLE_VARIANT = {
  open: 'soft',
  closed: 'ghost',
} as const;

/** Сколько клеток по стороне в поле выбора сетки окон. */
export const DM_SCREEN_ARRANGE_GRID_SIZE = 10;

/** Колонки поля выбора сетки: столько же, сколько клеток по стороне. */
export const DM_SCREEN_ARRANGE_GRID_CLASS = 'grid-cols-10';

/** Высота ширмы: с окнами она занимает экран, списком — растёт. */
export const DM_SCREEN_CANVAS_CLASS = {
  windowed: 'h-dvh overflow-hidden',
  list: 'min-h-dvh',
} as const;

/** Кнопки шапки окна, обычные и ссылкой: с них окно не тянется. */
export const DM_SCREEN_CONTROL_SELECTOR = 'button, a';

/** Внутри чего клик по ссылке ставит курсор, а не открывает запись. */
export const DM_SCREEN_EDITABLE_SELECTOR =
  '[contenteditable="true"], textarea, input';

/** Ссылки в содержимом окна. */
export const DM_SCREEN_LINK_SELECTOR = 'a[href]';

/**
 * Ручки растягивания окна: четыре стороны и четыре угла. Углы идут после
 * сторон, поэтому в разметке лежат поверх них.
 */
export const DM_SCREEN_RESIZE_HANDLES: ReadonlyArray<DmScreenResizeHandle> = [
  {
    key: 'top',
    edges: { x: 0, y: -1 },
    class: 'inset-x-0 top-0 h-1.5 cursor-ns-resize',
  },
  {
    key: 'bottom',
    edges: { x: 0, y: 1 },
    class: 'inset-x-0 bottom-0 h-1.5 cursor-ns-resize',
  },
  {
    key: 'left',
    edges: { x: -1, y: 0 },
    class: 'inset-y-0 left-0 w-1.5 cursor-ew-resize',
  },
  {
    key: 'right',
    edges: { x: 1, y: 0 },
    class: 'inset-y-0 right-0 w-1.5 cursor-ew-resize',
  },
  {
    key: 'top-left',
    edges: { x: -1, y: -1 },
    class: 'top-0 left-0 size-3 cursor-nwse-resize',
  },
  {
    key: 'top-right',
    edges: { x: 1, y: -1 },
    class: 'top-0 right-0 size-3 cursor-nesw-resize',
  },
  {
    key: 'bottom-left',
    edges: { x: -1, y: 1 },
    class: 'bottom-0 left-0 size-3 cursor-nesw-resize',
  },
  {
    key: 'bottom-right',
    edges: { x: 1, y: 1 },
    class: 'right-0 bottom-0 size-3 cursor-nwse-resize',
  },
];

/**
 * Места ровной сетки раскладки: одинаковые клетки слева направо, сверху
 * вниз.
 * @param columns - сколько колонок
 * @param rows - сколько рядов
 */
function createGridZones(
  columns: number,
  rows: number,
): Array<DmScreenSnapZone> {
  return range(columns * rows).map((index) => ({
    x: (index % columns) / columns,
    y: Math.floor(index / columns) / rows,
    width: 1 / columns,
    height: 1 / rows,
  }));
}

/** Две половины холста: в них окно встаёт и у боковых краёв. */
export const DM_SCREEN_SNAP_HALVES: DmScreenSnapLayout = {
  key: 'columns-2',
  zones: createGridZones(2, 1),
};

/**
 * Раскладки в панели, которая появляется, когда окно тащат к верху холста.
 * Мельче, чем у окон Windows: карточки записей небольшие, на холст их
 * встаёт до восемнадцати. Набор тот же, что у ширмы на сайте 2024. В панели
 * раскладки идут в один ряд, а на узком холсте переносятся на второй.
 */
export const DM_SCREEN_SNAP_LAYOUTS: ReadonlyArray<DmScreenSnapLayout> = [
  DM_SCREEN_SNAP_HALVES,
  { key: 'columns-3', zones: createGridZones(3, 1) },
  { key: 'columns-4', zones: createGridZones(4, 1) },
  { key: 'columns-6', zones: createGridZones(6, 1) },
  { key: 'grid-2x2', zones: createGridZones(2, 2) },
  { key: 'grid-3x2', zones: createGridZones(3, 2) },
  { key: 'grid-4x2', zones: createGridZones(4, 2) },
  { key: 'grid-6x2', zones: createGridZones(6, 2) },
  { key: 'grid-3x3', zones: createGridZones(3, 3) },
  { key: 'grid-4x3', zones: createGridZones(4, 3) },
  { key: 'grid-6x3', zones: createGridZones(6, 3) },
  {
    key: 'main-top',
    zones: [
      { x: 0, y: 0, width: 1, height: 0.5 },
      { x: 0, y: 0.5, width: 0.5, height: 0.5 },
      { x: 0.5, y: 0.5, width: 0.5, height: 0.5 },
    ],
  },
  {
    key: 'main-wide',
    zones: [
      { x: 0, y: 0, width: 2 / 3, height: 1 },
      { x: 2 / 3, y: 0, width: 1 / 3, height: 0.5 },
      { x: 2 / 3, y: 0.5, width: 1 / 3, height: 0.5 },
    ],
  },
];

/**
 * Насколько близко к боковому краю холста нужно подвести указатель, чтобы
 * окно заняло половину, px.
 */
export const DM_SCREEN_SNAP_EDGE_DISTANCE = 24;

/**
 * Высота полосы под шапкой ширмы или у низа холста, px: пока указатель с
 * окном в ней, видна панель раскладок. Если панель выше (раскладки
 * перенеслись на второй ряд), полоса растёт вместе с ней.
 */
export const DM_SCREEN_SNAP_PICKER_DISTANCE = 132;

/** По чему в разметке панели раскладок находятся её места. */
export const DM_SCREEN_SNAP_ZONE_SELECTOR = '[data-zone]';

/** Отступ панели раскладок от верха или низа холста, px. */
export const DM_SCREEN_SNAP_PICKER_OFFSET = 8;

/** У какого края холста стоит панель раскладок, когда она видна. */
export const DM_SCREEN_SNAP_PICKER_CLASS = {
  top: 'top-2',
  bottom: 'bottom-2',
} as const;

/** Ключ места панели раскладок в localStorage. */
export const DM_SCREEN_SNAP_PICKER_STORAGE_KEY =
  'dm-screen:snap-picker-position';

/** Места панели раскладок по именам: у верха холста, у низа, скрыта. */
export const DM_SCREEN_SNAP_PICKER_POSITION =
  dmScreenSnapPickerPositionSchema.enum;

/** Где панель раскладок, пока пользователь не выбрал сам. */
export const DM_SCREEN_SNAP_PICKER_DEFAULT_POSITION: DmScreenSnapPickerPosition =
  DM_SCREEN_SNAP_PICKER_POSITION.top;

/** Варианты места панели раскладок в её настройках. */
export const DM_SCREEN_SNAP_PICKER_POSITIONS: ReadonlyArray<DmScreenSnapPickerOption> =
  [
    {
      value: DM_SCREEN_SNAP_PICKER_POSITION.top,
      label: 'Сверху',
      icon: 'tabler:layout-navbar',
    },
    {
      value: DM_SCREEN_SNAP_PICKER_POSITION.bottom,
      label: 'Снизу',
      icon: 'tabler:layout-bottombar',
    },
    {
      value: DM_SCREEN_SNAP_PICKER_POSITION.hidden,
      label: 'Скрыть',
      icon: 'tabler:eye-off',
    },
  ];

/** Вид места в панели раскладок: под указателем и остальные. */
export const DM_SCREEN_SNAP_ZONE_CLASS = {
  active: 'border-primary bg-primary/40',
  idle: 'border-accented bg-accented/40',
} as const;

/**
 * На сколько промежуток между окнами может отличаться от промежутка сетки,
 * чтобы окна считались соседними, px: место и размер окна округляются.
 */
export const DM_SCREEN_DIVIDER_TOLERANCE = 1;

/**
 * Вид общей границы соседних окон: сама граница и полоска, которая
 * появляется на ней при наведении.
 */
export const DM_SCREEN_DIVIDER_CLASS = {
  vertical: { root: 'cursor-ew-resize', bar: 'h-16 max-h-full w-1' },
  horizontal: { root: 'cursor-ns-resize', bar: 'h-1 w-16 max-w-full' },
} as const;

/** Полоска на границе, пока границу тянут: видна и без наведения. */
export const DM_SCREEN_DIVIDER_ACTIVE_CLASS = 'opacity-100';

/**
 * Окно на втором плане, пока в раскладку подбирают окна: размыто, а в
 * режиме «производительность», где размытие выключено, приглушено.
 */
export const DM_SCREEN_BACKGROUND_CLASS =
  'blur-sm performance:opacity-40 performance:blur-none';

/** Рамка окна, на которое указали вместо нового. */
export const DM_SCREEN_HIGHLIGHT_CLASS = 'ring-2 ring-primary';

/** Сколько подсвечивается окно, на которое указали вместо нового, мс. */
export const DM_SCREEN_HIGHLIGHT_DURATION = 1500;

/**
 * Промежуток между окнами, px: в сетке и когда окно примагничивается
 * рядом с другим.
 */
export const DM_SCREEN_GRID_GAP = 12;

/**
 * Насколько близко край окна должен подойти к краю другого окна или холста,
 * чтобы примагнититься, px.
 */
export const DM_SCREEN_SNAP_DISTANCE = 12;

/** Сдвиг окна от точки клика, px. */
export const DM_SCREEN_CLICK_OFFSET = 16;

/** Сдвиг каждого следующего окна, открытого без точки клика, px. */
export const DM_SCREEN_CASCADE_STEP = 32;

/** Сколько окон лесенкой, прежде чем она начнётся заново. */
export const DM_SCREEN_CASCADE_LENGTH = 8;

/** Сколько результатов поиска показывать на ширме. */
export const DM_SCREEN_SEARCH_SIZE = 10;

export const DM_SCREEN_TEXT = {
  minimize: 'Свернуть окно',
  restore: 'Развернуть окно',
  close: 'Закрыть окно',
  dock: 'Свёрнутые окна ширмы',
  add: 'В ширму',
  added: 'Добавлено в ширму',
  openScreen: 'Открыть ширму',
  searchPlaceholder: 'Найти и добавить в ширму…',
  searchEmpty: 'Ничего не нашлось',
  emptyTitle: 'Ширма пуста',
  emptyDescription:
    'Найдите заклинание, монстра, правило или любую другую запись поиском выше или выберите «В ширму» в меню записи на сайте. Каждая запись встанет отдельным окном: его можно двигать, растягивать и сворачивать.',
  remove: 'Убрать из ширмы',
  arrange: 'Выровнять по сетке',
  arrangeTitle: 'Сетка окон',
  arrangeHint: 'Наведите на клетку',
  arrangeCell: 'Сетка',
  arrangeAuto: 'Подобрать автоматически',
  snapAssistTitle: 'Что поставить сюда?',
  snapAssistSkip: 'Пропустить',
  snapAssistStop: 'Закончить',
  clear: 'Очистить',
  clearTitle: 'Очистить ширму?',
  clearDescription: 'Все окна и заметки пропадут с ширмы. Это нельзя отменить.',
  addNote: 'Заметка',
  noteTitle: 'Заметка',
  noteTitlePlaceholder: 'Название заметки',
  noteEdit: 'Править',
  noteDone: 'Готово',
  noteEmpty: 'Заметка пуста. Нажмите «Править», чтобы написать её.',
  noteTooLong:
    'Заметка слишком длинная: сократите её, иначе она не сохранится.',
  rename: 'Переименовать',
  renameTitle: 'Имя ширмы',
  namePlaceholder: 'Например, «Подземелье гоблинов»',
  save: 'Сохранить',
  cancel: 'Отмена',
  screenLoadFailed: 'Не удалось открыть ширму',
  retry: 'Повторить',
  errorRename: 'Не удалось переименовать ширму',
  errorSave: 'Не удалось сохранить ширму',
  errorAdd: 'Не удалось добавить в ширму',
  guestDescription:
    'Войдите, чтобы ширма сохранялась в аккаунте и открывалась на любом устройстве.',
  signIn: 'Войти',
  pickTitle: 'В какую ширму?',
  pickDescription: 'Запись встанет окном в выбранную ширму.',
  minimizeAll: 'Свернуть все',
  restoreAll: 'Развернуть все',
  snapPickerSettings: 'Панель раскладок',
  unknownEntry: 'Эту запись нельзя показать в ширме',
  zoomIn: 'Приблизить',
  zoomOut: 'Отдалить',
  zoomReset: 'Вернуть обычный масштаб',
  fit: 'Показать все окна',
  minimapShow: 'Показать миникарту',
  minimapHide: 'Скрыть миникарту',
  minimap: 'Миникарта ширмы',
  navigator: 'Обзор ширмы',
  limitReached: 'На ширме слишком много окон: закройте лишние',
  addArea: 'Нарисовать область',
  areaTitle: 'Область',
  areaDrawHint: 'Растяните область на поле. Esc — отмена',
  areaLabelHint:
    'Потяните, чтобы передвинуть область с окнами. Двойной клик — переименовать',
  areaNamePlaceholder: 'Название области',
  areaRemove: 'Убрать область (окна останутся)',
  addLink: 'Соединить линией',
  linkHint: 'Тяните линию от точки к точке. Esc — выйти',
  linkEditor: 'Настройка линии',
  linkStyle: 'Стиль',
  linkColor: 'Цвет',
  linkRemove: 'Убрать линию',
  linkAnchor: 'Точка для линии',
  linkLineHint: 'Клик — выделить, двойной клик — стиль и цвет',
  linkHandle: 'Потяните, чтобы переставить конец линии',
} as const;

export const DM_SCREEN_ICON = {
  screen: DM_SCREEN_MENU_ICON,
  minimize: 'tabler:minus',
  close: 'tabler:x',
  add: 'tabler:layout-grid-add',
  search: 'tabler:search',
  arrange: 'tabler:layout-grid',
  note: 'tabler:note',
  noteEdit: 'tabler:pencil',
  noteDone: 'tabler:check',
  rename: 'tabler:pencil',
  delete: 'tabler:trash',
  signIn: 'tabler:login',
  minimizeAll: 'tabler:layout-bottombar-collapse',
  restoreAll: 'tabler:layout-bottombar-expand',
  snapPickerSettings: 'tabler:adjustments-horizontal',
  unknown: 'tabler:file-unknown',
  zoomIn: 'tabler:plus',
  zoomOut: 'tabler:minus',
  fit: 'tabler:focus-centered',
  minimap: 'tabler:map-2',
  area: 'tabler:browser',
  link: 'tabler:vector-spline',
  linkRemove: 'tabler:trash',
} as const;
