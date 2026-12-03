import type {
  DmScreenCache,
  DmScreenGrid,
  DmScreenLinkEnd,
  DmScreenPoint,
  DmScreenRect,
  DmScreenRequest,
  DmScreenTile,
  DmScreenWindow,
} from '../model';

import { isEqual, sortBy } from 'es-toolkit';

import { LAYOUT_DRAWER_QUERY } from '~/shared/consts';
import { getApiErrorMessage } from '~user/model';

import {
  appendDmScreenWindow,
  arrangeDmScreenWindows,
  createDmScreenAreaPath,
  createDmScreenLinkRecord,
  createDmScreenNotePath,
  DM_SCREEN_AREA_LAYER,
  DM_SCREEN_CACHE_STORAGE_KEY,
  DM_SCREEN_HIGHLIGHT_DURATION,
  DM_SCREEN_ICON,
  DM_SCREEN_SAVE_DELAY,
  DM_SCREEN_STORAGE_KEY,
  DM_SCREEN_TEXT,
  DM_SCREEN_WINDOW_LIMIT,
  dmScreenCacheSchema,
  dmScreenWindowListSchema,
  getDmScreenTopLayer,
  isDmScreenArea,
  isDmScreenCard,
  isDmScreenLink,
  isDmScreenNotePath,
  removeDmScreenRecord,
  saveDmScreenWindows,
  saveDmScreenWindowsOnLeave,
} from '../model';
import { useDmScreenView } from './useDmScreenView';

/** Изменяемые поля окна. */
type DmScreenWindowPatch = Partial<Omit<DmScreenWindow, 'id'>>;

/**
 * Читает сохранённые окна; чужой формат или битый JSON — пустой список.
 * @param raw - строка из localStorage
 */
function readWindows(raw: string): Array<DmScreenWindow> {
  try {
    const parsed = dmScreenWindowListSchema.safeParse(JSON.parse(raw));

    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

/**
 * Читает копию ширмы из аккаунта; чужой формат или битый JSON — копии нет.
 * @param raw - строка из localStorage
 */
function readCache(raw: string): DmScreenCache | null {
  try {
    const parsed = dmScreenCacheSchema.safeParse(JSON.parse(raw));

    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/**
 * Открытая ширма Мастера: записи сайта, разложенные окнами. Окна берутся из
 * одного из двух мест. У гостя ширма одна и лежит в localStorage. У
 * пользователя ширм несколько и они на сервере: страница ширмы
 * подключает открытую (`attach`), её изменения сохраняются с паузой, а при
 * уходе со страницы — сразу. Окна есть на экранах, где помещаются рядом с
 * контентом; на телефоне ширма — список записей. Окна стоят на большом
 * поле, а холст показывает его часть (`useDmScreenView`): новые окна и
 * раскладки встают в видимой части поля.
 *
 * Кроме окон, на ширме лежат области — рамки с подписью, которые собирают
 * окна в группы, — и соединения, линии между окнами и областями. Они
 * хранятся там же, где окна, особыми видами записи (сервер о них не знает),
 * но наружу отдаются отдельно: окнам они не соседи и в раскладки не встают.
 */
export const useDmScreen = createSharedComposable(() => {
  const toast = useToast();

  // Читается после монтирования: иначе отметки добавленных записей в
  // браузере разошлись бы с разметкой сервера
  const localWindows = useLocalStorage<Array<DmScreenWindow>>(
    DM_SCREEN_STORAGE_KEY,
    [],
    {
      initOnMounted: true,
      serializer: {
        read: readWindows,
        write: (value) => JSON.stringify(value),
      },
    },
  );

  /**
   * Копия ширмы из аккаунта: после обновления страницы ширма открывается с
   * неё сразу, а ответ сервера приходит следом. Читается сразу, не после
   * монтирования: ширма рисуется только в браузере, и копия нужна уже при
   * создании страницы.
   */
  const cachedScreen = useLocalStorage<DmScreenCache | null>(
    DM_SCREEN_CACHE_STORAGE_KEY,
    null,
    {
      serializer: {
        read: readCache,
        write: (value) => JSON.stringify(value),
      },
    },
  );

  /** Открытая ширма с сервера; без неё окна — гостевые из браузера. */
  const screenId = ref<string>();

  const remoteWindows = shallowRef<Array<DmScreenWindow>>([]);

  /** Есть изменения, ещё не ушедшие на сервер. */
  let isDirty = false;

  /** Окна открытой ширмы меняли с тех пор, как её подключили. */
  let isTouched = false;

  /**
   * Сохраняет окна открытой ширмы, если они менялись.
   * @param id - ширма, чьи окна сохраняются
   */
  async function save(id = screenId.value): Promise<void> {
    if (!id || !isDirty) {
      return;
    }

    isDirty = false;

    try {
      await saveDmScreenWindows(id, remoteWindows.value);
    } catch (error) {
      toast.add({
        title: getApiErrorMessage(error, DM_SCREEN_TEXT.errorSave),
        color: 'error',
      });
    }
  }

  const saveLater = useDebounceFn(() => save(), DM_SCREEN_SAVE_DELAY);

  /** Всё, что лежит на ширме: окна, области и соединения. */
  const stored = computed<Array<DmScreenWindow>>({
    get: () => (screenId.value ? remoteWindows.value : localWindows.value),
    set: (value) => {
      if (!screenId.value) {
        localWindows.value = value;

        return;
      }

      remoteWindows.value = value;
      isDirty = true;
      isTouched = true;
      void saveLater();
    },
  });

  /** Окна ширмы: записи сайта и заметки. */
  const windows = computed(() => stored.value.filter(isDmScreenCard));

  /** Области ширмы. */
  const areas = computed(() => stored.value.filter(isDmScreenArea));

  /** Соединения ширмы: записи, в чьём пути лежат концы и вид линии. */
  const links = computed(() => stored.value.filter(isDmScreenLink));

  /**
   * Подключает ширму с сервера: дальше окна читаются и пишутся в неё.
   * Ширма, уже открытая с копии из браузера, окна не теряет: если их
   * успели изменить, правки новее ответа сервера, а одинаковые окна
   * заново не рисуются.
   * @param id - идентификатор ширмы
   * @param initial - окна ширмы с сервера или из копии в браузере
   */
  function attach(id: string, initial: ReadonlyArray<DmScreenWindow>): void {
    if (
      screenId.value === id
      && (isTouched || isEqual(remoteWindows.value, initial))
    ) {
      return;
    }

    screenId.value = id;
    remoteWindows.value = [...initial];
    isDirty = false;
    isTouched = false;
  }

  /** Отключает ширму с сервера, досохранив изменения. */
  function detach(): void {
    void save();

    screenId.value = undefined;
    remoteWindows.value = [];
    isTouched = false;
  }

  /**
   * Досохраняет изменения, когда страницу закрывают или прячут: обычный
   * запрос браузер может оборвать.
   */
  function saveOnLeave(): void {
    if (!screenId.value || !isDirty) {
      return;
    }

    isDirty = false;
    saveDmScreenWindowsOnLeave(screenId.value, remoteWindows.value);
  }

  /** Убирает гостевую ширму из браузера: её перенесли в аккаунт или удалили. */
  function clearLocal(): void {
    localWindows.value = [];
  }

  const isWindowed = useMediaQuery(LAYOUT_DRAWER_QUERY);

  // Видимая часть поля: в ней встают новые окна и раскладки
  const { board, toBoardPoint, reveal: revealRect } = useDmScreenView();

  /** Окно, на которое указали вместо нового: недолго подсвечивается. */
  const highlightedId = refAutoReset<string | undefined>(
    undefined,
    DM_SCREEN_HIGHLIGHT_DURATION,
  );

  const topLayer = computed(() => getDmScreenTopLayer(windows.value));

  const visibleWindows = computed(() =>
    windows.value.filter((screenWindow) => !screenWindow.isMinimized),
  );

  const minimizedWindows = computed(() =>
    windows.value.filter((screenWindow) => screenWindow.isMinimized),
  );

  /**
   * Меняет поля окна.
   * @param id - окно
   * @param patch - новые значения полей
   */
  function update(id: string, patch: DmScreenWindowPatch): void {
    stored.value = stored.value.map((screenWindow) =>
      screenWindow.id === id ? { ...screenWindow, ...patch } : screenWindow,
    );
  }

  /**
   * Место и размер окон, пока их меняют за общую границу: окна показывают
   * их сразу, а в ширму они пишутся один раз, когда границу отпускают.
   */
  const previewRects = shallowRef<ReadonlyMap<string, DmScreenRect>>(new Map());

  /**
   * Показывает окна на новых местах, не записывая их; без окон — убирает
   * предпросмотр.
   * @param tiles - окна с новым местом и размером
   */
  function setPreviewRects(tiles: ReadonlyArray<DmScreenTile> = []): void {
    previewRects.value = new Map(tiles.map((tile) => [tile.id, tile]));
  }

  /**
   * Записывает место и размер нескольких окон одним изменением ширмы.
   * @param tiles - окна с новым местом и размером
   * @param patch - что ещё поменять у этих окон
   */
  function updateRects(
    tiles: ReadonlyArray<DmScreenTile>,
    patch: DmScreenWindowPatch = {},
  ): void {
    const rects = new Map(tiles.map((tile) => [tile.id, tile]));

    stored.value = stored.value.map((screenWindow) => {
      const rect = rects.get(screenWindow.id);

      return rect
        ? {
            ...screenWindow,
            ...patch,
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: rect.height,
          }
        : screenWindow;
    });
  }

  /**
   * Поднимает окно над остальными.
   * @param id - окно
   */
  function focus(id: string): void {
    const target = windows.value.find((screenWindow) => screenWindow.id === id);

    // Окно уже сверху: запись в localStorage не нужна
    if (!target || target.layer === topLayer.value) {
      return;
    }

    update(id, { layer: topLayer.value + 1 });
  }

  /**
   * Подводит обзор к окну, если его совсем не видно на холсте.
   * @param id - окно
   */
  function reveal(id: string): void {
    const target = stored.value.find((screenWindow) => screenWindow.id === id);

    if (target) {
      revealRect(target);
    }
  }

  /**
   * Добавляет запись в ширму окном. Уже добавленная запись не дублируется:
   * её окно разворачивается, встаёт сверху и подсвечивается, а обзор
   * подходит к нему, если оно было не видно.
   * @param request - запись, название и точка клика на поле
   * @returns добавлена ли новая запись
   */
  function add(request: DmScreenRequest): boolean {
    const result = appendDmScreenWindow(
      windows.value,
      request,
      board.value,
      crypto.randomUUID(),
    );

    stored.value = [...areas.value, ...result.windows, ...links.value];

    if (!result.isAdded) {
      highlightedId.value = result.windowId;
      reveal(result.windowId);
    }

    return result.isAdded;
  }

  /**
   * Кладёт на ширму пустую заметку окном рядом с местом клика. Если пустая
   * заметка уже есть, новая не создаётся: та разворачивается, встаёт сверху
   * и подсвечивается — иначе пустые заметки копились бы.
   * @param origin - точка клика на поле
   */
  function addNote(origin?: DmScreenPoint): void {
    const draft = windows.value.find(
      (screenWindow) =>
        isDmScreenNotePath(screenWindow.path) && !screenWindow.content?.trim(),
    );

    if (draft) {
      update(draft.id, { isMinimized: false, layer: topLayer.value + 1 });
      highlightedId.value = draft.id;
      reveal(draft.id);

      return;
    }

    const id = crypto.randomUUID();

    add({
      path: createDmScreenNotePath(id),
      title: DM_SCREEN_TEXT.noteTitle,
      origin,
    });
  }

  /** Сообщает, что на ширме больше нет места. */
  function notifyLimit(): void {
    toast.add({
      title: DM_SCREEN_TEXT.limitReached,
      color: 'warning',
      icon: DM_SCREEN_ICON.screen,
    });
  }

  /**
   * Ставит на поле новую область с обычным названием.
   * @param rect - место и размер области на поле
   * @returns идентификатор области; если на ширме нет места — ничего
   */
  function addArea(rect: DmScreenRect): string | undefined {
    if (stored.value.length >= DM_SCREEN_WINDOW_LIMIT) {
      notifyLimit();

      return undefined;
    }

    const id = crypto.randomUUID();

    stored.value = [
      ...stored.value,
      {
        id,
        path: createDmScreenAreaPath(id),
        title: DM_SCREEN_TEXT.areaTitle,
        ...rect,
        layer: DM_SCREEN_AREA_LAYER,
        isMinimized: false,
      },
    ];

    return id;
  }

  /**
   * Проводит линию между сторонами двух окон или областей.
   * @param from - откуда идёт линия
   * @param to - куда она приходит
   * @returns идентификатор соединения; если на ширме нет места — ничего
   */
  function addLink(
    from: DmScreenLinkEnd,
    to: DmScreenLinkEnd,
  ): string | undefined {
    if (stored.value.length >= DM_SCREEN_WINDOW_LIMIT) {
      notifyLimit();

      return undefined;
    }

    const id = crypto.randomUUID();

    stored.value = [...stored.value, createDmScreenLinkRecord(id, from, to)];

    return id;
  }

  /**
   * Открывает в окне другую запись: вкладку класса, подрасу и т. п.
   * @param id - окно
   * @param path - адрес записи
   */
  function navigate(id: string, path: string): void {
    update(id, { path });
  }

  /**
   * Убирает с ширмы окно, область или соединение. Окна убранной области
   * остаются, а линии, которые шли к убранному, пропадают вместе с ним.
   * @param id - окно, область или соединение
   */
  function close(id: string): void {
    stored.value = removeDmScreenRecord(stored.value, id);
  }

  /** Убирает с ширмы все окна, заметки, области и соединения. */
  function clear(): void {
    stored.value = [];
  }

  /**
   * Сворачивает окно в плашку внизу экрана.
   * @param id - окно
   */
  function minimize(id: string): void {
    update(id, { isMinimized: true });
  }

  /**
   * Сворачивает или разворачивает все окна разом; области и соединения не
   * сворачиваются.
   * @param isMinimized - свернуть окна или развернуть
   */
  function setAllMinimized(isMinimized: boolean): void {
    stored.value = stored.value.map((screenWindow) =>
      isDmScreenCard(screenWindow)
        ? { ...screenWindow, isMinimized }
        : screenWindow,
    );
  }

  /** Сворачивает все окна в плашки: холст освобождается целиком. */
  function minimizeAll(): void {
    setAllMinimized(true);
  }

  /** Разворачивает все свёрнутые окна на их прежних местах. */
  function restoreAll(): void {
    setAllMinimized(false);
  }

  /**
   * Разворачивает свёрнутое окно поверх остальных.
   * @param id - окно
   */
  function restore(id: string): void {
    update(id, { isMinimized: false, layer: topLayer.value + 1 });
  }

  /**
   * Раскладывает все окна ровной сеткой на видимой части поля, свёрнутые
   * тоже разворачиваются. Порядок — как окна стоят сейчас (сверху вниз,
   * слева направо), свёрнутые встают в конец, чтобы раскладка не
   * перемешивала окна.
   * @param grid - сколько колонок и рядов в сетке; без неё ширма подбирает
   * сетку сама
   */
  function arrange(grid?: DmScreenGrid): void {
    const ordered = sortBy(windows.value, ['isMinimized', 'y', 'x']);

    updateRects(
      arrangeDmScreenWindows(
        ordered.map((screenWindow) => screenWindow.id),
        board.value,
        grid,
      ),
      { isMinimized: false },
    );
  }

  /**
   * Есть ли запись в ширме, в том числе в свёрнутом окне.
   * @param path - адрес записи
   */
  function isAdded(path: string): boolean {
    return windows.value.some((screenWindow) => screenWindow.path === path);
  }

  return {
    isWindowed,
    screenId: readonly(screenId),
    // Не `readonly`: у ссылки на localStorage тип записи шире типа чтения
    // (допускает `null` для удаления ключа), и обёртка отдала бы наружу его
    localWindows: computed<ReadonlyArray<DmScreenWindow>>(
      () => localWindows.value,
    ),
    // Наружу только чтение: записи меняют действия ширмы
    windows: computed<ReadonlyArray<DmScreenWindow>>(() => windows.value),
    areas: computed<ReadonlyArray<DmScreenWindow>>(() => areas.value),
    links: computed<ReadonlyArray<DmScreenWindow>>(() => links.value),
    /** Всё содержимое ширмы, как оно хранится: окна, области, соединения. */
    storedWindows: computed<ReadonlyArray<DmScreenWindow>>(() => stored.value),
    cachedScreen,
    attach,
    detach,
    saveOnLeave,
    clearLocal,
    board,
    toBoardPoint,
    highlightedId: readonly(highlightedId),
    visibleWindows,
    minimizedWindows,
    add,
    addNote,
    addArea,
    addLink,
    arrange,
    navigate,
    close,
    clear,
    minimize,
    minimizeAll,
    restore,
    restoreAll,
    focus,
    reveal,
    update,
    updateRects,
    previewRects: shallowReadonly(previewRects),
    setPreviewRects,
    isAdded,
  };
});
