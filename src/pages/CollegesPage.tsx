import { Tag } from 'antd'
import { collegeApi } from '../api/org'
import { ORG_STATUS, type OrgCollege } from '../api/types'
import OrgCrudPage, { type OrgField } from '../components/org/OrgCrudPage'

const fields: OrgField[] = [
  { name: 'college_code', label: '学院编号', required: true, maxLength: 32, width: 140 },
  { name: 'college_name', label: '学院名称', required: true, maxLength: 128, ellipsis: true },
  {
    name: 'leader_id',
    label: '负责人 user_id',
    type: 'number',
    width: 130,
    tooltip: '教师档案的 user_id，系统没有按姓名搜用户的接口',
    placeholder: '可留空',
  },
  {
    name: 'status',
    label: '状态',
    type: 'select',
    required: true,
    width: 100,
    options: Object.entries(ORG_STATUS).map(([k, label]) => ({ value: Number(k), label })),
    render: (v) => <Tag color={v === 1 ? 'green' : 'default'}>{ORG_STATUS[Number(v)] ?? String(v)}</Tag>,
  },
]

export default function CollegesPage() {
  return (
    <OrgCrudPage<OrgCollege>
      title="学院"
      perm="college"
      queryKey="colleges"
      api={collegeApi}
      fields={fields}
      keyword={{ param: 'college_name', placeholder: '按学院名称搜索' }}
      defaultValues={{ status: 1 }}
      scrollX={900}
    />
  )
}
