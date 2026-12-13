// The environment variables the site is built with. They're read once, during `npm run build`.

import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	SITE_URL: {
		description:
			'Where the public site lives, e.g. "https://names.example.com". Empty for the homelab copy.',
		public: true,
		static: true,
		schema: (value) => {
			if (!value) return '';
			const url = new URL(value); // throws if it isn't a real address, which stops the build
			if (url.protocol !== 'https:' || url.pathname !== '/') {
				throw new Error('SITE_URL must look like https://names.example.com, with no path');
			}
			return url.origin;
		}
	}
});
