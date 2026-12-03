<script setup lang="ts">
  import type { DmScreenAnchor, DmScreenPoint } from '../model';

  import { useDmScreenLinks, useDmScreenView } from '../composables';
  import {
    DM_SCREEN_LINK_CANCEL_KEY,
    DM_SCREEN_LINK_LINE_CLASS,
    DM_SCREEN_LINK_SNAP_DISTANCE,
    DM_SCREEN_LINK_WIDTH,
    DM_SCREEN_TEXT,
    findDmScreenNearestAnchor,
    getDmScreenLinkCurve,
    toDmScreenAnchorDots,
    toDmScreenCanvasPoint,
  } from '../model';

  /** Линию тянут: от какой точки и где указатель сейчас, на поле. */
  interface LinkDraft {
    from: DmScreenAnchor;
    pointer: DmScreenPoint;
  }

  /**
   * Точки крепления поверх холста, пока мастер тянет линии: по одной на
   * середине каждой стороны каждого окна и области. Линию тянут от точки к
   * точке; отпущенная рядом с чужой точкой, она садится на неё, отпущенная
   * в стороне — пропадает. Esc выключает режим.
   *
   * Слой указатель не ловит, ловят только точки: поле под ним по-прежнему
   * двигают, а окна тянут.
   */
  const { anchors, isLinking, isEditing, stopLinking, connect } =
    useDmScreenLinks();

  const { view, toBoardPoint } = useDmScreenView();

  const draft = shallowRef<LinkDraft>();

  // Точка, на которую линия сядет, если отпустить её сейчас. Расстояние
  // притяжения задано на экране: на отдалённом поле оно то же
  const target = computed(() =>
    draft.value
      ? findDmScreenNearestAnchor(
          draft.value.pointer,
          anchors.value,
          draft.value.from.id,
          DM_SCREEN_LINK_SNAP_DISTANCE / view.value.zoom,
        )
      : undefined,
  );

  const dots = computed(() =>
    toDmScreenAnchorDots(anchors.value, target.value, view.value),
  );

  // Линия под указателем: к чужой точке она приходит под прямым углом, а
  // свободным концом — прямо в указатель
  const draftCurve = computed(() =>
    draft.value
      ? getDmScreenLinkCurve(
          {
            point: toDmScreenCanvasPoint(draft.value.from.point, view.value),
            side: draft.value.from.side,
          },
          {
            point: toDmScreenCanvasPoint(
              target.value?.point ?? draft.value.pointer,
              view.value,
            ),
            side: target.value?.side,
          },
        )
      : undefined,
  );

  /**
   * Линию начинают тянуть от точки.
   * @param anchor - точка крепления
   * @param event - нажатие на точку
   */
  function startDraft(anchor: DmScreenAnchor, event: PointerEvent): void {
    if (!(event.currentTarget instanceof HTMLElement)) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);

    draft.value = { from: anchor, pointer: anchor.point };
  }

  /**
   * Указатель двигается: линия тянется за ним.
   * @param event - движение указателя
   */
  function moveDraft(event: PointerEvent): void {
    if (!draft.value) {
      return;
    }

    draft.value = {
      from: draft.value.from,
      pointer: toBoardPoint({ x: event.clientX, y: event.clientY }),
    };
  }

  /** Отпустили: рядом с чужой точкой линия остаётся, иначе пропадает. */
  function finishDraft(): void {
    const finishedDraft = draft.value;
    const reachedAnchor = target.value;

    draft.value = undefined;

    if (finishedDraft && reachedAnchor) {
      connect(finishedDraft.from, reachedAnchor);
    }
  }

  /** Жест оборвался: линия пропадает. */
  function cancelDraft(): void {
    draft.value = undefined;
  }

  /**
   * Выключает режим соединения: нажали клавишу отмены. Пока открыта
   * настройка линии, та же клавиша закрывает её, а режим остаётся.
   */
  function cancelLinking(): void {
    if (isLinking.value && !isEditing.value) {
      cancelDraft();
      stopLinking();
    }
  }

  onKeyStroke(DM_SCREEN_LINK_CANCEL_KEY, cancelLinking);
</script>

<template>
  <div
    v-if="isLinking"
    class="pointer-events-none absolute inset-0"
  >
    <p
      class="absolute top-4 left-1/2 -translate-x-1/2 rounded-lg border border-default bg-elevated px-3 py-1.5 text-sm whitespace-nowrap text-highlighted shadow-lg"
    >
      {{ DM_SCREEN_TEXT.linkHint }}
    </p>

    <svg
      v-if="draftCurve"
      class="absolute inset-0 size-full"
      :class="DM_SCREEN_LINK_LINE_CLASS.primary"
    >
      <path
        :d="draftCurve"
        :stroke-width="DM_SCREEN_LINK_WIDTH"
        fill="none"
        stroke="currentColor"
        stroke-linecap="round"
      />
    </svg>

    <div
      v-for="dot in dots"
      :key="dot.key"
      :aria-label="DM_SCREEN_TEXT.linkAnchor"
      :style="dot.style"
      class="pointer-events-auto absolute size-3 -translate-1/2 cursor-crosshair touch-none rounded-full border-2 border-primary transition-transform hover:scale-150"
      :class="dot.stateClass"
      @pointerdown.left.prevent="startDraft(dot.anchor, $event)"
      @pointermove="moveDraft"
      @pointerup="finishDraft"
      @pointercancel="cancelDraft"
    />
  </div>
</template>
