import { Tag } from 'antd'
import { classApi } from '../api/org'
import { ORG_STATUS, type OrgClass } from '../api/types'
import OrgCrudPage, { type OrgField } from '../components/org/OrgCrudPage'
import { useOrgOptions } from '../components/org/useOrgOptions'

export default function ClassesPage() {
  const { collegeOptions } = useOrgOptions()

  const fields: OrgField[] = [
    {
      name: 'college_id',
      label: '所属学院',
      type: 'select',
      required: true,
      options: collegeOptions,
      width: 180,
      render: (v) => collegeOptions.find((o) => o.value === v)?.label ?? `#${v}`,
    },
    { name: 'class_code', label: '班级编号', required: true, maxLength: 32, width: 130 },
    { name: 'class_name', label: '班级名称', required: true, maxLength: 128, ellipsis: true },
    { name: 'grade', label: '年级', maxLength: 16, width: 100, placeholder: '如 2026' },
    {
      name: 'advisor_id',
      label: '辅导员 user_id',
      type: 'number',
      width: 130,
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

  return (
    <OrgCrudPage<OrgClass>
      title="班级"
      perm="class"
      queryKey="classes"
      api={classApi}
      fields={fields}
      filters={[{ name: 'college_id', placeholder: '按学院筛选', options: collegeOptions, width: 200 }]}
      defaultValues={{ status: 1 }}
      scrollX={1000}
    />
  )
}
