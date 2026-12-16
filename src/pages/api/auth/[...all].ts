import type { APIRoute } from 'astro';
import { auth } from '../../../lib/auth';

export const prerender = false;

// Every Better Auth endpoint: /api/auth/sign-in/social, /api/auth/callback/battlenet, /api/auth/sign-out…
export const ALL: APIRoute = ({ request }) => auth.handler(request);
