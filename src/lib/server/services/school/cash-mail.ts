import type { Locale } from '#lib/i18n/locales.ts';
import { localizePath } from '#lib/i18n/locales.ts';
import { translate } from '#lib/i18n/translate.ts';
import type { Mail } from '../../mail/resend';

/* 11.10 confirm; 11.11 overdue remind / admin escalate. */

const baseUrl = (siteUrl: string) => siteUrl.replace(/\/+$/, '');

export function schoolCashConfirmMail(input: {
	to: string;
	locale: Locale;
	token: string;
	productTitle: string;
	amountLabel: string;
	siteUrl: string;
}): Mail {
	const path = localizePath('/school/cash-confirm', input.locale);
	const url = `${baseUrl(input.siteUrl)}${path}?token=${encodeURIComponent(input.token)}`;
	const vars = { url, product: input.productTitle, amount: input.amountLabel };
	return {
		to: input.to,
		subject: translate(input.locale, 'mail.school_cash_confirm.subject', vars),
		text: translate(input.locale, 'mail.school_cash_confirm.text', vars)
	};
}

export function schoolCashCoachRemindMail(input: {
	to: string;
	locale: Locale;
	amountLabel: string;
	dueAt: Date;
	siteUrl: string;
	firstName: string | null;
	name: string;
}): Mail {
	const name = input.firstName?.trim() || input.name;
	const path = localizePath('/cabinet/school/coach', input.locale);
	const url = `${baseUrl(input.siteUrl)}${path}`;
	const date = input.dueAt.toISOString().slice(0, 10);
	const vars = { name, amount: input.amountLabel, date, url };
	return {
		to: input.to,
		subject: translate(input.locale, 'mail.school_cash_remind.subject', vars),
		text: translate(input.locale, 'mail.school_cash_remind.text', vars)
	};
}

export function schoolCashAdminEscalateMail(input: {
	to: string;
	locale: Locale;
	amountLabel: string;
	dueAt: Date;
	coachName: string;
	siteUrl: string;
}): Mail {
	const path = '/admin/school/cash';
	const url = `${baseUrl(input.siteUrl)}${path}`;
	const date = input.dueAt.toISOString().slice(0, 10);
	const vars = { coach: input.coachName, amount: input.amountLabel, date, url };
	return {
		to: input.to,
		subject: translate(input.locale, 'mail.school_cash_escalate.subject', vars),
		text: translate(input.locale, 'mail.school_cash_escalate.text', vars)
	};
}
