import { enCabinet } from './en-cabinet';
import { enCabinetAvatar } from './en-cabinet-avatar';
import { enCabinetEvents } from './en-cabinet-events';
import { enCabinetPrivacy } from './en-cabinet-privacy';
import { enCabinetOrders } from './en-cabinet-orders';
import { enCabinetPoints } from './en-cabinet-points';
import { enCabinetProgress } from './en-cabinet-progress';
import { enCabinetSchool } from './en-cabinet-school';
import { enCabinetVideos } from './en-cabinet-videos';
import { enCertificates } from './en-certificates';
import { enCertificatesAdmin } from './en-certificates-admin';
import { enConsents } from './en-consents';
import { enDashboard } from './en-dashboard';
import { enDonate } from './en-donate';
import { enEditor } from './en-editor';
import { enEvents } from './en-events';
import { enExamsAdmin } from './en-exams-admin';
import { enFest } from './en-fest';
import { enGoogle } from './en-google';
import { enHero } from './en-hero';
import { enHome } from './en-home';
import { enMedia } from './en-media';
import { enMembership } from './en-membership';
import { enNews } from './en-news';
import { enPages } from './en-pages';
import { enPayment } from './en-payment';
import { enPaymentsAdmin } from './en-payments-admin';
import { enPointRulesAdmin } from './en-point-rules-admin';
import { enPointsAdmin } from './en-points-admin';
import { enRegistrations } from './en-registrations';
import { enRegistrationsAdmin } from './en-registrations-admin';
import { enStaffAdmin } from './en-staff-admin';
import { enAuditActions } from './en-audit-actions';
import { enAuditEntities } from './en-audit-entities';
import { enSystem } from './en-system';
import { enTeam } from './en-team';
import { enUsers } from './en-users';
import { enShop } from './en-shop';
import { enShopAdmin } from './en-shop-admin';
import { enTrainingAdmin } from './en-training-admin';
import { enVideosAdmin } from './en-videos-admin';
import { enSchool } from './en-school';
import { enSchoolAdmin } from './en-school-admin';
import { enVolunteerAdmin } from './en-volunteer-admin';
import { enVolunteerCards } from './en-volunteer-cards';
import { enVolunteerCashier } from './en-volunteer-cashier';

/** Source of truth for UI text keys. hy and ru may omit keys: English is shown instead. */
export const en = {
	...enUsers,
	...enSystem,
	...enAuditActions,
	...enAuditEntities,
	...enMedia,
	...enEditor,
	...enPages,
	...enNews,
	...enEvents,
	...enFest,
	...enHero,
	...enHome,
	...enGoogle,
	...enMembership,
	...enDonate,
	...enPayment,
	...enPaymentsAdmin,
	...enPointsAdmin,
	...enPointRulesAdmin,
	...enCabinet,
	...enCabinetPoints,
	...enCabinetProgress,
	...enCabinetAvatar,
	...enCabinetPrivacy,
	...enCabinetEvents,
	...enCabinetVideos,
	...enCabinetOrders,
	...enCabinetSchool,
	...enVideosAdmin,
	...enDashboard,
	...enShopAdmin,
	...enTrainingAdmin,
	...enSchool,
	...enSchoolAdmin,
	...enVolunteerAdmin,
	...enVolunteerCards,
	...enVolunteerCashier,
	...enShop,
	...enConsents,
	...enRegistrations,
	...enRegistrationsAdmin,
	...enCertificates,
	...enTeam,
	...enExamsAdmin,
	...enCertificatesAdmin,
	...enStaffAdmin,
	'site.name': 'Armenian Parkour Federation',
	'site.description': 'Armenian Parkour Federation: events, news, membership and certification.',
	'site.underConstruction': 'Site under construction.',
	'common.close': 'Close',

	'nav.skip': 'Skip to content',
	'nav.main': 'Main menu',
	'nav.menu': 'Menu',
	'nav.events': 'Events',
	'nav.news': 'News',
	'nav.federation': 'Federation',
	'nav.shop': 'Shop',
	'nav.donate': 'Support',
	'nav.login': 'Log in',
	'nav.join': 'Join',
	'nav.account': 'Account',
	'nav.cabinet': 'Cabinet',
	'nav.admin': 'Admin panel',
	'nav.logout': 'Log out',
	'nav.language': 'Language',

	'footer.contacts': 'Contacts',
	'footer.map': 'Show on the map',
	'footer.socials': 'Social media',
	'footer.requisites': 'Requisites',
	'footer.links': 'Information',
	'footer.about': 'About the federation',
	'footer.rules': 'Rules',
	'footer.privacy': 'Privacy policy',
	'footer.contactsPage': 'Contacts',
	'footer.offer': 'Public offer',
	'footer.refund': 'Refund policy',

	'error.notFound.title': 'Page not found',
	'error.notFound.text': 'This page does not exist or has been moved.',
	'error.forbidden.title': 'Access denied',
	'error.forbidden.text': 'You do not have permission to open this page.',
	'error.request.title': 'Cannot open the page',
	'error.server.title': 'Something went wrong',
	'error.server.text': 'We are already looking into it. Please try again a little later.',
	'error.home': 'Go to the home page',

	'auth.email': 'Email',
	'auth.password': 'Password',
	'auth.passwordHint': 'From 8 to 128 characters.',
	'auth.newPassword': 'New password',
	'auth.firstName': 'First name',
	'auth.lastName': 'Last name',
	'auth.birthDate': 'Date of birth',
	'auth.terms': 'I accept the privacy policy and the rules',
	'auth.guardian.title': 'Parent or guardian',
	'auth.guardian.hint': 'Required for participants under 18.',
	'auth.guardianName': 'Parent or guardian name',
	'auth.guardianPhone': 'Parent or guardian phone',
	'auth.guardianEmail': 'Parent or guardian email',

	'auth.register.title': 'Create an account',
	'auth.register.submit': 'Create account',
	'auth.register.haveAccount': 'Already have an account? Log in',
	'auth.login.title': 'Log in',
	'auth.login.submit': 'Log in',
	'auth.login.forgot': 'Forgot password?',
	'auth.login.noAccount': 'No account yet? Register',
	'auth.logout.title': 'Log out',
	'auth.logout.text': 'End the session on this device?',
	'auth.logout.submit': 'Log out',
	'auth.forgot.title': 'Reset password',
	'auth.forgot.text': 'Enter your email and we will send a link to set a new password.',
	'auth.forgot.submit': 'Send link',
	'auth.forgot.sent':
		'If this email is registered, we have sent a link to it. It is valid for 1 hour.',
	'auth.reset.title': 'New password',
	'auth.reset.submit': 'Save password',
	'auth.reset.done': 'Password changed. Log in with the new password.',
	'auth.verify.title': 'Email confirmation',
	'auth.verify.done': 'Email confirmed. Thank you!',
	'auth.linkInvalid': 'This link is invalid or expired. Request a new one.',

	'auth.error.required': 'Fill in this field.',
	'auth.error.tooLong': 'Too long.',
	'auth.error.email': 'Enter a valid email.',
	'auth.error.passwordLength': 'Password must be 8 to 128 characters.',
	'auth.error.birthDate': 'Enter a valid date of birth.',
	'auth.error.terms': 'You need to accept the privacy policy and the rules.',
	'auth.error.phone': 'Enter a valid phone number.',
	'auth.error.phoneTaken': 'This phone number is already linked to another account.',
	'auth.error.invalid': 'Wrong email or password.',
	'auth.error.blocked': 'This account is blocked. Contact the federation.',
	'auth.error.limited': 'Too many attempts. Try again later.',
	'auth.error.exists': 'An account with this email already exists.',

	'admin.title': 'Admin panel',
	'admin.sections': 'Admin sections',
	'admin.breadcrumbs': 'Breadcrumbs',
	'admin.toSite': 'Open the site',
	'admin.group.overview': 'Overview',
	'admin.group.content': 'Content',
	'admin.group.members': 'Members',
	'admin.group.moderation': 'Moderation',
	'admin.group.shop': 'Points and shop',
	'admin.group.money': 'Money',
	'admin.group.system': 'System',
	'admin.nav.dashboard': 'Dashboard',
	'admin.nav.hero': 'Home page',
	'admin.nav.news': 'News',
	'admin.nav.pages': 'Pages',
	'admin.nav.events': 'Events',
	'admin.nav.media': 'Media',
	'admin.nav.users': 'Users',
	'admin.nav.exams': 'Exams',
	'admin.nav.certificates': 'Certificates',
	'admin.nav.staff': 'Coaches and judges',
	'admin.nav.consents': 'Consents',
	'admin.nav.videos': 'Videos',
	'admin.nav.registrations': 'Event registrations',
	'admin.nav.points': 'Points ledger',
	'admin.nav.pointRules': 'Point rules',
	'admin.nav.products': 'Products',
	'admin.nav.orders': 'Orders',
	'admin.nav.payments': 'Payments',
	'admin.nav.donations': 'Donation purposes',
	'admin.nav.settings': 'Site settings',
	'admin.nav.audit': 'Audit log',
	'admin.nav.roles': 'Admins and roles',

	'table.selectAll': 'Select all rows',
	'table.selectRow': 'Select row',
	'table.pagination': 'Pages',
	'table.prev': 'Previous',
	'table.next': 'Next',
	'table.pageOf': 'Page {page} of {pages}',
	'filter.any': 'Any',
	'filter.apply': 'Apply',
	'filter.active': 'Active filters',
	'filter.remove': 'Remove filter {filter}',
	'filter.reset': 'Reset all',
	'form.save': 'Save',
	'form.cancel': 'Cancel',
	'form.unsaved': 'There are unsaved changes. Leave the page?',
	'confirm.comment': 'Comment',
	'confirm.commentRequired': 'Comment (required)',
	'role.member': 'Member',
	'role.editor': 'Editor',
	'role.moderator': 'Moderator',
	'role.admin': 'Administrator',

	'mail.verify.subject': 'Confirm your email',
	'mail.verify.text': 'Open this link to confirm your email: {url}',
	'mail.reset.subject': 'Reset your password',
	'mail.reset.text': 'Open this link to set a new password (valid for 1 hour): {url}'
} as const;
