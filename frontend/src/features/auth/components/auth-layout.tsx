import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ThemeToggle } from '@/components/theme-toggle'
import { Card } from '@/components/ui/card'
import logo from '@/assets/logo.png'
import { AUTH_SUBTITLE } from '../constants'

type AuthLayoutProps = {
  title: string
  subtitle?: string
  variant?: 'login' | 'register'
  children: ReactNode
  footer: ReactNode
}

export function AuthLayout({
  title,
  subtitle = AUTH_SUBTITLE,
  variant = 'login',
  children,
  footer,
}: AuthLayoutProps) {
  return (
    <main className="flex min-h-svh items-center justify-center bg-background px-4 py-8 sm:px-6">
      <div className="w-full max-w-[420px]">
        <Card>
          {variant === 'login' ? (
            <div className="mb-7">
              <div className="mb-6 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <img
                    src={logo}
                    alt="Cuotia"
                    className="size-9 shrink-0 rounded-full object-contain"
                  />
                  <span className="font-heading text-lg font-bold tracking-tight text-foreground">
                    Cuotia
                  </span>
                </div>
                <ThemeToggle />
              </div>

              <h1 className="text-headline text-foreground">{title}</h1>
              {subtitle && <p className="text-subtitle mt-1.5">{subtitle}</p>}
            </div>
          ) : (
            <div className="relative mb-6 flex flex-col items-center text-center">
              <div className="absolute top-0 right-0">
                <ThemeToggle />
              </div>

              <img
                src={logo}
                alt="Cuotia"
                className="mb-2.5 size-11 rounded-full object-contain"
              />
              <span className="font-heading text-lg font-bold tracking-tight text-foreground">
                Cuotia
              </span>

              <h1 className="text-headline mt-5 text-foreground">{title}</h1>
              {subtitle && <p className="text-subtitle mt-1.5">{subtitle}</p>}
            </div>
          )}

          {children}

          <div className="mt-6 text-center text-sm text-muted-foreground">
            {footer}
          </div>
        </Card>
      </div>
    </main>
  )
}

export function AuthLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="font-medium text-primary underline-offset-4 hover:underline"
    >
      {children}
    </Link>
  )
}
