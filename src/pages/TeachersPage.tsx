import { teacherApi } from '../api/org'
import type { OrgTeacher } from '../api/types'
import OrgCrudPage, { type OrgField } from '../components/org/OrgCrudPage'
import { useOrgOptions } from '../components/org/useOrgOptions'

export default function TeachersPage() {
  const { collegeOptions, classOptions, buildingOptions } = useOrgOptions()

  const fields: OrgField[] = [
    {
      name: 'teacher_no',
      label: '工号',
      required: true,
      maxLength: 32,
      width: 130,
      tooltip: '列表接口支持按工号查询',
    },
    {
      name: 'user_id',
      label: 'user_id',
      type: 'number',
      required: true,
      width: 100,
      tooltip: '关联 sys_user.id，只能填 ID',
    },
    {
      name: 'college_id',
      label: '学院',
      type: 'select',
      options: collegeOptions,
      width: 160,
      render: (v) => (v ? collegeOptions.find((o) => o.value === v)?.label ?? `#${v}` : '-'),
    },
    { name: 'title', label: '职称', maxLength: 64, width: 110, placeholder: '如 讲师' },
    { name: 'department', label: '部门', maxLength: 64, width: 130, ellipsis: true },
    { name: 'office_phone', label: '办公电话', maxLength: 20, width: 130 },
    {
      name: 'manage_buildings',
      label: '管辖楼栋',
      type: 'multiSelect',
      options: buildingOptions,
      width: 200,
      tooltip: '楼栋级管理员据此判定数据范围，配错会看不到对应工单与水电数据',
    },
    {
      name: 'manage_classes',
      label: '管辖班级',
      type: 'multiSelect',
      options: classOptions,
      width: 240,
      ellipsis: true,
    },
  ]

  return (
    <OrgCrudPage<OrgTeacher>
      title="教师档案"
      perm="teacher"
      queryKey="teachers"
      api={teacherApi}
      fields={fields}
      filters={[{ name: 'college_id', placeholder: '按学院筛选', options: collegeOptions, width: 200 }]}
      keyword={{ param: 'teacher_no', placeholder: '按工号搜索' }}
      scrollX={1200}
    />
  )
}
