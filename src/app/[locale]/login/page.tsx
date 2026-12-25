import { connection } from 'next/server';
import LoginScreen from '@/components/auth/LoginScreen';
import { mosLoginEnabled } from '@/lib/mosLogin';

export default async function LoginPage() {
    await connection(); // whether the central sign-in is configured is asked per request, not baked in by the build
    return <LoginScreen mosLogin={mosLoginEnabled()} />;
}
