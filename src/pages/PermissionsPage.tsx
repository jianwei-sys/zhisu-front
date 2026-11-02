import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Alert,
  Button,
  Card,
  Col,
  Collapse,
  Descriptions,
  Empty,
  Row,
  Space,
  Spin,
  Table,
  Tag,
  Typography,
} from 'antd'
import { ReloadOutlined, SettingOutlined, TeamOutlined } from '@ant-design/icons'
import type { ColumnsType } from 'antd/es/table'
import { rbacApi } from '../api/rbac'
import { DATA_SCOPE_LABEL, ORG_STATUS, type SysRole } from '../api/types'
import { useAuth } from '../store/auth'
import RolePermissionDrawer from '../components/rbac/RolePermissionDrawer'
import UserRoleModal from '../components/rbac/UserRoleModal'

/** 按权限码的域前缀（冒号前）分组，便于看清一个域下的读写权限 */
function groupByDomain(codes: string[]) {
  const map = new Map<string, string[]>()
  codes.forEach((code) => {
    const domain = code.includes(':') ? code.split(':')[0] : '其它'
    const list = map.get(domain) ?? []
    list.push(code)
    map.set(domain, list)
  })
  return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]))
}

export default function PermissionsPage() {
  const { can } = useAuth()
  const [permRole, setPermRole] = useState<SysRole | null>(null)
  const [userModalOpen, setUserModalOpen] = useState(false)

  const me = useQuery({ queryKey: ['me-permissions'], queryFn: rbacApi.mePermissions })
  const roles = useQuery({ queryKey: ['rbac-roles'], queryFn: rbacApi.roles })

  const codes = me.data?.permissions ?? []
  const groups = useMemo(() => groupByDomain(codes), [codes])

  const columns: ColumnsType<SysRole> = [
    { title: '角色编码', dataIndex: 'role_code', width: 160 },
    { title: '角色名称', dataIndex: 'role_name', width: 160 },
    {
      title: '数据范围',
      dataIndex: 'data_scope',
      width: 130,
      render: (v: number) => (
        <Tag color={v >= 5 ? 'purple' : v === 4 ? 'blue' : 'default'}>
          {DATA_SCOPE_LABEL[v] ?? v}
        </Tag>
      ),
    },
    { title: '描述', dataIndex: 'description', ellipsis: true, render: (v: string | null) => v || '-' },
    {
      title: '状态',
      dataIndex: 'status',
      width: 90,
      render: (v: number) => (
        <Tag color={v === 1 ? 'green' : 'default'}>{ORG_STATUS[v] ?? v}</Tag>
      ),
    },
    {
      title: '操作',
      width: 110,
      render: (_, row) =>
        can('sys:role:manage') ? (
          <Button type="link" size="small" icon={<SettingOutlined />} onClick={() => setPermRole(row)}>
            配权限
          </Button>
        ) : null,
    },
  ]

  return (
    <>
      <div className="page-toolbar">
        {can('sys:user:manage') && (
          <Button type="primary" icon={<TeamOutlined />} onClick={() => setUserModalOpen(true)}>
            给用户配角色
          </Button>
        )}
        <Button
          icon={<ReloadOutlined />}
          loading={me.isFetching || roles.isFetching}
          onClick={() => {
            me.refetch()
            roles.refetch()
          }}
        >
          刷新
        </Button>
      </div>

      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="两个写操作都是覆盖式的，保存后会踢人下线"
        description={
          <div style={{ fontSize: 13, lineHeight: 1.8 }}>
            <div>
              「配权限」提交的是角色的完整权限集合，「给用户配角色」提交的是该用户的完整角色集合——未勾选项等于删除。
              所以两个弹窗都会先 GET 回填现状，再允许提交。
            </div>
            <div>
              保存成功后后端会重算 <code>perms_hash</code>，目标用户的旧 token 立即失效，需要重新登录才生效。
            </div>
          </div>
        }
      />

      <Row gutter={16}>
        <Col xs={24} xl={11}>
          <Card size="small" title="我的权限" loading={me.isLoading} style={{ marginBottom: 16 }}>
            {me.data && (
              <>
                <Descriptions size="small" column={1} bordered>
                  <Descriptions.Item label="用户 ID">{me.data.user_id}</Descriptions.Item>
                  <Descriptions.Item label="角色">
                    <Space size={4} wrap>
                      {me.data.role_codes.length ? (
                        me.data.role_codes.map((r) => <Tag key={r}>{r}</Tag>)
                      ) : (
                        '-'
                      )}
                    </Space>
                  </Descriptions.Item>
                  <Descriptions.Item label="超管标识">
                    {me.data.is_superuser ? (
                      <Tag color="purple">通配符 *</Tag>
                    ) : (
                      <Typography.Text type="secondary">否</Typography.Text>
                    )}
                  </Descriptions.Item>
                  <Descriptions.Item label="数据范围">
                    <Tag color={me.data.data_scope >= 5 ? 'purple' : 'blue'}>
                      {DATA_SCOPE_LABEL[me.data.data_scope] ?? me.data.data_scope}
                    </Tag>
                  </Descriptions.Item>
                  <Descriptions.Item label="权限码数量">{codes.length}</Descriptions.Item>
                </Descriptions>

                {me.data.is_superuser && (
                  <Alert
                    type="info"
                    showIcon
                    style={{ marginTop: 12 }}
                    message={'登录返回的是通配符 ["*"]'}
                    description="这个接口对管理员返回的是「权限表里已有的权限码」展开结果，与登录返回的通配符不是一回事；判断能不能操作仍以登录返回的 permissions 为准。"
                  />
                )}

                <div style={{ marginTop: 12 }}>
                  {groups.length ? (
                    <Collapse
                      size="small"
                      defaultActiveKey={groups.slice(0, 3).map(([d]) => d)}
                      items={groups.map(([domain, list]) => ({
                        key: domain,
                        label: (
                          <Space size={8}>
                            <span>{domain}</span>
                            <Typography.Text type="secondary">{list.length} 项</Typography.Text>
                          </Space>
                        ),
                        children: (
                          <Space size={4} wrap>
                            {list.map((code) => (
                              <Tag key={code} color="blue">
                                {code}
                              </Tag>
                            ))}
                          </Space>
                        ),
                      }))}
                    />
                  ) : (
                    <Empty description="该账号没有展开出权限码" />
                  )}
                </div>
              </>
            )}
          </Card>
        </Col>

        <Col xs={24} xl={13}>
          <Card
            size="small"
            title="系统角色"
            extra={<Typography.Text type="secondary">后端没有角色 CRUD 接口，只能查看</Typography.Text>}
          >
            {roles.isLoading ? (
              <Spin />
            ) : (
              <Table
                rowKey="id"
                size="middle"
                columns={columns}
                dataSource={roles.data ?? []}
                pagination={false}
                locale={{ emptyText: <Empty description="没有角色" /> }}
              />
            )}
          </Card>
        </Col>
      </Row>

      <RolePermissionDrawer role={permRole} onClose={() => setPermRole(null)} />
      <UserRoleModal open={userModalOpen} roles={roles.data ?? []} onClose={() => setUserModalOpen(false)} />
    </>
  )
}
