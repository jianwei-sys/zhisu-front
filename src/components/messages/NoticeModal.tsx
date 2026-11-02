import { useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  Col,
  DatePicker,
  Form,
  Input,
  Modal,
  Row,
  Select,
  Switch,
  message,
} from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { noticeApi } from '../../api/messages'
import { NOTICE_TYPE, type DormBuilding, type Notice } from '../../api/types'

export interface NoticeFormValues {
  title: string
  content: string
  notice_type: number
  target_building?: number[] | null
  target_role?: string
  is_top: boolean
  expire_time?: Dayjs | null
}

interface Props {
  open: boolean
  editing: Notice | null
  buildings: DormBuilding[]
  /** 全校公告只有 data_scope=5 的管理员能发 */
  isAdmin: boolean
  onClose: () => void
}

export default function NoticeModal({ open, editing, buildings, isAdmin, onClose }: Props) {
  const qc = useQueryClient()
  const [form] = Form.useForm<NoticeFormValues>()

  useEffect(() => {
    if (!open) return
    if (editing) {
      form.setFieldsValue({
        title: editing.title,
        content: editing.content,
        notice_type: editing.notice_type,
        target_building: editing.target_building ?? [],
        target_role: editing.target_role ?? undefined,
        is_top: editing.is_top,
        expire_time: editing.expire_time ? dayjs(editing.expire_time) : null,
      })
    } else {
      form.setFieldsValue({
        title: '',
        content: '',
        notice_type: 1,
        target_building: [],
        target_role: undefined,
        is_top: false,
        expire_time: null,
      })
    }
  }, [open, editing, form])

  const save = useMutation({
    mutationFn: (values: NoticeFormValues) => {
      const payload = {
        title: values.title.trim(),
        content: values.content.trim(),
        notice_type: values.notice_type,
        target_building: values.target_building?.length ? values.target_building : null,
        target_role: values.target_role?.trim() || null,
        is_top: values.is_top,
        expire_time: values.expire_time ? values.expire_time.format('YYYY-MM-DD HH:mm:ss') : null,
      }
      return editing ? noticeApi.update(editing.id, payload) : noticeApi.create(payload)
    },
    onSuccess: () => {
      message.success(editing ? '公告已更新' : '已保存为草稿，发布后才对学生可见')
      qc.invalidateQueries({ queryKey: ['notices'] })
      onClose()
    },
  })

  return (
    <Modal
      title={editing ? '编辑公告' : '新建公告'}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={save.isPending}
      destroyOnClose
      width={640}
    >
      {!isAdmin && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message="必须指定管辖楼栋"
          description="后端规则：只有全校管理员能发全校公告，宿管必须选自己管辖的楼栋，跨楼栋会被 403 拒绝。"
        />
      )}
      <Form form={form} layout="vertical" onFinish={(v) => save.mutate(v)} preserve={false}>
        <Form.Item
          name="title"
          label="标题"
          rules={[{ required: true, whitespace: true, message: '请填写标题' }, { max: 200 }]}
        >
          <Input maxLength={200} showCount placeholder="如 2026 年秋季停水通知" />
        </Form.Item>
        <Form.Item
          name="content"
          label="正文"
          rules={[{ required: true, whitespace: true, message: '请填写正文' }]}
        >
          <Input.TextArea rows={6} placeholder="公告正文，支持换行" />
        </Form.Item>
        <Row gutter={12}>
          <Col span={12}>
            <Form.Item name="notice_type" label="类型" rules={[{ required: true }]}>
              <Select
                options={Object.entries(NOTICE_TYPE).map(([k, label]) => ({ value: Number(k), label }))}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item
              name="target_building"
              label="目标楼栋"
              tooltip="留空表示全校公告，仅管理员可用"
              rules={
                isAdmin
                  ? []
                  : [{ required: true, message: '非全校管理员必须指定至少一栋楼' }]
              }
            >
              <Select
                mode="multiple"
                allowClear
                placeholder={isAdmin ? '留空 = 全校公告' : '必须选择管辖楼栋'}
                options={buildings.map((b) => ({ value: b.id, label: b.building_name }))}
              />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={12}>
          <Col span={12}>
            <Form.Item
              name="target_role"
              label="目标角色"
              tooltip="逗号分隔的字符串，如 student,teacher；留空表示不限"
            >
              <Input placeholder="留空 = 不限，如 student,teacher" maxLength={64} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="expire_time" label="过期时间" tooltip="过期后学生侧不再展示">
              <DatePicker showTime style={{ width: '100%' }} placeholder="留空表示长期有效" />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item name="is_top" label="置顶" valuePropName="checked">
          <Switch />
        </Form.Item>
      </Form>
    </Modal>
  )
}
