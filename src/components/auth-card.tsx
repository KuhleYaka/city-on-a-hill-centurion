import type { ReactNode } from 'react'
export const AuthCard = ({ title, children }: { title: string; children: ReactNode }) => <main className="auth">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/logo-white.png" width={660} height={424} alt="City on a Hill Church. His Kingdom. His Way." /><div className="auth-card"><h1>{title}</h1>{children}</div></main>
