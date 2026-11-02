import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Modal, Select, Space, Spin, Tag, Typography, message } from 'antd'
import { rbacApi } from '../../api/rbac'
import type { SysRole } from '../../api/types'
import { useDebounced } from '../../utils/useDebounced'

/**
 * 给用户配角色。同样是覆盖式写入：选中用户后先 GET 回填现有角色，再允许提交。
 * 后端没有用户列表之前，这里只能手填 user_id；现在可以按用户名/姓名搜索。
 */
export default function UserRoleModal({
  open,
  roles,
  onClose,
}: {
  open: boolean
  roles: SysRole[]
  onClose: () => void
}) {
  const qc = useQueryClient()
  const [userId, setUserId] = useState<number | undefined>()
  const [keyword, setKeyword] = useState('')
  const debounced = useDebounced(keyword)
  const [roleIds, setRoleIds] = useState<number[]>([])

  const users = useQuery({
    queryKey: ['rbac-users', { keyword: debounced }],
    queryFn: () => rbacApi.users({ keyword: debounced.trim() || undefined, size: 50 }),
    enabled: open,
  })

  const current = useQuery({
    queryKey: ['rbac-user-roles', userId],
    queryFn: () => rbacApi.userRoles(userId as number),
    enabled: !!userId,
  })

  useEffect(() => {
    if (current.data) setRoleIds(current.data.role_ids)
  }, [current.data])

  useEffect(() => {
    if (!open) {
      setUserId(undefined)
      setKeyword('')
      setRoleIds([])
    }
  }, [open])

  const save = useMutation({
    mutationFn: () => rbacApi.assignUserRoles(userId as number, roleIds),
    onSuccess: () => {
      message.success(`已为 user_id=${userId} 保存 ${roleIds.length} 个角色，该用户需要重新登录`)
      qc.invalidateQueries({ queryKey: ['rbac-user-roles', userId] })
      onClose()
    },
  })

  const confirmSave = () => {
    if (!userId) {
      message.warning('请先选择用户')
      return
    }
    const names = roleIds
      .map((id) => roles.find((r) => r.id === id)?.role_name ?? `#${id}`)
      .join('、')
    Modal.confirm({
      title: `把角色「${names || '（空）'}」写入 user_id=${userId}？`,
      content: '覆盖式写入：该用户未勾选的角色会被移除，且旧 token 立即失效，需要重新登录。',
      okText: '确认覆盖',
      cancelText: '再检查一下',
      onOk: () => save.mutateAsync(),
    })
  }

  return (
    <Modal
      title="给用户配角色"
      open={open}
      onCancel={onClose}
      onOk={confirmSave}
      okText="保存"
      confirmLoading={save.isPending}
      destroyOnClose
      width={600}
    >
      <Alert
        type="warning"
        showIcon
        style={{ marginBottom: 16 }}
        message="覆盖式写入"
        description="提交的是该用户的完整角色集合。先选用户，等右侧回填出当前角色后再改，避免误删。"
      />

      <Space direction="vertical" size={12} style={{ display: 'flex' }}>
        <div>
          <Typography.Text type="secondary">用户（按用户名 / 姓名搜索）</Typography.Text>
          <Select
            showSearch
            allowClear
            style={{ width: '100%', marginTop: 6 }}
            placeholder="输入关键字搜索用户"
            value={userId}
            filterOption={false}
            onSearch={setKeyword}
            onChange={(v) => {
              setUserId(v ?? undefined)
              setRoleIds([])
            }}
            loading={users.isFetching}
            options={(users.data ?? []).map((u) => ({
              value: u.id,
              label: `${u.real_name || u.username}（${u.username} · #${u.id}）`,
            }))}
          />
        </div>

        <div>
          <Typography.Text type="secondary">角色</Typography.Text>
          <div style={{ marginTop: 6 }}>
            {!userId ? (
              <Typography.Text type="secondary">先选择用户，才能看到他当前的角色</Typography.Text>
            ) : current.isLoading ? (
              <Spin size="small" />
            ) : (
              <Select
                mode="multiple"
                allowClear
                style={{ width: '100%' }}
                placeholder="选择角色"
                value={roleIds}
                onChange={setRoleIds}
                options={roles.map((r) => ({
                  value: r.id,
                  label: `${r.role_name}（${r.role_code}）`,
                }))}
              />
            )}
          </div>
        </div>

        {userId && !current.isLoading && (
          <div>
            <Typography.Text type="secondary">当前生效角色：</Typography.Text>
            {(current.data?.role_ids ?? []).length ? (
              <Space size={4} wrap style={{ marginLeft: 6 }}>
                {(current.data?.role_ids ?? []).map((id) => (
                  <Tag key={id}>{roles.find((r) => r.id === id)?.role_name ?? `#${id}`}</Tag>
                ))}
              </Space>
            ) : (
              <Typography.Text type="secondary">无（该用户没有任何角色）</Typography.Text>
            )}
          </div>
        )}
      </Space>
    </Modal>
  )
}
