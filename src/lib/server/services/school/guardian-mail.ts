import type { Locale } from '#lib/i18n/locales.ts';
import { localizePath } from '#lib/i18n/locales.ts';
import { translate } from '#lib/i18n/translate.ts';
import type { Mail } from '../../mail/resend';

/* docs/10 § 4.2: guardian confirmation link (school ≤12). */

export function schoolGuardianMail(input: {
	to: string;
	locale: Locale;
	token: string;
	pupilName: string;
	siteUrl: string;
}): Mail {
	const base = input.siteUrl.replace(/\/+$/, '');
	const path = localizePath('/school/guardian-confirm', input.locale);
	const url = `${base}${path}?token=${encodeURIComponent(input.token)}`;
	const vars = { url, name: input.pupilName };
	return {
		to: input.to,
		subject: translate(input.locale, 'mail.school_guardian.subject', vars),
		text: translate(input.locale, 'mail.school_guardian.text', vars)
	};
}
