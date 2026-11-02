import { Button, Result, Typography } from 'antd'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../store/auth'
import { homePath } from '../utils/roleHome'

/**
 * 兜底路由。以前 `path="*"` 直接 Navigate 到 /dashboard，
 * 学生账号会被丢到一个没有任何菜单的管理端页面，看起来像「登录坏了」。
 * 现在明确告诉用户地址无效，并按权限回到自己的首页。
 */
export default function NotFoundPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { permissions } = useAuth()

  return (
    <Result
      status="404"
      title="页面不存在"
      subTitle={
        <span>
          地址 <Typography.Text code>{location.pathname}</Typography.Text> 没有对应页面，
          可能是旧链接，或者功能已经换了位置。
        </span>
      }
      extra={
        <Button type="primary" onClick={() => navigate(homePath(permissions), { replace: true })}>
          返回首页
        </Button>
      }
    />
  )
}
