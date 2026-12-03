import { isLocale, localizePath, type Locale } from '#lib/i18n/locales.ts';
import { translate } from '#lib/i18n/translate.ts';
import type { Mail } from '../../mail/resend';

/* docs/10 § 5.4 / § 6.1: school service letters (i18n, not admin HTML). */

export type SchoolRecipient = {
	email: string;
	locale: string;
	firstName: string | null;
	name: string;
};

const languageOf = (to: SchoolRecipient): Locale => (isLocale(to.locale) ? to.locale : 'en');

const day = (date: Date, locale: Locale) =>
	date.toLocaleDateString(locale, { dateStyle: 'long', timeZone: 'Asia/Yerevan' });

const schoolUrl = (siteUrl: string | undefined, locale: Locale) =>
	`${siteUrl ?? ''}${localizePath('/cabinet/school', locale)}`;

function letter(
	to: SchoolRecipient,
	siteUrl: string | undefined,
	subjectKey: Parameters<typeof translate>[1],
	textKey: Parameters<typeof translate>[1],
	extra: Record<string, string | number> = {}
): Mail {
	const locale = languageOf(to);
	const params = {
		name: to.firstName ?? to.name,
		url: schoolUrl(siteUrl, locale),
		...extra
	};
	return {
		to: to.email,
		subject: translate(locale, subjectKey, params),
		text: translate(locale, textKey, params)
	};
}

export function remainingTwoLetter(to: SchoolRecipient, siteUrl: string | undefined): Mail {
	return letter(to, siteUrl, 'mail.school_remaining2.subject', 'mail.school_remaining2.text');
}

export function endsSoonLetter(
	to: SchoolRecipient,
	endsAt: Date,
	siteUrl: string | undefined
): Mail {
	const locale = languageOf(to);
	return letter(to, siteUrl, 'mail.school_ends_soon.subject', 'mail.school_ends_soon.text', {
		date: day(endsAt, locale)
	});
}

export function burnedLetter(to: SchoolRecipient, siteUrl: string | undefined): Mail {
	return letter(to, siteUrl, 'mail.school_burned.subject', 'mail.school_burned.text');
}

export function trialOfferLetter(to: SchoolRecipient, siteUrl: string | undefined): Mail {
	return letter(to, siteUrl, 'mail.school_trial_offer.subject', 'mail.school_trial_offer.text');
}
