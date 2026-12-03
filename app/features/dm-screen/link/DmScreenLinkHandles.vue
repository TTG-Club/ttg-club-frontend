<script setup lang="ts">
  import type { DmScreenLinkEndName } from '../model';

  import { useDmScreenLinks, useDmScreenView } from '../composables';
  import {
    DM_SCREEN_LINK_END_NAMES,
    DM_SCREEN_LINK_MARK,
    DM_SCREEN_TEXT,
    getDmScreenPointStyle,
    toDmScreenAnchorDots,
    toDmScreenCanvasPoint,
  } from '../model';

  /**
   * Ручки на концах выделенной линии, как у соединений в Figma: в начале и
   * там, куда линия приходит. Ручку тянут, чтобы переставить конец на
   * другую сторону или другое окно. Пока её тянут, на сторонах окон и
   * областей видны точки, и конец садится на ближайшую; отпущенный в
   * стороне, он возвращается на место.
   *
   * Слой указатель не ловит, ловят только ручки.
   */
  const {
    selectedLine,
    isRerouting,
    rerouteAnchors,
    rerouteTarget,
    startReroute,
    moveReroute,
    cancelReroute,
    finishReroute,
  } = useDmScreenLinks();

  const { view, toBoardPoint } = useDmScreenView();

  const handles = computed(() => {
    const ends = selectedLine.value?.ends;

    return ends
      ? DM_SCREEN_LINK_END_NAMES.map((endName) => ({
          endName,
          style: getDmScreenPointStyle(
            toDmScreenCanvasPoint(ends[endName].point, view.value),
          ),
        }))
      : [];
  });

  // Точки, на которые конец может сесть: видны, только пока его тянут
  const targetDots = computed(() =>
    isRerouting.value
      ? toDmScreenAnchorDots(
          rerouteAnchors.value,
          rerouteTarget.value,
          view.value,
        )
      : [],
  );

  /**
   * Конец линии берут за ручку.
   * @param endName - какой конец
   * @param event - нажатие на ручку
   */
  function startDrag(endName: DmScreenLinkEndName, event: PointerEvent): void {
    if (!(event.currentTarget instanceof HTMLElement)) {
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);

    startReroute(endName, toBoardPoint({ x: event.clientX, y: event.clientY }));
  }

  /**
   * Указатель двигается: конец линии идёт за ним.
   * @param event - движение указателя
   */
  function moveDrag(event: PointerEvent): void {
    moveReroute(toBoardPoint({ x: event.clientX, y: event.clientY }));
  }
</script>

<template>
  <div class="pointer-events-none absolute inset-0">
    <div
      v-for="dot in targetDots"
      :key="dot.key"
      :style="dot.style"
      class="absolute size-3 -translate-1/2 rounded-full border-2 border-primary transition-transform"
      :class="dot.stateClass"
    />

    <UTooltip
      v-for="handle in handles"
      :key="handle.endName"
      :text="DM_SCREEN_TEXT.linkHandle"
    >
      <div
        v-bind="DM_SCREEN_LINK_MARK"
        :aria-label="DM_SCREEN_TEXT.linkHandle"
        :style="handle.style"
        class="pointer-events-auto absolute size-3.5 -translate-1/2 cursor-grab touch-none rounded-full border-2 border-primary bg-default shadow-md"
        @pointerdown.left.prevent="startDrag(handle.endName, $event)"
        @pointermove="moveDrag"
        @pointerup="finishReroute"
        @pointercancel="cancelReroute"
      />
    </UTooltip>
  </div>
</template>
