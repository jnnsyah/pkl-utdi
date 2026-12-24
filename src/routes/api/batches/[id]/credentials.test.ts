import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Transporter } from 'nodemailer';

const mockState = vi.hoisted(() => ({
	selectQueue: [] as unknown[],
	dbExecute: vi.fn(async () => ({})),
	hashPassword: vi.fn(async (p: string) => `hashed:${p}`),
	logAudit: vi.fn(async () => {}),
	createMailTransporter: vi.fn(),
	sendMail: vi.fn(async (_arg: { html: string }) => {})
}));

vi.mock('$lib/server/db', () => {
	const makeChain = () => {
		const chain: Record<string, unknown> = {
			from: () => chain,
			innerJoin: () => chain,
			where: async () => mockState.selectQueue.shift() ?? []
		};
		return chain;
	};
	return {
		db: {
			select: () => makeChain(),
			execute: mockState.dbExecute
		}
	};
});

vi.mock('$lib/server/auth', () => ({
	hashPassword: mockState.hashPassword,
	logAudit: mockState.logAudit
}));

vi.mock('$lib/server/students', () => ({
	generateTempPassword: () => 'TempPass123!'
}));

vi.mock('$lib/server/mail', async (importOriginal) => {
	const actual = await importOriginal<typeof import('$lib/server/mail')>();
	return {
		...actual,
		createMailTransporter: mockState.createMailTransporter
	};
});

import { POST as bulkPost } from './bulk-credentials/+server';
import { POST as xlsxPost } from './credentials-xlsx/+server';
import { POST as sendPost } from './send-credentials/+server';
import { sendStudentCredentialEmail } from '$lib/server/mail';

const VALID_BATCH_ID = '11111111-1111-4111-8111-111111111111';
const STUDENT_ID = '22222222-2222-4222-8222-222222222222';
const ADMIN_USER = { id: 'admin-1', role: 'ADMIN' };

function makeEvent<T>(body: unknown, user: unknown = ADMIN_USER, id = VALID_BATCH_ID): T {
	return {
		locals: { user },
		params: { id },
		request: new Request('http://localhost/api', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(body)
		})
	} as unknown as T;
}

describe('batch credential endpoints', () => {
	beforeEach(() => {
		mockState.selectQueue = [];
		mockState.dbExecute.mockClear();
		mockState.hashPassword.mockClear();
		mockState.logAudit.mockClear();
		mockState.createMailTransporter.mockReset();
		mockState.sendMail.mockClear();
	});

	it('rejects non-admin users across all credential endpoints', async () => {
		const nonAdmin = { id: 'u1', role: 'MENTOR' };
		expect((await bulkPost(makeEvent({}, nonAdmin))).status).toBe(403);
		expect((await xlsxPost(makeEvent({}, nonAdmin))).status).toBe(403);
		expect((await sendPost(makeEvent({}, nonAdmin))).status).toBe(403);
	});

	it('blocks bulk credential reset on completed or cancelled batches', async () => {
		mockState.selectQueue.push([
			{ id: VALID_BATCH_ID, tglMulai: '2026-01-01', tglSelesai: '2026-03-01', status: 'Selesai' }
		]);

		const res = await bulkPost(makeEvent({ studentIds: [STUDENT_ID] }));
		expect(res.status).toBe(400);
		expect(mockState.dbExecute).not.toHaveBeenCalled();
	});

	it('resets passwords in bulk with single DB update', async () => {
		mockState.selectQueue.push(
			[{ id: VALID_BATCH_ID, tglMulai: '2026-01-01', tglSelesai: '2099-03-01', status: 'Berjalan' }],
			[{ userId: '33333333-3333-4333-8333-333333333333', nama: 'Ani', email: 'ani@sch.id' }]
		);

		const res = await bulkPost(makeEvent({ studentIds: [STUDENT_ID] }));
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({
			credentials: [{ nama: 'Ani', email: 'ani@sch.id', tempPassword: 'TempPass123!' }]
		});
		expect(mockState.dbExecute).toHaveBeenCalledTimes(1);
		expect(mockState.logAudit).toHaveBeenCalledTimes(1);
	});

	it('returns 503 from send-credentials when SMTP is not configured', async () => {
		mockState.selectQueue.push(
			[{ id: VALID_BATCH_ID, tglMulai: '2026-01-01', catatanLabel: null, schoolNama: 'SMK 1' }],
			[{ email: 'ani@sch.id' }]
		);
		mockState.createMailTransporter.mockReturnValue(null);

		const res = await sendPost(
			makeEvent({
				credentials: [{ nama: 'Ani', email: 'ani@sch.id', tempPassword: 'TempPass123!' }]
			})
		);
		expect(res.status).toBe(503);
	});

	it('streams NDJSON sent/failed results and rejects emails outside the batch', async () => {
		mockState.selectQueue.push(
			[{ id: VALID_BATCH_ID, tglMulai: '2026-01-01', catatanLabel: null, schoolNama: 'SMK 1' }],
			[{ email: 'ani@sch.id' }]
		);
		const fakeTransporter = {
			sendMail: mockState.sendMail,
			close: vi.fn()
		} as unknown as Transporter;
		mockState.createMailTransporter.mockReturnValue(fakeTransporter);

		const res = await sendPost(
			makeEvent({
				credentials: [
					{ nama: 'Ani', email: 'ani@sch.id', tempPassword: 'TempPass123!' },
					{ nama: 'Outsider', email: 'other@sch.id', tempPassword: 'TempPass123!' }
				]
			})
		);
		expect(res.status).toBe(200);
		const text = await res.text();
		const events = text
			.trim()
			.split('\n')
			.map((l) => JSON.parse(l));

		expect(events).toEqual(
			expect.arrayContaining([
				{ email: 'ani@sch.id', status: 'sent' },
				{ email: 'other@sch.id', status: 'failed', error: 'Email tidak terdaftar di batch ini' }
			])
		);
		expect(mockState.sendMail).toHaveBeenCalledTimes(1);
	});

	it('returns an xlsx file from credentials-xlsx', async () => {
		mockState.selectQueue.push([{ id: VALID_BATCH_ID, tglMulai: '2026-01-01' }]);

		const res = await xlsxPost(
			makeEvent({
				credentials: [{ nama: 'Ani', email: 'ani@sch.id', tempPassword: 'TempPass123!' }]
			})
		);
		expect(res.status).toBe(200);
		expect(res.headers.get('Content-Type')).toBe(
			'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
		);
	});

	it('escapes HTML in student credential email', async () => {
		const fakeTransporter = { sendMail: mockState.sendMail } as unknown as Transporter;
		await sendStudentCredentialEmail(
			{
				to: 'ani@sch.id',
				nama: '<script>alert(1)</script>',
				tempPassword: 'Pass&<123>',
				schoolNama: 'SMK "1"'
			},
			fakeTransporter
		);

		const mailArg = mockState.sendMail.mock.calls[0][0];
		expect(mailArg.html).not.toContain('<script>');
		expect(mailArg.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
		expect(mailArg.html).toContain('SMK &quot;1&quot;');
	});
});
