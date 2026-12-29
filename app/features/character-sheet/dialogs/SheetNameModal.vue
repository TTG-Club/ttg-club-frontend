<script setup lang="ts">
  import { useCharacterSheet } from '../composables';
  import { SHEET_BODY_LABELS, SHEET_LABELS, SHEET_TEXT } from '../model';

  /**
   * Имя персонажа, как в core-app: правится черновик, лист меняется только
   * кнопкой «Сохранить» или клавишей Enter.
   */
  const isOpen = defineModel<boolean>('open', { default: false });

  const { name, rename } = useCharacterSheet();

  const draft = ref('');

  const isSaveDisabled = computed(() => !draft.value.trim());

  watch(isOpen, (open) => {
    if (open) {
      draft.value = name.value;
    }
  });

  function close(): void {
    isOpen.value = false;
  }

  function save(): void {
    if (isSaveDisabled.value) {
      return;
    }

    rename(draft.value.trim());
    close();
  }
</script>

<template>
  <UModal
    v-model:open="isOpen"
    :title="SHEET_BODY_LABELS.name"
    :ui="{ content: 'sm:max-w-lg', footer: 'justify-end' }"
  >
    <template #body>
      <UFormField :label="SHEET_LABELS.name">
        <UInput
          v-model="draft"
          :placeholder="SHEET_TEXT.defaultName"
          autofocus
          class="w-full"
          @keydown.enter.prevent="save"
        />
      </UFormField>
    </template>

    <template #footer>
      <UButton
        :label="SHEET_TEXT.cancel"
        color="neutral"
        variant="ghost"
        @click.left.exact.prevent="close"
      />

      <UButton
        :label="SHEET_LABELS.save"
        :disabled="isSaveDisabled"
        @click.left.exact.prevent="save"
      />
    </template>
  </UModal>
</template>
