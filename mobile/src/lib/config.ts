const trim = (value: string) => value.trim().replace(/\/+$/, '');

export const API_URL = trim(process.env.EXPO_PUBLIC_API_URL ?? 'https://dhobiproject.onrender.com/api');
export const MEDIA_URL = trim(process.env.EXPO_PUBLIC_MEDIA_URL ?? 'https://dhobi-project.vercel.app');
