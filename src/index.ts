export { createKoreUi, type KoreUi } from './plugin';
export { useKoreConfig } from './config';
export type { KoreButtonVariant, KoreColor, KoreConfig, KoreIconSource, KoreOptions, KoreSize, KoreToastPosition } from './config';
export type { KoreMessages } from './locale/es';
export { es } from './locale/es';
export { en } from './locale/en';

export { provideKoreErrors, type KoreError, type KoreErrorBag } from './composables/errors';
export type { KoreFieldProps } from './composables/field';

export { default as KoreButton } from './components/KoreButton.vue';
export { default as KoreField } from './components/KoreField.vue';
export { default as KoreIcon } from './components/KoreIcon.vue';
export { default as KoreInput } from './components/KoreInput.vue';
export { default as KoreSpinner } from './components/KoreSpinner.vue';
export { default as KoreConfirm } from './components/KoreConfirm.vue';
export { default as KoreModal } from './components/KoreModal.vue';
export { default as KoreModals } from './components/KoreModals.vue';
export { default as KoreSelect } from './components/KoreSelect.vue';
export { default as KoreToaster } from './components/KoreToaster.vue';

export { useModal, useModalInstance, type KoreModalInstance, type KoreModalOptions, type ModalStore } from './composables/modal';
export type { KoreModalCloseReason, KoreModalGuard, KoreModalPosition, KoreModalProps, KoreModalSize, KoreModalType } from './composables/modal-layout';
export { useConfirm, type KoreConfirmOptions } from './composables/confirm';
export { useToast, type KoreToastAction, type KoreToastItem, type KoreToastOptions, type KoreToastPromiseMessages, type KoreToastType, type KoreToastUndoOptions, type ToastStore } from './composables/toast';
export type { KoreSelectGroups, KoreSelectItem, KoreSelectModel, KoreSelectOptions, KoreSelectValue } from './composables/select-options';
export type { KoreSelectAsync, KoreSelectPage } from './composables/select-search';
