<script setup lang="ts">
  import type {
    BugReportScreenshot,
    BugReportType,
    DrawingTool,
  } from '../model';

  import { useBugReport } from '../composables';
  import {
    BRUSH_SIZE,
    BUG_REPORT_DESCRIPTION_MAX_LENGTH,
    BUG_REPORT_ICON,
    BUG_REPORT_TEXT,
    BUG_REPORT_TYPE_TABS,
    BUG_REPORT_TYPE_TEXT,
    DEFAULT_BRUSH_COLOR,
    DEFAULT_BUG_REPORT_TYPE,
    DRAWING_TOOL_BUTTONS,
    getScreenshotLabel,
    isBugReportType,
    MAX_BUG_REPORT_SCREENSHOTS,
    SCREENSHOT_THUMBNAIL_CLASS,
    SCREENSHOT_THUMBNAIL_INACTIVE_CLASS,
  } from '../model';
  import {
    BugReportAuthor,
    BugReportCanvas,
    BugReportColorPicker,
    BugReportTextContext,
  } from './ui';

  /**
   * Окно баг-репорта или пожелания, как на new.ttg.club: вкладка типа,
   * описание, страница, выделенный текст и до пяти скриншотов с пометками.
   * Скриншоты вставляются из буфера обмена или выбираются файлами, у каждого
   * свой холст.
   */
  const { isOpen, pageUrl, textSelection, clearTextSelection, close, submit } =
    useBugReport();

  const toast = useToast();

  type CanvasInstance = InstanceType<typeof BugReportCanvas>;

  const fileInput = useTemplateRef<HTMLInputElement>('fileInput');

  const description = ref('');
  const brushColor = ref(DEFAULT_BRUSH_COLOR);
  const tool = ref<DrawingTool>('brush');
  const isSubmitting = ref(false);

  /** Приложенные скриншоты в порядке миниатюр. */
  const screenshots = shallowRef<BugReportScreenshot[]>([]);

  /** Скриншот, открытый на холсте. */
  const activeScreenshotId = ref<string | null>(null);

  /** Холсты по ключу скриншота: у каждого снимка свои пометки. */
  const canvases = shallowReactive(new Map<string, CanvasInstance>());

  /**
   * Функции-рефы холстов, по одной на скриншот. Создаются при добавлении
   * снимка: функция должна оставаться той же между отрисовками, иначе Vue
   * снимает и ставит реф на каждом рендере.
   */
  const canvasRefSetters = new Map<string, (element: unknown) => void>();

  /** Что отправляем: баг или пожелание. */
  const reportType = ref<BugReportType>(DEFAULT_BUG_REPORT_TYPE);

  const typeText = computed(() => BUG_REPORT_TYPE_TEXT[reportType.value]);

  /**
   * Переключает тип записи по вкладке.
   * @param value - значение вкладки
   */
  function onTypeChange(value: string | number): void {
    if (isBugReportType(value)) {
      reportType.value = value;
    }
  }

  const hasScreenshot = computed(() => screenshots.value.length > 0);

  const canAddScreenshot = computed(
    () => screenshots.value.length < MAX_BUG_REPORT_SCREENSHOTS,
  );

  const activeCanvas = computed(() =>
    activeScreenshotId.value
      ? canvases.get(activeScreenshotId.value)
      : undefined,
  );

  const canUndo = computed<boolean>(() => !!activeCanvas.value?.hasStrokes);

  /** Миниатюры: подпись и вид открытого снимка. */
  const screenshotTiles = computed(() =>
    screenshots.value.map((screenshot, index) => {
      const isActive = screenshot.id === activeScreenshotId.value;

      return {
        ...screenshot,
        setCanvasRef: canvasRefSetters.get(screenshot.id),
        label: getScreenshotLabel(index),
        isActive,
        thumbnailClass: isActive
          ? SCREENSHOT_THUMBNAIL_CLASS
          : SCREENSHOT_THUMBNAIL_INACTIVE_CLASS,
      };
    }),
  );

  const hasDescription = computed(() => !!description.value.trim());

  /** Скриншот говорит сам за себя, поэтому описание к нему необязательно. */
  const isValid = computed(() => hasDescription.value || hasScreenshot.value);

  const submitHint = computed(() =>
    isValid.value ? '' : BUG_REPORT_TEXT.submitDisabledHint,
  );

  const toolButtons = computed(() =>
    DRAWING_TOOL_BUTTONS.map(
      (button) =>
        ({
          ...button,
          color: button.tool === tool.value ? 'primary' : 'neutral',
          variant: button.tool === tool.value ? 'solid' : 'ghost',
        }) as const,
    ),
  );

  const screenshotAreaClass = computed(() =>
    hasScreenshot.value ? '' : 'flex flex-col self-stretch',
  );

  const toolbarClass = computed(() =>
    hasScreenshot.value ? '' : 'pointer-events-none opacity-40',
  );

  /**
   * Проверяет, что реф указывает на смонтированный холст, а не на `null`.
   * @param value - то, что Vue передаёт в функцию-реф
   */
  function isCanvasInstance(value: unknown): value is CanvasInstance {
    return (
      typeof value === 'object' && value !== null && 'exportToBlob' in value
    );
  }

  /**
   * Функция-реф холста скриншота: запоминает смонтированный холст и забывает
   * размонтированный.
   * @param id - ключ скриншота
   */
  function createCanvasRefSetter(id: string): (element: unknown) => void {
    return (element: unknown) => {
      if (isCanvasInstance(element)) {
        canvases.set(id, element);
      } else {
        canvases.delete(id);
      }
    };
  }

  /**
   * Прикладывает картинки в конец списка и открывает последнюю. Не влезшие в
   * лимит отбрасываются с уведомлением.
   * @param files - картинки из буфера обмена или выбора файлов
   */
  function addScreenshots(files: ReadonlyArray<Blob>): void {
    const freeSlots = MAX_BUG_REPORT_SCREENSHOTS - screenshots.value.length;

    const addedScreenshots = files
      .slice(0, Math.max(0, freeSlots))
      .map((file) => ({
        id: crypto.randomUUID(),
        url: URL.createObjectURL(file),
      }));

    for (const screenshot of addedScreenshots) {
      canvasRefSetters.set(screenshot.id, createCanvasRefSetter(screenshot.id));
    }

    const lastAdded = addedScreenshots.at(-1);

    if (lastAdded) {
      screenshots.value = [...screenshots.value, ...addedScreenshots];
      activeScreenshotId.value = lastAdded.id;
    }

    if (files.length > addedScreenshots.length) {
      toast.add({
        title: BUG_REPORT_TEXT.screenshotsLimit,
        color: 'warning',
        icon: BUG_REPORT_ICON.screenshotsLimit,
      });
    }
  }

  /**
   * Убирает скриншот и освобождает его картинку.
   * @param id - ключ скриншота
   */
  function forgetScreenshot(id: string): void {
    const removed = screenshots.value.find(
      (screenshot) => screenshot.id === id,
    );

    if (removed) {
      URL.revokeObjectURL(removed.url);
    }

    canvasRefSetters.delete(id);

    screenshots.value = screenshots.value.filter(
      (screenshot) => screenshot.id !== id,
    );
  }

  /** Убирает открытый скриншот и открывает соседний. */
  function removeActiveScreenshot(): void {
    const id = activeScreenshotId.value;

    if (!id) {
      return;
    }

    const index = screenshots.value.findIndex(
      (screenshot) => screenshot.id === id,
    );

    forgetScreenshot(id);

    const neighbour =
      screenshots.value[Math.min(index, screenshots.value.length - 1)];

    activeScreenshotId.value = neighbour?.id ?? null;
  }

  /**
   * Открывает скриншот на холсте.
   * @param id - ключ скриншота
   */
  function openScreenshot(id: string): void {
    activeScreenshotId.value = id;
  }

  /** Убирает все скриншоты и освобождает их картинки. */
  function removeAllScreenshots(): void {
    for (const screenshot of screenshots.value) {
      URL.revokeObjectURL(screenshot.url);
    }

    canvasRefSetters.clear();
    screenshots.value = [];
    activeScreenshotId.value = null;
  }

  function pickFile(): void {
    fileInput.value?.click();
  }

  /**
   * Берёт выбранные файлы скриншотов.
   * @param event - выбор файлов
   */
  function onFileChange(event: Event): void {
    const input = event.target;

    if (!(input instanceof HTMLInputElement)) {
      return;
    }

    addScreenshots([...(input.files ?? [])]);

    input.value = '';
  }

  /**
   * @param value - инструмент рисования
   */
  function selectTool(value: DrawingTool): void {
    tool.value = value;
  }

  function undo(): void {
    activeCanvas.value?.undo();
  }

  /** Сбрасывает форму, когда окно закрыто. */
  function reset(): void {
    description.value = '';
    brushColor.value = DEFAULT_BRUSH_COLOR;
    tool.value = 'brush';
    removeAllScreenshots();
  }

  async function send(): Promise<void> {
    if (!isValid.value || isSubmitting.value) {
      return;
    }

    isSubmitting.value = true;

    try {
      // Скриншоты уходят в порядке миниатюр, каждый со своими пометками
      const exported = await Promise.all(
        screenshots.value.map((screenshot) =>
          canvases.get(screenshot.id)?.exportToBlob(),
        ),
      );

      const blobs = exported.filter((blob) => blob instanceof Blob);

      await submit(
        description.value.trim() || BUG_REPORT_TEXT.screenshotOnlyDescription,
        blobs,
        reportType.value,
      );
    } finally {
      isSubmitting.value = false;
    }
  }

  /**
   * Ctrl или Cmd + Enter отправляет репорт из поля описания.
   * @param event - нажатие клавиши
   */
  function onDescriptionKeydown(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      void send();
    }
  }

  // Окно живёт между открытиями, поэтому каждое начинается с бага
  watch(isOpen, (opened) => {
    reportType.value = DEFAULT_BUG_REPORT_TYPE;

    if (!opened) {
      reset();
    }
  });

  // Картинки из буфера перехватываем до поля описания, иначе их не вставить
  useEventListener(
    'paste',
    (event: ClipboardEvent) => {
      if (!isOpen.value) {
        return;
      }

      const files = [...(event.clipboardData?.items ?? [])]
        .filter((clipboardItem) => clipboardItem.type.startsWith('image/'))
        .map((clipboardItem) => clipboardItem.getAsFile())
        .filter((file) => file !== null);

      if (!files.length) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();
      addScreenshots(files);
    },
    { capture: true },
  );

  onScopeDispose(removeAllScreenshots);
</script>

<template>
  <UModal
    v-model:open="isOpen"
    :title="typeText.title"
    class="sm:w-fit sm:max-w-[90vw]"
  >
    <template #body>
      <div class="flex flex-col gap-4 lg:flex-row">
        <!-- Скриншот на телефоне не нужен: снимок экрана там не вставить -->
        <div class="hidden shrink-0 gap-2 lg:flex">
          <div class="flex flex-col gap-2">
            <div
              :class="screenshotAreaClass"
              class="max-h-[70vh] min-w-75 overflow-auto rounded-lg border border-default"
            >
              <input
                ref="fileInput"
                type="file"
                accept="image/*"
                multiple
                class="hidden"
                @change="onFileChange"
              />

              <!-- Холсты всех снимков смонтированы: при переключении пометки не теряются -->
              <template v-if="hasScreenshot">
                <BugReportCanvas
                  v-for="tile in screenshotTiles"
                  v-show="tile.isActive"
                  :key="tile.id"
                  :ref="tile.setCanvasRef"
                  :screenshot-url="tile.url"
                  :brush-color="brushColor"
                  :brush-size="BRUSH_SIZE"
                  :tool="tool"
                  :active="tile.isActive"
                />
              </template>

              <button
                v-else
                type="button"
                class="flex min-h-100 w-75 flex-1 cursor-pointer flex-col items-center justify-center gap-2 bg-elevated p-4 text-center text-muted transition-colors hover:bg-accented/50"
                @click.left.exact.prevent="pickFile"
              >
                <UIcon
                  :name="BUG_REPORT_ICON.screenshot"
                  class="size-10"
                />

                <span class="text-sm font-medium text-highlighted">
                  {{ BUG_REPORT_TEXT.screenshot }}
                </span>

                <span class="text-xs">
                  {{ BUG_REPORT_TEXT.screenshotHint }}
                </span>

                <span class="text-xs">
                  {{ BUG_REPORT_TEXT.screenshotFile }}
                </span>
              </button>
            </div>

            <!-- Миниатюры приложенных скриншотов и плитка «добавить ещё» -->
            <div
              v-if="hasScreenshot"
              class="flex gap-2 overflow-x-auto"
            >
              <UButton
                v-for="tile in screenshotTiles"
                :key="tile.id"
                :title="tile.label"
                :aria-label="tile.label"
                :aria-pressed="tile.isActive"
                :class="tile.thumbnailClass"
                color="neutral"
                variant="outline"
                @click.left.exact.prevent="openScreenshot(tile.id)"
              >
                <img
                  :src="tile.url"
                  :alt="tile.label"
                  class="size-full object-cover"
                />

                <!-- Рамка открытого снимка поверх картинки -->
                <span
                  v-if="tile.isActive"
                  class="pointer-events-none absolute inset-0 rounded-md ring-2 ring-primary ring-inset"
                />
              </UButton>

              <UButton
                v-if="canAddScreenshot"
                :icon="BUG_REPORT_ICON.add"
                :title="BUG_REPORT_TEXT.addScreenshot"
                :aria-label="BUG_REPORT_TEXT.addScreenshot"
                color="neutral"
                variant="outline"
                class="size-14 shrink-0 justify-center border-dashed"
                @click.left.exact.prevent="pickFile"
              />
            </div>
          </div>

          <div
            :class="toolbarClass"
            class="flex flex-col items-center gap-2 rounded-lg border border-default bg-elevated p-2"
          >
            <BugReportColorPicker
              v-model="brushColor"
              :disabled="!hasScreenshot"
            />

            <USeparator />

            <UTooltip
              v-for="button in toolButtons"
              :key="button.tool"
              :text="button.label"
            >
              <UButton
                :icon="button.icon"
                :aria-label="button.label"
                :color="button.color"
                :variant="button.variant"
                :disabled="!hasScreenshot"
                size="sm"
                @click.left.exact.prevent="selectTool(button.tool)"
              />
            </UTooltip>

            <USeparator />

            <UTooltip :text="BUG_REPORT_TEXT.undo">
              <UButton
                :icon="BUG_REPORT_ICON.undo"
                :aria-label="BUG_REPORT_TEXT.undo"
                :disabled="!canUndo"
                color="neutral"
                variant="ghost"
                size="sm"
                @click.left.exact.prevent="undo"
              />
            </UTooltip>

            <USeparator class="mt-auto" />

            <UTooltip :text="BUG_REPORT_TEXT.removeScreenshot">
              <UButton
                :icon="BUG_REPORT_ICON.remove"
                :aria-label="BUG_REPORT_TEXT.removeScreenshot"
                :disabled="!hasScreenshot"
                color="error"
                variant="ghost"
                size="sm"
                @click.left.exact.prevent="removeActiveScreenshot"
              />
            </UTooltip>
          </div>
        </div>

        <div class="flex w-full shrink-0 flex-col gap-4 lg:w-100">
          <UTabs
            :model-value="reportType"
            :items="BUG_REPORT_TYPE_TABS"
            :content="false"
            size="sm"
            class="w-full"
            @update:model-value="onTypeChange"
          />

          <div class="flex flex-col gap-3">
            <BugReportAuthor />

            <p class="flex items-center gap-2 text-xs text-muted">
              <UIcon
                :name="BUG_REPORT_ICON.page"
                class="size-4 shrink-0"
              />

              <span class="break-all">
                {{ BUG_REPORT_TEXT.page }}: {{ pageUrl }}
              </span>
            </p>
          </div>

          <USeparator />

          <BugReportTextContext
            v-if="textSelection"
            :selection="textSelection"
            @clear="clearTextSelection"
          />

          <p
            v-else
            class="flex items-center gap-1.5 rounded-lg border border-dashed border-default bg-elevated px-3 py-2 text-xs text-muted"
          >
            <UIcon
              :name="BUG_REPORT_ICON.selection"
              class="size-4 shrink-0"
            />

            {{ BUG_REPORT_TEXT.selectionHint }}
          </p>

          <UFormField
            :label="typeText.description"
            :help="BUG_REPORT_TEXT.submitHint"
            :required="!hasScreenshot"
          >
            <UTextarea
              v-model="description"
              :placeholder="typeText.descriptionPlaceholder"
              :maxlength="BUG_REPORT_DESCRIPTION_MAX_LENGTH"
              :rows="6"
              autoresize
              class="w-full"
              @keydown="onDescriptionKeydown"
            />
          </UFormField>
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full items-center justify-end gap-2">
        <span
          v-if="submitHint"
          class="mr-auto text-xs text-muted"
        >
          {{ submitHint }}
        </span>

        <UButton
          :label="BUG_REPORT_TEXT.cancel"
          color="neutral"
          variant="ghost"
          @click.left.exact.prevent="close"
        />

        <UButton
          :label="BUG_REPORT_TEXT.submit"
          :loading="isSubmitting"
          :disabled="!isValid"
          @click.left.exact.prevent="send"
        />
      </div>
    </template>
  </UModal>
</template>
