import { defaultLocale, isLocale, localizePath } from '#lib/i18n/locales.ts';
import { translate } from '#lib/i18n/translate.ts';
import { cached } from '#lib/server/cache/index.ts';
import { db } from '#lib/server/db/index.ts';
import { withEventCover } from '#lib/server/services/events/view.ts';
import { getHeroSlides } from '#lib/server/services/hero/public.ts';
import { withHeroMedia } from '#lib/server/services/hero/view.ts';
import { getHomeSections } from '#lib/server/services/home.ts';
import { listHomeSchoolProducts } from '#lib/server/services/school/home-catalog.ts';
import { siteUrl, withCover } from '#lib/server/services/posts/view.ts';
import { getSeoBase } from '#lib/server/services/seo/base.ts';
import { buildSeo } from '#lib/seo/meta.ts';
import type { PageServerLoad } from './$types';

/* docs/10 § 12: school + tariffs first; fest hero off the home screen (variant A). */
export const load: PageServerLoad = async ({ params, parent, url }) => {
	const locale = isLocale(params.lang) ? params.lang : defaultLocale;
	const [{ footer }, base, slides, sections, schoolProducts] = await Promise.all([
		parent(),
		cached(['settings'], 'seoBase', getSeoBase, db, locale, siteUrl(url)),
		cached(['hero', 'events'], 'heroSlides', getHeroSlides, db, locale),
		cached(['events', 'posts', 'pages'], 'homeSections', getHomeSections, db, locale),
		listHomeSchoolProducts(db, locale)
	]);
	return {
		schoolProducts,
		slides: slides.map(withHeroMedia),
		events: sections.events.map(withEventCover),
		about: sections.about,
		news: sections.news.map(withCover),
		seo: buildSeo({
			...base,
			path: localizePath('/', locale),
			title: translate(locale, 'home.school.title'),
			description: translate(locale, 'home.school.lead'),
			organization: {
				sameAs: footer.socials.map((s) => s.url),
				email: footer.contacts?.email,
				phone: footer.contacts?.phone,
				description: base.description
			}
		})
	};
};
