import type { Locale } from '#lib/i18n/locales.ts';
import { localizePath } from '#lib/i18n/locales.ts';
import { translate } from '#lib/i18n/translate.ts';
import type { Mail } from '../../mail/resend';

/* 11.10: pupil confirms cash handed to coach. */

export function schoolCashConfirmMail(input: {
	to: string;
	locale: Locale;
	token: string;
	productTitle: string;
	amountLabel: string;
	siteUrl: string;
}): Mail {
	const base = input.siteUrl.replace(/\/+$/, '');
	const path = localizePath('/school/cash-confirm', input.locale);
	const url = `${base}${path}?token=${encodeURIComponent(input.token)}`;
	const vars = { url, product: input.productTitle, amount: input.amountLabel };
	return {
		to: input.to,
		subject: translate(input.locale, 'mail.school_cash_confirm.subject', vars),
		text: translate(input.locale, 'mail.school_cash_confirm.text', vars)
	};
}
