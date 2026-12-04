import type { Messages } from '../translate';
import { ruCabinet } from './ru-cabinet';
import { ruCabinetAvatar } from './ru-cabinet-avatar';
import { ruCabinetEvents } from './ru-cabinet-events';
import { ruCabinetPrivacy } from './ru-cabinet-privacy';
import { ruCabinetOrders } from './ru-cabinet-orders';
import { ruCabinetPoints } from './ru-cabinet-points';
import { ruCabinetProgress } from './ru-cabinet-progress';
import { ruCabinetSchool } from './ru-cabinet-school';
import { ruCabinetVideos } from './ru-cabinet-videos';
import { ruCertificates } from './ru-certificates';
import { ruCertificatesAdmin } from './ru-certificates-admin';
import { ruConsents } from './ru-consents';
import { ruDashboard } from './ru-dashboard';
import { ruDonate } from './ru-donate';
import { ruEditor } from './ru-editor';
import { ruEvents } from './ru-events';
import { ruExamsAdmin } from './ru-exams-admin';
import { ruFest } from './ru-fest';
import { ruGoogle } from './ru-google';
import { ruHero } from './ru-hero';
import { ruHome } from './ru-home';
import { ruMedia } from './ru-media';
import { ruMembership } from './ru-membership';
import { ruNews } from './ru-news';
import { ruPages } from './ru-pages';
import { ruPayment } from './ru-payment';
import { ruPaymentsAdmin } from './ru-payments-admin';
import { ruPointRulesAdmin } from './ru-point-rules-admin';
import { ruPointsAdmin } from './ru-points-admin';
import { ruRegistrations } from './ru-registrations';
import { ruRegistrationsAdmin } from './ru-registrations-admin';
import { ruStaffAdmin } from './ru-staff-admin';
import { ruAuditActions } from './ru-audit-actions';
import { ruAuditEntities } from './ru-audit-entities';
import { ruSystem } from './ru-system';
import { ruTeam } from './ru-team';
import { ruUsers } from './ru-users';
import { ruShop } from './ru-shop';
import { ruShopAdmin } from './ru-shop-admin';
import { ruTrainingAdmin } from './ru-training-admin';
import { ruSchool } from './ru-school';
import { ruSchoolAdmin } from './ru-school-admin';
import { ruVolunteerAdmin } from './ru-volunteer-admin';
import { ruVolunteerCards } from './ru-volunteer-cards';
import { ruVolunteerCashier } from './ru-volunteer-cashier';
import { ruVideosAdmin } from './ru-videos-admin';

export const ru: Partial<Messages> = {
	...ruUsers,
	...ruSystem,
	...ruAuditActions,
	...ruAuditEntities,
	...ruMedia,
	...ruEditor,
	...ruPages,
	...ruNews,
	...ruEvents,
	...ruFest,
	...ruHero,
	...ruHome,
	...ruGoogle,
	...ruMembership,
	...ruDonate,
	...ruPayment,
	...ruPaymentsAdmin,
	...ruPointsAdmin,
	...ruPointRulesAdmin,
	...ruCabinet,
	...ruCabinetPoints,
	...ruCabinetProgress,
	...ruCabinetAvatar,
	...ruCabinetPrivacy,
	...ruCabinetEvents,
	...ruCabinetVideos,
	...ruCabinetOrders,
	...ruCabinetSchool,
	...ruVideosAdmin,
	...ruDashboard,
	...ruShopAdmin,
	...ruTrainingAdmin,
	...ruSchool,
	...ruSchoolAdmin,
	...ruVolunteerAdmin,
	...ruVolunteerCards,
	...ruVolunteerCashier,
	...ruShop,
	...ruConsents,
	...ruRegistrations,
	...ruRegistrationsAdmin,
	...ruCertificates,
	...ruTeam,
	...ruExamsAdmin,
	...ruCertificatesAdmin,
	...ruStaffAdmin,
	'site.description': 'Федерация паркура Армении: события, новости, членство и аттестация.',
	'site.underConstruction': 'Сайт в разработке.',
	'common.close': 'Закрыть',

	'nav.skip': 'Перейти к содержимому',
	'nav.main': 'Главное меню',
	'nav.menu': 'Меню',
	'nav.events': 'События',
	'nav.news': 'Новости',
	'nav.federation': 'Федерация',
	'nav.shop': 'Магазин',
	'nav.donate': 'Поддержать',
	'nav.login': 'Войти',
	'nav.join': 'Вступить',
	'nav.account': 'Аккаунт',
	'nav.cabinet': 'Кабинет',
	'nav.admin': 'Админка',
	'nav.logout': 'Выйти',
	'nav.language': 'Язык',

	'footer.contacts': 'Контакты',
	'footer.map': 'Показать на карте',
	'footer.socials': 'Соцсети',
	'footer.requisites': 'Реквизиты',
	'footer.links': 'Информация',
	'footer.about': 'О федерации',
	'footer.rules': 'Правила',
	'footer.privacy': 'Политика конфиденциальности',
	'footer.contactsPage': 'Контакты',
	'footer.offer': 'Публичная оферта',
	'footer.refund': 'Политика возврата',

	'error.notFound.title': 'Страница не найдена',
	'error.notFound.text': 'Такой страницы нет или она переехала.',
	'error.forbidden.title': 'Нет доступа',
	'error.forbidden.text': 'У вас нет прав, чтобы открыть эту страницу.',
	'error.request.title': 'Не удалось открыть страницу',
	'error.server.title': 'Что-то пошло не так',
	'error.server.text': 'Мы уже разбираемся. Попробуйте ещё раз чуть позже.',
	'error.home': 'На главную',

	'auth.email': 'Email',
	'auth.password': 'Пароль',
	'auth.passwordHint': 'От 8 до 128 символов.',
	'auth.newPassword': 'Новый пароль',
	'auth.firstName': 'Имя',
	'auth.lastName': 'Фамилия',
	'auth.birthDate': 'Дата рождения',
	'auth.terms': 'Принимаю политику конфиденциальности и правила',
	'auth.guardian.title': 'Родитель или опекун',
	'auth.guardian.hint': 'Обязательно для участников младше 18 лет.',
	'auth.guardianName': 'Имя родителя или опекуна',
	'auth.guardianPhone': 'Телефон родителя или опекуна',
	'auth.guardianEmail': 'Email родителя или опекуна',

	'auth.register.title': 'Регистрация',
	'auth.register.submit': 'Зарегистрироваться',
	'auth.register.haveAccount': 'Уже есть аккаунт? Войти',
	'auth.login.title': 'Вход',
	'auth.login.submit': 'Войти',
	'auth.login.forgot': 'Забыли пароль?',
	'auth.login.noAccount': 'Нет аккаунта? Зарегистрироваться',
	'auth.logout.title': 'Выход',
	'auth.logout.text': 'Завершить сеанс на этом устройстве?',
	'auth.logout.submit': 'Выйти',
	'auth.forgot.title': 'Сброс пароля',
	'auth.forgot.text': 'Укажите email — пришлём ссылку для нового пароля.',
	'auth.forgot.submit': 'Отправить ссылку',
	'auth.forgot.sent':
		'Если этот email зарегистрирован, мы отправили на него ссылку. Она действует 1 час.',
	'auth.reset.title': 'Новый пароль',
	'auth.reset.submit': 'Сохранить пароль',
	'auth.reset.done': 'Пароль изменён. Войдите с новым паролем.',
	'auth.verify.title': 'Подтверждение email',
	'auth.verify.done': 'Email подтверждён. Спасибо!',
	'auth.linkInvalid': 'Ссылка недействительна или устарела. Запросите новую.',

	'auth.error.required': 'Заполните поле.',
	'auth.error.tooLong': 'Слишком длинно.',
	'auth.error.email': 'Введите корректный email.',
	'auth.error.passwordLength': 'Пароль — от 8 до 128 символов.',
	'auth.error.birthDate': 'Введите корректную дату рождения.',
	'auth.error.terms': 'Нужно принять политику конфиденциальности и правила.',
	'auth.error.phone': 'Введите корректный номер телефона.',
	'auth.error.phoneTaken': 'Этот номер уже привязан к другому аккаунту.',
	'auth.error.invalid': 'Неверный email или пароль.',
	'auth.error.blocked': 'Аккаунт заблокирован. Свяжитесь с федерацией.',
	'auth.error.limited': 'Слишком много попыток. Попробуйте позже.',
	'auth.error.exists': 'Аккаунт с таким email уже есть.',

	'admin.title': 'Админ-панель',
	'admin.sections': 'Разделы админки',
	'admin.breadcrumbs': 'Навигационная цепочка',
	'admin.toSite': 'Открыть сайт',
	'admin.group.overview': 'Обзор',
	'admin.group.content': 'Контент',
	'admin.group.members': 'Участники',
	'admin.group.moderation': 'Модерация',
	'admin.group.shop': 'Баллы и магазин',
	'admin.group.money': 'Деньги',
	'admin.group.system': 'Система',
	'admin.nav.dashboard': 'Дашборд',
	'admin.nav.hero': 'Главная',
	'admin.nav.news': 'Новости',
	'admin.nav.pages': 'Страницы',
	'admin.nav.events': 'События',
	'admin.nav.media': 'Медиа',
	'admin.nav.users': 'Пользователи',
	'admin.nav.exams': 'Экзамены',
	'admin.nav.certificates': 'Сертификаты',
	'admin.nav.staff': 'Тренеры и судьи',
	'admin.nav.consents': 'Согласия',
	'admin.nav.videos': 'Видео',
	'admin.nav.registrations': 'Регистрации на события',
	'admin.nav.points': 'Журнал баллов',
	'admin.nav.pointRules': 'Правила баллов',
	'admin.nav.products': 'Товары',
	'admin.nav.orders': 'Заказы',
	'admin.nav.payments': 'Платежи',
	'admin.nav.donations': 'Назначения донатов',
	'admin.nav.settings': 'Настройки сайта',
	'admin.nav.audit': 'Журнал действий',
	'admin.nav.roles': 'Админы и роли',

	'table.selectAll': 'Выбрать все строки',
	'table.selectRow': 'Выбрать строку',
	'table.pagination': 'Страницы',
	'table.prev': 'Назад',
	'table.next': 'Вперёд',
	'table.pageOf': 'Страница {page} из {pages}',
	'filter.any': 'Любой',
	'filter.apply': 'Применить',
	'filter.active': 'Активные фильтры',
	'filter.remove': 'Убрать фильтр {filter}',
	'filter.reset': 'Сбросить все',
	'form.save': 'Сохранить',
	'form.cancel': 'Отмена',
	'form.unsaved': 'Есть несохранённые изменения. Уйти со страницы?',
	'confirm.comment': 'Комментарий',
	'confirm.commentRequired': 'Комментарий (обязательно)',
	'role.member': 'Участник',
	'role.editor': 'Редактор',
	'role.moderator': 'Модератор',
	'role.admin': 'Администратор',

	'mail.verify.subject': 'Подтвердите email',
	'mail.verify.text': 'Откройте ссылку, чтобы подтвердить email: {url}',
	'mail.reset.subject': 'Сброс пароля',
	'mail.reset.text': 'Откройте ссылку, чтобы задать новый пароль (действует 1 час): {url}'
};
