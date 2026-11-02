import { Tag } from 'antd'
import { studentApi } from '../api/org'
import { DORM_STATUS, type OrgStudent } from '../api/types'
import OrgCrudPage, { type OrgField } from '../components/org/OrgCrudPage'
import { useOrgOptions } from '../components/org/useOrgOptions'

export default function StudentsPage() {
  const { collegeOptions, classOptions } = useOrgOptions()

  const fields: OrgField[] = [
    {
      name: 'student_no',
      label: '学号',
      required: true,
      maxLength: 32,
      width: 140,
      tooltip: '列表接口支持按学号精确/模糊查询，宿舍入住也用它找人',
    },
    {
      name: 'user_id',
      label: 'user_id',
      type: 'number',
      required: true,
      width: 100,
      tooltip: '关联 sys_user.id；系统没有按姓名搜用户的接口，只能填 ID',
    },
    {
      name: 'college_id',
      label: '学院',
      type: 'select',
      options: collegeOptions,
      width: 160,
      render: (v) => (v ? collegeOptions.find((o) => o.value === v)?.label ?? `#${v}` : '-'),
    },
    {
      name: 'class_id',
      label: '班级',
      type: 'select',
      options: classOptions,
      width: 190,
      render: (v) => (v ? classOptions.find((o) => o.value === v)?.label ?? `#${v}` : '-'),
    },
    { name: 'grade', label: '年级', maxLength: 16, width: 90, placeholder: '如 2026' },
    { name: 'major', label: '专业', maxLength: 128, width: 140, ellipsis: true },
    {
      name: 'dorm_status',
      label: '住宿状态',
      type: 'select',
      required: true,
      width: 110,
      options: Object.entries(DORM_STATUS).map(([k, label]) => ({ value: Number(k), label })),
      render: (v) => (
        <Tag color={v === 1 ? 'green' : v === 2 ? 'orange' : 'default'}>
          {DORM_STATUS[Number(v)] ?? String(v)}
        </Tag>
      ),
    },
    {
      name: 'enroll_date',
      label: '入学日期',
      type: 'date',
      width: 120,
    },
    {
      name: 'birthday',
      label: '出生日期',
      type: 'date',
      hideInTable: true,
    },
    { name: 'id_card_no', label: '身份证号', maxLength: 32, hideInTable: true },
    { name: 'political_status', label: '政治面貌', maxLength: 32, hideInTable: true },
    { name: 'native_place', label: '籍贯', maxLength: 64, hideInTable: true },
    { name: 'address', label: '家庭住址', maxLength: 255, span: 24, hideInTable: true },
    { name: 'emergency_contact', label: '紧急联系人', maxLength: 32, hideInTable: true },
    { name: 'emergency_mobile', label: '紧急联系电话', maxLength: 20, hideInTable: true },
    { name: 'remark', label: '备注', type: 'textarea', span: 24, hideInTable: true },
  ]

  return (
    <OrgCrudPage<OrgStudent>
      title="学生档案"
      perm="student"
      queryKey="students"
      api={studentApi}
      fields={fields}
      filters={[
        { name: 'college_id', placeholder: '按学院筛选', options: collegeOptions, width: 180 },
        { name: 'class_id', placeholder: '按班级筛选', options: classOptions, width: 220 },
      ]}
      keyword={{ param: 'student_no', placeholder: '按学号搜索' }}
      defaultValues={{ dorm_status: 0 }}
      scrollX={1250}
    />
  )
}
