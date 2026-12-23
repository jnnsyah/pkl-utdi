declare global {
	namespace App {
		interface Locals {
			user: {
				id: string;
				email: string;
				nama: string;
				role: 'ADMIN' | 'MENTOR' | 'SISWA';
				nim: string | null;
				mustChangePassword: boolean;
			} | null;
			session: {
				id: string;
				expiresAt: Date;
			} | null;
		}
	}
}

export {};
