<script setup lang="ts">
  import type {
    DmScreenPoint,
    DmScreenRect,
    DmScreenResizeEdges,
    DmScreenTile,
    DmScreenWindow,
  } from '../model';

  import {
    useDmScreen,
    useDmScreenAreas,
    useDmScreenView,
  } from '../composables';
  import {
    DM_SCREEN_ICON,
    DM_SCREEN_RESIZE_HANDLES,
    DM_SCREEN_TEXT,
    DM_SCREEN_TITLE_MAX_LENGTH,
    getDmScreenAreaFrameStyle,
    getDmScreenAreaLabelStyle,
    getDmScreenAreaMembers,
    getDmScreenRectStyle,
    isOutsideDmScreenControl,
    isOutsideDmScreenElement,
    keepDmScreenWindowOnField,
    moveDmScreenArea,
    resizeDmScreenWindow,
    selectDmScreenInputText,
    toDmScreenAreaTitle,
  } from '../model';

  /** С чего началось перетаскивание или растягивание области. */
  interface AreaGesture {
    pointer: DmScreenPoint;
    rect: DmScreenRect;
    /** Стороны, за которые тянут; без них область двигают целиком. */
    edges?: DmScreenResizeEdges;
    /** Что едет вместе с областью: окна и вложенные области в ней. */
    members: ReadonlyArray<DmScreenTile>;
  }

  /**
   * Область на поле ширмы: рамка с подписью у левого верхнего угла, как у
   * секции в Figma. За подпись область двигают — вместе с окнами, которые в
   * ней стоят; двойной клик по подписи её переименовывает. Растягивается
   * область за любую сторону или угол: окна при этом остаются на местах.
   *
   * Середина области указатель не ловит: за пустое место в ней поле
   * по-прежнему тянут и отдаляют колёсиком.
   */
  const { area } = defineProps<{
    area: DmScreenWindow;
  }>();

  const {
    windows,
    areas,
    board,
    close,
    update,
    updateRects,
    previewRects,
    setPreviewRects,
  } = useDmScreen();

  const { view } = useDmScreenView();

  const { renamingId, startRename, stopRename } = useDmScreenAreas();

  /** Жест, который идёт сейчас. */
  let gesture: AreaGesture | undefined;

  /** Куда область и её окна встанут, когда её отпустят. */
  let movedTiles: Array<DmScreenTile> | undefined;

  /** Размер области, пока её растягивают. */
  const liveRect = shallowRef<DmScreenRect>();

  /**
   * Показывает всей ширме размер области, пока её растягивают: за её
   * стороной идут линии соединений. Отпустили — показывать больше нечего.
   * @param resizedRect - размер области сейчас; без него жест закончился
   */
  function publishLiveRect(resizedRect: DmScreenRect | undefined): void {
    setPreviewRects(resizedRect ? [{ id: area.id, ...resizedRect }] : []);
  }

  watch(liveRect, publishLiveRect);

  // Место области на поле: под указателем, в общем предпросмотре (её двигают
  // вместе с окнами или с областью вокруг) или сохранённое
  const rect = computed<DmScreenRect>(
    () => liveRect.value ?? previewRects.value.get(area.id) ?? area,
  );

  const areaStyle = computed(() => getDmScreenRectStyle(rect.value));

  const frameStyle = computed(() => getDmScreenAreaFrameStyle(view.value.zoom));

  const labelStyle = computed(() =>
    getDmScreenAreaLabelStyle(rect.value.width, view.value.zoom),
  );

  const isRenaming = computed(() => renamingId.value === area.id);

  const draftTitle = ref(area.title);

  /** Кладёт в поле ввода нынешнее название области. */
  function resetDraftTitle(): void {
    draftTitle.value = area.title;
  }

  // Правку открывают и отсюда, и сразу после рисования области
  whenever(isRenaming, resetDraftTitle);

  /** Открывает подпись для правки. */
  function renameArea(): void {
    startRename(area.id);
  }

  /** Записывает новое название; пустое — прежнее остаётся. */
  function commitRename(): void {
    // Поле уже закрыто (Enter, Esc или нажатие мимо), а потеря фокуса
    // пришла следом
    if (!isRenaming.value) {
      return;
    }

    const title = toDmScreenAreaTitle(draftTitle.value, area.title);

    if (title) {
      update(area.id, { title });
    }

    stopRename();
  }

  const label = useTemplateRef<HTMLElement>('label');

  /**
   * Нажатие мимо поля ввода тоже записывает название. Потери фокуса для
   * этого мало: нажатие на пустое место поля фокус не забирает.
   * @param event - нажатие где угодно на странице
   */
  function commitRenameOutside(event: PointerEvent): void {
    if (isOutsideDmScreenElement(event.target, label.value)) {
      commitRename();
    }
  }

  // На перехвате: холст отменяет своё нажатие раньше, чем оно всплывёт
  useEventListener('pointerdown', commitRenameOutside, { capture: true });

  /** Убирает область; окна остаются на поле. */
  function removeArea(): void {
    close(area.id);
  }

  /**
   * Начало жеста: указатель закрепляется за подписью или ручкой.
   * @param event - нажатие
   * @param edges - стороны, за которые тянут; без них область двигают
   */
  function startGesture(
    event: PointerEvent,
    edges?: DmScreenResizeEdges,
  ): void {
    if (!(event.currentTarget instanceof HTMLElement)) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);

    gesture = {
      pointer: { x: event.clientX, y: event.clientY },
      rect: rect.value,
      edges,
      members: edges
        ? []
        : getDmScreenAreaMembers(area, windows.value, areas.value),
    };
  }

  /**
   * Область берут за подпись. С кнопки в подписи она не тянется: клик до
   * кнопки не дошёл бы.
   * @param event - нажатие на подпись
   */
  function startDrag(event: PointerEvent): void {
    if (!isOutsideDmScreenControl(event.target)) {
      return;
    }

    event.preventDefault();
    startGesture(event);
  }

  /**
   * Область берут за сторону или угол.
   * @param edges - за какие стороны тянут
   * @param event - нажатие на ручку
   */
  function startResize(edges: DmScreenResizeEdges, event: PointerEvent): void {
    startGesture(event, edges);
  }

  /**
   * Указатель двигается: область меняет размер или едет за ним вместе со
   * своими окнами. Окна показывают новые места сразу, а в ширму они пишутся
   * один раз, когда область отпустят.
   * @param event - движение указателя
   */
  function moveGesture(event: PointerEvent): void {
    if (!gesture) {
      return;
    }

    const delta = {
      x: (event.clientX - gesture.pointer.x) / view.value.zoom,
      y: (event.clientY - gesture.pointer.y) / view.value.zoom,
    };

    if (gesture.edges) {
      liveRect.value = keepDmScreenWindowOnField(
        resizeDmScreenWindow(gesture.rect, gesture.edges, delta, board.value),
      );

      return;
    }

    movedTiles = moveDmScreenArea(
      { id: area.id, ...gesture.rect },
      gesture.members,
      delta,
    );

    setPreviewRects(movedTiles);
  }

  /** Жест закончился: новые места и размер записываются в ширму. */
  function endGesture(): void {
    const finishedGesture = gesture;
    const resizedRect = liveRect.value;
    const finalTiles = movedTiles;

    gesture = undefined;
    liveRect.value = undefined;
    movedTiles = undefined;

    if (!finishedGesture) {
      return;
    }

    if (resizedRect) {
      update(area.id, resizedRect);
    }

    if (finalTiles) {
      updateRects(finalTiles);
      setPreviewRects();
    }
  }
</script>

<template>
  <section
    :aria-label="area.title"
    :style="areaStyle"
    class="group/area pointer-events-none absolute"
  >
    <div
      :style="frameStyle"
      class="size-full rounded-xl border-dashed border-accented bg-elevated/30 transition-colors group-hover/area:border-primary"
    />

    <!-- Подпись над левым верхним углом: на отдалённом поле она не мельчает -->
    <div
      ref="label"
      :style="labelStyle"
      class="absolute bottom-full left-0 flex origin-bottom-left items-center gap-1 pb-1"
    >
      <UInput
        v-if="isRenaming"
        v-model="draftTitle"
        :maxlength="DM_SCREEN_TITLE_MAX_LENGTH"
        :placeholder="DM_SCREEN_TEXT.areaNamePlaceholder"
        :aria-label="DM_SCREEN_TEXT.areaNamePlaceholder"
        autofocus
        size="xs"
        class="pointer-events-auto w-56 max-w-full"
        @focus="selectDmScreenInputText"
        @blur="commitRename"
        @keydown.enter.prevent="commitRename"
        @keydown.esc.prevent.stop="stopRename"
      />

      <template v-else>
        <UTooltip :text="DM_SCREEN_TEXT.areaLabelHint">
          <div
            class="pointer-events-auto flex min-w-0 cursor-move touch-none items-center gap-1 rounded-md px-1.5 py-0.5 text-sm text-muted select-none hover:bg-elevated hover:text-highlighted"
            @pointerdown.left="startDrag"
            @pointermove="moveGesture"
            @pointerup="endGesture"
            @pointercancel="endGesture"
            @dblclick.left.exact.prevent="renameArea"
          >
            <UIcon
              :name="DM_SCREEN_ICON.area"
              class="size-4 shrink-0"
            />

            <span class="truncate">{{ area.title }}</span>
          </div>
        </UTooltip>

        <UTooltip :text="DM_SCREEN_TEXT.areaRemove">
          <UButton
            :icon="DM_SCREEN_ICON.close"
            :aria-label="DM_SCREEN_TEXT.areaRemove"
            color="neutral"
            variant="ghost"
            size="xs"
            class="pointer-events-auto opacity-0 group-hover/area:opacity-100 focus-visible:opacity-100"
            @click.left.exact.prevent="removeArea"
          />
        </UTooltip>
      </template>
    </div>

    <!-- Ручки поверх рамки: углы после сторон, поэтому выше них -->
    <div
      v-for="resizeHandle in DM_SCREEN_RESIZE_HANDLES"
      :key="resizeHandle.key"
      aria-hidden="true"
      class="pointer-events-auto absolute touch-none"
      :class="resizeHandle.class"
      @pointerdown.left.prevent="startResize(resizeHandle.edges, $event)"
      @pointermove="moveGesture"
      @pointerup="endGesture"
      @pointercancel="endGesture"
    />
  </section>
</template>
