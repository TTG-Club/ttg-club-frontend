<script setup lang="ts">
  import type { DmScreenPoint } from '../model';

  import { useDmScreenAreas, useDmScreenView } from '../composables';
  import {
    DM_SCREEN_AREA_CANCEL_KEY,
    DM_SCREEN_TEXT,
    getDmScreenDrawnRect,
    getDmScreenRectStyle,
    toDmScreenAreaRect,
  } from '../model';

  /** Область растягивают: где нажали и где указатель сейчас, на поле. */
  interface AreaDraft {
    from: DmScreenPoint;
    to: DmScreenPoint;
  }

  /**
   * Слой рисования области поверх холста: пока он виден, протяжка по холсту
   * растягивает рамку будущей области, а не двигает поле и окна. Отпустили —
   * область встаёт на поле; простой щелчок ставит область обычного размера.
   * Esc отменяет рисование.
   */
  const { isDrawing, stopDrawing, create } = useDmScreenAreas();

  const { toBoardPoint, toCanvasRect } = useDmScreenView();

  const draft = shallowRef<AreaDraft>();

  // Рамка на холсте: поле могло быть отдалено и сдвинуто
  const draftStyle = computed(() =>
    draft.value
      ? getDmScreenRectStyle(
          toCanvasRect(getDmScreenDrawnRect(draft.value.from, draft.value.to)),
        )
      : undefined,
  );

  /**
   * Область начинают растягивать.
   * @param event - нажатие на холст
   */
  function startDraft(event: PointerEvent): void {
    if (!(event.currentTarget instanceof HTMLElement)) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);

    const fieldPoint = toBoardPoint({ x: event.clientX, y: event.clientY });

    draft.value = { from: fieldPoint, to: fieldPoint };
  }

  /**
   * Указатель двигается: рамка тянется за ним.
   * @param event - движение указателя
   */
  function moveDraft(event: PointerEvent): void {
    if (!draft.value) {
      return;
    }

    draft.value = {
      from: draft.value.from,
      to: toBoardPoint({ x: event.clientX, y: event.clientY }),
    };
  }

  /** Отпустили: область встаёт на поле. */
  function finishDraft(): void {
    const finishedDraft = draft.value;

    draft.value = undefined;

    if (finishedDraft) {
      create(
        toDmScreenAreaRect(
          getDmScreenDrawnRect(finishedDraft.from, finishedDraft.to),
        ),
      );
    }
  }

  /** Жест оборвался: рамка пропадает, рисование продолжается. */
  function cancelDraft(): void {
    draft.value = undefined;
  }

  /** Отменяет рисование области: нажали клавишу отмены. */
  function cancelDrawing(): void {
    if (isDrawing.value) {
      cancelDraft();
      stopDrawing();
    }
  }

  onKeyStroke(DM_SCREEN_AREA_CANCEL_KEY, cancelDrawing);
</script>

<template>
  <div
    v-if="isDrawing"
    class="absolute inset-0 cursor-crosshair touch-none"
    @pointerdown.left.prevent="startDraft"
    @pointermove="moveDraft"
    @pointerup="finishDraft"
    @pointercancel="cancelDraft"
  >
    <p
      class="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 rounded-lg border border-default bg-elevated px-3 py-1.5 text-sm text-highlighted shadow-lg"
    >
      {{ DM_SCREEN_TEXT.areaDrawHint }}
    </p>

    <div
      v-if="draftStyle"
      :style="draftStyle"
      class="pointer-events-none absolute rounded-xl border-2 border-dashed border-primary bg-primary/10"
    />
  </div>
</template>
