import { Moon, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useThemeStore } from '@/store/theme'

export function ThemeToggle() {
  const theme = useThemeStore((state) => state.theme)
  const toggleTheme = useThemeStore((state) => state.toggleTheme)
  const isDark = theme === 'dark'

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={toggleTheme}
      aria-label={isDark ? 'Usar tema claro' : 'Usar tema oscuro'}
      title={isDark ? 'Tema claro' : 'Tema oscuro'}
      className="size-9 rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground dark:border dark:border-border dark:bg-secondary/60"
    >
      {isDark ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </Button>
  )
}
