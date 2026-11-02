import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { login as loginApi, logout as logoutApi, me as meApi } from '../api/auth'
import { tokenStore } from '../api/http'
import type { UserOut } from '../api/types'

const PERM_KEY = 'zhisu_admin_permissions'

interface AuthContextValue {
  user: UserOut | null
  permissions: string[]
  /** 是否已经完成一次身份恢复，避免刷新页面时路由守卫误判 */
  ready: boolean
  /** 返回登录后的权限数组，调用方据此决定落到学生端还是管理端 */
  signIn: (username: string, password: string) => Promise<string[]>
  signOut: () => Promise<void>
  can: (perm: string) => boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

function readPermissions(): string[] {
  try {
    const raw = localStorage.getItem(PERM_KEY)
    return raw ? (JSON.parse(raw) as string[]) : []
  } catch {
    return []
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserOut | null>(null)
  const [permissions, setPermissions] = useState<string[]>(readPermissions)
  const [ready, setReady] = useState(false)

  // 刷新页面后用 access token 恢复身份；失败则清空，交给路由守卫跳登录
  useEffect(() => {
    let alive = true
    if (!tokenStore.get()) {
      setReady(true)
      return
    }
    meApi()
      .then((u) => {
        if (alive) setUser(u)
      })
      .catch(() => {
        tokenStore.clear()
        if (alive) setUser(null)
      })
      .finally(() => {
        if (alive) setReady(true)
      })
    return () => {
      alive = false
    }
  }, [])

  const signIn = useCallback(async (username: string, password: string) => {
    const result = await loginApi(username, password)
    tokenStore.set(result.access_token)
    localStorage.setItem(PERM_KEY, JSON.stringify(result.permissions ?? []))
    setPermissions(result.permissions ?? [])
    setUser(result.user)
    return result.permissions ?? []
  }, [])

  const signOut = useCallback(async () => {
    try {
      await logoutApi()
    } catch {
      // 后端不可用时也要能退出本地会话
    }
    tokenStore.clear()
    localStorage.removeItem(PERM_KEY)
    setPermissions([])
    setUser(null)
  }, [])

  const can = useCallback(
    (perm: string) => permissions.includes('*') || permissions.includes(perm),
    [permissions],
  )

  const value = useMemo(
    () => ({ user, permissions, ready, signIn, signOut, can }),
    [user, permissions, ready, signIn, signOut, can],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth 必须在 AuthProvider 内使用')
  return ctx
}
