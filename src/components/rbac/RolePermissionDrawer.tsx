import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  Button,
  Checkbox,
  Drawer,
  Empty,
  Modal,
  Space,
  Spin,
  Tag,
  Typography,
  message,
} from 'antd'
import { rbacApi } from '../../api/rbac'
import type { PermissionItem, SysRole } from '../../api/types'

const MODULE_LABEL: Record<string, string> = {
  auth: '鉴权',
  dorm: '宿舍',
  ticket: '报修工单',
  utility: '水电',
  msg: '消息',
  kb: '知识库',
  ai: 'AI',
  org: '组织档案',
  sys: '系统',
}

/**
 * 给角色配权限。
 * 后端 POST 是「全量覆盖」，所以打开时必须先 GET 回填现状，否则一保存就把没勾的权限删了。
 */
export default function RolePermissionDrawer({
  role,
  onClose,
}: {
  role: SysRole | null
  onClose: () => void
}) {
  const qc = useQueryClient()
  const [checked, setChecked] = useState<number[]>([])

  const catalog = useQuery({
    queryKey: ['rbac-permissions'],
    queryFn: () => rbacApi.permissions(),
    staleTime: 5 * 60_000,
  })
  const current = useQuery({
    queryKey: ['rbac-role-perms', role?.id],
    queryFn: () => rbacApi.rolePermissions(role!.id),
    enabled: !!role,
  })

  // 回填：每次拿到后端现状就同步一次勾选状态
  useEffect(() => {
    if (current.data) setChecked(current.data.perm_ids)
  }, [current.data])

  const groups = useMemo(() => {
    const map = new Map<string, PermissionItem[]>()
    ;(catalog.data ?? []).forEach((perm) => {
      const list = map.get(perm.module) ?? []
      list.push(perm)
      map.set(perm.module, list)
    })
    map.forEach((list) => list.sort((a, b) => a.sort - b.sort || a.id - b.id))
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [catalog.data])

  const save = useMutation({
    mutationFn: () => rbacApi.assignRolePermissions(role!.id, checked),
    onSuccess: () => {
      // 后端只回 {msg:'ok'}，数量用本地勾选结果
      message.success(`已保存 ${checked.length} 项权限；该角色下的用户需要重新登录才生效`)
      qc.invalidateQueries({ queryKey: ['rbac-role-perms', role?.id] })
      onClose()
    },
  })

  const toggle = (id: number, next: boolean) => {
    setChecked((prev) => (next ? [...prev, id] : prev.filter((x) => x !== id)))
  }

  const toggleModule = (list: PermissionItem[], next: boolean) => {
    const ids = list.map((p) => p.id)
    setChecked((prev) => (next ? [...new Set([...prev, ...ids])] : prev.filter((x) => !ids.includes(x))))
  }

  const confirmSave = () => {
    Modal.confirm({
      title: `把 ${checked.length} 项权限写入角色「${role?.role_name}」？`,
      content:
        '这个接口是覆盖式写入：没勾选的权限会被移除。保存后该角色下的用户旧 token 立即失效，需要重新登录。',
      okText: '确认覆盖',
      cancelText: '再检查一下',
      onOk: () => save.mutateAsync(),
    })
  }

  return (
    <Drawer
      width={720}
      open={!!role}
      onClose={onClose}
      destroyOnClose
      title={
        role ? (
          <Space size={8}>
            <span>配置权限</span>
            <Tag>{role.role_code}</Tag>
            <Typography.Text type="secondary">{role.role_name}</Typography.Text>
          </Space>
        ) : (
          '配置权限'
        )
      }
      extra={
        <Space size={8}>
          <Typography.Text type="secondary">
            已选 {checked.length} / {catalog.data?.length ?? 0}
          </Typography.Text>
          <Button
            size="small"
            onClick={() => setChecked((catalog.data ?? []).map((p) => p.id))}
            disabled={!catalog.data?.length}
          >
            全选
          </Button>
          <Button size="small" onClick={() => setChecked([])}>
            清空
          </Button>
          <Button
            size="small"
            type="primary"
            loading={save.isPending}
            disabled={current.isLoading}
            onClick={confirmSave}
          >
            保存
          </Button>
        </Space>
      }
    >
      <Alert
        type="warning"
        showIcon
        style={{ marginBottom: 16 }}
        message="覆盖式写入"
        description="提交的是完整权限集合，未勾选项等于删除。保存后该角色的用户需要重新登录（后端会作废旧 token）。"
      />

      {catalog.isLoading || current.isLoading ? (
        <Spin />
      ) : groups.length === 0 ? (
        <Empty description="权限目录为空，先在后端跑 seed_rbac 注册权限" />
      ) : (
        <Space direction="vertical" size={16} style={{ display: 'flex' }}>
          {groups.map(([module, list]) => {
            const selected = list.filter((p) => checked.includes(p.id)).length
            const all = selected === list.length
            return (
              <div key={module}>
                <div style={{ marginBottom: 8 }}>
                  <Checkbox
                    indeterminate={selected > 0 && !all}
                    checked={all}
                    onChange={(e) => toggleModule(list, e.target.checked)}
                  >
                    <Typography.Text strong>
                      {MODULE_LABEL[module] ?? module}
                    </Typography.Text>
                    <Typography.Text type="secondary" style={{ marginLeft: 6, fontWeight: 400 }}>
                      {selected}/{list.length}
                    </Typography.Text>
                  </Checkbox>
                </div>
                <div style={{ paddingLeft: 24, display: 'flex', flexWrap: 'wrap', gap: '4px 16px' }}>
                  {list.map((perm) => (
                    <Checkbox
                      key={perm.id}
                      checked={checked.includes(perm.id)}
                      onChange={(e) => toggle(perm.id, e.target.checked)}
                    >
                      <Space size={6}>
                        <span>{perm.perm_name}</span>
                        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                          {perm.perm_code}
                        </Typography.Text>
                        {perm.perm_type === 1 && <Tag color="blue">菜单</Tag>}
                      </Space>
                    </Checkbox>
                  ))}
                </div>
              </div>
            )
          })}
        </Space>
      )}
    </Drawer>
  )
}
