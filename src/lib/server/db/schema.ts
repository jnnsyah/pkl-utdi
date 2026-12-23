import {
	pgTable,
	pgEnum,
	uuid,
	text,
	boolean,
	timestamp,
	integer,
	date,
	jsonb,
	primaryKey,
	unique
} from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', ['ADMIN', 'MENTOR', 'SISWA']);

export const batchStatusEnum = pgEnum('batch_status', [
	'Diajukan',
	'Diterima',
	'Ditolak',
	'Berjalan',
	'Selesai'
]);

export const placementStatusEnum = pgEnum('placement_status', [
	'Aktif',
	'Selesai',
	'Ditarik',
	'Batal'
]);

export const users = pgTable('users', {
	id: uuid('id').defaultRandom().primaryKey(),
	email: text('email').notNull().unique(),
	passwordHash: text('password_hash'),
	nama: text('nama').notNull(),
	role: userRoleEnum('role').notNull(),
	nim: text('nim').unique(),
	isActive: boolean('is_active').notNull().default(true),
	mustChangePassword: boolean('must_change_password').notNull().default(false),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

export const sessions = pgTable('sessions', {
	id: text('id').primaryKey(),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	expiresAt: timestamp('expires_at', { withTimezone: true }).notNull()
});

export const passwordResetOtps = pgTable('password_reset_otps', {
	id: uuid('id').defaultRandom().primaryKey(),
	userId: uuid('user_id')
		.notNull()
		.references(() => users.id, { onDelete: 'cascade' }),
	codeHash: text('code_hash').notNull(),
	attempts: integer('attempts').notNull().default(0),
	expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
	usedAt: timestamp('used_at', { withTimezone: true }),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

export const oauthAccounts = pgTable(
	'oauth_accounts',
	{
		provider: text('provider').notNull(),
		providerUserId: text('provider_user_id').notNull(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [primaryKey({ columns: [table.provider, table.providerUserId] })]
);

export const schools = pgTable('schools', {
	id: uuid('id').defaultRandom().primaryKey(),
	nama: text('nama').notNull(),
	npsn: text('npsn').unique(),
	kota: text('kota'),
	jurusanUmum: text('jurusan_umum'),
	kontakHumas: text('kontak_humas'),
	catatan: text('catatan'),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

export const academicYears = pgTable('academic_years', {
	id: uuid('id').defaultRandom().primaryKey(),
	label: text('label').notNull().unique(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

export const tracks = pgTable('tracks', {
	id: uuid('id').defaultRandom().primaryKey(),
	nama: text('nama').notNull().unique(),
	deskripsi: text('deskripsi'),
	isActive: boolean('is_active').notNull().default(true)
});

export const schoolBatches = pgTable('school_batches', {
	id: uuid('id').defaultRandom().primaryKey(),
	schoolId: uuid('school_id')
		.notNull()
		.references(() => schools.id, { onDelete: 'restrict' }),
	academicYearId: uuid('academic_year_id')
		.notNull()
		.references(() => academicYears.id, { onDelete: 'restrict' }),
	namaGelombang: text('nama_gelombang').notNull(),
	tglMulai: date('tgl_mulai'),
	tglSelesai: date('tgl_selesai'),
	status: batchStatusEnum('status').notNull().default('Diajukan'),
	kuotaDiminta: integer('kuota_diminta'),
	kuotaDiterima: integer('kuota_diterima'),
	nomorSurat: text('nomor_surat'),
	tglSurat: date('tgl_surat'),
	suratRef: text('surat_ref'),
	consentVerified: boolean('consent_verified').notNull().default(false),
	consentDate: date('consent_date'),
	catatanEvaluasi: text('catatan_evaluasi')
});

export const studentProfiles = pgTable(
	'student_profiles',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		userId: uuid('user_id')
			.notNull()
			.unique()
			.references(() => users.id, { onDelete: 'cascade' }),
		kodePkl: text('kode_pkl').notNull().unique(),
		sekolahId: uuid('sekolah_id')
			.notNull()
			.references(() => schools.id, { onDelete: 'restrict' }),
		nis: text('nis'),
		kelas: text('kelas'),
		jurusan: text('jurusan'),
		nisn: text('nisn')
	},
	(table) => [unique('student_profiles_sekolah_nis_unique').on(table.sekolahId, table.nis)]
);

export const pklPlacements = pgTable('pkl_placements', {
	id: uuid('id').defaultRandom().primaryKey(),
	studentId: uuid('student_id')
		.notNull()
		.references(() => studentProfiles.id, { onDelete: 'cascade' }),
	batchId: uuid('batch_id')
		.notNull()
		.references(() => schoolBatches.id, { onDelete: 'restrict' }),
	trackId: uuid('track_id').references(() => tracks.id, { onDelete: 'set null' }),
	tglMulai: date('tgl_mulai'),
	tglSelesai: date('tgl_selesai'),
	status: placementStatusEnum('status').notNull().default('Aktif'),
	isAnonymized: boolean('is_anonymized').notNull().default(false),
	anonymizedAt: timestamp('anonymized_at', { withTimezone: true })
});

export const studentNotes = pgTable('student_notes', {
	id: uuid('id').defaultRandom().primaryKey(),
	placementId: uuid('placement_id')
		.notNull()
		.references(() => pklPlacements.id, { onDelete: 'cascade' }),
	authorId: uuid('author_id')
		.notNull()
		.references(() => users.id, { onDelete: 'restrict' }),
	content: text('content').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

export const auditLogs = pgTable('audit_logs', {
	id: uuid('id').defaultRandom().primaryKey(),
	actorId: uuid('actor_id').references(() => users.id, { onDelete: 'set null' }),
	action: text('action').notNull(),
	targetEntity: text('target_entity').notNull(),
	targetId: text('target_id'),
	metadata: jsonb('metadata').$type<Record<string, unknown>>(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});
