import type { Metadata } from 'next'
import { WelcomeForm } from '@/components/welcome-form'
export const metadata: Metadata = { title: 'Welcome to City on a Hill Centurion' }
export default function Welcome() { return <WelcomeForm /> }
