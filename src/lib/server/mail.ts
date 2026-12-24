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
		batchLabel?: string;
	},
	transporter?: Transporter | null
): Promise<void> {
	const { from, appUrl } = getMailConfig();
	const loginLink = `${appUrl}/login`;
	const activeTransporter = transporter === undefined ? createMailTransporter() : transporter;

	if (!activeTransporter) {
		console.warn('[SMTP] SMTP_USER / SMTP_PASS belum diisi di .env. Kredensial dicetak ke console:');
		console.info(`[KREDENSIAL SISWA] ${params.to} (${params.nama}) -> password: ${params.tempPassword} | ${loginLink}`);
		return;
	}

	const contextLine = [params.schoolNama, params.batchLabel].filter(Boolean).join(' · ');
	const safeNama = escapeHtml(params.nama);
	const safeEmail = escapeHtml(params.to);
	const safePass = escapeHtml(params.tempPassword);
	const safeContext = contextLine ? escapeHtml(contextLine) : '';

	await activeTransporter.sendMail({
		from,
		to: params.to,
		subject: 'Kredensial Akun Siswa — PKL-Hub',
		text: `Halo ${params.nama},\n\nAkun PKL-Hub Anda telah dibuat${contextLine ? ` (${contextLine})` : ''}.\n\nEmail: ${params.to}\nPassword Sementara: ${params.tempPassword}\n\nLogin di: ${loginLink}\nAnda akan diminta mengganti password saat pertama kali login.`,
		html: `
			<div style="font-family: Inter, system-ui, sans-serif; color: #18181b; max-width: 440px; margin: 0 auto; padding: 24px; border: 1px solid #e4e4e7; border-radius: 8px;">
				<p style="margin: 0 0 4px; font-size: 16px; font-weight: 600;">PKL-Hub</p>
				<p style="margin: 0 0 18px; font-size: 12px; color: #71717a;">Universitas Teknologi Digital Indonesia</p>
				<p style="margin: 0 0 10px; font-size: 14px; color: #3f3f46;">Halo <strong>${safeNama}</strong>, akun siswa PKL-Hub Anda telah dibuat${safeContext ? ` untuk <strong>${safeContext}</strong>` : ''}.</p>
				<div style="margin: 0 0 18px; padding: 12px 16px; background: #fafafa; border: 1px solid #e4e4e7; border-radius: 6px; font-size: 13px;">
					<p style="margin: 0 0 6px;"><span style="color: #71717a;">Email:</span> <strong style="font-family: monospace;">${safeEmail}</strong></p>
					<p style="margin: 0;"><span style="color: #71717a;">Password Sementara:</span> <strong style="font-family: monospace;">${safePass}</strong></p>
				</div>
				<a href="${loginLink}" style="display: inline-block; padding: 9px 16px; background: #27272a; color: #ffffff; text-decoration: none; font-size: 13px; font-weight: 500; border-radius: 6px; margin-bottom: 18px;">
					Masuk ke PKL-Hub
				</a>
				<p style="margin: 0; font-size: 12px; color: #71717a;">Segera login dan ganti password sementara Anda saat pertama kali masuk.</p>
			</div>
		`
	});
}
