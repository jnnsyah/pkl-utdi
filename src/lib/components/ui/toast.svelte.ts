import { untrack } from 'svelte';

export type ToastTone = 'neutral' | 'success' | 'error';

export interface ToastItem {
	id: string;
	message: string;
	tone: ToastTone;
}

class ToastStore {
	items = $state<ToastItem[]>([]);

	show(message: string, tone: ToastTone = 'neutral', duration = 3500) {
		const id = Math.random().toString(36).slice(2, 9);
		untrack(() => {
			this.items = [...this.items, { id, message, tone }];
		});
		if (duration > 0) {
			setTimeout(() => this.dismiss(id), duration);
		}
	}

	dismiss(id: string) {
		untrack(() => {
			this.items = this.items.filter((t) => t.id !== id);
		});
	}
}

export const toast = new ToastStore();
