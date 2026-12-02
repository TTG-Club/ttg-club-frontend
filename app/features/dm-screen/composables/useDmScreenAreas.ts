import type { DmScreenRect } from '../model';

import { sortDmScreenAreas } from '../model';
import { useDmScreen } from './useDmScreen';

/**
 * Области ширмы: рамки с подписью, которыми мастер собирает окна в группы,
 * как секции в Figma. Область рисуют на поле после кнопки «Нарисовать область»; её
 * двигают за подпись — вместе с окнами внутри, — а двойной клик по подписи
 * её переименовывает.
 *
 * Здесь общее состояние жестов: рисуют ли область сейчас и чью подпись
 * правят. Сами области лежат в ширме вместе с окнами.
 *
 * Побочные действия: `create` кладёт новую область в ширму, а значит пишет
 * её в localStorage или на сервер.
 */
export const useDmScreenAreas = createSharedComposable(() => {
  const { areas, addArea } = useDmScreen();

  /** Мастер рисует область: поле ждёт, пока её растянут. */
  const isDrawing = ref(false);

  /** Область, чью подпись сейчас правят. */
  const renamingId = ref<string>();

  /** Области в порядке отрисовки: вложенные лежат поверх больших. */
  const orderedAreas = computed(() => sortDmScreenAreas(areas.value));

  /** Начинает рисовать область или отменяет это. */
  function toggleDrawing(): void {
    isDrawing.value = !isDrawing.value;
  }

  /** Отменяет рисование области. */
  function stopDrawing(): void {
    isDrawing.value = false;
  }

  /**
   * Ставит нарисованную область на поле и сразу открывает её подпись для
   * правки: область без своего названия мало что говорит.
   * @param rect - место и размер области на поле
   */
  function create(rect: DmScreenRect): void {
    isDrawing.value = false;
    renamingId.value = addArea(rect);
  }

  /**
   * Открывает подпись области для правки.
   * @param id - область
   */
  function startRename(id: string): void {
    renamingId.value = id;
  }

  /** Закрывает правку подписи. */
  function stopRename(): void {
    renamingId.value = undefined;
  }

  return {
    orderedAreas,
    isDrawing: readonly(isDrawing),
    renamingId: readonly(renamingId),
    toggleDrawing,
    stopDrawing,
    create,
    startRename,
    stopRename,
  };
});
