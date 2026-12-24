import nodemailer, { type Transporter } from 'nodemailer';
import { ensureEnvLoaded } from './env.js';

function getMailConfig() {
	ensureEnvLoaded();
	const host = process.env.SMTP_HOST || 'smtp.gmail.com';
	const port = Number(process.env.SMTP_PORT || '465');
	const user = process.env.SMTP_USER?.trim();
	const pass = process.env.SMTP_PASS?.trim();
	const from =
		process.env.SMTP_FROM?.trim() || (user ? `PKL-Hub <${user}>` : 'PKL-Hub <noreply@utdi.ac.id>');
	const appUrl = (process.env.PUBLIC_APP_URL || 'http://localhost:5173').replace(/\/$/, '');
	return { host, port, user, pass, from, appUrl };
}

function escapeHtml(value: string): string {
	return value
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

export function createMailTransporter(pool = false): Transporter | null {
	const { host, port, user, pass } = getMailConfig();
	if (!user || !pass) return null;
	return nodemailer.createTransport({
		host,
		port,
		secure: port === 465,
		pool,
		auth: { user, pass }
	});
}

export async function sendOtpEmail(to: string, otp: string): Promise<void> {
	const { from, appUrl } = getMailConfig();
	const resetLink = `${appUrl}/lupa-password?code=${encodeURIComponent(otp)}`;
	const transporter = createMailTransporter();

	if (!transporter) {
		console.warn('[SMTP] SMTP_USER / SMTP_PASS belum diisi di .env. OTP dicetak ke console:');
		console.info(`[OTP RESET] ${to} -> ${otp} (berlaku 10 menit) | ${resetLink}`);
		return;
	}

	await transporter.sendMail({
		from,
		to,
		subject: 'Kode OTP Reset Password — PKL-Hub',
		text: `Kode OTP Anda untuk reset password PKL-Hub adalah: ${otp}\n\nAtau buka tautan berikut untuk mengisi otomatis: ${resetLink}\n\nKode ini berlaku selama 10 menit. Abaikan email ini jika Anda tidak meminta reset password.`,
		html: `
			<div style="font-family: Inter, system-ui, sans-serif; color: #18181b; max-width: 420px; margin: 0 auto; padding: 24px; border: 1px solid #e4e4e7; border-radius: 8px;">
				<p style="margin: 0 0 4px; font-size: 16px; font-weight: 600;">PKL-Hub</p>
				<p style="margin: 0 0 18px; font-size: 12px; color: #71717a;">Universitas Teknologi Digital Indonesia</p>
				<p style="margin: 0 0 12px; font-size: 14px; color: #3f3f46;">Gunakan kode OTP berikut untuk mengatur ulang password Anda:</p>
				<div style="margin: 0 0 18px; padding: 12px 16px; background: #fafafa; border: 1px solid #e4e4e7; border-radius: 6px; text-align: center;">
					<span style="font-family: monospace; font-size: 24px; font-weight: 600; letter-spacing: 0.25em; color: #18181b; user-select: all;">${otp}</span>
				</div>
				<a href="${resetLink}" style="display: inline-block; padding: 9px 16px; background: #27272a; color: #ffffff; text-decoration: none; font-size: 13px; font-weight: 500; border-radius: 6px; margin-bottom: 18px;">
					Buka Halaman Reset Password
				</a>
				<p style="margin: 0; font-size: 12px; color: #71717a;">Kode berlaku 10 menit. Abaikan email ini jika Anda tidak meminta reset password.</p>
			</div>
		`
	});
}

export async function sendStudentCredentialEmail(
	params: {
		to: string;
		nama: string;
		tempPassword: string;
		schoolNama?: string;
	},
	transporter?: Transporter | null
): Promise<void> {
	const { from, appUrl } = getMailConfig();
	const loginLink = `${appUrl}/login?email=${encodeURIComponent(params.to)}`;
	const activeTransporter = transporter === undefined ? createMailTransporter() : transporter;

	if (!activeTransporter) {
		console.warn('[SMTP] SMTP_USER / SMTP_PASS belum diisi di .env. Kredensial dicetak ke console:');
		console.info(`[KREDENSIAL SISWA] ${params.to} (${params.nama}) -> password: ${params.tempPassword} | ${loginLink}`);
		return;
	}

	const safeNama = escapeHtml(params.nama);
	const safeEmail = escapeHtml(params.to);
	const safePass = escapeHtml(params.tempPassword);
	const safeSchool = params.schoolNama ? escapeHtml(params.schoolNama) : '';

	await activeTransporter.sendMail({
		from,
		to: params.to,
		subject: 'Kredensial Akun — PKL-Hub',
		text: [
			`Halo ${params.nama},`,
			'',
			`Akun PKL-Hub Anda sudah siap digunakan${params.schoolNama ? ` (${params.schoolNama})` : ''}.`,
			'',
			`Email: ${params.to}`,
			`Password Sementara: ${params.tempPassword}`,
			'',
			`Masuk ke PKL-Hub: ${loginLink}`,
			'',
			'PENTING: Segera ganti password sementara Anda setelah berhasil login pertama kali.'
		].join('\n'),
		html: `
			<div style="font-family: Inter, system-ui, sans-serif; color: #18181b; max-width: 460px; margin: 0 auto; padding: 24px; border: 1px solid #e4e4e7; border-radius: 10px; background: #ffffff;">
				<p style="margin: 0 0 2px; font-size: 16px; font-weight: 600;">PKL-Hub</p>
				<p style="margin: 0 0 18px; font-size: 12px; color: #71717a;">Universitas Teknologi Digital Indonesia</p>

				<p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #3f3f46;">
					Halo <strong>${safeNama}</strong>, akun PKL-Hub Anda sudah siap digunakan${safeSchool ? ` (${safeSchool})` : ''}.
				</p>

				<div style="margin: 0 0 18px; padding: 14px 16px; background: #fafafa; border: 1px solid #e4e4e7; border-radius: 8px;">
					<p style="margin: 0; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: #71717a;">Email</p>
					<code style="display: block; margin-top: 4px; padding: 8px 10px; background: #ffffff; border: 1px solid #e4e4e7; border-radius: 6px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 14px; font-weight: 600; color: #18181b; user-select: all; -webkit-user-select: all;">${safeEmail}</code>

					<p style="margin: 12px 0 0; font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; color: #71717a;">Password Sementara</p>
					<code style="display: block; margin-top: 4px; padding: 8px 10px; background: #ffffff; border: 1px solid #e4e4e7; border-radius: 6px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 14px; font-weight: 600; letter-spacing: 0.04em; color: #18181b; user-select: all; -webkit-user-select: all;">${safePass}</code>
				</div>

				<a href="${loginLink}" style="display: inline-block; padding: 10px 18px; background: #18181b; color: #ffffff; text-decoration: none; font-size: 13px; font-weight: 500; border-radius: 6px;">
					Masuk ke PKL-Hub
				</a>
				<p style="margin: 8px 0 18px; font-size: 11px; color: #71717a;">Email akan terisi otomatis saat membuka halaman login.</p>

				<div style="padding: 10px 12px; background: #fffbeb; border: 1px solid #fde68a; border-radius: 6px; font-size: 12px; line-height: 1.45; color: #92400e;">
					<strong>Penting:</strong> Demi keamanan akun, segera ganti password sementara Anda setelah berhasil login pertama kali.
				</div>
			</div>
		`
	});
}
