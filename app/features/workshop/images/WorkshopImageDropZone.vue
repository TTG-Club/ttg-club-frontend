<script setup lang="ts">
  import { WORKSHOP_IMAGE_ICON, WORKSHOP_IMAGE_TEXT } from '../model';

  /**
   * Зона загрузки картинок: файлы можно перетащить или выбрать по нажатию.
   * Проверка типа и размера — на стороне получателя файлов.
   */
  const {
    isBusy = false,
    isFull = false,
    describedBy = undefined,
  } = defineProps<{
    /** Идёт загрузка или сохранение: новые файлы не принимаются. */
    isBusy?: boolean;
    /** Места больше нет: новые файлы не принимаются. */
    isFull?: boolean;
    /** Идентификатор заголовка, к которому относится зона. */
    describedBy?: string;
  }>();

  const emit = defineEmits<{
    /** Нажатие: пора открыть выбор файлов. */
    pick: [];
    /** Перетащенные файлы. */
    drop: [files: Array<File>];
  }>();

  const dropZone = useTemplateRef<HTMLButtonElement>('dropZone');

  const isDisabled = computed(() => isBusy || isFull);

  /**
   * Перетаскивают именно файлы, а не текст или ссылку. Неподходящие файлы
   * тоже принимаем: иначе браузер открыл бы их вместо редактора.
   * @param items - перетаскиваемое содержимое
   */
  function hasOnlyFiles(items: DataTransferItemList): boolean {
    return (
      items.length > 0 && Array.from(items).every(({ kind }) => kind === 'file')
    );
  }

  /**
   * Передаёт перетащенные файлы, если зона свободна.
   * @param files - перетащенные файлы
   */
  function handleDrop(files: Array<File> | null): void {
    if (files?.length && !isDisabled.value) {
      emit('drop', files);
    }
  }

  function handleClick(): void {
    if (!isDisabled.value) {
      emit('pick');
    }
  }

  const { isOverDropZone } = useDropZone(dropZone, {
    multiple: true,
    checkValidity: hasOnlyFiles,
    onDrop: handleDrop,
  });

  const icon = computed(() =>
    isBusy ? WORKSHOP_IMAGE_ICON.busy : WORKSHOP_IMAGE_ICON.upload,
  );

  const hint = computed(() => {
    if (isBusy) {
      return WORKSHOP_IMAGE_TEXT.dropBusy;
    }

    return isFull ? WORKSHOP_IMAGE_TEXT.galleryFull : WORKSHOP_IMAGE_TEXT.drop;
  });

  const stateClass = computed(() => {
    if (isDisabled.value) {
      return 'cursor-not-allowed border-default opacity-75';
    }

    return isOverDropZone.value
      ? 'cursor-pointer border-primary bg-elevated'
      : 'cursor-pointer border-default hover:border-primary';
  });
</script>

<template>
  <button
    ref="dropZone"
    type="button"
    class="flex w-full flex-col items-center gap-2 rounded-lg border-2 border-dashed bg-muted p-6 text-center text-sm text-muted transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    :class="stateClass"
    :aria-disabled="isDisabled"
    :aria-describedby="describedBy"
    @click.left.exact.prevent="handleClick"
  >
    <UIcon
      :name="icon"
      class="size-6"
      :class="{ 'animate-spin': isBusy }"
    />

    <span>{{ hint }}</span>
  </button>
</template>
