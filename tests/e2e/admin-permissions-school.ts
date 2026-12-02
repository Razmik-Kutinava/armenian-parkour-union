import type postgres from 'postgres';

/** Draft place/product/group/template for admin-permissions.spec.ts path substitution. */
export type SchoolIds = {
	schoolPlaceId: string;
	schoolProductId: string;
	schoolGroupId: string;
	schoolTemplateId: string;
};

export const schoolPath = (path: string, ids: SchoolIds) =>
	path
		.replace('/school/places/[id]', `/school/places/${ids.schoolPlaceId}`)
		.replace('/school/products/[id]', `/school/products/${ids.schoolProductId}`)
		.replace('/school/groups/[id]', `/school/groups/${ids.schoolGroupId}`)
		.replace('/school/templates/[id]', `/school/templates/${ids.schoolTemplateId}`);

export function schoolFixtures(sql: postgres.Sql) {
	return {
		insertSchool: async (): Promise<SchoolIds> => {
			const tag = crypto.randomUUID();
			const [place] = await sql`
				insert into training_places (title, status)
				values (${sql.json({ en: `E2e perm place ${tag.slice(0, 8)}` })}, 'draft')
				returning id`;
			const [product] = await sql`
				insert into school_products (code, kind, title, sessions_count, amount_minor, status)
				values (${`e2e_perm_${tag.replace(/-/g, '').slice(0, 12)}`}, 'single',
					${sql.json({ en: 'E2e perm product' })}, 1, 3000, 'draft')
				returning id`;
			const [trainer] = await sql`
				insert into users (email, name, first_name, last_name, birth_date, email_verified)
				values (${`e2e-perm-trainer-${tag}@example.com`}, 'Perm Trainer', 'Perm', 'Trainer',
					'1990-01-01', true)
				returning id`;
			await sql`
				insert into certificates (user_id, kind, number, public_token, issued_at, expires_at, issued_by)
				values (${trainer.id}, 'trainer', ${`E2E-PT-${tag}`}, ${tag}, now(),
					now() + interval '300 days', ${trainer.id})`;
			const [group] = await sql`
				insert into school_groups (title, trainer_user_id, default_place_id, status)
				values (${sql.json({ en: `E2e perm group ${tag.slice(0, 8)}` })}, ${trainer.id},
					${place.id}, 'draft')
				returning id`;
			const [template] = await sql`
				insert into school_slot_templates
					(group_id, place_id, trainer_user_id, weekday, start_time, duration_minutes, kind, status)
				values (${group.id}, ${place.id}, ${trainer.id}, 1, '18:00', 60, 'regular', 'draft')
				returning id`;
			return {
				schoolPlaceId: place.id,
				schoolProductId: product.id,
				schoolGroupId: group.id,
				schoolTemplateId: template.id
			};
		},
		schoolRows: async (ids: SchoolIds) => ({
			place: (await sql`select * from training_places where id = ${ids.schoolPlaceId}`)[0],
			product: (await sql`select * from school_products where id = ${ids.schoolProductId}`)[0],
			group: (await sql`select * from school_groups where id = ${ids.schoolGroupId}`)[0],
			template: (
				await sql`select * from school_slot_templates where id = ${ids.schoolTemplateId}`
			)[0]
		})
	};
}
