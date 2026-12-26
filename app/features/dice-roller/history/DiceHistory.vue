<script setup lang="ts">
  import { useDiceHistory } from '../composables';
  import { ROLL_HISTORY_ICON, ROLL_HISTORY_TEXT } from '../model';
  import DiceHistoryInput from './DiceHistoryInput.vue';
  import DiceHistoryItem from './DiceHistoryItem.vue';
  import DiceHistoryToggle from './DiceHistoryToggle.vue';

  /**
   * Окно истории бросков в правом нижнем углу. Пока оно открыто, броски
   * попадают сюда, а не в уведомления. На десктопе окно открывается
   * плавающей кнопкой, на телефоне — кнопкой в нижней панели. На телефоне
   * окно закрывает половину экрана, поэтому крестик есть и в заголовке.
   */
  const { entries, isOpen, clear, close } = useDiceHistory();

  const list = useTemplateRef('list');

  function scrollDown() {
    list.value?.scrollTo({ top: list.value.scrollHeight });
  }

  watch(() => entries.value.length, scrollDown, { flush: 'post' });
  watch(isOpen, scrollDown, { flush: 'post' });
</script>

<template>
  <section
    v-if="isOpen"
    :aria-label="ROLL_HISTORY_TEXT.title"
    class="fixed inset-x-2 bottom-[calc(var(--navbar-height)+0.5rem)] z-90 flex h-[60dvh] flex-col rounded-lg border border-default bg-elevated shadow-lg md:inset-x-auto md:right-4 md:bottom-20 md:fixed-scrollbar-offset md:h-[min(60dvh,32rem)] md:w-96"
  >
    <header
      class="flex items-center justify-between border-b border-default py-1 pr-1 pl-3"
    >
      {{ ROLL_HISTORY_TEXT.title }}

      <div class="flex items-center gap-2">
        <UTooltip :text="ROLL_HISTORY_TEXT.clear">
          <UButton
            :icon="ROLL_HISTORY_ICON.clear"
            :aria-label="ROLL_HISTORY_TEXT.clear"
            color="neutral"
            variant="ghost"
            @click.left.exact.prevent="clear"
          />
        </UTooltip>

        <UButton
          :icon="ROLL_HISTORY_ICON.close"
          :aria-label="ROLL_HISTORY_TEXT.close"
          color="neutral"
          variant="ghost"
          size="xl"
          class="md:hidden"
          @click.left.exact.prevent="close"
        />
      </div>
    </header>

    <div
      ref="list"
      class="flex flex-auto flex-col overflow-y-auto px-2"
    >
      <p
        v-if="!entries.length"
        class="m-auto text-sm text-muted"
      >
        {{ ROLL_HISTORY_TEXT.empty }}
      </p>

      <div
        v-else
        class="mt-auto"
      >
        <DiceHistoryItem
          v-for="entry in entries"
          :key="entry.id"
          :entry="entry"
        />
      </div>
    </div>

    <div class="p-2">
      <DiceHistoryInput />
    </div>
  </section>

  <!-- Как плавающая кнопка старого SPA: круг 40px цвета всплывающих окон -->
  <div
    class="fixed right-4 bottom-6 z-90 fixed-scrollbar-offset hidden md:block"
  >
    <DiceHistoryToggle
      class="size-10 justify-center rounded-full bg-elevated p-2 text-default shadow-lg"
    />
  </div>
</template>
