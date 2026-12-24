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
	index
} from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', ['ADMIN', 'MENTOR', 'SISWA']);

export const batchStatusEnum = pgEnum('batch_status', [
	'Terjadwal',
	'Berjalan',
	'Selesai',
	'Batal'
]);

export const placementStatusEnum = pgEnum('placement_status', [
	'Aktif',
	'Selesai',
	'Ditarik',
	'Batal'
]);

export const jenisKelaminEnum = pgEnum('jenis_kelamin', ['Laki-laki', 'Perempuan']);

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
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});

export const majors = pgTable('majors', {
	id: uuid('id').defaultRandom().primaryKey(),
	kode: text('kode').notNull().unique(),
	nama: text('nama').notNull(),
	isActive: boolean('is_active').notNull().default(true)
});

export const schoolBatches = pgTable(
	'school_batches',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		schoolId: uuid('school_id')
			.notNull()
			.references(() => schools.id, { onDelete: 'restrict' }),
		tglMulai: date('tgl_mulai').notNull(),
		tglSelesai: date('tgl_selesai').notNull(),
		catatanLabel: text('catatan_label'),
		status: batchStatusEnum('status').notNull().default('Terjadwal'),
		consentVerified: boolean('consent_verified').notNull().default(false),
		consentDate: date('consent_date'),
		catatanEvaluasi: text('catatan_evaluasi'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		index('school_batches_school_id_idx').on(table.schoolId),
		index('school_batches_dates_idx').on(table.tglMulai, table.tglSelesai)
	]
);

export const studentProfiles = pgTable('student_profiles', {
	id: uuid('id').defaultRandom().primaryKey(),
	userId: uuid('user_id')
		.notNull()
		.unique()
		.references(() => users.id, { onDelete: 'cascade' }),
	sekolahId: uuid('sekolah_id')
		.notNull()
		.references(() => schools.id, { onDelete: 'restrict' }),
	majorId: uuid('major_id').references(() => majors.id, { onDelete: 'restrict' }),
	kelas: text('kelas'),
	jenisKelamin: jenisKelaminEnum('jenis_kelamin'),
	nisn: text('nisn').unique()
});

export const pklPlacements = pgTable(
	'pkl_placements',
	{
		id: uuid('id').defaultRandom().primaryKey(),
		studentId: uuid('student_id')
			.notNull()
			.references(() => studentProfiles.id, { onDelete: 'cascade' }),
		batchId: uuid('batch_id')
			.notNull()
			.references(() => schoolBatches.id, { onDelete: 'restrict' }),
		tglMulai: date('tgl_mulai'),
		tglSelesai: date('tgl_selesai'),
		status: placementStatusEnum('status').notNull().default('Aktif'),
		isAnonymized: boolean('is_anonymized').notNull().default(false),
		anonymizedAt: timestamp('anonymized_at', { withTimezone: true })
	},
	(table) => [index('pkl_placements_batch_id_idx').on(table.batchId)]
);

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
