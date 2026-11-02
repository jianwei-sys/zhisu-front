import { useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  Col,
  DatePicker,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Typography,
  message,
} from 'antd'
import dayjs, { type Dayjs } from 'dayjs'
import { documentApi, type DocumentPayload } from '../../api/knowledge'
import {
  AUDIENCE_OPTIONS,
  KB_SOURCE_TYPE,
  ORG_STATUS,
  type DormBuilding,
  type KbCategory,
  type KbDocument,
} from '../../api/types'

interface FormValues {
  title: string
  category_id: number
  source_type: number
  version: string
  effective_date?: Dayjs | null
  audience: string[]
  building_scope?: number[]
  file_type?: string
  file_url?: string
  file_size?: number
  content?: string
  status: number
}

interface Props {
  open: boolean
  editing: KbDocument | null
  categories: KbCategory[]
  buildings: DormBuilding[]
  onClose: () => void
}

export default function DocumentModal({ open, editing, categories, buildings, onClose }: Props) {
  const qc = useQueryClient()
  const [form] = Form.useForm<FormValues>()
  const sourceType = Form.useWatch('source_type', form)

  useEffect(() => {
    if (!open) return
    if (editing) {
      form.setFieldsValue({
        title: editing.title,
        category_id: editing.category_id || undefined,
        source_type: editing.source_type,
        version: editing.version,
        effective_date: editing.effective_date ? dayjs(editing.effective_date) : null,
        audience: editing.audience ? editing.audience.split(',').filter(Boolean) : [],
        building_scope: editing.building_scope ?? [],
        file_type: editing.file_type ?? undefined,
        file_url: editing.file_url ?? undefined,
        file_size: editing.file_size ?? undefined,
        content: editing.content ?? undefined,
        status: editing.status,
      })
    } else {
      form.setFieldsValue({
        title: '',
        category_id: undefined,
        source_type: 2,
        version: '1.0',
        effective_date: null,
        audience: ['student', 'teacher'],
        building_scope: [],
        content: '',
        status: 1,
      })
    }
  }, [open, editing, form])

  const save = useMutation({
    mutationFn: (values: FormValues) => {
      const payload: DocumentPayload = {
        title: values.title.trim(),
        category_id: values.category_id,
        source_type: values.source_type,
        version: values.version?.trim() || '1.0',
        effective_date: values.effective_date ? values.effective_date.format('YYYY-MM-DD') : null,
        audience: values.audience?.join(',') || 'student,teacher',
        building_scope: values.building_scope?.length ? values.building_scope : null,
        file_type: values.file_type?.trim() || null,
        file_url: values.file_url?.trim() || null,
        file_size: values.file_size ?? null,
        content: values.content?.trim() || null,
        status: values.status,
      }
      return editing ? documentApi.update(editing.id, payload) : documentApi.create(payload)
    },
    onSuccess: () => {
      message.success(
        editing ? '文档已更新，改动正文后需要重新索引' : '文档已创建，点「重建索引」后才会进入向量库',
      )
      qc.invalidateQueries({ queryKey: ['kb-documents'] })
      onClose()
    },
  })

  return (
    <Modal
      title={editing ? '编辑文档' : '新增文档'}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={save.isPending}
      destroyOnClose
      width={760}
    >
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="受众与楼栋范围决定 AI 能不能答出来"
        description="audience 配错会导致检索不到；楼栋范围留空表示不限楼栋。正文按空行分段切片，没有正文无法建索引。"
      />
      <Form form={form} layout="vertical" onFinish={(v) => save.mutate(v)} preserve={false}>
        <Form.Item
          name="title"
          label="标题"
          rules={[{ required: true, whitespace: true, message: '请填写标题' }, { max: 255 }]}
        >
          <Input maxLength={255} showCount placeholder="如 学生宿舍管理规定（2026 修订）" />
        </Form.Item>
        <Row gutter={12}>
          <Col span={12}>
            <Form.Item
              name="category_id"
              label="所属分类"
              rules={[{ required: true, message: '请选择分类' }]}
            >
              <Select
                showSearch
                optionFilterProp="label"
                placeholder="选择分类"
                options={categories.map((c) => ({ value: c.id, label: c.name }))}
              />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="source_type" label="来源类型">
              <Select
                options={Object.entries(KB_SOURCE_TYPE).map(([k, label]) => ({
                  value: Number(k),
                  label,
                }))}
              />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={12}>
          <Col span={12}>
            <Form.Item name="audience" label="受众" rules={[{ required: true, message: '请选择受众' }]}>
              <Select mode="multiple" options={AUDIENCE_OPTIONS} placeholder="决定谁可以检索到这篇" />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="building_scope" label="楼栋范围" tooltip="留空 = 不限楼栋">
              <Select
                mode="multiple"
                allowClear
                placeholder="留空 = 不限楼栋"
                options={buildings.map((b) => ({ value: b.id, label: b.building_name }))}
              />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={12}>
          <Col span={8}>
            <Form.Item name="version" label="版本">
              <Input maxLength={32} placeholder="1.0" />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="effective_date" label="生效日期">
              <DatePicker style={{ width: '100%' }} placeholder="可留空" />
            </Form.Item>
          </Col>
          <Col span={8}>
            <Form.Item name="status" label="状态">
              <Select
                options={Object.entries(ORG_STATUS).map(([k, label]) => ({
                  value: Number(k),
                  label,
                }))}
              />
            </Form.Item>
          </Col>
        </Row>

        {sourceType !== 2 && (
          <Row gutter={12}>
            <Col span={10}>
              <Form.Item name="file_url" label="文件地址 / URL">
                <Input maxLength={512} placeholder="外部链接或文件存储地址" />
              </Form.Item>
            </Col>
            <Col span={7}>
              <Form.Item name="file_type" label="文件类型">
                <Input maxLength={32} placeholder="如 pdf / docx" />
              </Form.Item>
            </Col>
            <Col span={7}>
              <Form.Item name="file_size" label="文件大小（字节）">
                <InputNumber min={0} precision={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
        )}

        <Form.Item
          name="content"
          label="正文"
          tooltip="切片按空行分段，标题行（# 开头）会作为小节名"
          extra="没有正文时后端会拒绝重建索引（400 文档无正文内容，无法索引）"
        >
          <Input.TextArea rows={10} placeholder={'# 小节标题\n\n第一段内容……\n\n第二段内容……'} />
        </Form.Item>
      </Form>
      <Typography.Text type="secondary">
        保存不会自动建索引，需要回到列表点「重建索引」。
      </Typography.Text>
    </Modal>
  )
}
