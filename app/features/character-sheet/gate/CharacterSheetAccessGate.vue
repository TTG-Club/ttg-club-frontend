<script setup lang="ts">
  import { AuthModal } from '~user/auth-modal';

  import { SHEET_ICON, SHEET_TEXT } from '../model';

  /**
   * Пускает к листу персонажа вошедших пользователей, гостю предлагает войти.
   */
  const { isLoggedIn, pending } = useUser();

  const isAuthOpen = ref(false);

  function openAuth(): void {
    isAuthOpen.value = true;
  }
</script>

<template>
  <slot v-if="isLoggedIn" />

  <template v-else>
    <UEmpty
      :icon="SHEET_ICON.accessGuest"
      :title="SHEET_TEXT.authRequired"
      :description="SHEET_TEXT.authDescription"
      variant="naked"
    >
      <template #actions>
        <UButton
          :label="SHEET_TEXT.signIn"
          :loading="pending"
          @click.left.exact.prevent="openAuth"
        />
      </template>
    </UEmpty>

    <AuthModal v-model="isAuthOpen" />
  </template>
</template>
