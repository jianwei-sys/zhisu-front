import { Col, DatePicker, Form, Input, InputNumber, Modal, Row, Select } from 'antd'
import type { FormInstance } from 'antd'
import type { OrgField } from './OrgCrudPage'

function renderControl(f: OrgField) {
  switch (f.type) {
    case 'number':
      return <InputNumber min={1} precision={0} style={{ width: '100%' }} placeholder={f.placeholder} />
    case 'select':
      return <Select allowClear options={f.options} placeholder={f.placeholder} />
    case 'multiSelect':
      return <Select mode="multiple" allowClear options={f.options} placeholder={f.placeholder} />
    case 'date':
      return <DatePicker style={{ width: '100%' }} placeholder={f.placeholder ?? '选择日期'} />
    case 'textarea':
      return <Input.TextArea rows={2} maxLength={f.maxLength ?? 255} showCount />
    default:
      return <Input maxLength={f.maxLength ?? 128} placeholder={f.placeholder} />
  }
}

interface Props {
  open: boolean
  /** 实体名，用于标题「新增/编辑 XX」 */
  title: string
  editing: boolean
  fields: OrgField[]
  form: FormInstance
  submitting: boolean
  onSubmit: (values: Record<string, unknown>) => void
  onClose: () => void
}

/** 组织域通用新增/编辑弹窗：表单由字段声明驱动 */
export default function OrgEditModal({
  open,
  title,
  editing,
  fields,
  form,
  submitting,
  onSubmit,
  onClose,
}: Props) {
  return (
    <Modal
      title={editing ? `编辑${title}` : `新增${title}`}
      open={open}
      onCancel={onClose}
      onOk={() => form.submit()}
      confirmLoading={submitting}
      destroyOnClose
      width={720}
    >
      <Form form={form} layout="vertical" onFinish={onSubmit} preserve={false}>
        <Row gutter={12}>
          {fields.map((f) => (
            <Col span={f.span ?? 12} key={f.name}>
              <Form.Item
                name={f.name}
                label={f.label}
                tooltip={f.tooltip}
                rules={
                  f.required
                    ? [{ required: true, message: `请填写${f.label}` }]
                    : f.maxLength
                      ? [{ max: f.maxLength, message: `最多 ${f.maxLength} 字符` }]
                      : []
                }
              >
                {renderControl(f)}
              </Form.Item>
            </Col>
          ))}
        </Row>
      </Form>
    </Modal>
  )
}
