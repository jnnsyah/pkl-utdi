import {
	LayoutDashboard,
	Building2,
	Layers,
	GraduationCap,
	Users,
	UserCheck,
	ScrollText,
	User
} from 'lucide-svelte';

export type UserRole = 'ADMIN' | 'MENTOR' | 'SISWA';

export interface NavUser {
	id: string;
	nama: string;
	email: string;
	role: UserRole;
}

export interface NavItem {
	label: string;
	href: string;
	icon: typeof LayoutDashboard;
	soon?: boolean;
	subtitle?: string;
	keywords?: string[];
}

const adminMainNav: NavItem[] = [
	{
		label: 'Ringkasan',
		href: '/',
		icon: LayoutDashboard,
		subtitle: 'Beranda & statistik utama',
		keywords: ['dashboard', 'beranda', 'home', 'statistik']
	},
	{
		label: 'Batch',
		href: '/batch',
		icon: Layers,
		subtitle: 'Kelola periode & penempatan PKL',
		keywords: ['periode', 'pkl', 'angkatan']
	},
	{
		label: 'Siswa',
		href: '/siswa',
		icon: Users,
		subtitle: 'Data seluruh siswa PKL',
		keywords: ['peserta', 'murid', 'nisn']
	},
	{
		label: 'Sekolah',
		href: '/sekolah',
		icon: Building2,
		subtitle: 'Daftar & kelola sekolah',
		keywords: ['smk', 'instansi']
	},
	{
		label: 'Jurusan',
		href: '/jurusan',
		icon: GraduationCap,
		subtitle: 'Daftar kompetensi keahlian',
		keywords: ['prodi', 'kompetensi']
	},
	{
		label: 'Mentor & User',
		href: '/mentor',
		icon: UserCheck,
		subtitle: 'Kelola akun mentor & admin',
		keywords: ['pengguna', 'pembimbing', 'akun']
	}
];

const adminSystemNav: NavItem[] = [
	{
		label: 'Audit Log',
		href: '/audit-log',
		icon: ScrollText,
		soon: true
	}
];

const mentorMainNav: NavItem[] = [
	{
		label: 'Ringkasan',
		href: '/',
		icon: LayoutDashboard,
		subtitle: 'Beranda & statistik utama',
		keywords: ['dashboard', 'beranda', 'home', 'statistik']
	},
	{
		label: 'Batch Berjalan',
		href: '/batch',
		icon: Layers,
		subtitle: 'Batch PKL yang sedang aktif',
		keywords: ['periode', 'pkl', 'aktif']
	},
	{
		label: 'Siswa',
		href: '/siswa',
		icon: Users,
		subtitle: 'Daftar siswa PKL aktif',
		keywords: ['peserta', 'murid', 'nisn']
	}
];

const profileNav: NavItem = {
	label: 'Profil',
	href: '/profil',
	icon: User,
	subtitle: 'Pengaturan profil & akun',
	keywords: ['akun', 'pengaturan', 'password', 'sandi']
};

export function getMainNav(role: UserRole): NavItem[] {
	if (role === 'ADMIN') return adminMainNav;
	if (role === 'MENTOR') return mentorMainNav;
	return [];
}

export function getSystemNav(role: UserRole): NavItem[] {
	return role === 'ADMIN' ? adminSystemNav : [];
}

/**
 * Mencari item menu yang aktif dan dapat diakses oleh role pengguna.
 */
export function searchMenus(query: string, role: UserRole): NavItem[] {
	const needle = query.trim().toLowerCase();
	if (needle.length < 2) return [];

	const items = [...getMainNav(role), ...getSystemNav(role), profileNav].filter(
		(item) => !item.soon
	);

	return items.filter((item) => {
		if (item.label.toLowerCase().includes(needle)) return true;
		if (item.href.toLowerCase().includes(needle)) return true;
		if (item.subtitle?.toLowerCase().includes(needle)) return true;
		return item.keywords?.some((kw) => kw.toLowerCase().includes(needle)) ?? false;
	});
}
