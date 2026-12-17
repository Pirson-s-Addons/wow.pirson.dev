// Docker health check (Dockerfile): the server answers and reaches the database.
import type { APIRoute } from 'astro';
import { db } from '../lib/db';

export const prerender = false;

export const GET: APIRoute = async () => {
	await db.query('select 1');
	return new Response('ok');
};
